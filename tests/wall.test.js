import { test, expect } from 'vitest';
import * as THREE from 'three';
import { Heightfield } from '../src/world/heightfield.js';
import { dirFromPole } from '../src/world/landmarks.js';
import { stepPlayer } from '../src/player/controller.js';
import { newSurvival, slurp, drink, usePond } from '../src/game/survival.js';
import { serialize, deserialize } from '../src/game/save.js';
import { makeWall, checkPlacement, ghostCentre, REASON_LABEL, rotFacing, drain, pickupBlock, visualLevel, MIN_SCOOP_DROP, level, inside, onBand, localToDir, corners,
  distanceToOutline, insideCells, bagAt, aimedAtInnerWater, columnOnLand, wallToSave, wallFromSave, fillBand, waterFor, WALL_KINDS, lowestGround, settleDry } from '../src/game/wall.js';
import { PLANET_RADIUS as R, WALL_RADIUS, WALL_WATER, WALL_DEPTH_REF, WALL_MIN_WATER, WALL_TOP, MUG_SIPS } from '../src/config.js';
import { POND_DIR } from '../src/world/landmarks.js';
import { cellToDir as cellCentre } from '../src/world/cubeSphere.js';
import { newUpgrades } from '../src/game/upgrades.js';

// On the home island's east side (compass 1.0) the beach ends about 41.5 m from the pole and the sea floor is -0.3 m.
const PHI = 1;
const at = (m) => dirFromPole(m, PHI);
const outward = (m) => { const a = at(m), b = at(m + 1); const f = b.clone().sub(a); f.addScaledVector(a, -f.dot(a)); return f.normalize(); };
const centreFrom = (m) => ghostCentre(at(m).multiplyScalar(R), outward(m));
const checkFrom = (m, hf) => { const c = centreFrom(m); return checkPlacement(hf, c, rotFacing(c, outward(m))); };
/** A wall in the water just off the beach, ready to use. */
function placed(hf, m = 40.2) {
  const r = checkFrom(m, hf);
  expect(r.valid).toBe(true);
  r.wall.water = r.wall.cap = WALL_WATER;
  hf.setWall(r.wall);
  return r.wall;
}

