// Designer change 2026-12-18: the sand vacuum (a second hose on the truck's right side: hold click at the hourglass pile) and pouring the truck's water with the water hose into the evaporator and the fuel cauldron.
import { test, expect } from 'vitest';
import * as THREE from 'three';
import { MACHINE } from '../src/config.js';
import { newUpgrades, machineStats } from '../src/game/upgrades.js';
import { newMachine, suckSand, unloadWater, pourIntoCauldron, suckTarget } from '../src/game/machine.js';
import { newEvaporator } from '../src/game/evaporator.js';
import { newCauldron, cauldronStats } from '../src/game/cauldron.js';
import { newHose, takeBlock, hangOk, vacuumLength, activeLength, aimDist, pourHint } from '../src/game/hose.js';

const up = (lv = {}) => { const u = newUpgrades(); Object.assign(u.levels, { machine: 1, ...lv }); return u; };
const msOf = (lv) => machineStats(up(lv));
const mk = (o = {}) => Object.assign(newMachine(), { fuel: 10 }, o);

test('the vacuum hose is 10 m long and needs only the machine (no water tank)', () => {
  expect(MACHINE.vacuumLen).toBe(10);
  expect(vacuumLength(msOf({}))).toBe(10); expect(vacuumLength(msOf({ mwater: 2 }))).toBe(10); expect(vacuumLength(machineStats(newUpgrades()))).toBe(0); expect(vacuumLength(null)).toBe(0);
  const h = newHose(); expect(h.kind).toBe('water');
  h.kind = 'vacuum'; expect(activeLength(h, msOf({}))).toBe(10);
  h.kind = 'water'; expect(activeLength(h, msOf({}))).toBe(0); expect(activeLength(h, msOf({ mwater: 1 }))).toBe(10);
});

test('taking the vacuum: no tank needed, within the hose range of its reel; you cannot hold both hoses', () => {
  const ms = msOf({}), h = newHose();
  expect(takeBlock(h, ms, true, 1.2, 'vacuum')).toBe(null); expect(takeBlock(h, ms, true, 1.2, 'water')).toBe('notank');
  expect(takeBlock(h, ms, true, 2.5, 'vacuum')).toBe('far');
  expect(takeBlock(h, machineStats(newUpgrades()), true, 1, 'vacuum')).toBe('covered'); expect(takeBlock(h, ms, false, 1, 'vacuum')).toBe('covered');
  h.out = true; h.kind = 'water';
  expect(takeBlock(h, msOf({ mwater: 1 }), true, 1, 'vacuum')).toBe('out'); expect(takeBlock(h, msOf({ mwater: 1 }), true, 1, 'water')).toBe('out');
  h.kind = 'vacuum'; expect(takeBlock(h, msOf({ mwater: 1 }), true, 1, 'water')).toBe('out'); expect(hangOk(h, 1.2)).toBe(true); expect(hangOk(h, 2.4)).toBe(false);
});

test('the cab\'s hold-E: only fuel', () => {
  expect(suckTarget(Infinity, 3)).toBe('fuel'); expect(suckTarget(2, Infinity)).toBe(null); expect(suckTarget(2, Infinity, true, true)).toBe(null);
});

test('aiming: the view ray must pass near the point, ahead of the eye; distance along the view comes back', () => {
  const eye = new THREE.Vector3(0, 0, 0), view = new THREE.Vector3(0, 0, -1);
  expect(aimDist(eye, view, new THREE.Vector3(0, 0, -2.5), 0.9)).toBeCloseTo(2.5);
  expect(aimDist(eye, view, new THREE.Vector3(0.5, 0.3, -2.5), 0.9)).toBeCloseTo(2.5);
  expect(aimDist(eye, view, new THREE.Vector3(2, 0, -2.5), 0.9)).toBe(-1); // looking beside it
  expect(aimDist(eye, view, new THREE.Vector3(0, 0, 2.5), 0.9)).toBe(-1); // behind you
});

