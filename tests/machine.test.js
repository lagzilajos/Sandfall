import { test, expect } from 'vitest';
import * as THREE from 'three';
import { newMachine, parkMachine, machineToSave, machineFromSave, suckSand, suckFuel, pourCan, burn, grabBlock, startGrab, finishGrab } from '../src/game/machine.js';
import { Heightfield } from '../src/world/heightfield.js';
import { dirFromPole } from '../src/world/landmarks.js';
import { MACHINE, PLANET_RADIUS as R } from '../src/config.js';

const ms = { bedMax: 300, fuelMax: 100, grab: 20, reach: 6, dropRadius: 3 };
const mk = (o = {}) => Object.assign(newMachine(), { fuel: 10 }, o);

test('suck sand moves 15/s and burns fuel', () => {
  const m = mk(), sand = { pile: 100 };
  const r = suckSand(m, sand, 1, ms);
  expect(r).toMatchObject({ ok: true, taken: 15 });
  expect(m.bed).toBeCloseTo(15); expect(sand.pile).toBeCloseTo(85);
  expect(m.fuel).toBeCloseTo(10 - 1 / 30);
});
test('suck sand stops at a full bed', () => {
  const m = mk({ bed: 295 }), sand = { pile: 100 };
  expect(suckSand(m, sand, 1, ms).taken).toBeCloseTo(5);
  expect(suckSand(m, sand, 1, ms)).toMatchObject({ ok: false, taken: 0, reason: 'full' });
});
test('suck sand needs fuel and pile', () => {
  expect(suckSand(mk({ fuel: 0 }), { pile: 100 }, 1, ms)).toMatchObject({ ok: false, taken: 0, reason: 'nofuel' });
  expect(suckSand(mk(), { pile: 0 }, 1, ms)).toMatchObject({ ok: false, reason: 'empty' });
});
test('suck fuel takes the pot, then empty', () => {
  const m = mk({ fuel: 0 }), c = { fuel: 3, can: 0 };
  expect(suckFuel(m, c, 1, ms).taken).toBeCloseTo(3);
  expect(m.fuel).toBeCloseTo(3); expect(c.fuel).toBe(0);
  expect(suckFuel(m, c, 1, ms)).toMatchObject({ ok: false, reason: 'empty' });
  expect(suckFuel(mk({ fuel: 100 }), { fuel: 3 }, 1, ms)).toMatchObject({ ok: false, reason: 'full' });
});
test('pour can stops at the tank size', () => {
  const m = mk({ fuel: 95 }), c = { fuel: 0, can: 20 };
  expect(pourCan(m, c, ms).added).toBeCloseTo(5);
  expect(m.fuel).toBeCloseTo(100); expect(c.can).toBeCloseTo(15);
  expect(pourCan(m, c, ms).ok).toBe(false);
});
test('burn never goes below 0', () => {
  const m = mk({ fuel: 0.01 }); burn(m, 100); expect(m.fuel).toBe(0);
});

const land = () => { const hf = new Heightfield(); const dir = dirFromPole(40, 1); expect(hf.groundHeight(dir)).toBeGreaterThan(0); return { hf, dir }; };
test('grabBlock reasons', () => {
  const { hf, dir } = land();
  const m = mk({ pos: dir.clone() });
  expect(grabBlock(m, hf, dir, ms)).toBe('empty');
  m.bed = 50; m.fuel = 0.05;
  expect(grabBlock(m, hf, dir, ms)).toBe('nofuel');
  m.fuel = 5;
  expect(grabBlock(m, hf, dir, ms)).toBeNull();
  m.grabT = 0.5; expect(grabBlock(m, hf, dir, ms)).toBe('busy');
});
test('grabBlock reach: target 7 m away with reach 6', () => {
  const { hf, dir } = land();
  const m = mk({ pos: dir.clone(), bed: 50 });
  const far = new THREE.Vector3().copy(dir).applyAxisAngle(new THREE.Vector3(0, 0, 1), 7 / R);
  expect(grabBlock(m, hf, far, ms)).toBe('reach');
});
test('grabBlock build: deep water refuses', () => {
  const hf = new Heightfield();
  const sea = dirFromPole(500, 1);
  const m = mk({ pos: sea.clone(), bed: 50 });
  expect(grabBlock(m, hf, sea, { ...ms, reach: 10 })).toBe('build');
});
test('startGrab takes fuel; finishGrab drops min(grab, bed)', () => {
  const hf = new Heightfield(), dir = dirFromPole(100, 1); // shallow water: lots of room for sand
  const m = mk({ pos: dir.clone(), bed: 50, fuel: 5 });
  startGrab(m, ms);
  expect(m.fuel).toBeCloseTo(5 - MACHINE.grabFuel); expect(m.grabT).toBe(MACHINE.grabTime);
  expect(finishGrab(m, hf, dir, ms).used).toBeCloseTo(20);
  expect(m.bed).toBeCloseTo(30);
  m.bed = 8; expect(finishGrab(m, hf, dirFromPole(100, 2), ms).used).toBeCloseTo(8); expect(m.bed).toBe(0);
});