test('placement is valid when the centre is deep water and the wall touches your land', () => {
  const hf = new Heightfield();
  const r = checkFrom(40.2, hf);
  expect(r.reason).toBeNull(); expect(r.valid).toBe(true);
  expect(r.wall.floor).toBeLessThan(-0.2); // the lowest sea floor inside is remembered
  expect(r.wall.water).toBe(WALL_WATER);
});
test('placement is invalid when the centre is on land', () => {
  const hf = new Heightfield();
  const r = checkFrom(30, hf);
  expect(r).toMatchObject({ valid: false, reason: 'centre' });
});
test('a centre in shallow wadeable water is valid (wet is enough)', () => {
  // walkable (wadeable) but below sea level: the old rule refused this
  const hf = { walkable: () => true, nearLand: () => true, baseGroundHeight: () => -0.3 };
  expect(checkPlacement(hf, at(44), 0)).toMatchObject({ valid: true, reason: null });
  expect(checkPlacement({ ...hf, baseGroundHeight: () => 0.1 }, at(44), 0)).toMatchObject({ valid: false, reason: 'centre' });
});
test('every refusal has a short ghost label', () => {
  expect(REASON_LABEL).toEqual({ centre: 'on land', land: 'too far from shore', dry: 'not enough water' });
});
test('placement is invalid when the wall would float free of your land', () => {
  const hf = new Heightfield();
  expect(checkFrom(48, hf)).toMatchObject({ valid: false, reason: 'land' });
});
test('placement is invalid when most of the inside is not water', () => {
  // a made-up world: the centre is sea and land touches, but the ground inside is dry
  const c0 = at(44), hf = { walkable: (d) => false, nearLand: () => true, baseGroundHeight: (d) => (Math.hypot(d.x - c0.x, d.y - c0.y, d.z - c0.z) < 1e-6 ? -0.5 : 0.3) }; // only the centre is wet
  expect(checkPlacement(hf, at(44), 0)).toMatchObject({ valid: false, reason: 'dry' });
  const wet = { ...hf, baseGroundHeight: () => -0.5 };
  const ok = checkPlacement(wet, at(44), 0);
  expect(ok.valid).toBe(true); expect(ok.wall.floor).toBeCloseTo(-0.5);
});
test('the water is in proportion to the mean depth (shallow walls hold less, never under WALL_MIN_WATER)', () => {
  const hf = { walkable: () => false, nearLand: () => true };
  const shallow = checkPlacement({ ...hf, baseGroundHeight: () => -0.3 }, at(44), 0);
  const deep = checkPlacement({ ...hf, baseGroundHeight: () => -2 }, at(44), 0);
  expect(shallow.wall.depth).toBeCloseTo(0.3); expect(deep.wall.depth).toBeCloseTo(2);
  expect(waterFor(WALL_WATER, shallow.wall.depth)).toBe(Math.round(WALL_WATER * 0.3 / WALL_DEPTH_REF)); // 0.3 m: 24 of 40
  expect(waterFor(WALL_WATER, WALL_DEPTH_REF)).toBe(WALL_WATER);
  expect(waterFor(WALL_WATER, 0.01)).toBe(WALL_MIN_WATER);
  expect(waterFor(WALL_WATER, WALL_DEPTH_REF * 2)).toBe(WALL_WATER * 2);
  expect(waterFor(WALL_WATER, deep.wall.depth)).toBe(Math.round(WALL_WATER * 2 / WALL_DEPTH_REF));
  expect(waterFor(WALL_WATER, NaN)).toBe(WALL_WATER);
  expect(waterFor(WALL_WATER, 0.25)).toBe(WALL_WATER / 2);
});
test('a bay with land around it is fine: placement needs about a third of the inside to be water, not 70%', () => {
  const hf = { walkable: () => false, nearLand: () => true };
  const w0 = makeWall(at(44), 0), pts = [];
  // ground: water in the middle (within 40% of the radius), land beyond; the centre stays water
  const mk = (frac) => ({ ...hf, baseGroundHeight: (d) => {
    const a = at(44), ang = Math.acos(Math.min(1, a.x * d.x + a.y * d.y + a.z * d.z)) * R;
    return ang < frac * w0.radius ? -0.5 : 0.3;
  } });
  expect(checkPlacement(mk(0.7), at(44), 0)).toMatchObject({ valid: true }); // ~half the inside is water
  expect(checkPlacement(mk(0.65), at(44), 0).valid).toBe(true);
  expect(checkPlacement(mk(0.3), at(44), 0)).toMatchObject({ valid: false, reason: 'dry' }); // a puddle is still too little
});
test('walking: the ghost goes radius + 0.6 m in front, a corner facing you', () => {
  const pos = at(40).multiplyScalar(R), f = outward(40);
  const c = ghostCentre(pos, f);
  expect(new THREE.Vector3(c.x, c.y, c.z).angleTo(at(40)) * R).toBeCloseTo(WALL_RADIUS + 0.6, 1);
  const w = makeWall(c, rotFacing(c, f));
  const [cx, cy] = corners(w)[0];
  const p = localToDir(w, cx, cy);
  expect(new THREE.Vector3(p.x, p.y, p.z).angleTo(at(40)) * R).toBeCloseTo(0.6, 1); // corner 0 is the near one
});

