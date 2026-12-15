import { test, expect } from 'vitest';
import * as THREE from 'three';
import { newMachine, parkMachine, driveMachine, wetPoints, clearWalk } from '../src/game/machine.js';
import { machineStats } from '../src/game/upgrades.js';
import { segmentObstacle, OBSTACLES, MACHINE_ID, machineObstacle, setMachineObstacle, setObstacleEnabled, HANGAR_DOOR_ID, blocked } from '../src/world/collision.js';
import { Heightfield } from '../src/world/heightfield.js';
import { hangarPoint, hangarLocal, HANGAR, hutPoint, HUT, groundDistance } from '../src/world/landmarks.js';
import { PLANET_RADIUS as R, MACHINE } from '../src/config.js';

const flat = (h = 0.5) => ({ groundHeight: () => h });
const ms = (radius) => ({ radius, reach: 6 });
const north = (a = 0) => new THREE.Vector3(0, Math.cos(a), Math.sin(a));
function mk(dir, heading, fuel = 10) { const m = newMachine(); parkMachine(m, dir, heading, fuel); m.fuel = fuel; return m; }
const run = (m, input, secs, hf, st, obs = [], dt = 1 / 60) => { let last; for (let t = 0; t < Math.round(secs / dt); t++) last = driveMachine(m, input, dt, hf, st, obs); return last; };

test('W drives about 11 m along the heading and burns 1/30 fuel per second', () => {
  const m = mk(north(), new THREE.Vector3(0, 0, 1));
  const start = m.pos.clone();
  expect(driveMachine(m, { moveX: 0, moveZ: 1 }, 1, flat(), ms(1.5), []).moved).toBe(true);
  expect(groundDistance(start, m.pos)).toBeCloseTo(11, 1);
  expect(m.fuel).toBeCloseTo(10 - 1 / 30, 6);
  expect(Math.abs(m.heading.dot(m.pos))).toBeLessThan(1e-9);
  expect(m.heading.length()).toBeCloseTo(1, 9);
});
test('S backs up about 5 m, heading unchanged in meaning', () => {
  const m = mk(north(), new THREE.Vector3(0, 0, 1));
  const start = m.pos.clone();
  driveMachine(m, { moveX: 0, moveZ: -1 }, 1, flat(), ms(1.5), []);
  expect(groundDistance(start, m.pos)).toBeCloseTo(5, 1);
  expect(m.pos.z).toBeLessThan(start.z);
  expect(m.heading.z).toBeGreaterThan(0.99);
});
test('with tracks, 1 s of A turns 1.9 rad', () => {
  const m = mk(north(), new THREE.Vector3(0, 0, 1)), h = m.heading.clone();
  run(m, { moveX: -1, moveZ: 0 }, 1, flat(), { radius: 1.5, reach: 6, turn: 1.9, tracks: true });
  expect(h.angleTo(m.heading)).toBeCloseTo(1.9, 3);
});
test('with tracks, A turns left on the spot; D turns right', () => {
  const T = { radius: 1.5, reach: 6, turn: 1.4, tracks: true };
  const m = mk(north(), new THREE.Vector3(0, 0, 1));
  const p = m.pos.clone(), h = m.heading.clone();
  run(m, { moveX: -1, moveZ: 0 }, 1, flat(), T);
  expect(m.pos.distanceTo(p)).toBeLessThan(1e-9);
  expect(h.angleTo(m.heading)).toBeCloseTo(1.4, 3);
  const left = new THREE.Vector3().crossVectors(m.pos, h); // up x forward = left
  expect(m.heading.dot(left)).toBeGreaterThan(0);
  expect(m.fuel).toBeLessThan(10);
  const r = mk(north(), new THREE.Vector3(0, 0, 1));
  run(r, { moveX: 1, moveZ: 0 }, 0.5, flat(), T);
  expect(r.heading.dot(new THREE.Vector3().crossVectors(r.pos, new THREE.Vector3(0, 0, 1)))).toBeLessThan(0);
});
test('on wheels it steers like a car: no turning on the spot, W+A curves left, S+A backs round to the right', () => {
  const m = mk(north(), new THREE.Vector3(0, 0, 1)), h = m.heading.clone();
  run(m, { moveX: -1, moveZ: 0 }, 1, flat(), ms(1.5));
  expect(h.angleTo(m.heading)).toBeLessThan(1e-9); // standing still: the wheels don't turn it
  expect(m.fuel).toBe(10); // and nothing is burned
  const f = mk(north(), new THREE.Vector3(0, 0, 1)), hf0 = f.heading.clone(), p0 = f.pos.clone();
  run(f, { moveX: -1, moveZ: 1 }, 0.5, flat(), ms(1.5));
  expect(f.pos.distanceTo(p0)).toBeGreaterThan(0);
  expect(f.heading.dot(new THREE.Vector3().crossVectors(f.pos, hf0))).toBeGreaterThan(0); // nose swung left
  const b = mk(north(), new THREE.Vector3(0, 0, 1)), hb0 = b.heading.clone();
  run(b, { moveX: -1, moveZ: -1 }, 0.5, flat(), ms(1.5));
  expect(b.heading.dot(new THREE.Vector3().crossVectors(b.pos, hb0))).toBeLessThan(0); // backing with A: the nose swings right, like a car
});
test('no fuel: nothing moves', () => {
  const m = mk(north(), new THREE.Vector3(0, 0, 1), 0);
  const p = m.pos.clone(), h = m.heading.clone();
  expect(driveMachine(m, { moveX: 1, moveZ: 1 }, 1, flat(), ms(1.5), [])).toEqual({ moved: false, reason: 'nofuel' });
  expect(m.pos.equals(p) && m.heading.equals(h)).toBe(true);
});
test('target under water is refused as deep', () => {
  const m = mk(north(), new THREE.Vector3(0, 0, 1)), p = m.pos.clone();
  const hf = { groundHeight: () => -0.2 };
  expect(driveMachine(m, { moveX: 0, moveZ: 1 }, 0.1, hf, ms(1.5), [])).toEqual({ moved: false, reason: 'deep' });
  expect(m.pos.equals(p)).toBe(true);
});
test('land whose front edge is sea is refused as deep', () => {
  const m = mk(north(), new THREE.Vector3(0, 0, 1));
  const edge = 1.0 / R; // sea beyond 1 m ahead of the centre: a 0.1 s step (1.1 m) lands on land but the front edge (+1.5 m) is in water
  const hf = { groundHeight: (d) => (Math.atan2(d.z, d.y) > edge ? -1 : 0.5) };
  expect(driveMachine(m, { moveX: 0, moveZ: 1 }, 0.1, hf, ms(1.5), [])).toEqual({ moved: false, reason: 'deep' });
  expect(driveMachine(m, { moveX: 0, moveZ: -1 }, 0.1, hf, ms(1.5), []).moved).toBe(true); // reversing away works
});
test('a circle 3 m ahead stops a radius-1.5 machine before its edge', () => {
  const m = mk(north(), new THREE.Vector3(0, 0, 1));
  const obs = [{ kind: 'circle', dir: north(3 / R), radius: 0.5, top: Infinity }];
  const last = run(m, { moveX: 0, moveZ: 1 }, 2, flat(), ms(1.5), obs);
  expect(last).toEqual({ moved: false, reason: 'blocked' });
  expect(groundDistance(m.pos, obs[0].dir)).toBeGreaterThanOrEqual(2 - 1e-6);
});
test("the machine's own obstacle entry never blocks itself", () => {
  const m = mk(north(), new THREE.Vector3(0, 0, 1));
  setMachineObstacle(m.pos, 1.5, true);
  try {
    expect(driveMachine(m, { moveX: 0, moveZ: 1 }, 0.1, flat(), ms(1.5), [machineObstacle]).moved).toBe(true);
    expect(machineObstacle.top).toBe(Infinity); // restored
    expect(machineObstacle.id).toBe(MACHINE_ID);
  } finally { setMachineObstacle(m.pos, 1.5, false); }
  expect(OBSTACLES).toContain(machineObstacle);
  expect(machineObstacle.top).toBe(-Infinity);
});
test('blocked() takes the mover radius', () => {
  const obs = [{ kind: 'circle', dir: north(), radius: 0.5, top: Infinity }];
  const d = north(2 / R);
  expect(blocked(d, 0, obs)).toBe(false);
  expect(blocked(d, 0, obs, 3.2)).toBe(true);
});

