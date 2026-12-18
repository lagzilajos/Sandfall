import { test, expect } from 'vitest';
import * as THREE from 'three';
import { spawnState, stepPlayer, cameraFromPlayer } from '../src/player/controller.js';
import { Heightfield } from '../src/world/heightfield.js';
import { angleFromPole } from '../src/world/seabed.js';
import { WALK_SPEED, PLANET_RADIUS, EYE_HEIGHT, ISLAND_ANGLE, WADE_DEPTH, WADE_DIST, GRID_N } from '../src/config.js';
import { CELL_SIZE, cellsInDisc } from '../src/world/heightfield.js';
import { dirFromPole } from '../src/world/landmarks.js';

const hf = new Heightfield();
const idle = { moveX: 0, moveZ: 0, sprint: false, lookDX: 0, lookDY: 0 };
const run = (s, input, seconds, h = hf, each, obstacles) => { for (let t = 0; t < seconds * 60; t++) { stepPlayer(s, input, 1 / 60, h, obstacles); each?.(s); } return s; };
const validFrame = (s) => {
  const up = s.pos.clone().normalize();
  expect(Number.isFinite(s.pos.x + s.pos.y + s.pos.z)).toBe(true);
  expect(s.forward.length()).toBeCloseTo(1, 4);
  expect(Math.abs(s.forward.dot(up))).toBeLessThan(1e-3);
};