test('the wall top is walkable ground at +0.6 m, the sea around it is untouched', () => {
  const hf = new Heightfield();
  const w = placed(hf);
  const [cx, cy] = corners(w)[3], [dx, dy] = corners(w)[4];
  const mid = localToDir(w, (cx + dx) / 2, (cy + dy) / 2); // middle of a side: on the outline
  expect(hf.groundHeight(mid)).toBeCloseTo(WALL_TOP);
  expect(hf.walkable(mid)).toBe(true);
  const out = localToDir(w, (cx + dx) / 2 * 1.5, (cy + dy) / 2 * 1.5); // well outside
  expect(hf.groundHeight(out)).toBeLessThan(0);
  expect(hf.walkable(out)).toBe(false);
  hf.setWall(null);
  expect(hf.groundHeight(mid)).toBeLessThan(0);
});
test('a full enclosure is sea you cannot enter; drained, you can walk on the seabed inside', () => {
  const hf = new Heightfield();
  const w = placed(hf);
  const centre = localToDir(w, 0.5, 0.5);
  expect(inside(w, centre.x, centre.y, centre.z)).toBe(true);
  expect(hf.walkable(centre)).toBe(false);
  drain(w, WALL_WATER);
  expect(level(w)).toBeCloseTo(w.floor);
  expect(hf.walkable(centre)).toBe(true);
  expect(hf.groundHeight(centre)).toBeLessThan(0); // the seabed itself, below sea level
  // half drained: the water sits half way down to the floor, only cells above it are dry
  w.water = WALL_WATER / 2;
  const lv = level(w);
  expect(lv).toBeCloseTo(w.floor / 2);
  let dry = 0, wet = 0;
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
    const d = localToDir(w, i * 0.5, j * 0.5);
    if (!inside(w, d.x, d.y, d.z)) continue;
    const g = hf.groundHeight(d);
    expect(hf.walkable(d)).toBe(g >= lv - 1e-6);
    if (g >= lv) dry++; else wet++;
  }
  expect(dry + wet).toBeGreaterThan(20);
});
test('sand thrown into the drained enclosure still raises the seabed there', () => {
  const hf = new Heightfield();
  const w = placed(hf); drain(w, WALL_WATER);
  const d = localToDir(w, 0, 0), before = hf.groundHeight(d);
  expect(hf.addSand(d, 1, 1.2)).toBeGreaterThan(0);
  expect(hf.groundHeight(d)).toBeGreaterThan(before);
});
test('far from the wall nothing changes (the fast reject)', () => {
  const hf = new Heightfield(), h0 = hf.groundHeight(at(60));
  placed(hf);
  expect(hf.groundHeight(at(60))).toBe(h0);
  expect(hf.groundHeight({ x: 0, y: -1, z: 0 })).toBe(new Heightfield().groundHeight({ x: 0, y: -1, z: 0 }));
});
test('band and inside are exclusive and the outline distance is zero on the wall', () => {
  const hf = new Heightfield(), w = placed(hf);
  const [ax, ay] = corners(w)[0], [bx, by] = corners(w)[1];
  const on = localToDir(w, (ax + bx) / 2, (ay + by) / 2);
  expect(onBand(w, on.x, on.y, on.z)).toBe(true); expect(inside(w, on.x, on.y, on.z)).toBe(false);
  expect(distanceToOutline(w, { x: on.x * R, y: on.y * R, z: on.z * R })).toBeLessThan(0.05);
  const c = localToDir(w, 0, 0);
  expect(onBand(w, c.x, c.y, c.z)).toBe(false);
  expect(distanceToOutline(w, { x: c.x * R, y: c.y * R, z: c.z * R })).toBeCloseTo(w.apothem, 1);
  expect(distanceToOutline(w, { x: 0, y: -R, z: 0 })).toBe(Infinity);
});

test('draining: units come off, never more than is left', () => {
  const w = makeWall(at(44), 0);
  expect(drain(w, 3)).toBe(3); expect(w.water).toBe(WALL_WATER - 3);
  w.water = 2; expect(drain(w, 3)).toBe(2); expect(w.water).toBe(0);
  expect(drain(w, 3)).toBe(0);
});
test('the mug is fresh water only: the pond refills it', () => {
  const s = { ...newSurvival(), water: 10, mugSips: 0 };
  usePond(s, POND_DIR.clone().multiplyScalar(R), 4);
  expect(s).toMatchObject({ mugSips: 4, water: 100 });
  expect(newSurvival().mugSalt).toBeUndefined();
});
test('visualLevel: flat while full, otherwise at least a visible drop below the rim', () => {
  const w = makeWall(at(44), 0);
  expect(visualLevel(w)).toBe(0);
  drain(w, 0.1); expect(visualLevel(w)).toBeLessThanOrEqual(-MIN_SCOOP_DROP);
  w.water = 0; expect(visualLevel(w)).toBeCloseTo(w.floor);
});
test('pickupBlock: not while water is inside', () => {
  const w = makeWall(at(44), 0);
  expect(pickupBlock(w)).toBe('water'); drain(w, WALL_WATER); expect(pickupBlock(w)).toBeNull();
});
test('pickupBlock with the heightfield: water, then sand (inside not filled), then pump, then free', () => {
  const hf = new Heightfield(), w = placed(hf);
  expect(pickupBlock(w, null, hf)).toBe('water');
  w.water = 0;
  const cells = insideCells(hf, w);
  expect(cells.length).toBeGreaterThan(2);
  expect(pickupBlock(w, null, hf)).toBe('sand'); // drained, but the sea floor inside is still below 0
  cells.forEach((c, i) => { if (i) hf.setHeight(c, 0.2, true); });
  expect(pickupBlock(w, null, hf)).toBe('sand'); // one cell still low
  hf.setHeight(cells[0], 0, true);
  expect(pickupBlock(w, null, hf)).toBeNull();
  expect(pickupBlock(w, { placed: { x: 0, y: 0 } }, hf)).toBe('pump');
  expect(pickupBlock(w, null)).toBeNull(); // no heightfield: sand check skipped
});
test('aiming at the inner water: the view ray must meet the surface inside the octagon', () => {
  const hf = new Heightfield(), w = placed(hf);
  const top = localToDir(w, corners(w)[2][0] * 0.9, corners(w)[2][1] * 0.9); // by the wall, looking at the middle
  const eye = new THREE.Vector3(top.x, top.y, top.z).multiplyScalar(R + 0.6 + 1.7);
  const centre = localToDir(w, 0, 0), toC = new THREE.Vector3(centre.x, centre.y, centre.z).multiplyScalar(R).sub(eye).normalize();
  expect(aimedAtInnerWater(w, eye, toC)).toBe(true);
  const up = new THREE.Vector3(top.x, top.y, top.z);
  expect(aimedAtInnerWater(w, eye, up)).toBe(false); // looking at the sky
  drain(w, WALL_WATER);
  expect(aimedAtInnerWater(w, eye, toC)).toBe(false); // nothing left to scoop
});

