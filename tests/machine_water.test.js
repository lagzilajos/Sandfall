// The machine's water tank (hangar column `mwater`): the ladder, the lock, the save, sucking seawater (through the hose: tests/hose.test.js), unloading into the evaporator and what a hold-E in the cab acts on first.
import { test, expect } from 'vitest';
import * as THREE from 'three';
import { BRANCHES, newUpgrades, buy, sanitizeUpgrades, machineStats, branchLocked } from '../src/game/upgrades.js';
import { newMachine, machineToSave, machineFromSave, suckWater, unloadWater, suckTarget, waterAt } from '../src/game/machine.js';
import { newEvaporator } from '../src/game/evaporator.js';
import { makeWall } from '../src/game/wall.js';
import { dirFromPole } from '../src/world/landmarks.js';
import { MACHINE, FURNACE } from '../src/config.js';

const ms = { bedMax: 300, fuelMax: 100, waterMax: 100, radius: 1.5 };
const mk = (o = {}) => Object.assign(newMachine(), { fuel: 10 }, o);

test('the ladder: none, then 100 / 200 / 400 sips for 1200 / 3000 / 7000 coins, no stats entry, locked without the key', () => {
  const b = BRANCHES.find((x) => x.id === 'mwater');
  expect(b.station).toBe('hangar'); expect(b.noStats).toBe(true);
  expect(b.levels.map((l) => l.v)).toEqual([0, 100, 200, 400]); expect(b.costs).toEqual([1200, 3000, 7000]);
  expect(b.levels.map((l) => l.name)).toEqual(['No water tank', 'Water tank 100', 'Water tank 200', 'Water tank 400']);
  expect(b.show(b.levels[0])).toBe('no water tank at the back'); expect(b.show(b.levels[2])).toBe('200 sips');
  const up = newUpgrades(), w = { money: 20000 };
  expect(branchLocked(up, 'mwater')).toBe(true); expect(buy(up, 'mwater', 'hangar', w)).toEqual({ ok: false, reason: 'locked' });
  expect(machineStats(up).waterMax).toBe(0);
  buy(up, 'machine', 'hangar', w); expect(machineStats(up).waterMax).toBe(0);
  expect(buy(up, 'mwater', 'hangar', w)).toEqual({ ok: true }); expect(w.money).toBe(13800); expect(machineStats(up).waterMax).toBe(100);
  buy(up, 'mwater', 'hangar', w); buy(up, 'mwater', 'hangar', w); expect(machineStats(up).waterMax).toBe(400);
  expect(buy(up, 'mwater', 'hangar', w)).toEqual({ ok: false, reason: 'max' });
});
test('the tank is meaningful beside the evaporator and the pumps (the biggest step beats the first pot sizes)', () => {
  expect(MACHINE.water[1]).toBeGreaterThan(FURNACE.size[1]); expect(MACHINE.water[3]).toBeGreaterThan(FURNACE.size[5]);
});
test('sanitize: no tank without the machine, clamped to 0..3 with it; it does not change the look', () => {
  expect(sanitizeUpgrades({ levels: { mwater: 2 } }).levels.mwater).toBe(0);
  expect(sanitizeUpgrades({ levels: { machine: 1, mwater: 9 } }).levels.mwater).toBe(3);
  expect(sanitizeUpgrades({ levels: { machine: 1, mwater: -1 } }).levels.mwater).toBe(0);
  const up = newUpgrades(); up.levels.machine = 1; up.levels.mwater = 3; expect(machineStats(up).look).toBe(0);
});
test('save: water is stored and clamped to the tank you own (none = 0), older saves start empty', () => {
  const m = mk({ water: 40 }); m.placed = true;
  expect(machineToSave(m).water).toBe(40);
  expect(machineFromSave(machineToSave(m), ms).water).toBe(40);
  expect(machineFromSave({ ...machineToSave(m), water: 500 }, ms).water).toBe(100);
  expect(machineFromSave({ ...machineToSave(m), water: 40 }, { ...ms, waterMax: 0 }).water).toBe(0);
  expect(machineFromSave({ ...machineToSave(m), water: -3 }, ms).water).toBe(0);
  expect(machineFromSave({ ...machineToSave(m), water: NaN }, ms).water).toBe(0);
  const old = machineToSave(m); delete old.water; expect(machineFromSave(old, ms).water).toBe(0);
});
test('suck water: the default rate from the sea, burns fuel like sand', () => {
  const m = mk(), r = suckWater(m, 1, ms, 'wall', { water: 99 });
  expect(r).toMatchObject({ ok: true }); expect(r.taken).toBeCloseTo(MACHINE.waterRate); expect(m.water).toBeCloseTo(MACHINE.waterRate);
  expect(m.fuel).toBeCloseTo(10 - MACHINE.burn);
});
test('suck water stops at the tank size, then refuses full', () => {
  const m = mk({ water: 95 });
  expect(suckWater(m, 1, ms, 'wall', { water: 99 }).taken).toBeCloseTo(5); expect(m.water).toBeCloseTo(100);
  expect(suckWater(m, 1, ms, 'sea')).toMatchObject({ ok: false, taken: 0, reason: 'full' });
});
test('suck water refuses with no tank, no fuel, or no water in reach', () => {
  expect(suckWater(mk(), 1, { ...ms, waterMax: 0 }, 'sea')).toMatchObject({ ok: false, reason: 'notank' });
  const dry = mk({ fuel: 0 }); expect(suckWater(dry, 1, ms, 'sea')).toMatchObject({ ok: false, reason: 'nofuel' }); expect(dry.water).toBe(0);
  const m = mk(); expect(suckWater(m, 1, ms, null)).toMatchObject({ ok: false, reason: 'dry' }); expect(m.fuel).toBe(10);
});
test('suck water from the enclosure empties it, and stops when it runs dry', () => {
  const m = mk(), wall = { water: 20 };
  expect(suckWater(m, 1, { ...ms, waterRate: 12 }, 'wall', wall).taken).toBeCloseTo(12); expect(wall.water).toBeCloseTo(8);
  expect(suckWater(m, 1, { ...ms, waterRate: 12 }, 'wall', wall).taken).toBeCloseTo(8); expect(wall.water).toBe(0); expect(m.water).toBeCloseTo(20);
  expect(suckWater(m, 1, ms, 'wall', wall)).toMatchObject({ ok: false, reason: 'dry' });
});
test('unload: 20 sips/s into the pot first, then the reserve tank, only what fits, no fuel', () => {
  const m = mk({ water: 50 }), e = newEvaporator(); e.levels.size = 0; e.levels.reserve = 1; // pot 30 (level 0 = EVAP_TANK), reserve 100
  const pot = FURNACE.size[0];
  const r = unloadWater(m, e, 1, ms); expect(r.ok).toBe(true); expect(r.taken).toBeCloseTo(20); expect(e.tank).toBeCloseTo(20); expect(m.water).toBeCloseTo(30);
  unloadWater(m, e, 1, ms); // 20 more: 10 into the pot (it was 20 of the pot's size), the rest into the reserve
  expect(e.tank).toBeCloseTo(Math.min(pot, 40)); expect(e.tank + e.reserve).toBeCloseTo(40); expect(m.water).toBeCloseTo(10);
  expect(m.fuel).toBe(10); expect(e.used).toBe(true);
});
test('unload refuses when the machine is empty or the evaporator has no room (and keeps the water)', () => {
  const e = newEvaporator();
  expect(unloadWater(mk(), e, 1, ms)).toMatchObject({ ok: false, reason: 'empty' });
  const m = mk({ water: 30 }); e.tank = FURNACE.size[0]; // pot full, no reserve tank
  expect(unloadWater(m, e, 1, ms)).toMatchObject({ ok: false, reason: 'full' }); expect(m.water).toBe(30);
});
test('unload never pours more than the evaporator takes', () => {
  const m = mk({ water: 100 }), e = newEvaporator(); e.tank = FURNACE.size[0] - 3;
  expect(unloadWater(m, e, 5, ms).taken).toBeCloseTo(3); expect(m.water).toBeCloseTo(97); expect(e.tank).toBeCloseTo(FURNACE.size[0]);
});
test('what a hold-E in the cab acts on: sand / fuel (the nearer) first, then the evaporator; seawater is no longer a target', () => {
  expect(suckTarget(5, Infinity, true)).toBe('sand');
  expect(suckTarget(Infinity, 4, true)).toBe('fuel');
  expect(suckTarget(3, 2, true)).toBe('fuel'); expect(suckTarget(2, 3, false)).toBe('sand'); expect(suckTarget(2, 2, false)).toBe('sand');
  expect(suckTarget(Infinity, Infinity, true)).toBe('evap');
  expect(suckTarget(Infinity, Infinity, false)).toBe(null); // open water alone: nothing (the hose does that on foot)
  expect(suckTarget(Infinity, 4, true, true)).toBe('evap'); expect(suckTarget(5, 4, true, true)).toBe('evap'); // carrying water: the evaporator wins over the cauldron next to it
  expect(suckTarget(Infinity, 4, false, true)).toBe('fuel');
});

// ---- what counts as water for the hose: a fake heightfield (land inside a cap round the pole, sea outside) ----
const capHf = (edgeMetres, wall = null) => { const edge = dirFromPole(edgeMetres, 0).y; return { wall, groundHeight: (d) => (d.y > edge ? 1 : -1) }; };
test('waterAt: the sea outside counts, dry land does not', () => {
  const hf = capHf(34);
  expect(waterAt(hf, dirFromPole(30, 0))).toBe(null); expect(waterAt(hf, dirFromPole(40, 0))).toBe('sea');
});
test('waterAt: water inside a placed wall counts while it holds water, a drained one does not, the bags themselves never', () => {
  const centre = dirFromPole(30, 0), wall = makeWall(centre, 0, { radius: 3.2, water: 40, cap: 40, floor: -0.5 });
  const hf = { wall, groundHeight: () => -1 }; // sea floor everywhere, 1 m down
  expect(waterAt(hf, centre)).toBe('wall');
  wall.water = 0; expect(waterAt(hf, centre)).toBe(null); // the enclosure is dry
  const dry = { wall, groundHeight: () => 1 }; expect(waterAt(dry, centre)).toBe(null); // all land
});
