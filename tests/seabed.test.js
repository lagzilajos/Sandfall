import { test, expect } from 'vitest';
import { seabedHeight, ringOf, angleFromPole } from '../src/world/seabed.js';
import { ISLAND_ANGLE } from '../src/config.js';

const atAngle = (a, phi = 0.3) => ({ x: Math.sin(a) * Math.cos(phi), y: Math.cos(a), z: Math.sin(a) * Math.sin(phi) });

test('pole is island land, ring angles map to rings', () => {
  expect(seabedHeight({ x: 0, y: 1, z: 0 })).toBeGreaterThanOrEqual(0.3);
  expect(ringOf(0.5)).toBe(0); expect(ringOf(1.0)).toBe(1); expect(ringOf(2.0)).toBe(2); expect(ringOf(3.0)).toBe(3);
});
test('angleFromPole', () => {
  expect(angleFromPole({ x: 0, y: 1, z: 0 })).toBeCloseTo(0);
  expect(angleFromPole({ x: 0, y: 0, z: 3 })).toBeCloseTo(Math.PI / 2);
});
test('island stays above 0.3 everywhere inside ISLAND_ANGLE*0.9', () => {
  for (let k = 0; k < 50; k++) expect(seabedHeight(atAngle(ISLAND_ANGLE * 0.9 * (k / 50), k))).toBeGreaterThanOrEqual(0.3);
});
test('ocean is never above -0.3 and gets deeper further out', () => {
  const avg = (a) => { let s = 0; for (let k = 0; k < 40; k++) { const h = seabedHeight(atAngle(a, k * 0.157)); expect(h).toBeLessThanOrEqual(-0.3); s += h; } return s / 40; };
  const r = [0.3, 1.2, 2.0, 3.0].map(avg);
  for (let i = 1; i < r.length; i++) expect(r[i]).toBeLessThan(r[i - 1]);
});
test('island peak is at most 0.6 m', () => { expect(seabedHeight({ x: 0, y: 1, z: 0 })).toBeLessThanOrEqual(0.6 + 1e-9); });

// ---- the lair atoll on the far side (step 7) ----
import { LAIR_CENTRE, atollHeight } from '../src/world/seabed.js';
import { LAIR_DIR, lairPoint } from '../src/world/landmarks.js';
import { LAIR, PLANET_RADIUS } from '../src/config.js';
import { Heightfield } from '../src/world/heightfield.js';
import { generateCell, createField } from '../src/game/treasure.js';

test('LAIR_DIR is the same point as the seabed\'s atoll centre, 2.95 rad from the pole', () => {
  expect(LAIR_DIR.x).toBeCloseTo(LAIR_CENTRE.x, 9); expect(LAIR_DIR.y).toBeCloseTo(LAIR_CENTRE.y, 9); expect(LAIR_DIR.z).toBeCloseTo(LAIR_CENTRE.z, 9);
  expect(angleFromPole(LAIR_DIR)).toBeCloseTo(LAIR.angle, 9);
  expect(lairPoint(30, 1.2).angleTo(LAIR_DIR) * PLANET_RADIUS).toBeCloseTo(30, 1);
});
test('the atoll: natural land at 30 m from its centre all round, the pit deep in the middle, the open sea between deep', () => {
  for (let k = 0; k < 24; k++) {
    const b = (k / 24) * Math.PI * 2;
    const ring = seabedHeight(lairPoint(30, b));
    expect(ring).toBeGreaterThanOrEqual(0.3); expect(ring).toBeLessThanOrEqual(0.45); // beach, never grass
    for (const m of [19, 25, 40, 44]) expect(seabedHeight(lairPoint(m, b))).toBeGreaterThanOrEqual(0.3);
    expect(seabedHeight(lairPoint(5, b))).toBeLessThan(-35); // the pit
    expect(seabedHeight(lairPoint(12, b))).toBeLessThan(-4);
    expect(seabedHeight(lairPoint(60, b))).toBeLessThan(-0.5); // past the wading strip it drops away
    expect(seabedHeight(lairPoint(120, b))).toBeLessThan(-30); // open sea beyond
  }
  expect(seabedHeight(LAIR_DIR)).toBe(-40);
  expect(atollHeight(200, -36)).toBe(-36);
});
test('the true antipode is unchanged (the atoll is 190 m away from it)', () => {
  const anti = { x: 0, y: -1, z: 0 };
  expect(Math.acos(-LAIR_DIR.y) * PLANET_RADIUS).toBeGreaterThan(150);
  const h = seabedHeight(anti);
  expect(h).toBeLessThan(-38); expect(h).toBeGreaterThan(-41);
});
test('the atoll reads as natural land: not player sand, no capacity for sand, no treasure on it, not counted by the planet meter', () => {
  const hf = new Heightfield();
  const d = lairPoint(30, 2), c = hf.cellAt(d);
  expect(hf.seabed(c)).toBeGreaterThan(0); expect(hf.isPlayerSand(c)).toBe(false); expect(hf.capacity(c)).toBe(0);
  expect(hf.groundHeight(d)).toBeGreaterThan(0.25); expect(hf.standable(d)).toBe(true);
  expect(hf.changedCells().next().done).toBe(true); // nothing changed: the meter (which counts changed player-sand cells) sees nothing there
  const f = createField(); f.update(d.clone().multiplyScalar(PLANET_RADIUS)); for (let i = 0; i < 200; i++) f.update(d.clone().multiplyScalar(PLANET_RADIUS));
  expect(f.list.length).toBeGreaterThan(0); // (finds on the sea round it)
  for (const t of f.list) { const dir = { x: t.dir[0], y: t.dir[1], z: t.dir[2] }; expect(seabedHeight(dir)).toBeLessThan(0); }
});