test('spawn is on land near the pole', () => {
  const s = spawnState(hf);
  expect(hf.groundHeight(s.pos)).toBeGreaterThanOrEqual(0);
  expect(s.pos.length()).toBeCloseTo(PLANET_RADIUS + hf.groundHeight(s.pos), 3);
});
test('walking forward on land moves the player', () => {
  const s = spawnState(hf); const start = s.pos.clone();
  run(s, { ...idle, moveZ: 1 }, 1);
  expect(s.pos.distanceTo(start)).toBeGreaterThan(WALK_SPEED * 0.9);
  expect(s.pos.distanceTo(start)).toBeLessThan(WALK_SPEED * 1.1);
});
test('cannot walk onto open water (only wade a little)', () => {
  const s = spawnState(hf);
  run(s, { ...idle, moveZ: 1 }, 20, hf, (p) => expect(hf.walkable(p.pos)).toBe(true));
  expect(angleFromPole(s.pos)).toBeLessThan(ISLAND_ANGLE + 0.01);
});
test('can wade only a little way (WADE_DIST) into the water next to land', () => {
  const s = spawnState(hf);
  run(s, { ...idle, moveZ: 1 }, 20, hf);
  // walked past the dry shore into the water...
  expect(hf.groundHeight(s.pos)).toBeLessThan(0);
  expect(hf.groundHeight(s.pos)).toBeGreaterThanOrEqual(-WADE_DEPTH);
  // ...but at most WADE_DIST past the dry shore
  let shore = angleFromPole(s.pos);
  while (hf.groundHeight({ x: 0, y: Math.cos(shore), z: Math.sin(shore) }) < 0) shore -= 0.02 / PLANET_RADIUS;
  expect((angleFromPole(s.pos) - shore) * PLANET_RADIUS).toBeLessThanOrEqual(WADE_DIST + 0.05);
  expect((angleFromPole(s.pos) - shore) * PLANET_RADIUS).toBeGreaterThan(0.05);
});
test('cannot wade into deep water even next to land', () => {
  const h = new Heightfield();
  const pond = dirFromPole(24, 0);
  for (const c of cellsInDisc(pond, 3).keys()) h.setHeight(c, -2);
  const s = spawnState(h); // 11 m out on phi = 0, facing the pond
  run(s, { ...idle, moveZ: 1 }, 6, h, undefined, []);
  expect(h.walkable(s.pos)).toBe(true);
  expect((angleFromPole(s.pos) * PLANET_RADIUS)).toBeLessThan(23);
});
test('jump over a small pond; falling short puts you in the water', () => {
  const h = new Heightfield();
  const pond = dirFromPole(24, 0);
  for (const c of cellsInDisc(pond, 2.5).keys()) h.setHeight(c, -2);
  // sprint-jump from just before the pond → lands on the far side
  const s = spawnState(h);
  run(s, { ...idle, moveZ: 1 }, 1.3, h, undefined, []); // walk up to the edge (about 19 m)
  run(s, { ...idle, moveZ: 1, sprint: true, jump: true }, 0.1, h, undefined, []);
  run(s, { ...idle, moveZ: 1, sprint: true }, 1.2, h, undefined, []);
  expect((angleFromPole(s.pos) * PLANET_RADIUS)).toBeGreaterThan(27);
  expect(s.grounded).toBe(true); expect(h.walkable(s.pos)).toBe(true);
  // a short hop into the middle of the pond → you land in it and swim
  const t = spawnState(h);
  run(t, { ...idle, moveZ: 1 }, 1.3, h, undefined, []);
  const before = (angleFromPole(t.pos) * PLANET_RADIUS);
  run(t, { ...idle, moveZ: 1, jump: true }, 0.1, h, undefined, []);
  run(t, { ...idle, moveZ: 1 }, 0.6, h, undefined, []);
  run(t, idle, 1, h, undefined, []);
  expect(t.swimming).toBe(true); expect(h.walkable(t.pos)).toBe(false);
  expect(t.pos.length()).toBeCloseTo(PLANET_RADIUS, 6); // body at sea level
  expect((angleFromPole(t.pos) * PLANET_RADIUS)).toBeGreaterThan(before + 0.5);
});
test('can walk onto new sand', () => {
  const h = new Heightfield();
  for (let a = ISLAND_ANGLE - 0.005; a < 0.2; a += 2 / PLANET_RADIUS) h.addSand({ x: 0, y: Math.cos(a), z: Math.sin(a) }, 50, 3);
  const s = spawnState(h);
  run(s, { ...idle, moveZ: 1 }, 40, h);
  expect(angleFromPole(s.pos)).toBeGreaterThan(0.15);
});
test('walking over the pole keeps a valid frame', () => {
  const s = spawnState(hf);
  run(s, { ...idle, lookDX: Math.PI / 30 }, 0.5); // turn around 180°
  run(s, { ...idle, moveZ: 1 }, 3, hf, validFrame, []); // no obstacles: the hourglass stands on the pole
  expect(s.pos.z).toBeLessThan(0); // crossed over the pole
});
test('walking across face seams keeps a valid frame', () => {
  const allLand = { groundHeight: () => 0.2, standable: () => true, walkable: () => true };
  const s = spawnState(hf);
  run(s, { ...idle, moveZ: 1, moveX: 0.3, sprint: true }, 120, allLand, validFrame, []);
});
test('pitch is clamped', () => {
  const s = spawnState(hf);
  stepPlayer(s, { ...idle, lookDY: 100 }, 1 / 60, hf);
  expect(Math.abs(s.pitch)).toBeLessThanOrEqual(1.45);
});
test('camera sits at eye height and looks along forward', () => {
  const s = spawnState(hf);
  const cam = cameraFromPlayer(s);
  expect(cam.position.distanceTo(s.pos)).toBeCloseTo(EYE_HEIGHT, 4);
  const look = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
  expect(look.dot(s.forward)).toBeCloseTo(1, 4);
});

// ---- Part 1: jump + shared surface ----
import { JUMP_SPEED, GRAVITY } from '../src/config.js';
import * as require_cs from '../src/world/cubeSphere.js';
const elev = (s) => s.pos.length() - PLANET_RADIUS;