test('save: invalid is unplaced', () => {
  expect(machineFromSave(undefined, ms).placed).toBe(false);
  expect(machineFromSave({ placed: true, pos: [NaN, 1, 0], heading: [1, 0, 0] }, ms).placed).toBe(false);
  expect(machineFromSave({ placed: true, pos: [0, 0, 0], heading: [1, 0, 0] }, ms).placed).toBe(false);
});
test('save: clamps bed and fuel', () => {
  const m = machineFromSave({ placed: true, pos: [0, 1, 0], heading: [1, 0, 0], bed: 5000, fuel: 9999 }, ms);
  expect(m.placed).toBe(true); expect(m.bed).toBe(300); expect(m.fuel).toBe(100);
  const n = machineFromSave({ placed: true, pos: [0, 1, 0], heading: [1, 0, 0], bed: -5, fuel: NaN }, ms);
  expect(n.bed).toBe(0); expect(n.fuel).toBe(0);
});
test('park fills the tank on the first purchase only', () => {
  const m = newMachine();
  parkMachine(m, new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), 100);
  expect(m.placed).toBe(true); expect(m.fuel).toBe(100);
  m.fuel = 3; parkMachine(m, new THREE.Vector3(1, 1, 0), new THREE.Vector3(0, 0, 1), 100);
  expect(m.fuel).toBe(3);
});
test('machineToSave / FromSave round trip', () => {
  const m = newMachine();
  parkMachine(m, new THREE.Vector3(0.3, 0.9, 0.1), new THREE.Vector3(1, 0, 0), 100);
  m.bed = 123; m.fuel = 45;
  const b = machineFromSave(JSON.parse(JSON.stringify(machineToSave(m))), ms);
  expect(b.pos.distanceTo(m.pos)).toBeLessThan(1e-9);
  expect(b.heading.distanceTo(m.heading)).toBeLessThan(1e-9);
  expect(b.bed).toBe(123); expect(b.fuel).toBe(45);
});

// ---- exitSpot / ensureParked (task 5) ----
import { exitSpot, ensureParked, machineParkedWhen, canEnterMachine } from '../src/game/machine.js';
import { segmentObstacle, machineObstacle, setMachineObstacle } from '../src/world/collision.js';
import { groundDistance, HANGAR, hangarPoint, hangarLocal } from '../src/world/landmarks.js';

const NORTH = new THREE.Vector3(0, 1, 0);
const parkedAt = (heading = new THREE.Vector3(0, 0, 1)) => { const m = newMachine(); parkMachine(m, NORTH, heading, 100); return m; };
const msx = { radius: 1.5 };
const allWalkable = { walkable: () => true };
// the door side is the machine's right: heading z, up y -> heading x up (= right-handed: forward x up)
const doorSide = (m) => new THREE.Vector3().crossVectors(m.heading, m.pos).normalize();
const dist = (a, b) => groundDistance(a, b);

