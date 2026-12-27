import { test, expect } from 'vitest';
import { pbkdf2Sync } from 'node:crypto';
import { verifyLogin, sameBytes, loginDelay, createUnlock, ADMIN_VERIFIER } from '../src/game/adminAuth.js';
import { classifyCell, classifyPoint, cellsAround } from '../src/game/admin.js';
import { Heightfield, CELL_SIZE } from '../src/world/heightfield.js';
import { cellToDir } from '../src/world/cubeSphere.js';
import { PLANET_RADIUS as R } from '../src/config.js';

const at = (a, phi = 0) => ({ x: Math.sin(a) * Math.sin(phi), y: Math.cos(a), z: Math.sin(a) * Math.cos(phi) });
const ang = (a, b) => { const la = Math.hypot(a.x, a.y, a.z), lb = Math.hypot(b.x, b.y, b.z); return Math.acos(Math.min(1, (a.x * b.x + a.y * b.y + a.z * b.z) / (la * lb))); };

test('classifyCell: island walk, open sea water, sunken-in-land cell walk', () => {
  const h = new Heightfield();
  expect(classifyCell(h, h.cellAt(at(0)))).toBe('walk');
  expect(classifyCell(h, h.cellAt(at(0.5)))).toBe('water');
  h.addSand(at(0.1), 1e5, 8);
  const c = h.cellAt(at(0.1));
  h.setHeight(c, -0.05);
  expect(classifyCell(h, c)).toBe('walk');
});
test('classifyCell: a cell just under water at the shore is almost', () => {
  const h = new Heightfield();
  const c = h.cellAt(at(0.3));
  h.setHeight(c, -0.1); // lone cell in the sea: surface stays under water
  expect(classifyCell(h, c)).toBe('almost');
});
test('cellsAround returns unique cells within the radius', () => {
  const d = at(0.2, 1), cells = cellsAround(d, 10);
  expect(new Set(cells).size).toBe(cells.length);
  expect(cells.length).toBeGreaterThan(20);
  for (const c of cells) expect(ang(cellToDir(c), d) * R).toBeLessThanOrEqual(10 + CELL_SIZE * 1.5);
});
test('classifyCell covers every cell around a seam and the pole', () => {
  const h = new Heightfield();
  for (const d of [{ x: Math.SQRT1_2, y: 0, z: Math.SQRT1_2 }, at(0), { x: 1, y: 1, z: 1 }]) {
    for (const c of cellsAround(d, 8)) expect(['walk', 'almost', 'water']).toContain(classifyCell(h, c));
  }
});

test('classifyPoint: shallow water right next to land is wade', () => {
  const h = new Heightfield();
  // walk out from the island along phi = 0 until the surface is just under water
  let a = 0.03; while (h.groundHeight(at(a)) >= 0) a += 0.05 / R;
  a += 0.2 / R;
  expect(classifyPoint(h, at(a))).toBe('wade');
  expect(classifyPoint(h, at(0.5))).toBe('water');
});

// a throwaway verifier from a dummy password (never the real one)
const salt = '00112233445566778899aabbccddeeff';
const dummy = { salt, iterations: 1000, hash: pbkdf2Sync('tester:not-the-password', Buffer.from(salt, 'hex'), 1000, 32, 'sha256').toString('hex') };

test('verifyLogin: only the right username and password pass', async () => {
  expect(await verifyLogin('tester', 'not-the-password', dummy)).toBe(true);
  expect(await verifyLogin('tester', 'not-the-passwore', dummy)).toBe(false);
  expect(await verifyLogin('Tester', 'not-the-password', dummy)).toBe(false);
  expect(await verifyLogin('', '', dummy)).toBe(false);
});
test('the stored verifier is a salted 32-byte PBKDF2 hash', () => {
  expect(ADMIN_VERIFIER.salt).toMatch(/^[0-9a-f]{32}$/);
  expect(ADMIN_VERIFIER.hash).toMatch(/^[0-9a-f]{64}$/);
  expect(ADMIN_VERIFIER.iterations).toBe(210000);
});
test('sameBytes: equal only with equal length and content', () => {
  expect(sameBytes(Uint8Array.of(1, 2), Uint8Array.of(1, 2))).toBe(true);
  expect(sameBytes(Uint8Array.of(1, 2), Uint8Array.of(1, 3))).toBe(false);
  expect(sameBytes(Uint8Array.of(1), Uint8Array.of(1, 0))).toBe(false);
});
test('loginDelay: nothing for two tries, then doubling up to 30 s', () => {
  expect([1, 2, 3, 4, 5, 8, 20].map(loginDelay)).toEqual([0, 0, 1000, 2000, 4000, 30000, 30000]);
});
test('createUnlock: remembered in the given storage, cleared by logging out, works without storage', () => {
  const m = new Map(), store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  const a = createUnlock(() => store);
  expect(a.on).toBe(false);
  a.set(true);
  expect(createUnlock(() => store).on).toBe(true);
  a.set(false);
  expect(createUnlock(() => store).on).toBe(false);
  const b = createUnlock(() => { throw new Error('blocked'); });
  b.set(true);
  expect(b.on).toBe(true);
});