test('jump rises about 0.9 m and lands within 1.2 s', () => {
  const s = spawnState(hf); const start = elev(s);
  let apex = 0, landedAt = -1;
  for (let t = 0; t < 90; t++) {
    stepPlayer(s, { ...idle, jump: t === 0 }, 1 / 60, hf);
    apex = Math.max(apex, elev(s) - start);
    if (t > 2 && s.grounded && landedAt < 0) landedAt = t;
  }
  expect(apex).toBeGreaterThan(0.75); expect(apex).toBeLessThan(1.0);
  expect(landedAt).toBeGreaterThan(0); expect(landedAt).toBeLessThanOrEqual(72);
  expect(JUMP_SPEED ** 2 / (2 * GRAVITY)).toBeCloseTo(0.882, 2);
});
test('no jump while airborne', () => {
  const s = spawnState(hf); const start = elev(s);
  let apex = 0, sawGrounded = false;
  for (let t = 0; t < 120; t++) {
    stepPlayer(s, { ...idle, jump: true }, 1 / 60, hf);
    apex = Math.max(apex, elev(s) - start);
    if (t > 5 && s.grounded) sawGrounded = true;
  }
  expect(apex).toBeLessThan(1.0); expect(sawGrounded).toBe(true);
});
test('jumping toward water stops at the shore and lands', () => {
  const s = spawnState(hf);
  run(s, { ...idle, moveZ: 1 }, 8);
  run(s, { ...idle, moveZ: 1, jump: true }, 3);
  run(s, idle, 1);
  // holding jump toward open sea: you never stand on water — you either stand on land or swim
  expect(s.swimming || s.inWater === 'shallow' || hf.walkable(s.pos)).toBe(true); expect(s.grounded).toBe(true);
});
test('stepPlayer snaps a resting player onto the surface', () => {
  const s = spawnState(hf);
  s.pos.setLength(s.pos.length() - 0.4);
  stepPlayer(s, idle, 1 / 60, hf);
  expect(Math.abs(elev(s) - hf.groundHeight(s.pos))).toBeLessThan(1e-6);
});
test('walks through a sunken cell inside new land', () => {
  const h = new Heightfield();
  for (let a = ISLAND_ANGLE - 0.005; a < 0.12; a += 2 / PLANET_RADIUS) h.addSand({ x: 0, y: Math.cos(a), z: Math.sin(a) }, 50, 5);
  const sunk = { x: 0, y: Math.cos(0.07), z: Math.sin(0.07) };
  h.setHeight(h.cellAt(sunk), -0.05);
  const s = spawnState(h);
  run(s, { ...idle, moveZ: 1 }, 20, h);
  expect(angleFromPole(s.pos)).toBeGreaterThan(0.09);
});

test('can walk along a one-cell-wide strip of sand', () => {
  const { faceUVToDir } = require_cs;
  const N = GRID_N, uc = ((N / 2 + 0.5) / N) * 2 - 1;
  const h = new Heightfield();
  // column 320 on the +Y face, from inside the island outward (v decreasing = +z)
  const vIsland = -(30 / PLANET_RADIUS) / (Math.PI / 4); // ~30 m from the pole
  for (let k = 0; k < 80; k++) {
    const v = vIsland - (k * 2) / N;
    const c = h.cellAt(faceUVToDir(2, uc, v));
    if (h.seabed(c) < 0) h.setHeight(c, 0.5);
  }
  const s = spawnState(h);
  const d = faceUVToDir(2, uc, vIsland);
  s.pos.set(d.x, d.y, d.z).multiplyScalar(PLANET_RADIUS + h.groundHeight(d));
  s.forward.set(0, 0, 1).addScaledVector(s.pos.clone().normalize(), -s.pos.clone().normalize().z).normalize();
  run(s, { ...idle, moveZ: 1 }, 20, h, undefined, []);
  expect(angleFromPole(s.pos) * PLANET_RADIUS).toBeGreaterThan(80);
});

