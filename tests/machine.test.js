import { test, expect, describe, it } from 'vitest';
import * as THREE from 'three';
import { pourBlock, pourSand, returnLoad, newMachine, parkMachine, machineToSave, machineFromSave, suckSand, suckFuel, pourCan, burn, grabBlock, startGrab, finishGrab, pickBlock, pickSand, jawFloor, jawTip, overBed, wrapYaw, extMinAt, craneBlocked, craneLocal, bedSurface, bedSand, bedSandLevel, jawFloorAt } from '../src/game/machine.js';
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
test('grabBlock reasons (the jaws let go): busy, nothing in them, then the ground rules', () => {
  const { hf, dir } = land();
  const m = mk({ pos: dir.clone(), grabLoad: 0 });
  expect(grabBlock(m, hf, dir, ms)).toBe('empty');
  m.grabLoad = 15;
  expect(grabBlock(m, hf, dir, ms)).toBeNull();
  m.grabT = 0.5; expect(grabBlock(m, hf, dir, ms)).toBe('busy');
});
test('grabBlock reach: target 7 m away with reach 6', () => {
  const { hf, dir } = land();
  const m = mk({ pos: dir.clone(), grabLoad: 10 });
  const far = new THREE.Vector3().copy(dir).applyAxisAngle(new THREE.Vector3(0, 0, 1), 7 / R);
  expect(grabBlock(m, hf, far, ms)).toBe('reach');
});
test('grabBlock build: deep water refuses', () => {
  const hf = new Heightfield();
  const sea = dirFromPole(500, 1);
  const m = mk({ pos: sea.clone(), grabLoad: 10 });
  expect(grabBlock(m, hf, sea, { ...ms, reach: 10 })).toBe('build');
});
test('startGrab only runs the jaws\' animation; finishGrab drops the load (all of it, up to what can land)', () => {
  const hf = new Heightfield(), dir = dirFromPole(100, 1); // shallow water: lots of room for sand
  const m = mk({ pos: dir.clone(), bed: 50, grabLoad: 20, fuel: 5 });
  startGrab(m, ms);
  expect(m.fuel).toBe(5); expect(m.grabT).toBe(MACHINE.grabTime);
  expect(finishGrab(m, hf, dir, ms).used).toBeCloseTo(20); // the drop amount is the jaws' load, not the bed
  expect(m.grabLoad).toBe(0); expect(m.bed).toBe(50);
  m.grabLoad = 8; expect(finishGrab(m, hf, dirFromPole(100, 2), ms).used).toBeCloseTo(8); expect(m.grabLoad).toBe(0);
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

import { craneDropMax, clampCraneDrop, boomRise, craneTarget, steerCrane, postDir, entryKind, modelGround, forwardOf } from '../src/game/machine.js';
import { machineStats } from '../src/game/upgrades.js';
const msFor = (levels = {}) => machineStats({ levels: { machine: 1, ...levels } });
const hdgWorld = (m) => m.heading.clone();
test('crane: defaults, clamps and the W / S / A / D rates (scaled by the crane speed)', () => {
  const ms = msFor(), m = newMachine();
  expect(m.crane).toEqual({ yaw: 0, ext: 3, lift: 0.3, drop: 2 });
  const E = MACHINE.craneExtSpeed, Y = MACHINE.craneYawSpeed; expect(E).toBe(2.4); expect(Y).toBe(0.7); // designer change 2026-12-18: slower crane
  steerCrane(m, { moveZ: 1 }, 0.5, ms); expect(m.crane.ext).toBeCloseTo(3 + E * 0.5);
  steerCrane(m, { moveZ: -1 }, 0.25, ms); expect(m.crane.ext).toBeCloseTo(3 + E * 0.25);
  steerCrane(m, { moveX: -1 }, 0.5, ms); expect(m.crane.yaw).toBeCloseTo(Y * 0.5); // A swings left (positive yaw)
  steerCrane(m, { moveX: 1 }, 1, ms); expect(m.crane.yaw).toBeCloseTo(Y * 0.5 - Y); // D swings right
  for (let i = 0; i < 100; i++) steerCrane(m, { moveZ: 1, moveX: 1 }, 0.1, ms);
  expect(m.crane.ext).toBe(ms.reach); expect(Math.abs(m.crane.yaw)).toBeLessThanOrEqual(Math.PI); // (the swing just goes round, wrapped)
  m.crane.yaw = 0; for (let i = 0; i < 100; i++) steerCrane(m, { moveZ: -1 }, 0.1, ms);
  expect(m.crane.ext).toBeCloseTo(ms.extMin, 9); // straight back the arm's shortest is the look's extMin
  // faster crane: grab 0.5 s, but the moves only x 2^0.35 (designer change 2026-12-18), and never past craneMoveCap
  const fast = msFor({ mspeed: 2 }), m2 = newMachine(), k = Math.pow(2, 0.35);
  expect(fast.grabTime).toBe(0.5);
  steerCrane(m2, { moveZ: 1, moveX: -1 }, 0.1, fast); expect(m2.crane.ext).toBeCloseTo(3 + E * k * 0.1); expect(m2.crane.yaw).toBeCloseTo(Y * k * 0.1);
  const top = msFor({ mspeed: 3 }), m3 = newMachine(); steerCrane(m3, { moveX: -1 }, 0.1, top); expect(m3.crane.yaw).toBeLessThanOrEqual(Y * MACHINE.craneMoveCap * 0.1 + 1e-9);
  expect(steerCrane(m2, {}, 0.1, fast)).toBe(false);
});
test('crane: W / S / A / D are ignored while a grab runs', () => {
  const ms = msFor(), m = newMachine(); m.grabT = 0.5;
  expect(steerCrane(m, { moveZ: 1, moveX: 1 }, 1, ms)).toBe(false);
  expect(m.crane).toEqual({ yaw: 0, ext: 3, lift: 0.3, drop: 2 });
});
test('craneTarget: ext metres from the post straight back, turned by yaw (A = to the operator left = the machine right)', () => {
  const ms = msFor(), m = parkedAt();
  const out = new THREE.Vector3(), post = postDir(m, ms, new THREE.Vector3());
  expect(groundDistance(m.pos, post)).toBeCloseTo(Math.hypot(ms.post.x, ms.post.z), 2);
  m.crane.yaw = 0; m.crane.ext = 5;
  craneTarget(m, ms, out);
  expect(groundDistance(post, out)).toBeCloseTo(5, 2);
  // straight back: further from the front than the post, on the same side line
  const rel = (d) => ({ f: d.clone().sub(m.pos).dot(m.heading) * R, l: d.clone().sub(m.pos).dot(new THREE.Vector3().crossVectors(m.pos, m.heading)) * R });
  expect(rel(out).f).toBeCloseTo(ms.post.z - 5, 1); expect(rel(out).l).toBeCloseTo(ms.post.x, 1);
  m.crane.yaw = Math.PI / 2; craneTarget(m, ms, out); // positive yaw: towards the model's -x (the machine's right = the operator's left)
  expect(rel(out).l).toBeCloseTo(ms.post.x - 5, 1); expect(rel(out).f).toBeCloseTo(ms.post.z, 1);
  m.crane.yaw = -Math.PI / 2; craneTarget(m, ms, out);
  expect(rel(out).l).toBeCloseTo(ms.post.x + 5, 1);
  expect(groundDistance(post, out)).toBeCloseTo(5, 2);
});
test('crane: the reach is measured from the post, so the arm at full extension is never "out of reach"; far targets still are', () => {
  const ms = msFor(), m = parkedAt(), flat = { groundHeight: () => 0, walkable: () => true }, t = new THREE.Vector3();
  m.bed = 100; m.fuel = 10; m.grabLoad = 10; m.crane.ext = ms.reach; m.crane.yaw = 0.7;
  craneTarget(m, ms, t);
  expect(grabBlock(m, flat, t, ms)).toBe(null);
  expect(grabBlock(m, flat, modelGround(m, 0, -ms.reach - 3), ms)).toBe('reach');
});
test('crane: saved and loaded, clamped on load, default for old saves', () => {
  const ms = msFor(), m = parkedAt(); m.crane.yaw = -1.1; m.crane.ext = 4.5; m.fuel = 5;
  const back = machineFromSave(JSON.parse(JSON.stringify(machineToSave(m))), ms);
  expect(back.crane).toEqual({ yaw: -1.1, ext: 4.5, lift: 0.3, drop: 2 });
  m.crane.lift = 0.85; expect(machineFromSave(JSON.parse(JSON.stringify(machineToSave(m))), ms).crane.lift).toBeCloseTo(0.85);
  const wild = machineToSave(m); wild.crane = { yaw: 7, ext: 99 };
  expect(machineFromSave(wild, ms).crane).toEqual({ yaw: 7 - 2 * Math.PI, ext: ms.reach, lift: 0.3, drop: 2 }); // (the angle wraps round)
  wild.crane = { yaw: 0, ext: 3, lift: 7 }; expect(machineFromSave(wild, ms).crane.lift).toBe(1);
  wild.crane = { yaw: 0, ext: 3, lift: -2 }; expect(machineFromSave(wild, ms).crane.lift).toBe(0);
  wild.crane = { yaw: 0, ext: 3, lift: 'x' }; expect(machineFromSave(wild, ms).crane.lift).toBe(0.3);
  wild.crane = { yaw: -7, ext: -1 };
  expect(machineFromSave(wild, ms).crane).toEqual({ yaw: -7 + 2 * Math.PI, ext: extMinAt(-7 + 2 * Math.PI, ms), lift: 0.3, drop: 2 });
  wild.crane = { yaw: 'x', ext: NaN };
  expect(machineFromSave(wild, ms).crane).toEqual({ yaw: 0, ext: 3, lift: 0.3, drop: 2 });
  delete wild.crane;
  expect(machineFromSave(wild, ms).crane).toEqual({ yaw: 0, ext: 3, lift: 0.3, drop: 2 });
});
test('entryKind (designer change 2026-12-17): the crane seat at the right side by the ladder, the cab only from its rear wall forwards, nothing from the back, never through a wall or without the key', () => {
  const ms = msFor(), m = parkedAt(), spot = modelGround(m, ms.spot.x, ms.spot.z, new THREE.Vector3());
  const at = (x, z) => modelGround(m, x, z, new THREE.Vector3());
  expect(entryKind(spot, m, ms, spot, [])).toBe('crane');
  expect(entryKind(at(ms.spot.x, ms.spot.z - 1.2), m, ms, spot, [])).toBe('crane'); // 1.2 m behind the spot, still in the seat range
  expect(entryKind(at(ms.spot.x, ms.spot.z - 1.6), m, ms, spot, [])).toBe(null); // out of the seat range, beside the bed: nothing
  expect(entryKind(at(ms.spot.x, ms.cabRear + 0.1), m, ms, spot, [])).toBe('cab'); // the same side but ahead of the cab's rear wall: the door
  expect(entryKind(at(ms.spot.x, ms.cabRear - 0.1), m, ms, spot, [])).toBe('crane'); // and just behind that line: the seat
  expect(entryKind(at(0, ms.radius + 1), m, ms, spot, [])).toBe('cab'); // in front
  expect(entryKind(at(ms.radius + 1, ms.cabRear + 0.5), m, ms, spot, [])).toBe('cab'); // beside the cab (left)
  expect(entryKind(at(-(ms.radius + 1), ms.cabRear + 0.2), m, ms, spot, [])).toBe('cab'); // beside the cab on the door side
  expect(entryKind(at(ms.radius + 1, ms.cabRear - 0.2), m, ms, spot, [])).toBe(null); // beside the bed on the left: nothing
  expect(entryKind(at(0, -ms.radius - 0.5), m, ms, spot, [])).toBe(null); // the back of the machine: nothing any more (the chest and the reel live there)
  expect(entryKind(at(0, MACHINE.looks[0].body.tail - 1), m, ms, spot, [])).toBe(null);
  expect(entryKind(at(ms.radius + 1, -ms.radius), m, ms, spot, [])).toBe(null); // the rear left corner
  expect(entryKind(at(ms.radius + 4, 0), m, ms, spot, [])).toBe(null);
  // the two zones never overlap: scan a grid round the machine; ahead of the cab's rear wall only 'cab' or nothing, behind it only 'crane' or nothing
  for (let x = -6; x <= 6; x += 0.5) for (let z = -6; z <= 6; z += 0.5) {
    const k = entryKind(at(x, z), m, ms, spot, []), f = forwardOf(at(x, z), m);
    if (f >= ms.cabRear) expect(k).not.toBe('crane'); else expect(k).not.toBe('cab');
  }
  expect(entryKind(spot, m, { ...ms, owned: false }, spot, [])).toBe(null);
  expect(entryKind(spot, { ...m, placed: false }, ms, spot, [])).toBe(null);
  expect(forwardOf(at(1, 2.5), m)).toBeCloseTo(2.5, 2); expect(forwardOf(at(-3, -4), m)).toBeCloseTo(-4, 2);
});
test('the crane post stands directly behind the cab in front of the bed on the centre line, the seat behind it a little to the right, the spot at the ladder\'s foot on the right side outside the circle', () => {
  const k = [1, 1.47, 2.13], s = [0.9, 1.25, 1.8];
  MACHINE.looks.forEach((l, i) => {
    expect(l.post.x).toBe(0); expect(l.post.z).toBeLessThan(l.cabRear); expect(l.post.z + 0.22 * s[i]).toBeLessThan(l.cabRear); // on the middle line, the column's foot clear of the cab's rear wall
    expect(l.post.z - 0.22 * s[i]).toBeGreaterThan(l.body.bed[1]); // and clear of the bed in front of it
    expect(l.eyeSide).toBeLessThan(0); expect(l.eyeSide).toBeGreaterThan(-0.3 * Math.sqrt(k[i])); expect(l.eyeBack).toBeGreaterThan(0.22 * s[i]); // the seat behind the column (between it and the bed), a little to its right
    expect(l.spot.x).toBeLessThan(-l.radius); expect(l.spot.z).toBeLessThan(l.cabRear); expect(l.spot.z).toBeGreaterThan(l.body.bed[1] - 0.5); // outside the circle on the right, behind the cab's rear wall
    expect(l.extMin).toBeGreaterThanOrEqual(MACHINE.craneExtMin * l.craneS - 1e-9); // the shortest reach keeps the grab clear of the column and the seat beside it
  });
});
test('craneTarget from the new post: straight back at yaw 0, ext metres behind the rear deck for every look', () => {
  for (let look = 0; look < 3; look++) {
    const ms = { ...msFor(), ...MACHINE.looks[look] }, m = parkedAt(); m.crane.yaw = 0; m.crane.ext = 6;
    const out = craneTarget(m, ms, new THREE.Vector3()), f = forwardOf(out, m), post = postDir(m, ms, new THREE.Vector3());
    expect(f).toBeCloseTo(ms.post.z - 6, 1); expect(groundDistance(m.pos, post)).toBeCloseTo(Math.hypot(ms.post.x, ms.post.z), 1);
    expect(groundDistance(post, out)).toBeCloseTo(6, 1);
  }
});
test('crane lift: Space raises, Shift lowers at craneLiftSpeed per second (gently scaled by the crane speed), clamped 0..1, ignored during a grab', () => {
  const ms = msFor(), m = newMachine();
  expect(m.crane.lift).toBe(0.3);
  const L = MACHINE.craneLiftSpeed; expect(L).toBe(0.3);
  expect(steerCrane(m, { jump: true }, 0.2, ms)).toBe(true); expect(m.crane.lift).toBeCloseTo(0.3 + L * 0.2);
  steerCrane(m, { sprint: true }, 0.4, ms); expect(m.crane.lift).toBeCloseTo(0.3 - L * 0.2);
  steerCrane(m, { jump: true, sprint: true }, 1, ms); expect(m.crane.lift).toBeCloseTo(0.3 - L * 0.2); // both: nothing
  for (let i = 0; i < 50; i++) steerCrane(m, { jump: true }, 0.1, ms);
  expect(m.crane.lift).toBe(1); expect(steerCrane(m, { jump: true }, 0.1, ms)).toBe(false);
  for (let i = 0; i < 50; i++) steerCrane(m, { sprint: true }, 0.1, ms);
  expect(m.crane.lift).toBe(0);
  const fast = { ...ms, grabTime: 0.5 }, k = Math.pow(2, 0.35); steerCrane(m, { jump: true }, 0.2, fast); expect(m.crane.lift).toBeCloseTo(L * k * 0.2); // x 2^0.35 (designer change 2026-12-18)
  m.grabT = 0.5; expect(steerCrane(m, { jump: true }, 1, ms)).toBe(false); expect(m.crane.lift).toBeCloseTo(L * k * 0.2);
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

describe('the grab on its cable (crane.drop)', () => {
  const lookStats = (look) => ({ ...msFor(), look });
  it('starts halfway-ish and always inside 0 .. craneDropMax, for all three looks', () => {
    for (const look of [0, 1, 2]) {
      const ms = lookStats(look), m = newMachine();
      expect(m.crane.drop).toBe(2);
      const max = craneDropMax(m, ms);
      expect(max).toBeGreaterThan(3); expect(max).toBeLessThan(7);
      expect(m.crane.drop).toBeGreaterThan(0.25 * max); expect(m.crane.drop).toBeLessThan(0.75 * max);
    }
  });
  it('R / F move it at craneDropSpeed m/s gently scaled by the crane speed, the wheel 0.4 m a notch, and it clamps at both ends', () => {
    const ms = lookStats(2), m = newMachine(), max = craneDropMax(m, ms);
    const D = MACHINE.craneDropSpeed; expect(D).toBe(1.2);
    expect(steerCrane(m, { cableUp: true }, 0.25, ms)).toBe(true); expect(m.crane.drop).toBeCloseTo(2 + D * 0.25);
    steerCrane(m, { cableDown: true }, 0.5, ms); expect(m.crane.drop).toBeCloseTo(2 - D * 0.25);
    steerCrane(m, { cableUp: true, cableDown: true }, 1, ms); expect(m.crane.drop).toBeCloseTo(2 - D * 0.25); // both: nothing
    steerCrane(m, { wheel: 2 }, 0.016, ms); expect(m.crane.drop).toBeCloseTo(2 - D * 0.25 + 0.8);
    steerCrane(m, { wheel: -1 }, 0.016, ms); expect(m.crane.drop).toBeCloseTo(2 - D * 0.25 + 0.4);
    steerCrane(m, { cableDown: true }, 10, ms); expect(m.crane.drop).toBe(0);
    expect(steerCrane(m, { cableDown: true }, 1, ms)).toBe(false);
    steerCrane(m, { cableUp: true }, 100, ms); expect(m.crane.drop).toBe(max);
    steerCrane(m, { wheel: 50 }, 0.016, ms); expect(m.crane.drop).toBe(max);
    const fast = { ...msFor({ mspeed: 2 }), look: 2 }, m2 = newMachine();
    steerCrane(m2, { cableUp: true }, 0.1, fast); expect(m2.crane.drop).toBeCloseTo(2 + D * Math.pow(2, 0.35) * 0.1);
  });
  it('is ignored while a grab runs', () => {
    const ms = lookStats(0), m = newMachine(); m.grabT = 0.4;
    expect(steerCrane(m, { cableUp: true, wheel: 3 }, 1, ms)).toBe(false); expect(m.crane.drop).toBe(2);
  });
  it('the limit follows the boom: a lower lift or a shorter arm pulls a high grab back down', () => {
    const ms = lookStats(0), m = newMachine();
    m.crane.lift = 1; m.crane.ext = 6; steerCrane(m, { cableUp: true }, 100, ms);
    const high = m.crane.drop; expect(high).toBe(craneDropMax(m, ms));
    steerCrane(m, { jump: false, sprint: true }, 0.5 / MACHINE.craneLiftSpeed, ms); // boom down (lift 0.5 less)
    expect(m.crane.lift).toBeCloseTo(0.5); expect(m.crane.drop).toBeLessThan(high); expect(m.crane.drop).toBeCloseTo(craneDropMax(m, ms));
    steerCrane(m, { moveZ: -1 }, 5, ms); expect(m.crane.ext).toBeCloseTo(ms.extMin, 9);
    expect(m.crane.drop).toBeCloseTo(craneDropMax(m, ms)); expect(m.crane.drop).toBeGreaterThanOrEqual(0);
    m.crane.drop = 99; expect(clampCraneDrop(m, ms)).toBe(true); expect(m.crane.drop).toBeCloseTo(craneDropMax(m, ms));
    expect(clampCraneDrop(m, ms)).toBe(false);
  });
  it('the jaws never reach the tip: resting height + drop + the jaws + the shortest cable fits under the boom tip', () => {
    for (const look of [0, 1, 2]) for (const lift of [0, 0.5, 1]) for (const ext of [1.5, 3, 9, 18]) {
      const ms = lookStats(look), m = newMachine(), lk = MACHINE.looks[look]; m.crane.lift = lift; m.crane.ext = ext;
      const tip = lk.cranePy + boomRise(ext, lift, lk.craneS);
      expect(craneDropMax(m, ms)).toBeGreaterThanOrEqual(0);
      expect(MACHINE.craneRest + craneDropMax(m, ms) + 0.61 * lk.craneS + MACHINE.craneCableMin * lk.craneS).toBeLessThanOrEqual(tip + 1e-9);
    }
  });
  it('saved, clamped on load, default for old saves and bad values', () => {
    const ms = lookStats(1), m = parkedAt(); m.crane.drop = 1.25;
    expect(machineFromSave(JSON.parse(JSON.stringify(machineToSave(m))), ms).crane.drop).toBeCloseTo(1.25);
    const wild = machineToSave(m);
    wild.crane = { yaw: 0, ext: 3, lift: 0.3, drop: 99 }; expect(machineFromSave(wild, ms).crane.drop).toBeCloseTo(craneDropMax(newMachine(), ms));
    wild.crane = { yaw: 0, ext: 3, lift: 0.3, drop: -4 }; expect(machineFromSave(wild, ms).crane.drop).toBe(0);
    wild.crane = { yaw: 0, ext: 3, lift: 0.3, drop: 'x' }; expect(machineFromSave(wild, ms).crane.drop).toBe(2);
    wild.crane = { yaw: 0, ext: 3, lift: 0.3 }; expect(machineFromSave(wild, ms).crane.drop).toBe(2); // an older save
    delete wild.crane; expect(machineFromSave(wild, ms).crane.drop).toBe(2);
    wild.crane = { yaw: 0, ext: 18, lift: 0, drop: 5 }; const back = machineFromSave(wild, ms); expect(back.crane.drop).toBeCloseTo(craneDropMax(back, ms)); // clamped against the loaded boom
  });
});

describe('the hand-operated grab: the arm swings round, picks sand out of the bed and lets it go', () => {
  const lk = (look) => ({ ...msFor({ mbed: 3, mgrab: 2, mtank: 3, mreach: 2 }), ...MACHINE.looks[look], look });
  const flat = { groundHeight: () => 0, walkable: () => true };
  const over = (m, ms, x = 0.1, z = (ms.body.bed[0] + ms.body.bed[1]) / 2) => { // aim the arm so the ring lies over the bed's model position (x, z)
    const p = ms.post, dx = p.x - x, dz = p.z - z; m.crane.ext = Math.hypot(dx, dz); m.crane.yaw = Math.atan2(dx, dz); return m;
  };
  const ready = (look = 0) => { const ms = lk(look), m = parkedAt(); m.bed = 100; m.fuel = 10; return { ms, m }; };
  it('yaw wraps round -PI..PI with no stop; swung towards the front it stops where the ring would pass the cab\'s rear wall (behind it and to both sides it turns freely)', () => {
    expect(wrapYaw(0)).toBe(0); expect(wrapYaw(Math.PI * 2)).toBeCloseTo(0, 12); expect(wrapYaw(3.5)).toBeCloseTo(3.5 - 2 * Math.PI, 12); expect(wrapYaw(-3.5)).toBeCloseTo(-3.5 + 2 * Math.PI, 12);
    const ms = lk(0), m = newMachine();
    for (let i = 0; i < 200; i++) { steerCrane(m, { moveX: -1 }, 0.05, ms); expect(Math.abs(m.crane.yaw)).toBeLessThanOrEqual(Math.PI + 1e-9); }
    m.crane.yaw = 0; m.crane.ext = 3; for (let i = 0; i < 200; i++) steerCrane(m, { moveX: -1 }, 0.05, ms); // A for ten seconds: it goes round to the line of the cab and stops
    expect(m.crane.yaw).toBeGreaterThan(Math.PI / 2 - 0.1); expect(m.crane.yaw).toBeLessThan(Math.PI * 0.75); expect(craneBlocked(ms, m.crane.yaw, m.crane.ext)).toBe(false);
    m.crane.yaw = 0; steerCrane(m, { moveX: 1 }, 1.0, ms); expect(m.crane.yaw).toBeCloseTo(-MACHINE.craneYawSpeed, 6); // D turns freely to the other side
  });
  it('the shortest arm follows the swing: the look\'s extMin straight back, never below the turret\'s clearance, and the grab always keeps its distance from the eye beside the column', () => {
    for (let look = 0; look < 3; look++) {
      const ms = lk(look), l = MACHINE.looks[look], D = Math.hypot(l.eyeSide, l.extMin - l.eyeBack);
      expect(extMinAt(0, ms)).toBeCloseTo(l.extMin, 9);
      for (let y = -Math.PI; y <= Math.PI; y += 0.1) {
        const e = extMinAt(y, ms); expect(e).toBeGreaterThanOrEqual(MACHINE.craneExtMin * l.craneS - 1e-9);
        const gx = -e * Math.sin(y), gz = l.post.z - e * Math.cos(y); // ring position vs the eye (post + eyeSide, - eyeBack)
        expect(Math.hypot(gx - l.eyeSide, gz - (l.post.z - l.eyeBack))).toBeGreaterThanOrEqual(D - 1e-6); // (or the turret's clearance is the larger limit)
      }
      expect(extMinAt(Math.PI / 2, ms)).toBeGreaterThanOrEqual(extMinAt(-Math.PI / 2, ms) - 1e-9); // the right side (the seat's side) needs at least as much room as the left (the turret's own clearance may be the limit on both)
    }
  });
  it('the ring never goes ahead of the cab\'s rear wall: a swing or a push that would end there is refused; a load puts a blocked saved arm straight back', () => {
    for (let look = 0; look < 3; look++) {
      const ms = lk(look), l = MACHINE.looks[look], m = newMachine();
      expect(craneBlocked(ms, Math.PI, 1)).toBe(true); expect(craneBlocked(ms, Math.PI, 12)).toBe(true); expect(craneBlocked(ms, 0, 3)).toBe(false); expect(craneBlocked(ms, Math.PI / 2, 3)).toBe(false); expect(craneBlocked(ms, -Math.PI / 2, 3)).toBe(false); // over the cab / far in front / straight back / out to either side level with the column
      m.crane.yaw = 1.2; m.crane.ext = 2 * l.craneS; // (an arm to the side)
      const before = m.crane.yaw; for (let i = 0; i < 200; i++) steerCrane(m, { moveX: -1 }, 0.05, ms); // swing A (towards the front) as far as it goes
      expect(craneBlocked(ms, m.crane.yaw, m.crane.ext)).toBe(false); expect(m.crane.yaw).toBeGreaterThan(before); expect(m.crane.yaw).toBeLessThan(Math.PI); // it stopped at the cab
      const sv = machineToSave(Object.assign(parkedAt(), { crane: { yaw: Math.PI, ext: 1, lift: 0.3, drop: 2 } }));
      const back = machineFromSave(sv, ms); expect(back.crane.yaw).toBe(0); expect(back.crane.ext).toBeGreaterThanOrEqual(extMinAt(0, ms) - 1e-9);
    }
  });
  it('craneLocal and overBed: the ring is over the bed only inside its walls (pulled in by the jaws)', () => {
    for (let look = 0; look < 3; look++) {
      const ms = lk(look), b = MACHINE.looks[look].body, m = newMachine(), mid = (b.bed[0] + b.bed[1]) / 2;
      over(m, ms, 0, mid); const p = craneLocal(m, ms); expect(p.x).toBeCloseTo(0, 9); expect(p.z).toBeCloseTo(mid, 9); expect(overBed(m, ms)).toBe(true);
      over(m, ms, b.hw + 0.5, mid); expect(overBed(m, ms)).toBe(false); // beside the machine
      over(m, ms, 0, b.bed[0] + 0.02); expect(overBed(m, ms)).toBe(false); // over the rear wall
      over(m, ms, 0, b.bed[1] - 0.02); expect(overBed(m, ms)).toBe(false); // over the front wall
      over(m, ms, b.hw - 0.05 - b.tk - 0.05, mid); expect(overBed(m, ms)).toBe(false); // too close to a side wall for the open jaws
      m.crane.yaw = 0; m.crane.ext = 12; expect(overBed(m, ms)).toBe(false); // straight back, far out (the default 3 m already reaches over the giant's bed)
    }
  });
  it('the sand surface: the floor with an empty bed, rising with the fill to just under the rim, a gentle mound only near full', () => {
    for (let look = 0; look < 3; look++) {
      const l = MACHINE.looks[look], b = l.body, sd = bedSand(l), mid = (b.bed[0] + b.bed[1]) / 2, floor = b.deck + 0.12 * b.k, edge = sd.hw * 0.999;
      expect(bedSurface(l, 0, 0, mid)).toBeCloseTo(floor, 9);
      expect(sd.full).toBeLessThan(b.deck + b.bed[2]); expect(sd.full).toBeGreaterThan(b.deck + b.bed[2] - 0.1 * b.k); // full: just under the wall tops
      for (const f of [0.2, 0.5, 0.7]) { expect(bedSurface(l, f, 0, mid)).toBeCloseTo(bedSandLevel(sd, f), 9); expect(bedSurface(l, f, edge, mid)).toBeCloseTo(bedSurface(l, f, 0, mid), 9); } // flat, wall to wall
      expect(bedSurface(l, 0.2, 0, mid)).toBeLessThan(bedSurface(l, 0.8, 0, mid));
      const top = bedSurface(l, 1, 0, mid); expect(top - sd.full).toBeCloseTo(sd.mound, 9); expect(sd.mound).toBeLessThanOrEqual(0.2); expect(sd.mound).toBeGreaterThanOrEqual(0.05);
      expect(bedSurface(l, 1, edge, mid)).toBeCloseTo(sd.full, 3); // the mound dies out at the walls
      expect(bedSurface(l, 1, 0, mid)).toBeGreaterThan(bedSurface(l, 1, 0.5 * sd.hw, mid));
      expect(sd.hw).toBeLessThan(b.hw - 0.05 - b.tk); expect(sd.z0).toBeGreaterThan(b.bed[0] + b.tk); expect(sd.z1).toBeLessThan(b.bed[1] - b.tk); // inside the walls by a margin
    }
  });
  it('the jaws\' floor: sand over the bed, the rim over its walls, the deck / cab / wheels over the rest of the machine, 0 beside it', () => {
    for (let look = 0; look < 3; look++) {
      const l = MACHINE.looks[look], b = l.body, mid = (b.bed[0] + b.bed[1]) / 2;
      expect(jawFloorAt(l, 0.5, 0, mid)).toBeCloseTo(bedSurface(l, 0.5, 0, mid), 9);
      expect(jawFloorAt(l, 0.5, 0, b.bed[0])).toBeGreaterThan(b.deck + b.bed[2]); // over the wall: higher than the wall's top
      expect(jawFloorAt(l, 0.5, 0, (b.cab[0] + b.cab[1]) / 2)).toBeGreaterThan(b.cab[3]); // over the cab roof
      expect(jawFloorAt(l, 0.5, b.hw + 0.4, 0)).toBeGreaterThan(b.gear[2] - 0.01); // over a wheel
      expect(jawFloorAt(l, 0.5, 0, b.tail + 0.3)).toBeGreaterThan(b.deck); // over the rear deck
      expect(jawFloorAt(l, 0.5, b.gear[0] + 1.5, 0)).toBe(0); expect(jawFloorAt(l, 0.5, 0, b.tail - 1)).toBe(0); expect(jawFloorAt(l, 0.5, 0, b.hl + 1)).toBe(0);
    }
  });
  it('pick: needs the ring over the bed, sand in it, the jaws down at the sand and some fuel', () => {
    const { m, ms } = ready();
    expect(pickBlock(m, ms)).toBe('away'); // the default arm is straight back, off the machine
    over(m, ms); m.crane.drop = 0;
    expect(jawTip(m, ms)).toBeCloseTo(jawFloor(m, ms), 9); // lowered: the jaws stop at the sand
    expect(pickBlock(m, ms)).toBeNull();
    m.crane.drop = jawFloor(m, ms) - MACHINE.craneRest + MACHINE.pickTol - 0.02; expect(pickBlock(m, ms)).toBeNull(); // a little high, within the tolerance (the drop is metres above the resting height)
    m.crane.drop = jawFloor(m, ms) - MACHINE.craneRest + MACHINE.pickTol + 0.1; expect(pickBlock(m, ms)).toBe('high');
    m.crane.drop = 0; m.bed = 0; expect(pickBlock(m, ms)).toBe('empty');
    m.bed = 100; m.fuel = 0; expect(pickBlock(m, ms)).toBe('nofuel');
    m.fuel = 5; m.grabLoad = 3; expect(pickBlock(m, ms)).toBe('loaded');
    m.grabLoad = 0; m.grabT = 0.3; expect(pickBlock(m, ms)).toBe('busy');
    m.grabT = 0; over(m, ms, 3, -0.6); expect(pickBlock(m, ms)).toBe('away');
  });
  it('over the bed the jaws never go below the sand, even with the cable all the way down', () => {
    for (let look = 0; look < 3; look++) {
      const { m, ms } = ready(look), b = MACHINE.looks[look].body; over(m, ms, 0, (b.bed[0] + b.bed[1]) / 2); m.crane.drop = 0;
      expect(jawTip(m, ms)).toBeGreaterThanOrEqual(b.deck + 0.12 * b.k); expect(jawTip(m, ms)).toBeGreaterThan(MACHINE.craneRest + 0.5);
      m.bed = 0; expect(jawTip(m, ms)).toBeGreaterThanOrEqual(b.deck + 0.12 * b.k); // an empty bed: the floor
    }
  });
  it('pick amount: min(grab, bed) leaves the bed into the jaws, a little fuel burns and the animation runs', () => {
    const { m, ms } = ready(); over(m, ms); m.crane.drop = 0;
    expect(pickSand(m, ms)).toBe(ms.grab); expect(m.grabLoad).toBe(ms.grab); expect(m.bed).toBeCloseTo(100 - ms.grab);
    expect(m.fuel).toBeCloseTo(10 - MACHINE.grabFuel); expect(m.grabT).toBe(ms.grabTime);
    const n = parkedAt(); n.bed = 8; n.fuel = 5; over(n, ms); n.crane.drop = 0;
    expect(pickSand(n, ms)).toBe(8); expect(n.grabLoad).toBe(8); expect(n.bed).toBe(0);
  });
  it('drop: the jaws\' amount lands at the ring (not from the bed); refused over the machine, with nothing in the jaws, out of reach or in deep water', () => {
    const { m, ms } = ready(); m.grabLoad = 12; m.crane.yaw = 0; m.crane.ext = 4;
    const t = craneTarget(m, ms, new THREE.Vector3());
    expect(grabBlock(m, flat, t, ms)).toBeNull();
    const hf = new Heightfield(), sea = dirFromPole(100, 1), mm = parkedAt(); mm.pos.copy(sea); mm.grabLoad = 12; mm.bed = 70;
    expect(finishGrab(mm, hf, sea, ms)).toMatchObject({ used: expect.closeTo(12, 5), toBed: false }); expect(mm.grabLoad).toBe(0); expect(mm.bed).toBe(70);
    m.crane.yaw = 0; m.crane.ext = 4; m.grabLoad = 0; expect(grabBlock(m, flat, t, ms)).toBe('empty');
    m.grabLoad = 5; over(m, ms, ms.body.hw + 0.4, 0); expect(grabBlock(m, flat, t, ms)).toBe('machine'); // over a wheel
    m.crane.yaw = 0; m.crane.ext = ms.reach; expect(grabBlock(m, flat, modelGround(m, 0, -ms.reach - 9), ms)).toBe('reach');
  });
  it('drop back into the bed: over it the load goes into the bed up to bedMax, the rest stays in the jaws; a full bed refuses', () => {
    const { m, ms } = ready(); over(m, ms); m.grabLoad = 20; m.bed = 100;
    expect(grabBlock(m, flat, craneTarget(m, ms, new THREE.Vector3()), ms)).toBeNull();
    expect(finishGrab(m, flat, craneTarget(m, ms, new THREE.Vector3()), ms)).toMatchObject({ used: 20, toBed: true }); expect(m.bed).toBe(120); expect(m.grabLoad).toBe(0);
    m.bed = ms.bedMax - 5; m.grabLoad = 20; finishGrab(m, flat, craneTarget(m, ms, new THREE.Vector3()), ms);
    expect(m.bed).toBe(ms.bedMax); expect(m.grabLoad).toBeCloseTo(15);
    expect(grabBlock(m, flat, craneTarget(m, ms, new THREE.Vector3()), ms)).toBe('full');
  });
  it('save and load: grabLoad is kept, clamped to the grab size, 0 for old saves and junk', () => {
    const ms = lk(0), m = parkedAt(); m.grabLoad = 13;
    expect(machineFromSave(JSON.parse(JSON.stringify(machineToSave(m))), ms).grabLoad).toBe(13);
    const d = machineToSave(m);
    d.grabLoad = 9999; expect(machineFromSave(d, ms).grabLoad).toBe(ms.grab);
    d.grabLoad = -5; expect(machineFromSave(d, ms).grabLoad).toBe(0);
    d.grabLoad = 'x'; expect(machineFromSave(d, ms).grabLoad).toBe(0);
    delete d.grabLoad; expect(machineFromSave(d, ms).grabLoad).toBe(0);
    expect(newMachine().grabLoad).toBe(0);
  });
  it('the load stays in the jaws when the machine is parked again', () => {
    const m = parkedAt(); m.grabLoad = 7; parkMachine(m, m.pos, m.heading, 100); expect(m.grabLoad).toBe(7);
  });
});

describe('the pour pipe (the Machine grab column\'s top step): no jaws, sand pours from the bed at the ring', () => {
  const pipe = (extra = {}) => { const ms = { ...msFor({ mbed: 3, mgrab: 3, mtank: 3, mreach: 2, ...extra }) }; return { ...ms, ...MACHINE.looks[ms.look], look: ms.look }; };
  const flat = { groundHeight: () => 0, walkable: () => true };
  const setup = () => { const ms = pipe(), m = parkedAt(); m.bed = 100; m.fuel = 10; m.crane.yaw = 0; m.crane.ext = 9; return { ms, m, t: craneTarget(m, ms, new THREE.Vector3()) }; };
  it('stats: pipe true, no jaws, a pour rate that follows the crane speed and a narrower spread', () => {
    const ms = pipe();
    expect(ms.pipe).toBe(true); expect(ms.grab).toBe(0); expect(ms.pourRate).toBeCloseTo(MACHINE.pourRate / ms.grabTime); expect(ms.dropRadius).toBe(MACHINE.pipeRadius);
    expect(msFor({ mgrab: 2 }).pipe).toBe(false); expect(msFor({ mgrab: 3, mspeed: 3 }).pourRate).toBeCloseTo(MACHINE.pourRate / MACHINE.crane[3]);
    expect(MACHINE.pourRate).toBe(30);
  });
  it('pouring for dt: bed decreases by rate x dt (capped by the bed), the sand lands at the ring', () => {
    const hf = new Heightfield(), sea = dirFromPole(100, 1), m = parkedAt(), ms = pipe(); m.pos.copy(sea); m.bed = 100; m.fuel = 10;
    const used = pourSand(m, hf, sea, ms, 0.2); expect(used).toBeCloseTo(ms.pourRate * 0.2, 4); expect(m.bed).toBeCloseTo(100 - ms.pourRate * 0.2, 4);
    m.bed = 2; expect(pourSand(m, hf, sea, ms, 1)).toBeCloseTo(2, 4); expect(m.bed).toBe(0);
    expect(pourSand(m, hf, sea, ms, 1)).toBe(0); expect(pourSand(m, hf, sea, ms, 0)).toBe(0);
  });
  it('pourBlock: free on open ground, refused with an empty bed, over the machine, out of reach or where no sand can lie', () => {
    const { m, ms, t } = setup();
    expect(pourBlock(m, flat, t, ms)).toBeNull();
    m.bed = 0; expect(pourBlock(m, flat, t, ms)).toBe('empty'); m.bed = 50;
    const q = pipe(); m.crane.yaw = Math.PI; m.crane.ext = 2.5; expect(pourBlock(m, flat, craneTarget(m, q, new THREE.Vector3()), q)).toBe('machine'); // over the bed
    m.crane.yaw = 0; m.crane.ext = ms.reach; expect(pourBlock(m, flat, modelGround(m, 0, -ms.reach - 9), ms)).toBe('reach');
    const deep = { groundHeight: () => -50, walkable: () => false, baseGroundHeight: () => -50 }; expect(pourBlock(m, deep, t, ms)).toBe('build');
  });
  it('a refused spot pours nothing: the bed keeps its sand when nothing can land', () => {
    const { m, ms } = setup(), deepDir = dirFromPole(160, 1), hf = new Heightfield();
    m.pos.copy(deepDir); const t = craneTarget(m, ms, new THREE.Vector3());
    if (pourBlock(m, hf, t, ms) !== null) { const before = m.bed; expect(before).toBe(100); }
    const deep = { groundHeight: () => -50, baseGroundHeight: () => -50, addSand: () => 0, addSandCells: () => 0 };
    expect(pourBlock(m, deep, t, ms)).toBe('build'); expect(pourSand(m, deep, t, ms, 1)).toBe(0); expect(m.bed).toBe(100);
  });
  it('the lair vortex (a sink, game/lair.js lairSink): the pipe pours into it however deep it is, and what it swallows leaves the bed; the jaws may drop there too', () => {
    const { m, ms, t } = setup();
    const deep = { groundHeight: () => -40, baseGroundHeight: () => -40, addSand: () => 0, addSandCells: () => 0 };
    let got = 0; const sink = { at: () => true, take: (a) => { const k = Math.min(a, 5); got += k; return k; } };
    expect(pourBlock(m, deep, t, ms, null, sink)).toBeNull();
    expect(pourBlock(m, deep, t, ms, null, { at: () => false, take: () => 0 })).toBe('build');
    expect(pourSand(m, deep, t, ms, 1, null, sink)).toBe(5); expect(got).toBe(5); expect(m.bed).toBe(95);
    const g = Object.assign(parkedAt(), { fuel: 10, grabLoad: 20 }), gs = msFor({ mbed: 3, mgrab: 2, mreach: 2 }); g.crane.yaw = 0; g.crane.ext = 9;
    const gt = craneTarget(g, gs, new THREE.Vector3());
    expect(overBed(g, gs)).toBe(false); expect(jawFloor(g, gs)).toBeLessThanOrEqual(0);
    expect(grabBlock(g, deep, gt, gs)).toBe('build'); expect(grabBlock(g, deep, gt, gs, null, sink)).toBeNull();
    expect(finishGrab(g, deep, gt, gs, null, sink).used).toBe(5); expect(g.grabLoad).toBe(15);
  });
  it('a load left in the jaws goes back into the bed on load (up to what fits) and the animation stops', () => {
    const ms = pipe(), d = machineToSave((() => { const m = parkedAt(); m.bed = 40; m.grabLoad = 25; return m; })());
    const back = machineFromSave(d, ms); expect(back.grabLoad).toBe(0); expect(back.bed).toBe(65);
    d.bed = ms.bedMax - 5; d.grabLoad = 25; expect(machineFromSave(d, ms).bed).toBe(ms.bedMax);
    const m = parkedAt(); m.bed = 10; m.grabLoad = 9; m.grabT = 0.4; expect(returnLoad(m, ms)).toBe(true); expect(m).toMatchObject({ bed: 19, grabLoad: 0, grabT: 0 }); expect(returnLoad(m, ms)).toBe(false);
    const jaws = msFor({ mgrab: 2 }); const n = parkedAt(); n.grabLoad = 5; expect(returnLoad(n, jaws)).toBe(false); expect(n.grabLoad).toBe(5);
  });
  it('an old save at the top step of the grab ladder simply has the pipe', () => {
    expect(machineStats({ levels: { machine: 1, mgrab: 3 } }).pipe).toBe(true);
    expect(machineStats({ levels: { machine: 1, mgrab: 3 } }).grab).toBe(0);
  });
});