test('standing on the wall you step down into the drained pit like a slope, or fall if it is deep', () => {
  // a made-up world: a wall top at +0.6 for x < 0 (a thin world), a pit 3 m deep after it
  const hf = { groundHeight: (p) => (p.y > 0 ? 0.6 : -3), walkable: () => true, nearLand: () => true };
  const st = { pos: new THREE.Vector3(0, R + 0.6, 0), forward: new THREE.Vector3(1, 0, 0), pitch: 0, vy: 0, grounded: true, swimming: false, lastSafe: new THREE.Vector3(0, R + 0.6, 0) };
  stepPlayer(st, {}, 0.016, { ...hf, groundHeight: () => -3 }, []);
  expect(st.grounded).toBe(false); // 3.6 m drop: falls (and lands on the next frames)
  for (let i = 0; i < 60; i++) stepPlayer(st, {}, 0.016, { ...hf, groundHeight: () => -3 }, []);
  expect(st.grounded).toBe(true); expect(st.pos.length() - R).toBeCloseTo(-3, 1);
  const st2 = { ...st, pos: new THREE.Vector3(0, R + 0.5, 0), grounded: true, vy: 0 };
  stepPlayer(st2, {}, 0.016, { ...hf, groundHeight: () => 0.2 }, []);
  expect(st2.grounded).toBe(true); // a small step down just follows the ground
});