test('walking at an angle into deep water slides along a straight edge, without jitter', () => {
  // dig a deep lake into the island: everything more than 20 m from the pole along +z (|x| < 18 m)
  const h = new Heightfield();
  for (let z = 19; z < 40; z += 0.5) for (let x = -18; x <= 18; x += 0.5) {
    const d = new THREE.Vector3(x / PLANET_RADIUS, 1, z / PLANET_RADIUS).normalize();
    if (z >= 20) h.setHeight(h.cellAt(d), -2);
  }
  const s = spawnState(h); // 11 m out along +z, facing +z
  run(s, { ...idle, moveZ: 1 }, 3, h, undefined, []); // stops at the lake edge
  const z0 = s.pos.z;
  s.forward.applyAxisAngle(s.pos.clone().normalize(), Math.PI / 4); // 45° into the lake
  const start = s.pos.clone();
  let back = 0, prev = s.pos.clone(), prevStep = null;
  run(s, { ...idle, moveZ: 1 }, 2, h, (p) => {
    expect(h.walkable(p.pos)).toBe(true);
    const step = p.pos.clone().sub(prev); prev.copy(p.pos);
    if (prevStep && step.dot(prevStep) < 0) back++; // direction reversed = jitter
    if (step.lengthSq() > 0) prevStep = step;
  }, []);
  expect(s.pos.distanceTo(start)).toBeGreaterThan(WALK_SPEED * 2 * 0.5); // kept sliding along the shore
  expect(Math.abs(s.pos.z - z0)).toBeLessThan(1.5); // stayed at the edge
  expect(back).toBeLessThan(3);
});
test('walking straight into deep water just stops (no jitter)', () => {
  const s = spawnState(hf);
  run(s, { ...idle, moveZ: 1 }, 20, hf, undefined, []);
  const p0 = s.pos.clone();
  run(s, { ...idle, moveZ: 1 }, 1, hf, undefined, []);
  expect(s.pos.distanceTo(p0)).toBeLessThan(0.3);
});
test('following the real (wiggly) island coast, angled 15° into the water, keeps sliding', () => {
  const s = spawnState(hf);
  { const d = dirFromPole(11, 1.0); s.pos.copy(d).multiplyScalar(PLANET_RADIUS + hf.groundHeight(d)); s.forward.copy(dirFromPole(12, 1.0)).sub(d).projectOnPlane(d).normalize(); } // (step 7: start a little further round, so the walk has ~95 m of coast before it reaches the ferry jetty at compass 5.2; see the next test)
  run(s, { ...idle, moveZ: 1 }, 10, hf, undefined, []); // at the coast
  let travelled = 0; const prev = s.pos.clone();
  for (let t = 0; t < 60 * 20; t++) {
    const up = s.pos.clone().normalize();
    const out = new THREE.Vector3(0, 1, 0).projectOnPlane(up).normalize().negate();
    const tang = out.clone().cross(up).normalize(), a = (15 * Math.PI) / 180;
    s.forward.copy(tang).multiplyScalar(Math.cos(a)).addScaledVector(out, Math.sin(a)).normalize();
    stepPlayer(s, { ...idle, moveZ: 1 }, 1 / 60, hf, []);
    expect(hf.walkable(s.pos)).toBe(true);
    travelled += s.pos.distanceTo(prev); prev.copy(s.pos);
  }
  expect(travelled).toBeGreaterThan(50); // the old slide got ~30 m, then stuck on a wiggle for good
});
test('walking the coast into the ferry jetty (step 7): you may step up onto its deck but never off its side into the sea', () => {
  const s = spawnState(hf);
  run(s, { ...idle, moveZ: 1 }, 10, hf, undefined, []);
  for (let t = 0; t < 60 * 20; t++) {
    const up = s.pos.clone().normalize();
    const out = new THREE.Vector3(0, 1, 0).projectOnPlane(up).normalize().negate();
    const tang = out.clone().cross(up).normalize(), a = (15 * Math.PI) / 180;
    s.forward.copy(tang).multiplyScalar(Math.cos(a)).addScaledVector(out, Math.sin(a)).normalize();
    stepPlayer(s, { ...idle, moveZ: 1 }, 1 / 60, hf, []);
    expect(hf.walkable(s.pos)).toBe(true);
    expect(s.swimming).toBeFalsy();
  }
});

