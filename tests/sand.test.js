import { test, expect } from 'vitest';
import * as THREE from 'three';
import { tickPile, scoop, throwTarget, throwSand, newSandState, PILE_START } from '../src/game/sand.js';
import { Heightfield } from '../src/world/heightfield.js';
import { PILE_MAX, PILE_RATE, CARRY_MAX, PLANET_RADIUS as R, THROW_AMOUNT, THROW_RANGE, BEACH_HEIGHT } from '../src/config.js';

const atAngle = (a, h = 0) => new THREE.Vector3(0, Math.cos(a), Math.sin(a)).multiplyScalar(R + h);

test('pile grows and caps', () => {
  const s = newSandState();
  tickPile(s, 2); expect(s.pile).toBeCloseTo(Math.min(PILE_MAX, PILE_START + 2 * PILE_RATE));
  tickPile(s, PILE_MAX / PILE_RATE + 10); expect(s.pile).toBe(PILE_MAX);
});
test('scoop only near hourglass', () => {
  const far = { pile: 100, carried: 0 };
  scoop(far, atAngle(26 / R, 1)); expect(far.carried).toBe(0);
  const near = { pile: 100, carried: 0 };
  scoop(near, atAngle(2 / R, 1)); expect(near.carried).toBe(CARRY_MAX); expect(near.pile).toBe(100 - CARRY_MAX);
  const small = { pile: 2, carried: CARRY_MAX - 3 };
  scoop(small, atAngle(1 / R, 1)); expect(small.carried).toBe(CARRY_MAX - 1); expect(small.pile).toBe(0);
});
test('only the hourglass is a sand source', () => {
  const hf = new Heightfield();
  for (let k = 0; k < 6; k++) hf.addSand(atAngle(0.1).normalize(), 50, 3);
  const s = { pile: 100, carried: 0 };
  scoop(s, atAngle(0.1, 0.5)); // standing on player-made sand
  scoop(s, atAngle(30 / R, 1)); // island, away from the hourglass
  expect(s.carried).toBe(0);
});
test('throw into shallows raises land', () => {
  const hf = new Heightfield();
  const s = { pile: 0, carried: 20 };
  const d = atAngle(0.15).normalize();
  for (let k = 0; k < 20; k++) throwSand(s, d, hf);
  expect(hf.isLand(hf.cellAt(d))).toBe(true);
  expect(s.carried).toBeLessThan(20);
});
test('throw onto capped land keeps sand in hand', () => {
  const hf = new Heightfield();
  const d = atAngle(0.15).normalize();
  hf.addSand(d, 1e6, 6);
  const s = { pile: 0, carried: 20 };
  const { used } = throwSand(s, d, hf);
  expect(used).toBe(0); expect(s.carried).toBe(20);
});
test('throw with empty hands does nothing', () => {
  const hf = new Heightfield();
  const s = { pile: 0, carried: 0 };
  expect(throwSand(s, atAngle(0.15).normalize(), hf).used).toBe(0);
});
test('throw uses at most THROW_AMOUNT', () => {
  const hf = new Heightfield();
  const s = { pile: 0, carried: CARRY_MAX };
  const { used } = throwSand(s, atAngle(0.3).normalize(), hf);
  expect(used).toBeCloseTo(THROW_AMOUNT, 3); expect(s.carried).toBeCloseTo(CARRY_MAX - THROW_AMOUNT, 3);
});
test('throwTarget hits the sea ahead when looking down', () => {
  const hf = new Heightfield();
  const a = 0.06, eye = atAngle(a, 0.3 + 1.7);
  const fwd = new THREE.Vector3(0, -Math.sin(a), Math.cos(a));
  const up = eye.clone().normalize();
  const view = fwd.clone().multiplyScalar(Math.cos(0.3)).addScaledVector(up, -Math.sin(0.3));
  const t = throwTarget(eye, view, hf);
  const dist = eye.clone().normalize().angleTo(t) * R;
  expect(dist).toBeGreaterThan(2); expect(dist).toBeLessThanOrEqual(THROW_RANGE);
});
test('throwTarget looking at the sky lands at max range', () => {
  const hf = new Heightfield();
  const a = 0.06, eye = atAngle(a, 2);
  const up = eye.clone().normalize();
  const fwd = new THREE.Vector3(0, -Math.sin(a), Math.cos(a));
  const view = fwd.clone().addScaledVector(up, 1).normalize();
  const t = throwTarget(eye, view, hf);
  expect(up.angleTo(t) * R).toBeGreaterThan(THROW_RANGE * 0.5);
  expect(up.angleTo(t) * R).toBeLessThanOrEqual(THROW_RANGE + 0.01);
  expect(BEACH_HEIGHT).toBeGreaterThan(0);
});
test('tiny float leftovers in the hand snap to zero', () => {
  // Reviewer's case: open-sea throws until the hand is empty.
  for (let k = 32; k < 60; k++) {
    const hf = new Heightfield();
    const s = { pile: 0, carried: CARRY_MAX };
    const d = atAngle(0.1 + k * 0.013).normalize();
    for (let t = 0; t < 4; t++) throwSand(s, d, hf);
    expect(s.carried === 0 || s.carried >= 1e-4).toBe(true);
  }
});
test('a throw never uses more than was thrown, even at a cube corner', () => {
  const hf = new Heightfield();
  const c = new THREE.Vector3(-1, -1, 1).normalize();
  const s = { pile: 0, carried: THROW_AMOUNT };
  const { used } = throwSand(s, c, hf);
  expect(used).toBeLessThanOrEqual(THROW_AMOUNT);
  expect(s.carried).toBeGreaterThanOrEqual(0);
});