// ---- the ferry's hidden rock islet (designer 2026-12-20) ----
import { ISLET_CENTRE, isletHeight } from '../src/world/seabed.js';
import { ISLET_DIR, isletPoint, dirFromPole } from '../src/world/landmarks.js';
import { FERRY } from '../src/config.js';
import { SPOTS } from '../src/game/stations.js';

test('the islet: its centre is FERRY.islet.dist from the pole toward compass 3.0, the same point as the seabed\'s', () => {
  expect(ISLET_DIR.x).toBeCloseTo(ISLET_CENTRE.x, 9); expect(ISLET_DIR.y).toBeCloseTo(ISLET_CENTRE.y, 9); expect(ISLET_DIR.z).toBeCloseTo(ISLET_CENTRE.z, 9);
  expect(angleFromPole(ISLET_DIR) * PLANET_RADIUS).toBeCloseTo(450, 3);
  expect(isletPoint(12, 1.2).angleTo(ISLET_DIR) * PLANET_RADIUS).toBeCloseTo(12, 1);
  expect(FERRY.islet).toMatchObject({ dist: 450, phi: 3.0, r: 9 });
});
test('the islet is land at its centre and out to its radius, sea 20 m out, open sea beyond; the home beach is unchanged where the old dock stood', () => {
  for (let k = 0; k < 24; k++) {
    const b = (k / 24) * Math.PI * 2;
    expect(seabedHeight(ISLET_DIR)).toBeGreaterThanOrEqual(0.3);
    for (const m of [3, 6, FERRY.islet.r]) { const h = seabedHeight(isletPoint(m, b)); expect(h).toBeGreaterThanOrEqual(0.3); expect(h).toBeLessThanOrEqual(0.45); } // low land, never grass
    expect(seabedHeight(isletPoint(20, b))).toBeLessThan(-0.3);
    expect(seabedHeight(isletPoint(60, b))).toBeLessThan(-1); // the sea floor again (ring 0 is shallow: land and walls can reach it)
    expect(seabedHeight(isletPoint(60, b))).toBeGreaterThan(-5);
  }
  expect(isletHeight(200, -3)).toBe(-3);
  // the old home dock: compass 5.2, deck 38.6..54 m from the pole: the beach there is as before (land at the pad, sea at the end)
  expect(seabedHeight(dirFromPole(32, 5.2))).toBeGreaterThan(0.3);
  expect(seabedHeight(dirFromPole(54, 5.2))).toBeLessThan(0);
});
test('the islet is clear of the water stations and counts as natural land (not player sand, no capacity, no treasure)', () => {
  for (const s of SPOTS) expect(s.dir.angleTo(ISLET_DIR) * PLANET_RADIUS).toBeGreaterThan(60);
  const hf = new Heightfield(), d = isletPoint(5, 1), c = hf.cellAt(d);
  expect(hf.seabed(c)).toBeGreaterThan(0); expect(hf.isPlayerSand(c)).toBe(false); expect(hf.capacity(c)).toBe(0);
  expect(hf.groundHeight(d)).toBeGreaterThan(0.25); expect(hf.standable(d)).toBe(true);
  expect(hf.changedCells().next().done).toBe(true);
  const f = createField(); for (let i = 0; i < 200; i++) f.update(d.clone().multiplyScalar(PLANET_RADIUS));
  for (const t of f.list) { const dir = { x: t.dir[0], y: t.dir[1], z: t.dir[2] }; expect(seabedHeight(dir)).toBeLessThan(0); }
});