// ---- the hangar and the hut (real obstacles, the door rolled up) ----
const hf = new Heightfield();
const cz = HANGAR.hd - HANGAR.t / 2;
function driveLocal(x, z, dx, dz, st, secs, input = { moveX: 0, moveZ: 1 }) {
  const p = hangarPoint(x, z), a = hangarPoint(x + dx, z + dz);
  const m = mk(p, a.clone().sub(p), 100);
  const dt = 1 / 30; let last;
  for (let t = 0; t < secs / dt; t++) last = driveMachine(m, input, dt, hf, st, OBSTACLES);
  return { m, last, local: hangarLocal(m.pos) };
}
test('the giant machine drives through the hangar door from outside to the inside', () => {
  setObstacleEnabled(HANGAR_DOOR_ID, false);
  try {
    const { local } = driveLocal(0, cz + 6, 0, -1, ms(3.2), 1);
    expect(local.z).toBeLessThan(cz - 1);
    expect(Math.abs(local.x)).toBeLessThan(HANGAR.hw);
  } finally { setObstacleEnabled(HANGAR_DOOR_ID, true); }
});
test('driving sideways into a hangar side wall is blocked', () => {
  setObstacleEnabled(HANGAR_DOOR_ID, false);
  try {
    const { local, last } = driveLocal(0, 0, 1, 0, ms(3.2), 2);
    expect(last.reason).toBe('blocked');
    expect(local.x).toBeLessThan(HANGAR.hw - HANGAR.t / 2);
  } finally { setObstacleEnabled(HANGAR_DOOR_ID, true); }
});
test('the hut stops the machine', () => {
  const from = hutPoint(0, HUT.hd + 8), to = hutPoint(0, HUT.hd + 7);
  const m = mk(from, to.clone().sub(from), 100);
  let last;
  for (let t = 0; t < 120; t++) last = driveMachine(m, { moveX: 0, moveZ: 1 }, 1 / 30, hf, ms(1.5), OBSTACLES);
  expect(last.reason).toBe('blocked');
  expect(groundDistance(m.pos, hutPoint(0, HUT.hd))).toBeGreaterThan(1.5);
});

