// The water tank's hose (game/hose.js): its length per tank step, the walk-away rule, taking / hanging it up, the suck rate from the crane bench ladder, the refusals, and what the cab's hold-E no longer does.
import { test, expect } from 'vitest';
import * as THREE from 'three';
import { MACHINE, PLANET_RADIUS as R } from '../src/config.js';
import { newUpgrades, machineStats } from '../src/game/upgrades.js';
import { newMachine, suckWater, suckTarget } from '../src/game/machine.js';
import { newHose, hoseLength, takeBlock, hoseReach, groundDist, slackBow, surfaceHit, suckHint } from '../src/game/hose.js';
import { createHoseLine } from '../src/render/hoseLine.js';
import { newInventory, held, selectSlot } from '../src/game/inventory.js';

const up = (lv = {}) => { const u = newUpgrades(); Object.assign(u.levels, { machine: 1, ...lv }); return u; };
const dirAt = (metres, bearing = 0) => { const a = metres / R; return new THREE.Vector3(Math.sin(a) * Math.cos(bearing), Math.cos(a), Math.sin(a) * Math.sin(bearing)); };

test('the hose is as long as the tank is big: none, 10, 15, 22 m for no tank, 100, 200, 400 sips', () => {
  expect(MACHINE.hose).toEqual([0, 10, 15, 22]);
  expect([0, 1, 2, 3].map((n) => hoseLength(machineStats(up({ mwater: n }))))).toEqual([0, 10, 15, 22]);
  expect(machineStats(up({ mwater: 2 })).waterMax).toBe(200);
  expect(hoseLength(null)).toBe(0); expect(hoseLength({ waterMax: 0, hoseLen: 10 })).toBe(0); // no tank: no hose
});

test('taking the hose: a tank, the machine placed and uncovered, within 1.5 m of the reel, not already out', () => {
  const ms = machineStats(up({ mwater: 1 })), h = newHose();
  expect(MACHINE.hoseRange).toBe(1.8);
  expect(takeBlock(h, ms, true, 1.2)).toBe(null);
  expect(takeBlock(h, ms, true, 1.9)).toBe('far');
  expect(takeBlock(h, machineStats(up()), true, 1.0)).toBe('notank');
  expect(takeBlock(h, machineStats(newUpgrades()), true, 1.0)).toBe('covered'); // no key: still under its tarp
  expect(takeBlock(h, ms, false, 1.0)).toBe('covered'); // not placed
  h.out = true; expect(takeBlock(h, ms, true, 1.0)).toBe('out');
});

test('walking away: fine, then "too short" close to the length, and back on the reel 2 m past it', () => {
  expect(hoseReach(5, 10)).toBe('ok'); expect(hoseReach(9, 10)).toBe('ok');
  expect(hoseReach(9.1, 10)).toBe('warn'); expect(hoseReach(10, 10)).toBe('warn'); expect(hoseReach(12, 10)).toBe('warn');
  expect(hoseReach(12.01, 10)).toBe('return'); expect(hoseReach(40, 22)).toBe('return');
});

test('groundDist: metres along the ground whatever the heights', () => {
  expect(groundDist(dirAt(0).multiplyScalar(R + 3), dirAt(12.5, 1).multiplyScalar(R))).toBeCloseTo(12.5, 4);
});

test('the hose bows sideways only while it has slack', () => {
  expect(slackBow(10, 10)).toBe(0); expect(slackBow(12, 10)).toBe(0); expect(slackBow(5, 10)).toBeGreaterThan(0); expect(slackBow(5, 10)).toBeLessThan(5 * 0.4); expect(slackBow(1, 0)).toBe(0);
});