test('save round trip: the wall, its water, the seawater in the mug', () => {
  const hf = new Heightfield(), w = placed(hf); w.water = 17.5;
  const [ax, ay] = corners(w)[2], [bx, by] = corners(w)[3], top = localToDir(w, (ax + bx) / 2, (ay + by) / 2);
  const player = { pos: new THREE.Vector3(top.x, top.y, top.z), forward: new THREE.Vector3(1, 0, 0), pitch: 0, lastSafe: new THREE.Vector3(0, R, 0) };
  player.pos.setLength(R + WALL_TOP);
  const f = player.pos.clone().normalize(); player.forward.addScaledVector(f, -player.forward.dot(f)).normalize();
  const game = { heightfield: hf, player, sand: { pile: 1, carried: 0 }, surv: { ...newSurvival(), mugSips: 2 }, upgrades: newUpgrades() };
  const hf2 = new Heightfield();
  const back = deserialize(serialize(game), hf2);
  expect(back.surv.mugSips).toBe(2);
  expect(hf2.wall).not.toBeNull();
  expect(hf2.wall.water).toBeCloseTo(17.5); expect(hf2.wall.cap).toBe(WALL_WATER); expect(hf2.wall.floor).toBeCloseTo(w.floor);
  expect(hf2.wall.c.x).toBeCloseTo(w.c.x, 9); expect(hf2.wall.rot).toBeCloseTo(w.rot, 9);
  expect(back.wall).toBe(hf2.wall);
  // you saved standing on the wall top: you load there (the wall counted as ground), not moved to a safe spot
  expect(back.player.pos.distanceTo(player.pos)).toBeLessThan(1e-6);
  expect(back.player.pos.length() - R).toBeCloseTo(WALL_TOP, 2);
});
test('old saves (no wall, no mugSalt) load with no wall and fresh water', () => {
  const hf = new Heightfield(), g = { heightfield: hf, player: { pos: new THREE.Vector3(0, R + 0.4, 0), forward: new THREE.Vector3(0, 0, 1), pitch: 0, lastSafe: new THREE.Vector3(0, R + 0.4, 0) },
    sand: { pile: 0, carried: 0 }, surv: newSurvival() };
  const d = JSON.parse(serialize(g)); delete d.wall; delete d.surv.mugSalt;
  const hf2 = new Heightfield(); hf2.setWall(makeWall(at(44), 0)); // a wall left from an earlier game in memory is cleared
  const back = deserialize(JSON.stringify(d), hf2);
  expect(back.wall).toBeNull(); expect(hf2.wall).toBeNull();
});
test('a damaged wall save is ignored, a sane one is rebuilt', () => {
  expect(wallFromSave({ dir: [0, 0, 0], rot: 0, water: 3 })).toBeNull();
  expect(wallFromSave({ dir: [1, 0, 0], rot: NaN, water: 3 })).toBeNull();
  expect(wallFromSave('x')).toBeNull();
  const w = wallFromSave({ dir: [0, 2, 0], rot: 0.3, water: 999, cap: 40, floor: -1.2 });
  expect(w.water).toBe(40); expect(w.floor).toBe(-1.2); expect(w.c.y).toBeCloseTo(1);
  expect(wallFromSave(wallToSave(w)).rot).toBeCloseTo(0.3);
});

test('the band does not raise island land (no bag column there): the ground is unchanged, over water it is the wall top', () => {
  const hf = new Heightfield(), w = placed(hf);
  const ref = new Heightfield();
  let land = 0, water = 0;
  const d = { x: 0, y: 0, z: 0 };
  for (const [x, y] of Array.from({ length: 160 }, (_, i) => [Math.cos(w.rot + i * Math.PI / 80) * w.apothem, Math.sin(w.rot + i * Math.PI / 80) * w.apothem])) {
    localToDir(w, x, y, d);
    const base = ref.baseGroundHeight(d);
    if (base >= 0) { land++; expect(hf.groundHeight(d)).toBe(bagAt(w, d.x, d.y, d.z) ? Math.max(base, WALL_TOP) : base); } // shoreline columns have bags too (frozen layout)
    else { water++; expect(hf.groundHeight(d)).toBe(WALL_TOP); }
  }
  expect(land).toBeGreaterThan(0); expect(water).toBeGreaterThan(0);
});
test('columnOnLand hides columns on the island and keeps shoreline and water ones', () => {
  const w = makeWall(at(38), 0), stub = (f) => ({ baseGroundHeight: f });
  expect(columnOnLand(stub(() => 0.5), w, 0, 0, 1, 0, 0.5)).toBe(true);
  expect(columnOnLand(stub(() => -1), w, 0, 0, 1, 0, 0.5)).toBe(false);
  // shoreline: centre on land but one end in water -> kept
  let n = 0; const shore = stub(() => (n++ === 0 ? 0.5 : -0.2));
  expect(columnOnLand(shore, w, 0, 0, 1, 0, 0.5)).toBe(false);
  // just above sea level is still shoreline
  expect(columnOnLand(stub(() => 0.02), w, 0, 0, 1, 0, 0.5)).toBe(false);
});