test('the vacuum sucks the pile into the bed at the suction ladder\'s rate and burns fuel; refusals: no fuel, bed full, pile empty', () => {
  const ms = msOf({}), m = mk(), sand = { pile: 100 };
  const r = suckSand(m, sand, 1, ms);
  expect(r.ok).toBe(true); expect(r.taken).toBeCloseTo(ms.suckRate); expect(m.bed).toBeCloseTo(ms.suckRate); expect(sand.pile).toBeCloseTo(100 - ms.suckRate); expect(m.fuel).toBeCloseTo(10 - MACHINE.burn);
  expect(msOf({ msuck: 2 }).suckRate).toBeGreaterThan(ms.suckRate); // (the Suction ladder speeds it up)
  expect(suckSand(mk({ fuel: 0 }), { pile: 50 }, 1, ms)).toMatchObject({ ok: false, reason: 'nofuel' });
  expect(suckSand(mk({ bed: ms.bedMax }), { pile: 50 }, 1, ms)).toMatchObject({ ok: false, reason: 'full' });
  expect(suckSand(mk(), { pile: 0 }, 1, ms)).toMatchObject({ ok: false, reason: 'empty' });
  const m2 = mk({ bed: ms.bedMax - 2 }), s2 = { pile: 50 }; expect(suckSand(m2, s2, 5, ms).taken).toBeCloseTo(2); expect(m2.bed).toBeCloseTo(ms.bedMax); expect(s2.pile).toBeCloseTo(48);
  const s3 = { pile: 3 }; expect(suckSand(mk(), s3, 5, ms).taken).toBeCloseTo(3); expect(s3.pile).toBe(0);
});

test('hint lines for the refusals', () => {
  expect(pourHint('nofuel', 'sand')).toBe('No fuel'); expect(pourHint('full', 'sand')).toBe('Bed full'); expect(pourHint('empty', 'sand')).toBe('Pile empty'); expect(pourHint('far', 'sand')).toBe('Too far');
  expect(pourHint('full', 'evap')).toBe('Evaporator full'); expect(pourHint('full', 'cauldron')).toBe('Cauldron full'); expect(pourHint('empty', 'evap')).toBe('Water tank empty'); expect(pourHint('empty', 'cauldron')).toBe('Water tank empty');
});

test('the water hose pours the tank into the evaporator at the unload rate (no fuel); refuses when the tank is empty or the evaporator full', () => {
  const ms = msOf({ mwater: 2 }), m = mk({ water: 100 }), e = newEvaporator();
  const r = unloadWater(m, e, 1, ms);
  expect(r.ok).toBe(true); expect(r.taken).toBeCloseTo(MACHINE.unloadRate); expect(m.water).toBeCloseTo(100 - MACHINE.unloadRate); expect(m.fuel).toBe(10);
  expect(unloadWater(mk({ water: 0 }), newEvaporator(), 1, ms)).toMatchObject({ ok: false, reason: 'empty' });
  const full = newEvaporator(); full.tank = 1e9; const m2 = mk({ water: 30 });
  expect(unloadWater(m2, full, 1, ms)).toMatchObject({ ok: false, reason: 'full' }); expect(m2.water).toBe(30);
});

test('the water hose pours into the cauldron\'s seawater at the unload rate, never past the recipe, never into a pot holding fuel; burns nothing', () => {
  const ms = msOf({ mwater: 3 }), cs = cauldronStats(), c = newCauldron(), m = mk({ water: 100 });
  const want = cs.recipe.sea;
  const r = pourIntoCauldron(m, c, 0.1, ms, cs);
  expect(r.ok).toBe(true); const t1 = r.taken; expect(t1).toBeCloseTo(Math.min(want, MACHINE.unloadRate * 0.1)); expect(c.sea).toBeCloseTo(t1); expect(m.water).toBeCloseTo(100 - t1); expect(m.fuel).toBe(10);
  const t2 = pourIntoCauldron(m, c, 100, ms, cs).taken; // a long pour stops at the recipe (the result object is reused: read it at once)
  expect(c.sea).toBeCloseTo(want); expect(t1 + t2).toBeCloseTo(want); expect(m.water).toBeCloseTo(100 - want);
  expect(pourIntoCauldron(m, c, 1, ms, cs)).toMatchObject({ ok: false, reason: 'full' }); // the recipe's water is in
  expect(pourIntoCauldron(mk({ water: 0 }), newCauldron(), 1, ms, cs)).toMatchObject({ ok: false, reason: 'empty' });
  const busy = newCauldron(); busy.fuel = 5; const m3 = mk({ water: 50 });
  expect(pourIntoCauldron(m3, busy, 1, ms, cs)).toMatchObject({ ok: false, reason: 'full' }); expect(m3.water).toBe(50); expect(busy.sea).toBe(0);
  const m4 = mk({ water: 0.4 }), c4 = newCauldron(); expect(pourIntoCauldron(m4, c4, 5, ms, cs).taken).toBeCloseTo(0.4); expect(m4.water).toBe(0); // (only what is left in the tank)
});