test('suction through the hose runs at the crane bench\'s water suction rate', () => {
  for (const [step, rate] of [[0, 8], [1, 14], [2, 22], [3, 35]]) {
    const ms = machineStats(up({ mwater: 3, mwsuck: step })), m = Object.assign(newMachine(), { fuel: 10 });
    const r = suckWater(m, 1, ms, 'wall', { water: 500 }); expect(r.ok).toBe(true); expect(r.taken).toBeCloseTo(rate); expect(m.water).toBeCloseTo(rate);
  }
  const ms = machineStats(up({ mwater: 1, mwsuck: 2 })), m = Object.assign(newMachine(), { fuel: 10 }); suckWater(m, 0.5, ms, 'wall', { water: 500 }); expect(m.water).toBeCloseTo(11);
});
test('refusals: tank full, no fuel (nothing is taken), no water at the nozzle, no tank', () => {
  const ms = machineStats(up({ mwater: 1 }));
  const full = Object.assign(newMachine(), { fuel: 10, water: 100 }); const r = suckWater(full, 1, ms, 'sea'); expect(r).toMatchObject({ ok: false, taken: 0, reason: 'full' }); expect(suckHint(r.reason)).toBe('Tank full'); expect(full.fuel).toBe(10);
  const dry = Object.assign(newMachine(), { fuel: 0 }); const d = suckWater(dry, 1, ms, 'sea'); expect(d).toMatchObject({ ok: false, reason: 'nofuel' }); expect(suckHint(d.reason)).toBe('No fuel'); expect(dry.water).toBe(0);
  const m = Object.assign(newMachine(), { fuel: 10 }); const n = suckWater(m, 1, ms, null); expect(n).toMatchObject({ ok: false, reason: 'dry' }); expect(suckHint(n.reason)).toBe('No water here'); expect(m.fuel).toBe(10);
  expect(suckWater(m, 1, machineStats(up()), 'sea')).toMatchObject({ ok: false, reason: 'notank' });
});
test('designer change 2026-12-17: the open sea is refused (only a wall\'s water works) and the wall drains', () => {
  const ms = machineStats(up({ mwater: 1 })), m = Object.assign(newMachine(), { fuel: 10 });
  const r = suckWater(m, 1, ms, 'sea'); expect(r).toMatchObject({ ok: false, taken: 0, reason: 'notwall' }); expect(suckHint('notwall')).toBe('Only inside a wall'); expect(m.water).toBe(0); expect(m.fuel).toBe(10);
  const wall = { water: 30 }; const w = suckWater(m, 1, ms, 'wall', wall); expect(w.ok).toBe(true); expect(wall.water).toBeCloseTo(30 - w.taken);
  expect(suckWater(m, 1, ms, 'wall', { water: 0 })).toMatchObject({ ok: false, reason: 'dry' });
});
test('sucking burns fuel like sand does and stops at the tank size', () => {
  const ms = machineStats(up({ mwater: 1, mwsuck: 3 })), m = Object.assign(newMachine(), { fuel: 10, water: 90 });
  expect(suckWater(m, 1, ms, 'wall', { water: 500 }).taken).toBeCloseTo(10); expect(m.water).toBeCloseTo(100); expect(m.fuel).toBeCloseTo(10 - MACHINE.burn);
});

test('the cab\'s hold-E has no water, sand or evaporator target any more: only the cauldron\'s fuel', () => {
  expect(suckTarget(Infinity, Infinity, false)).toBe(null);
  expect(suckTarget(Infinity, Infinity, true)).toBe(null); expect(suckTarget(5, Infinity, false)).toBe(null); expect(suckTarget(Infinity, 4, true, true)).toBe('fuel');
  expect(suckTarget.length).toBeLessThanOrEqual(4); // (glass, pot, evap, carrying): no water argument
});

test('the hose in your hand takes the place of the slot\'s item until you switch slot', () => {
  const inv = newInventory(); inv.wall = 'sandbag'; inv.slot = 1;
  expect(held(inv)).toBe('mug'); inv.hose = true; expect(held(inv)).toBe('hose');
  expect(selectSlot(inv, 1, { carried: 0, sack: 0 }).ok).toBe(true); expect(held(inv)).toBe('hose'); // the same slot again: nothing changes
  expect(selectSlot(inv, 0, { carried: 0, sack: 0 }).ok).toBe(true); expect(inv.hose).toBe(false); expect(held(inv)).toBe('hands'); // another slot: the hose goes back
});

test('the hose can be taken while you carry sand (it rides in the bag at your hip); the throw reach stays short', async () => {
  const inv = newInventory(); expect(held(inv)).toBe('hands');
  const ms = machineStats(up({ mwater: 1 })), m = newMachine(); m.owned = true; m.covered = false;
  expect(takeBlock(newHose(), ms, true, 0.5)).toBe(null); // takeBlock never looks at carried sand
  inv.hose = true; expect(held(inv)).toBe('hose'); inv.hose = false; expect(held(inv)).toBe('hands');
  const { BAG_REACH } = await import('../src/render/hands.js');
  expect(BAG_REACH).toBeGreaterThan(0.1); expect(BAG_REACH).toBeLessThanOrEqual(0.25);
});

test('where the view ray meets the sea: the first crossing within reach', () => {
  const out = new THREE.Vector3(), eye = new THREE.Vector3(0, R + 1.7, 0), look = new THREE.Vector3(0, -0.6, -0.8).normalize();
  expect(surfaceHit(eye, look, R, 4, out)).toBe(true); expect(out.length()).toBeCloseTo(R, 6);
  expect(surfaceHit(eye, look, R, 2, out)).toBe(false); // out of reach (2.83 m to the water)
  expect(surfaceHit(eye, new THREE.Vector3(0, 0.3, -0.95).normalize(), R, 40, out)).toBe(false); // looking up
});

test('a returned hose is drawn running back onto its reel for a moment, then not at all', () => {
  const scene = new THREE.Scene(), line = createHoseLine(scene, { groundHeight: () => 1 });
  const at = (m) => dirAt(m).multiplyScalar(R + 2), x = new THREE.Vector3(1, 0, 0), z = new THREE.Vector3(0, 0, 1);
  const st = { on: true, start: at(0), hip: at(8), grip: at(9), eye: at(8), fwd: x, right: z, tip: at(9), aim: false, len: 10, kind: 'vacuum', sucking: false };
  line.update(0.016, st);
  line.rewind(); expect(line.rewinding).toBe('vacuum');
  line.update(0.1, { ...st, on: false }); expect(scene.children[0].visible).toBe(true);
  for (let i = 0; i < 8; i++) line.update(0.1, { ...st, on: false });
  expect(line.rewinding).toBe(null); expect(scene.children[0].visible).toBe(false);
});