test('exitSpot: door side free -> the door side, radius + 1 m from the centre', () => {
  const m = parkedAt();
  const s = exitSpot(m, allWalkable, msx, []);
  expect(dist(s, m.pos)).toBeCloseTo(2.5, 1);
  expect(s.length()).toBeCloseTo(1, 6);
  expect(s.dot(doorSide(m))).toBeGreaterThan(0.99 * Math.sin(2.5 / R));
  expect(s.clone().sub(m.pos).normalize().dot(doorSide(m))).toBeGreaterThan(0.99);
});
test('exitSpot: door side in deep water -> the other side', () => {
  const m = parkedAt(), right = doorSide(m);
  const hf = { walkable: (d) => d.clone().sub(m.pos).dot(right) < 0 };
  const s = exitSpot(m, hf, msx, []);
  expect(s.clone().sub(m.pos).normalize().dot(right)).toBeLessThan(-0.99);
});
test('exitSpot: both sides walled off -> behind', () => {
  const m = parkedAt(), right = doorSide(m);
  const at = (sgn) => m.pos.clone().multiplyScalar(Math.cos(2.5 / R)).addScaledVector(right, sgn * Math.sin(2.5 / R)).normalize();
  const wall = (sgn) => segmentObstacle(at(sgn).clone().addScaledVector(m.heading, -3 / R).normalize(), at(sgn).clone().addScaledVector(m.heading, 3 / R).normalize(), 0.3);
  const s = exitSpot(m, allWalkable, msx, [wall(1), wall(-1)]);
  expect(s.clone().sub(m.pos).normalize().dot(m.heading)).toBeLessThan(-0.99);
});
test('exitSpot: nothing free (all in the sea) -> null; the machine own obstacle is not in the way', () => {
  const m = parkedAt(), right = doorSide(m);
  expect(exitSpot(m, { walkable: () => false }, msx, [])).toBe(null);
  setMachineObstacle(m.pos, 1.5, true);
  const s2 = exitSpot(m, allWalkable, msx, [machineObstacle]);
  expect(s2.clone().sub(m.pos).normalize().dot(right)).toBeGreaterThan(0.99);
  setMachineObstacle(m.pos, 1.5, false);
});
test('exitSpot: a wall between the cab and the door-side spot (spot itself is free) -> the other side', () => {
  const m = parkedAt(), right = doorSide(m);
  const at = (r, sgn) => m.pos.clone().multiplyScalar(Math.cos(r / R)).addScaledVector(right, sgn * Math.sin(r / R)).normalize();
  const wall = segmentObstacle(at(1.9, 1).addScaledVector(m.heading, -4 / R).normalize(), at(1.9, 1).addScaledVector(m.heading, 4 / R).normalize(), 0.08); // between the cab and the spot at 2.5 m
  const s = exitSpot(m, allWalkable, msx, [wall]);
  expect(s.clone().sub(m.pos).normalize().dot(right)).toBeLessThan(-0.99);
});
test('exitSpot: giant look parked against the hangar side wall from inside -> you land inside, not beyond the wall', () => {
  const st = { radius: 3.2 }, cx = HANGAR.hw - HANGAR.t / 2, cz = HANGAR.hd - HANGAR.t / 2;
  const seg = (x1, z1, x2, z2) => segmentObstacle(hangarPoint(x1, z1), hangarPoint(x2, z2), 0.08);
  const walls = [seg(-cx, cz, -cx, -cz), seg(cx, cz, cx, -cz), seg(-cx, -cz, cx, -cz)];
  for (const sx of [1, -1]) {
    const pos = hangarPoint(sx * (cx - 3.3), 0), toZ = hangarPoint(sx * (cx - 3.3), 1).sub(pos);
    for (const sgn of [1, -1]) { // heading +z or -z, so the door side faces the wall for one of them
      const m = newMachine(); parkMachine(m, pos, toZ.clone().multiplyScalar(sgn), 100);
      const s = exitSpot(m, allWalkable, st, walls);
      expect(s).not.toBe(null);
      expect(Math.abs(hangarLocal(s).x)).toBeLessThan(cx);
    }
  }
});

