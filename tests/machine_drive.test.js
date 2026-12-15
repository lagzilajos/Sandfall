import { test, expect } from 'vitest';
import * as THREE from 'three';
import { newMachine, parkMachine, driveMachine } from '../src/game/machine.js';
import { machineStats } from '../src/game/upgrades.js';
import { OBSTACLES, MACHINE_ID, machineObstacle, setMachineObstacle, setObstacleEnabled, HANGAR_DOOR_ID, blocked } from '../src/world/collision.js';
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
test('A turns left 1.4 rad in a second without moving; D turns right', () => {
  const m = mk(north(), new THREE.Vector3(0, 0, 1));
  const p = m.pos.clone(), h = m.heading.clone();
  run(m, { moveX: -1, moveZ: 0 }, 1, flat(), ms(1.5));
  expect(m.pos.distanceTo(p)).toBeLessThan(1e-9);
  expect(h.angleTo(m.heading)).toBeCloseTo(1.4, 3);
  const left = new THREE.Vector3().crossVectors(m.pos, h); // up x forward = left
  expect(m.heading.dot(left)).toBeGreaterThan(0);
  expect(m.fuel).toBeLessThan(10);
  const r = mk(north(), new THREE.Vector3(0, 0, 1));
  run(r, { moveX: 1, moveZ: 0 }, 0.5, flat(), ms(1.5));
  expect(r.heading.dot(new THREE.Vector3().crossVectors(r.pos, new THREE.Vector3(0, 0, 1)))).toBeLessThan(0);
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