// ---- review fix I1: the whole circle stays on land ----
const mx_ = (d) => (d.x / d.y) * R, mz_ = (d) => (d.z / d.y) * R; // metres east / north of the north pole spot (small distances)
test('driving parallel to a shoreline that creeps in stops before the side goes over the sea', () => {
  const m = mk(north(), new THREE.Vector3(0, 0, 1), 100);
  const hf = { groundHeight: (d) => (mx_(d) < 3 - 0.02 * mz_(d) ? 0.5 : -1) }; // land to the right up to 3 m, the shore comes in 2 cm per metre
  const last = run(m, { moveX: 0, moveZ: 1 }, 20, hf, ms(1.5));
  expect(last.moved).toBe(false); expect(last.reason).toBe('deep');
  expect(mz_(m.pos)).toBeGreaterThan(30); // it drove a good way first
  expect(wetPoints(m.pos, m.heading, 1.5, hf)).toBe(0);
  expect(mx_(m.pos) + 1.5).toBeLessThanOrEqual(3 - 0.02 * mz_(m.pos) + 0.05);
});
test('coming in at 45 degrees stops with the whole circle on land', () => {
  const m = mk(north(), new THREE.Vector3(0, 0, 1), 100);
  const hf = { groundHeight: (d) => ((mx_(d) + mz_(d)) / Math.SQRT2 < 20 ? 0.5 : -1) };
  const last = run(m, { moveX: 0, moveZ: 1 }, 5, hf, ms(1.5));
  expect(last).toEqual({ moved: false, reason: 'deep' });
  expect(wetPoints(m.pos, m.heading, 1.5, hf)).toBe(0);
  expect(mz_(m.pos)).toBeGreaterThan(20 / Math.SQRT2 * 0); // moved
  expect((mx_(m.pos) + mz_(m.pos)) / Math.SQRT2).toBeGreaterThan(20 - 1.5 - 0.3); // and stopped close to the shore, not far from it
  expect(run(m, { moveX: 0, moveZ: -1 }, 0.5, hf, ms(1.5)).moved).toBe(true); // reversing away works
});
test('a turn that swings the circle over the sea is undone', () => {
  const m = mk(north(), new THREE.Vector3(0, 0, 1), 100), h0 = m.heading.clone();
  const a = (22.5 * Math.PI) / 180, cx = 1.5 * Math.sin(a), cz = 1.5 * Math.cos(a); // a small pool between the 0 and 45 degree rim points
  const hf = { groundHeight: (d) => (Math.hypot(mx_(d) - cx, mz_(d) - cz) < 0.2 ? -1 : 0.5) };
  expect(wetPoints(m.pos, m.heading, 1.5, hf)).toBe(0);
  const last = run(m, { moveX: 1, moveZ: 0 }, 0.5, hf, { ...ms(1.5), tracks: true });
  expect(last.reason).toBe('deep');
  expect(wetPoints(m.pos, m.heading, 1.5, hf)).toBe(0);
  expect(h0.angleTo(m.heading)).toBeLessThan(a);
});
test('wetPoints counts the centre and 8 rim points', () => {
  const m = mk(north(), new THREE.Vector3(0, 0, 1));
  expect(wetPoints(m.pos, m.heading, 2, { groundHeight: () => -1 })).toBe(9);
  expect(wetPoints(m.pos, m.heading, 2, { groundHeight: () => 1 })).toBe(0);
});
// ---- review fix I2: walls between the cab and the door ----
test('clearWalk: a wall between is a no; the machine own circle never counts', () => {
  const a = north(-3 / R), b = north(3 / R);
  const wall = segmentObstacle(new THREE.Vector3(-2 / R, 1, -2 / R).normalize(), new THREE.Vector3(2 / R, 1, 2 / R).normalize(), 0.08); // across the way
  expect(clearWalk(a, b, [])).toBe(true);
  expect(clearWalk(a, b, [wall])).toBe(false);
  setMachineObstacle(north(), 1.5, true);
  try { expect(clearWalk(a, b, [machineObstacle])).toBe(true); expect(machineObstacle.top).toBe(Infinity); } finally { setMachineObstacle(north(), 1.5, false); }
});