// ---- Round 2: the wall leaves its shape ----
/** Cells inside the wall (judged by their centre) and cells under its band. */
function wallCells(hf, w) {
  const inn = new Set(), band = new Set(), d = { x: 0, y: 0, z: 0 };
  for (let x = -4.2; x <= 4.2; x += 0.2) for (let y = -4.2; y <= 4.2; y += 0.2) {
    localToDir(w, x, y, d);
    const c = hf.cellAt(d);
    if (onBand(w, d.x, d.y, d.z)) band.add(c);
    if (inside(w, d.x, d.y, d.z)) inn.add(c);
  }
  return { inn, band };
}
test('picking up a wall whose inside was filled with sand turns the ring under it into sand too', () => {
  const hf = new Heightfield();
  const w = placed(hf);
  const { inn, band } = wallCells(hf, w);
  for (const c of inn) if (hf.seabed(c) < 0) hf.setHeight(c, 0.4); // the inside is filled
  const before = [...band].filter((c) => hf.height(c) < 0);
  expect(before.length).toBeGreaterThan(8);
  const raised = fillBand(hf, w);
  hf.setWall(null);
  expect(raised.length).toBeGreaterThan(8);
  const stillWet = before.filter((c) => hf.height(c) < 0);
  expect(stillWet.length).toBeLessThan(before.length * 0.35); // only band cells too far from the inside stay (outer part of straddling bands)
  for (const c of raised) {
    expect(hf.height(c)).toBeGreaterThanOrEqual(0); expect(hf.height(c)).toBeLessThanOrEqual(0.4 + 1e-6);
    expect(hf.isPlayerSand(c)).toBe(true); // counts as player sand
    expect([...hf.changedCells()]).toContain(c); // so it gets saved
  }
});
test('the ring is raised to the same land height and the terrain is told about it', () => {
  const hf = new Heightfield();
  const w = placed(hf);
  const { inn } = wallCells(hf, w);
  for (const c of inn) if (hf.seabed(c) < 0) hf.setHeight(c, 0.3);
  let told = [];
  hf.onChange((cells) => told.push(...cells));
  const raised = fillBand(hf, w);
  expect(told.length).toBe(raised.length);
  for (const c of raised) { expect(hf.height(c)).toBeCloseTo(0.3, 5); expect(distanceToOutline(w, { x: cellCentre(c).x * R, y: cellCentre(c).y * R, z: cellCentre(c).z * R })).toBeLessThan(1.2); } // a cell under the band
});
test('if the inside is still water the ring stays as it is', () => {
  const hf = new Heightfield();
  const w = placed(hf);
  const { band } = wallCells(hf, w);
  const heights = [...band].map((c) => hf.height(c));
  expect(fillBand(hf, w)).toEqual([]);
  expect([...band].map((c) => hf.height(c))).toEqual(heights);
  expect(fillBand(hf, null)).toEqual([]);
});
test('a half-filled wall only raises the ring where it borders filled ground', () => {
  const hf = new Heightfield();
  const w = placed(hf);
  const { inn } = wallCells(hf, w);
  const d = { x: 0, y: 0, z: 0 };
  let filled = 0;
  for (const c of inn) { // fill only the half toward +t1
    const q = hf.cellAt(localToDir(w, 0, 0, d)); void q;
    if (hf.seabed(c) < 0) { const cd = cellCentre(c); const x = (cd.x - w.c.x) * w.t1.x + (cd.y - w.c.y) * w.t1.y + (cd.z - w.c.z) * w.t1.z; if (x > 0.3 / R) { hf.setHeight(c, 0.4); filled++; } }
  }
  expect(filled).toBeGreaterThan(2);
  const raised = fillBand(hf, w);
  expect(raised.length).toBeGreaterThan(2);
  const { band } = wallCells(hf, w);
  const stillWet = [...band].filter((c) => hf.height(c) < 0);
  expect(stillWet.length).toBeGreaterThan(5); // the empty side keeps its water
});