import { cabAim } from '../src/game/machine.js';
import { throwTarget } from '../src/game/sand.js';
test('cabAim: giant look, eye 4.6, pitched slightly down -> the target is near the reach; level -> capped at the reach; steeply down -> close', () => {
  const m = parkedAt(), gi = { reach: 13 }, flat = { groundHeight: () => 0 };
  const eye = m.pos.clone().multiplyScalar(R + 4.6);
  const view = (deg) => { const a = (deg * Math.PI) / 180; return m.heading.clone().multiplyScalar(Math.cos(a)).addScaledVector(m.pos, Math.sin(a)); };
  const out = new THREE.Vector3();
  expect(groundDistance(m.pos, cabAim(m, eye, view(-20), flat, gi, out))).toBeGreaterThan(11.5); // 4.6 / tan 20 = 12.6
  expect(groundDistance(m.pos, cabAim(m, eye, view(-20), flat, gi, out))).toBeLessThanOrEqual(13 + 1e-3);
  expect(groundDistance(m.pos, cabAim(m, eye, view(0), flat, gi, out))).toBeCloseTo(13, 1);
  expect(groundDistance(m.pos, cabAim(m, eye, view(10), flat, gi, out))).toBeCloseTo(13, 1);
  expect(groundDistance(m.pos, cabAim(m, eye, view(-60), flat, gi, out))).toBeCloseTo(4.6 / Math.tan(1.0472), 0);
  // the old 3.5 m march never got further than this
  expect(groundDistance(m.pos, throwTarget(eye, view(-20), flat))).toBeLessThan(3.6);
});
test('ensureParked: an owned but unplaced machine is parked (tank filled) once; unowned or placed ones are left alone', () => {
  const m = newMachine(), heading = new THREE.Vector3(0, 0, 1);
  expect(ensureParked(m, { owned: false, fuelMax: 100 }, NORTH, heading)).toBe(false);
  expect(m.placed).toBe(false);
  expect(ensureParked(m, { owned: true, fuelMax: 100 }, NORTH, heading)).toBe(true);
  expect(m.placed).toBe(true); expect(m.fuel).toBe(100);
  m.fuel = 40;
  expect(ensureParked(m, { owned: true, fuelMax: 100 }, new THREE.Vector3(1, 0, 0), heading)).toBe(false);
  expect(m.fuel).toBe(40); expect(m.pos.y).toBeCloseTo(1);
});

import { inSuckRange, capReach, tapHold } from '../src/game/machine.js';
import { HOURGLASS_DIR } from '../src/world/landmarks.js';

test('tapHold: a short press is a tap, a long one holds, the entering press is swallowed', () => {
  const st = { t: 0, wait: false };
  expect(tapHold(st, true, 0.1)).toBe(null);
  expect(tapHold(st, false, 0.1)).toBe('tap');
  expect(tapHold(st, true, 0.2)).toBe(null);
  expect(tapHold(st, true, 0.1)).toBe('hold');
  expect(tapHold(st, true, 0.1)).toBe('hold');
  expect(tapHold(st, false, 0.1)).toBe(null); // a hold's release is not a tap
  const w = { t: 0, wait: true };
  expect(tapHold(w, true, 0.5)).toBe(null);
  expect(tapHold(w, false, 0.1)).toBe(null);
  expect(tapHold(w, true, 0.3)).toBe('hold');
});

test('inSuckRange measures from the machine edge; capReach pulls a far target back to the reach', () => {
  const m = newMachine();
  const ms = { radius: 2 };
  m.pos.copy(dirFromPole(MACHINE.range + 2 - 0.5, 0.3));
  expect(inSuckRange(m, ms, HOURGLASS_DIR)).toBe(true);
  m.pos.copy(dirFromPole(MACHINE.range + 2 + 0.5, 0.3));
  expect(inSuckRange(m, ms, HOURGLASS_DIR)).toBe(false);
  const far = dirFromPole(30, 0.3), near = dirFromPole(MACHINE.range + 2 + 0.5, 0.3 + 0.0);
  const out = capReach(m, far, 6);
  expect(groundDistance(m.pos, out)).toBeCloseTo(6, 1);
  expect(capReach(m, near, 100).distanceTo(near)).toBeLessThan(1e-9);
});

test('ensureParked with the hangar open: parked covered (tank full) even without the key; hangar shut and no key: nowhere', () => {
  const heading = new THREE.Vector3(0, 0, 1), m = newMachine();
  expect(ensureParked(m, { owned: false, fuelMax: 100 }, NORTH, heading, false)).toBe(false); expect(m.placed).toBe(false);
  expect(ensureParked(m, { owned: false, fuelMax: 100 }, NORTH, heading, true)).toBe(true); expect(m.placed).toBe(true); expect(m.fuel).toBe(100);
  expect(ensureParked(m, { owned: true, fuelMax: 100 }, NORTH, heading, true)).toBe(false); // already there: buying the key later keeps the full tank
  expect(m.fuel).toBe(100);
});
test('parked when the hangar is open or the key is owned; can enter only with the key (not while covered)', () => {
  expect(machineParkedWhen(false, false)).toBe(false); expect(machineParkedWhen(true, false)).toBe(true); expect(machineParkedWhen(false, true)).toBe(true); expect(machineParkedWhen(true, true)).toBe(true);
  const m = newMachine();
  expect(canEnterMachine(m, { owned: true })).toBe(false); // not placed
  m.placed = true;
  expect(canEnterMachine(m, { owned: false, covered: true })).toBe(false);
  expect(canEnterMachine(m, { owned: true, covered: false })).toBe(true);
});