test('the start is slow: the pile starts empty, gives 2 sand in 15 s, and you carry 2', () => {
  const s = newSandState();
  expect(s.pile).toBe(0);
  tickPile(s, 15); expect(s.pile).toBeCloseTo(2, 5);
  expect(CARRY_MAX).toBe(2);
});

// ---- where sand can build: open rings, any depth ----
import { canBuildAt, buildBlockAt } from '../src/game/sand.js';
import { LAIR_DIR, dirFromPole } from '../src/world/landmarks.js';
import { makeWall, drain, localToDir, level } from '../src/game/wall.js';
import { cellsInDisc } from '../src/world/heightfield.js';
const dirAt = (m) => new THREE.Vector3(0, Math.cos(m / R), Math.sin(m / R));
test('every open-sea and land spot in an open ring takes sand, however deep (the pour dead spot, designer 2026-12-26)', () => {
  const hf = new Heightfield();
  // the bumpy floor 250-360 m out straddles the old 1.5 m limit, and everything further was refused
  for (let m = 10; m <= 500; m += 1.7) for (const phi of [0, 1, 2.6, 4.4]) expect(buildBlockAt(hf, dirFromPole(m, phi))).toBeNull();
  for (const c of cellsInDisc(dirAt(80), 6).keys()) hf.setHeight(c, -5);
  expect(canBuildAt(hf, dirAt(80))).toBe(true);
});
test('a ring that is not open yet refuses sand; the lair atoll never does, its pit does', () => {
  const hf = new Heightfield(); hf.openRings = 1;
  expect(buildBlockAt(hf, dirAt(100))).toBeNull();
  expect(buildBlockAt(hf, dirAt(200))).toBe('ring');
  expect(buildBlockAt(hf, LAIR_DIR.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), 30 / R))).toBeNull();
  expect(buildBlockAt(hf, LAIR_DIR)).toBe('pit');
});
test('no sand in or on a wall that still has water in it; a drained wall can be built in anywhere', () => {
  const hf = new Heightfield();
  for (const c of cellsInDisc(dirAt(80), 8).keys()) hf.setHeight(c, -3);
  const w = makeWall(dirAt(80), 0, { water: 10, cap: 10, floor: -3 });
  hf.setWall(w);
  const mid = localToDir(w, 0, 0), outside = localToDir(w, 7, 0);
  expect(canBuildAt(hf, mid, w)).toBe(false); // full of water, 3 m
  expect(canBuildAt(hf, mid, null)).toBe(true); // (without the wall the sea takes sand however deep)
  drain(w, 5); expect(level(w)).toBeCloseTo(-1.5, 5);
  expect(buildBlockAt(hf, mid, w)).toBe('wall'); // 1.5 m of water left on a 3 m floor
  drain(w, 4.9); expect(canBuildAt(hf, mid, w)).toBe(false); // a little water left: still no
  expect(canBuildAt(hf, localToDir(w, w.apothem, 0.1), w)).toBe(false); // nor on the wall top
  drain(w, 10); expect(canBuildAt(hf, mid, w)).toBe(true); // dry
  expect(canBuildAt(hf, outside, w)).toBe(true); // the open sea beside it takes sand
});
test('a throw just outside a wet wall whose spread would reach over it is refused', () => {
  const hf = new Heightfield();
  for (const c of cellsInDisc(dirAt(80), 12).keys()) hf.setHeight(c, -0.5); // shallow all round
  const w = makeWall(dirAt(80), 0, { water: 10, cap: 10, floor: -0.5 });
  hf.setWall(w);
  const near = localToDir(w, w.apothem + 1.2, 0), far = localToDir(w, w.apothem + 5, 0);
  expect(canBuildAt(hf, near, w, 1.5)).toBe(false);
  expect(canBuildAt(hf, far, w, 1.5)).toBe(true);
  drain(w, 10); expect(canBuildAt(hf, near, w, 1.5)).toBe(true);
});
test('the top of a drained wall takes sand like the sea under it', () => {
  const hf = new Heightfield();
  for (const c of cellsInDisc(dirAt(80), 8).keys()) hf.setHeight(c, -3);
  const w = makeWall(dirAt(80), 0, { water: 0, cap: 10, floor: -3 });
  hf.setWall(w);
  const band = localToDir(w, w.apothem, 0.1);
  expect(hf.groundHeight(band)).toBeGreaterThan(0);
  expect(canBuildAt(hf, band, w)).toBe(true);
});