test('a wall deeper than its limit is refused as deep; at the limit it is fine', () => {
  const base = { walkable: () => false, nearLand: () => true };
  const sea = (g) => ({ ...base, baseGroundHeight: () => g });
  const ok = checkPlacement(sea(-1.5), at(44), 0, WALL_RADIUS, 1.5);
  expect(ok.valid).toBe(true); expect(ok.deepest).toBeCloseTo(1.5, 2);
  const deep = checkPlacement(sea(-1.6), at(44), 0, WALL_RADIUS, 1.5);
  expect(deep).toMatchObject({ valid: false, reason: 'deep' }); expect(deep.deepest).toBeCloseTo(1.6, 2);
  expect(checkPlacement(sea(-1.6), at(44), 0, WALL_RADIUS, 3).valid).toBe(true);
});
test('without a maxDepth placement works as before', () => {
  const hf = { walkable: () => false, nearLand: () => true, baseGroundHeight: () => -40 };
  expect(checkPlacement(hf, at(44), 0).valid).toBe(true);
});
test('wall kind survives a save; missing or unknown kind loads as sandbag', () => {
  const w = makeWall(at(44), 0, { kind: 'metal' });
  expect(makeWall(at(44), 0).kind).toBe('sandbag');
  const s = wallToSave(w);
  expect(wallFromSave(s).kind).toBe('metal');
  const { kind, ...old } = s;
  expect(wallFromSave(old).kind).toBe('sandbag');
  expect(wallFromSave({ ...s, kind: 'lava' }).kind).toBe('sandbag');
  expect(WALL_KINDS).toEqual(['sandbag', 'stone', 'metal', 'giant']);
});
test('an old deep sandbag wall loads and keeps its radius and water', () => {
  const w = wallFromSave({ dir: [at(44).x, at(44).y, at(44).z], rot: 0, water: 120, cap: 120, floor: -2.5, radius: 3.2 });
  expect(w.kind).toBe('sandbag'); expect(w.radius).toBe(3.2); expect(w.water).toBe(120);
  expect(pickupBlock(w)).toBe('water');
  w.water = 0;
  expect(pickupBlock(w)).toBeNull();
});

// A fake heightfield with flat ground g everywhere (groundHeight is what lowestGround reads).
const flat = (g) => ({ groundHeight: () => g });
test('lowestGround is the lowest sample inside, ignoring the band', () => {
  const w = makeWall(at(44), 0, { floor: -0.5 });
  expect(lowestGround(flat(-0.3), w)).toBeCloseTo(-0.3, 6);
  // a pit only on the wall band (outside the interior) is not counted
  const hf = { groundHeight: (d) => (onBand(w, d.x * R, d.y * R, d.z * R) ? -9 : -0.2) };
  expect(lowestGround(hf, w)).toBeCloseTo(-0.2, 6);
});
test('settleDry empties a wall once the drawn surface is at the lowest ground (plus the margin)', () => {
  // the seabed inside is only -0.1 deep but floor was clamped to -0.5: the surface passes it long before the water runs out
  const hf = flat(-0.1), mk = (water) => makeWall(at(44), 0, { water, cap: 40, floor: -0.5 });
  const full = mk(40); expect(settleDry(hf, full)).toBe(false); expect(full.water).toBe(40);
  const a = mk(34); expect(visualLevel(a)).toBeCloseTo(-0.075, 6); // still above -0.1 + 0.02
  expect(settleDry(hf, a)).toBe(false); expect(a.water).toBe(34);
  const b = mk(33); expect(visualLevel(b)).toBeCloseTo(-0.0875, 6); // below -0.08: no water to be seen
  expect(settleDry(hf, b)).toBe(true); expect(b.water).toBe(0);
  expect(pickupBlock(b)).toBeNull();
  expect(settleDry(hf, b)).toBe(false); // already empty: nothing to do
});
test('settleDry also fires when sand raised the ground above the water; a deep pit keeps its water', () => {
  const w = makeWall(at(44), 0, { water: 10, cap: 40, floor: -1 }); // surface at -0.75
  expect(settleDry(flat(-0.74), w)).toBe(true);
  const d = makeWall(at(44), 0, { water: 10, cap: 40, floor: -1 });
  expect(settleDry(flat(-1), d)).toBe(false); expect(d.water).toBe(10);
  expect(settleDry(flat(-1), null)).toBe(false);
});

test('settleDry: a tiny puddle in the deepest spot does not keep the wall wet', () => {
  const w = makeWall({ x: 0, y: 1, z: 0 }, 0, { water: 40, floor: -1 });
  const pit = { groundHeight: (d) => (Math.abs(d.x) < 0.4 / 1000 && Math.abs(d.z) < 0.4 / 1000 ? -1 : -0.2) }; // one deep sample in the middle
  w.water = 10; // level -0.75: only the pit is under it
  expect(settleDry(pit, w)).toBe(true); expect(w.water).toBe(0);
  const w2 = makeWall({ x: 0, y: 1, z: 0 }, 0, { water: 40, floor: -1 });
  w2.water = 38; // level -0.05: the whole inside is still under water
  expect(settleDry(pit, w2)).toBe(false);
});
