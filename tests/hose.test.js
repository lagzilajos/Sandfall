// The water tank's hose (game/hose.js): its length per tank step, the leash round the reel, taking / hanging it up, the suck rate from the crane bench ladder, the refusals, and what the cab's hold-E no longer does.
import { test, expect } from 'vitest';
import * as THREE from 'three';
import { MACHINE, PLANET_RADIUS as R } from '../src/config.js';
import { newUpgrades, machineStats } from '../src/game/upgrades.js';
import { newMachine, suckWater, suckTarget } from '../src/game/machine.js';
import { newHose, hoseLength, takeBlock, leash, groundDist, slackBow, surfaceHit, suckHint } from '../src/game/hose.js';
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

test('the leash: inside the hose\'s length you are not moved, beyond it you are put back on the circle round the reel', () => {
  const reel = dirAt(30, 0.4), inside = dirAt(34, 0.4), out = dirAt(55, 0.4);
  const p = inside.clone(); expect(leash(reel, p, 10)).toBe(false); expect(p.distanceTo(inside)).toBeLessThan(1e-12);
  const q = out.clone(); expect(leash(reel, q, 10)).toBe(true);
  expect(groundDist(reel, q)).toBeCloseTo(10, 4); expect(q.length()).toBeCloseTo(1, 9);
  expect(groundDist(q, out)).toBeCloseTo(groundDist(reel, out) - 10, 3); // pulled straight back along the way you came
  const r = dirAt(30 + 22, 1.1); r.copy(dirAt(52, 0.4)); expect(leash(reel, r, 22)).toBe(false); // 22 m reaches the 52 m mark
  expect(leash(reel, dirAt(52.5, 0.4), 22)).toBe(true);
  const same = reel.clone(); expect(leash(reel, same, 5)).toBe(false); // standing on the reel
  expect(leash(reel, dirAt(40, 2), 0)).toBe(true); // a zero-length hose keeps you on the reel
});
test('the leash never needs an allocation and keeps the direction a unit vector, however far you were', () => {
  const reel = dirAt(0, 0);
  for (const far of [11, 80, 400, 1500]) { const p = dirAt(far, 2.2); leash(reel, p, 10); expect(p.length()).toBeCloseTo(1, 9); expect(groundDist(reel, p)).toBeCloseTo(10, 3); }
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

test('the cab\'s hold-E has no water target any more: open water alone is nothing; the evaporator unload is unchanged', () => {
  expect(suckTarget(Infinity, Infinity, false)).toBe(null);
  expect(suckTarget(Infinity, Infinity, true)).toBe('evap'); expect(suckTarget(5, Infinity, false)).toBe('sand'); expect(suckTarget(Infinity, 4, true, true)).toBe('evap');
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