// ---- throwing into a drained wall: the sand stays inside the octagon ----
import { makeWall, insideCells, localToDir, inside, onBand } from '../src/game/wall.js';
import { wallThrow } from '../src/game/sand.js';
import { cellToDir } from '../src/world/cubeSphere.js';

test('addSandCells fills the lowest cells first, touches nothing else, and reports what it used', () => {
  const hf = new Heightfield();
  const d = atAngle(0.4).normalize();
  const cells = [hf.cellAt(d)];
  for (const [dx, dy] of [[0.0008, 0], [0, 0.0008], [0.0008, 0.0008]]) cells.push(hf.cellAt(d.clone().add(new THREE.Vector3(dx, 0, dy)).normalize()));
  const uniq = [...new Set(cells)];
  uniq.forEach((c, i) => hf.setHeight(c, -1 + i * 0.1));
  const other = hf.cellAt(atAngle(0.5).normalize());
  const otherBefore = hf.height(other);
  const lowest = uniq[0], highest = uniq[uniq.length - 1];
  const hiBefore = hf.height(highest);
  const used = hf.addSandCells(uniq, 0.05);
  expect(used).toBeCloseTo(0.05, 5);
  expect(hf.height(lowest)).toBeCloseTo(-0.95, 3);
  expect(hf.height(highest)).toBe(hiBefore);
  expect(hf.height(other)).toBe(otherBefore);
  // lots of sand: everything levels out, nothing passes BEACH_HEIGHT, the excess is not used
  const used2 = hf.addSandCells(uniq, 1000);
  for (const c of uniq) expect(hf.height(c)).toBeCloseTo(BEACH_HEIGHT, 5);
  expect(used2).toBeLessThan(1000);
  expect(hf.addSandCells(uniq, 1)).toBe(0);
});
test('addSandCells raises the lowest cells to a common level', () => {
  const hf = new Heightfield();
  const d = atAngle(0.4).normalize();
  const a = hf.cellAt(d), b = hf.cellAt(atAngle(0.4 + 0.002).normalize());
  expect(a).not.toBe(b);
  hf.setHeight(a, -0.5); hf.setHeight(b, -0.2);
  hf.addSandCells([a, b], 0.4); // 0.3 evens them at -0.2, the other 0.1 is shared
  expect(hf.height(a)).toBeCloseTo(-0.15, 4); expect(hf.height(b)).toBeCloseTo(-0.15, 4);
});
test('addSandCells ignores natural land', () => {
  const hf = new Heightfield();
  const land = hf.cellAt(atAngle(0.0001).normalize()); // under the hourglass: natural land
  expect(hf.addSandCells([land], 5)).toBe(0);
});
test('a throw at the wall top of a drained wall puts sand only inside', () => {
  const hf = new Heightfield();
  const dir = atAngle(0.35).normalize();
  const wall = makeWall({ x: dir.x, y: dir.y, z: dir.z }, 0.3, { floor: -1, water: 0, cap: 10 });
  const cells = insideCells(hf, wall);
  for (const c of cells) hf.setHeight(c, -1);
  hf.setWall(wall);
  const snapshot = Float32Array.from(hf.heights);
  // aim at the wall band
  const bd = localToDir(wall, wall.apothem, 0);
  const band = new THREE.Vector3(bd.x, bd.y, bd.z);
  expect(onBand(wall, band.x, band.y, band.z)).toBe(true);
  expect(wallThrow(hf, band, wall)).toBe(true);
  const s = { pile: 0, carried: 5 };
  const { used } = throwSand(s, band, hf, 3, 1, wall);
  expect(used).toBeCloseTo(3, 4);
  expect(s.carried).toBeCloseTo(2, 4);
  const inSet = new Set(cells);
  let gained = 0;
  for (let i = 0; i < hf.heights.length; i++) {
    if (hf.heights[i] !== snapshot[i]) { expect(inSet.has(i)).toBe(true); gained += hf.heights[i] - snapshot[i]; }
  }
  expect(gained).toBeCloseTo(3, 3);
  // with water left in the wall it is a normal throw, not a fill
  wall.water = 2;
  expect(wallThrow(hf, band, wall)).toBe(false);
});