// ---- Part 4: falling in and swimming ----
import { SWIM_SPEED, SWIM_SPRINT, SWIM_EYE_HEIGHT } from '../src/config.js';
function pondWorld() {
  const h = new Heightfield();
  for (const c of cellsInDisc(dirFromPole(24, 0), 2.5).keys()) h.setHeight(c, -2);
  return h;
}
function swimmerAtPond(h) {
  const s = spawnState(h);
  run(s, { ...idle, moveZ: 1 }, 1.3, h, undefined, []);
  run(s, { ...idle, moveZ: 1, jump: true }, 0.1, h, undefined, []);
  run(s, { ...idle, moveZ: 1 }, 0.6, h, undefined, []);
  run(s, idle, 1, h, undefined, []);
  return s;
}
test('walking never enters deep water (slides along the edge, never swims)', () => {
  const h = pondWorld();
  const s = spawnState(h);
  run(s, { ...idle, moveZ: 1 }, 6, h, (p) => { expect(p.swimming).toBeFalsy(); expect(h.walkable(p.pos)).toBe(true); }, []);
  run(s, { ...idle, moveZ: 1, moveX: 0.5, sprint: true }, 6, h, (p) => { expect(p.swimming).toBeFalsy(); expect(h.walkable(p.pos)).toBe(true); }, []);
});
test('jumping into deep water lands you swimming at sea level, with a splash flag', () => {
  const h = pondWorld();
  const s = spawnState(h);
  run(s, { ...idle, moveZ: 1 }, 1.3, h, undefined, []);
  run(s, { ...idle, moveZ: 1, jump: true }, 0.1, h, undefined, []);
  let splashed = false;
  run(s, { ...idle, moveZ: 1 }, 1, h, (p) => { if (p.splash) splashed = true; }, []);
  expect(s.swimming).toBe(true); expect(splashed).toBe(true);
  expect(s.pos.length()).toBeCloseTo(PLANET_RADIUS, 6);
  validFrame(s);
});
test('swimming moves at SWIM_SPEED / SWIM_SPRINT and Space does nothing', () => {
  const h = pondWorld();
  const s = swimmerAtPond(h);
  expect(s.swimming).toBe(true);
  const start = s.pos.clone();
  // swim sideways (along the pond's width) a little so we stay in the water
  run(s, { ...idle, moveX: 1, jump: true }, 0.5, h, undefined, []);
  expect(s.swimming).toBe(true);
  expect(s.pos.length()).toBeCloseTo(PLANET_RADIUS, 6);
  expect(s.pos.distanceTo(start)).toBeGreaterThan(SWIM_SPEED * 0.5 * 0.9);
  expect(s.pos.distanceTo(start)).toBeLessThan(SWIM_SPEED * 0.5 * 1.1);
  const t = swimmerAtPond(h), st = t.pos.clone();
  run(t, { ...idle, moveX: 1, sprint: true }, 0.5, h, undefined, []);
  expect(t.pos.distanceTo(st)).toBeLessThan(SWIM_SPRINT * 0.5 * 1.1);
  expect(t.pos.distanceTo(st)).toBeGreaterThan(SWIM_SPEED * 0.5 * 1.2);
});
test('a swim step into walkable ground climbs you out', () => {
  const h = pondWorld();
  const s = swimmerAtPond(h);
  expect(s.swimming).toBe(true);
  // swim on forward across the pond to the far shore
  run(s, { ...idle, moveZ: 1 }, 6, h, undefined, []);
  expect(s.swimming).toBe(false);
  expect(s.grounded).toBe(true);
  expect(h.walkable(s.pos)).toBe(true);
  expect(Math.abs(elev(s) - h.groundHeight(s.pos))).toBeLessThan(1e-6);
  expect(s.lastSafe.distanceTo(s.pos)).toBeLessThan(1e-6);
});
test('camera eye is low while swimming', () => {
  const s = spawnState(hf);
  s.swimming = true;
  expect(cameraFromPlayer(s).position.distanceTo(s.pos)).toBeCloseTo(SWIM_EYE_HEIGHT, 4);
});