test('with the sand sack, scoop and throw work on the sack pool and leave the tool pool alone', () => {
  const s = { pile: 100, carried: 3, sack: 0 };
  scoop(s, atAngle(2 / R, 1), 20, 'sack');
  expect(s.sack).toBe(20); expect(s.carried).toBe(3); expect(s.pile).toBe(80);
  scoop(s, atAngle(2 / R, 1), 20, 'sack'); expect(s.sack).toBe(20); // full: takes no more
});
test('throwTarget moves smoothly as the eye walks (no 0.25 m hops from the ray march)', () => {
  const hf = new Heightfield();
  const view = (a, e) => { const eye = atAngle(a, 1.7); const up = eye.clone().normalize(); const fwd = new THREE.Vector3(0, -Math.sin(a), Math.cos(a)); return [eye, fwd.multiplyScalar(Math.cos(e)).addScaledVector(up, -Math.sin(e))]; };
  let prev = null, maxJump = 0;
  for (let i = 0; i < 100; i++) {
    const [eye, v] = view(0.06 + i * 0.0001, 0.5), t = throwTarget(eye, v, hf);
    if (prev) maxJump = Math.max(maxJump, prev.angleTo(t) * R - 0.1); // the eye itself moves 0.1 m per step
    prev = t;
  }
  expect(Math.abs(maxJump)).toBeLessThan(0.05);
});

import { putBack } from '../src/game/sand.js';
test('putBack: moves the held sand onto the pile near the hourglass, from the pool you name', () => {
  const s = newSandState(); s.pile = 5; s.carried = 2; s.sack = 7;
  expect(putBack(s, atAngle(0.001), 'sack')).toBe(7); expect(s.pile).toBe(12); expect(s.sack).toBe(0); expect(s.carried).toBe(2);
  expect(putBack(s, atAngle(0.001))).toBe(2); expect(s.pile).toBe(14); expect(s.carried).toBe(0);
  expect(putBack(s, atAngle(0.001))).toBe(0); // nothing held
});
test('putBack: out of reach nothing happens; at the cap it all still goes back (the pile just stops growing)', () => {
  const s = newSandState(); s.pile = 5; s.carried = 3;
  expect(putBack(s, atAngle(0.5))).toBe(0); expect(s.pile).toBe(5); expect(s.carried).toBe(3);
  s.pile = PILE_MAX - 1; s.carried = 3;
  expect(putBack(s, atAngle(0.001))).toBe(3); expect(s.pile).toBe(PILE_MAX + 2); expect(s.carried).toBe(0);
  tickPile(s, 10); expect(s.pile).toBe(PILE_MAX + 2); // over the cap: no growth, nothing lost
});

test('the pile cap can be raised (the machine bed): growth up to max, none above the default cap', () => {
  const a = { pile: 500 }; tickPile(a, 10, 1, 2400); expect(a.pile).toBe(510);
  const b = { pile: 2395 }; tickPile(b, 10, 1, 2400); expect(b.pile).toBe(2400);
  const c = { pile: 300 }; tickPile(c, 10, 1); expect(c.pile).toBe(300);
});