// ---- Round 2: shallow water (stand on the floor, no swimming) ----
import { SHALLOW_DEPTH, SHALLOW_SPEED, SWIM_SPEED } from '../src/config.js';
/** A pond 24 m from the pole: `depth` m deep everywhere within r metres of its centre. */
const pondField = (depth, r = 4) => { const h = new Heightfield(); for (const c of cellsInDisc(dirFromPole(24, 0), r).keys()) h.setHeight(c, -depth); return h; };
/** Jump from the shore into the pond's middle. */
const jumpIn = (h) => {
  const t = spawnState(h);
  run(t, { ...idle, moveZ: 1 }, 1.3, h, undefined, []);
  run(t, { ...idle, moveZ: 1, jump: true }, 0.1, h, undefined, []);
  run(t, { ...idle, moveZ: 1 }, 0.6, h, undefined, []);
  run(t, idle, 1.5, h, undefined, []);
  return t;
};
test('landing in shallow water: you stand on the sea floor and do not swim', () => {
  const h = pondField(1.0);
  const t = jumpIn(h);
  expect(t.inWater).toBe('shallow'); expect(t.swimming).toBe(false); expect(t.grounded).toBe(true);
  expect(h.walkable(t.pos)).toBe(false);
  expect(t.pos.length() - PLANET_RADIUS).toBeCloseTo(h.groundHeight(t.pos), 3); // feet on the floor
  expect(t.pos.length() - PLANET_RADIUS).toBeLessThan(-0.5);
  const cam = cameraFromPlayer(t); // normal eye height above the floor
  expect(cam.position.distanceTo(t.pos)).toBeCloseTo(EYE_HEIGHT, 3);
});
test('landing in shallow water splashes; landing in deep water swims and splashes', () => {
  const h = pondField(1.0);
  const s = jumpIn(h); expect(s.inWater).toBe('shallow');
  const hd = pondField(2.5); const d = jumpIn(hd);
  expect(d.inWater).toBe('swim'); expect(d.swimming).toBe(true);
  // the one-shot flag is raised on landing
  const u = spawnState(h);
  run(u, { ...idle, moveZ: 1 }, 1.3, h, undefined, []);
  let splashed = false;
  run(u, { ...idle, moveZ: 1, jump: true }, 3, h, (p) => { if (p.splash) splashed = true; }, []);
  expect(splashed).toBe(true);
});
test('walking in shallow water is slow (SHALLOW_SPEED) and you cannot jump out of it', () => {
  const h = pondField(1.0, 6);
  const t = jumpIn(h);
  const start = t.pos.clone();
  run(t, { ...idle, moveZ: 1, sprint: true }, 0.5, h, undefined, []);
  const moved = t.pos.distanceTo(start);
  expect(moved).toBeGreaterThan(SHALLOW_SPEED * 0.5 * 0.8); expect(moved).toBeLessThan(SHALLOW_SPEED * 0.5 * 1.1);
  expect(SHALLOW_SPEED).toBeLessThan(WALK_SPEED); expect(SHALLOW_SPEED).toBeGreaterThan(SWIM_SPEED);
  run(t, { ...idle, jump: true }, 0.3, h, undefined, []);
  expect(t.inWater).toBe('shallow'); expect(t.pos.length() - PLANET_RADIUS).toBeLessThan(-0.5);
});
test('from shallow water you can walk back out onto land', () => {
  const h = pondField(1.0, 6);
  const t = jumpIn(h);
  expect(t.inWater).toBe('shallow');
  t.forward.negate(); // face the island
  run(t, { ...idle, moveZ: 1 }, 6, h, undefined, []);
  expect(t.inWater).toBeNull(); expect(t.swimming).toBe(false);
  expect(h.walkable(t.pos)).toBe(true); expect(h.groundHeight(t.pos)).toBeGreaterThanOrEqual(-WADE_DEPTH);
});
test('walking from shallow into deeper water starts a swim; swimming back into the shallows stands you up', () => {
  const h = new Heightfield();
  // shallow 1.0 near the shore (up to 27 m from the pole), deep 3.0 beyond
  for (const c of cellsInDisc(dirFromPole(27, 0), 9).keys()) h.setHeight(c, -1.0);
  for (const c of cellsInDisc(dirFromPole(36, 0), 4).keys()) h.setHeight(c, -3.0);
  const t = spawnState(h);
  run(t, { ...idle, moveZ: 1 }, 1.4, h, undefined, []);
  run(t, { ...idle, moveZ: 1, jump: true }, 0.1, h, undefined, []);
  run(t, { ...idle, moveZ: 1 }, 0.6, h, undefined, []);
  run(t, idle, 1, h, undefined, []);
  expect(t.inWater).toBe('shallow');
  run(t, { ...idle, moveZ: 1 }, 6, h, undefined, []);
  expect(t.inWater).toBe('swim'); expect(t.swimming).toBe(true);
  expect(t.pos.length()).toBeCloseTo(PLANET_RADIUS, 3);
  t.forward.negate();
  run(t, { ...idle, moveZ: 1 }, 6, h, undefined, []);
  expect(t.swimming).toBe(false); expect(t.inWater).not.toBe('swim');
});
test('walking from land into shallow water stays blocked (you must jump in)', () => {
  const h = pondField(1.0);
  const s = spawnState(h);
  run(s, { ...idle, moveZ: 1 }, 6, h, (p) => expect(h.walkable(p.pos)).toBe(true), []);
  expect(s.inWater).toBeNull();
});
import { SPRINT_SPEED } from '../src/config.js';
test('boots speedMult scales walking and sprinting on land (default 1x)', () => {
  const dist = (mult, sprint) => {
    const s = spawnState(hf); if (mult !== undefined) s.speedMult = mult;
    const p0 = s.pos.clone(); run(s, { ...idle, moveZ: 1, sprint }, 0.5, hf, undefined, []);
    return s.pos.distanceTo(p0);
  };
  expect(dist(undefined, false)).toBeCloseTo(WALK_SPEED * 0.5, 1);
  expect(dist(1.24, false) / dist(1, false)).toBeCloseTo(1.24, 2);
  expect(dist(1.24, true) / dist(1, true)).toBeCloseTo(1.24, 2);
  expect(dist(1, true)).toBeCloseTo(SPRINT_SPEED * 0.5, 1);
});
test('swimMult speeds up swimming (normal and sprint) and defaults to 1', () => {
  const h = pondWorld();
  const dist = (mult, sprint) => { const s = swimmerAtPond(h); if (mult) s.swimMult = mult; const st = s.pos.clone(); run(s, { ...idle, moveX: 1, sprint }, 0.5, h, undefined, []); return s.pos.distanceTo(st); };
  expect(dist(1.18, false)).toBeGreaterThan(dist(0, false) * 1.12);
  expect(dist(1.18, true)).toBeGreaterThan(dist(0, true) * 1.12);
});

test('a slowed walker (speedMult 0.8, the wheelbarrow) covers 80% on land; swimming is unaffected', () => {
  const a = spawnState(hf), b = spawnState(hf); b.speedMult = 0.8;
  const a0 = a.pos.clone(), b0 = b.pos.clone();
  run(a, { ...idle, moveZ: 1 }, 1); run(b, { ...idle, moveZ: 1 }, 1);
  expect(b.pos.distanceTo(b0) / a.pos.distanceTo(a0)).toBeCloseTo(0.8, 2);
  const h = pondWorld(), s1 = swimmerAtPond(h), s2 = swimmerAtPond(h); s2.speedMult = 0.8;
  expect(s1.swimming && s2.swimming).toBe(true);
  const p1 = s1.pos.clone(), p2 = s2.pos.clone();
  run(s1, { ...idle, moveX: 1 }, 0.5, h, undefined, []); run(s2, { ...idle, moveX: 1 }, 0.5, h, undefined, []);
  expect(s2.pos.distanceTo(p2)).toBeCloseTo(s1.pos.distanceTo(p1), 6);
});
