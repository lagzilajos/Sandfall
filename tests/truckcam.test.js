// The truck's third-person camera, crane mode (Q) and the arm going home (designer change 2026-12-26).
import { test, expect } from 'vitest';
import * as THREE from 'three';
import { MACHINE, PLANET_RADIUS as R } from '../src/config.js';
import { CHASE, EYE_CLEAR, newChase, resetChase, orbit, clampEye, chaseEye, toggleCrane } from '../src/game/truckcam.js';
import { newMachine, parkCrane, machineToSave, machineFromSave } from '../src/game/machine.js';
import { machineStats } from '../src/game/upgrades.js';
import { validate, DEFAULTS } from '../src/game/settings.js';

const flat = () => 0;
const ms = machineStats({ levels: { machine: 1 } });

test('the camera never goes below the ground or the sea surface', () => {
  const low = new THREE.Vector3(0, R - 3, 0);
  expect(clampEye(low, () => -5).y).toBeCloseTo(R + EYE_CLEAR); // under water: above the sea, not the seabed
  expect(clampEye(new THREE.Vector3(0, R + 2, 0), () => 6).y).toBeCloseTo(R + 6 + EYE_CLEAR); // a hill
  expect(clampEye(new THREE.Vector3(0, R + 9, 0), flat).y).toBe(R + 9); // high enough: untouched
});

test('chase camera: behind and above, orbits, and stays over the ground at any pitch', () => {
  const c = newChase(), pivot = new THREE.Vector3(0, R, 0), fwd = new THREE.Vector3(1, 0, 0), eye = new THREE.Vector3(), look = new THREE.Vector3();
  const { back, height } = CHASE[0];
  chaseEye(c, pivot, fwd, back, height, 0.016, flat, eye, look);
  expect(eye.x).toBeCloseTo(-back, 1); expect(eye.y - R).toBeCloseTo(height, 1); expect(look.x).toBeCloseTo(1);
  orbit(c, Math.PI, 0); chaseEye(c, pivot, fwd, back, height, 0.016, flat, eye, look);
  expect(eye.x).toBeCloseTo(back, 1);
  orbit(c, 0, -99); chaseEye(c, pivot, fwd, back, height, 0.016, () => 4, eye, look);
  expect(eye.length()).toBeGreaterThanOrEqual(R + 4 + EYE_CLEAR - 1e-6);
});

test('the orbit swings back behind only while driving with the mouse at rest; reset jumps behind', () => {
  const c = newChase();
  orbit(c, 1.2, 0.1, 0.1, true);
  for (let i = 0; i < 30; i++) orbit(c, 0, 0, 0.1, false); // standing: stays
  expect(c.yaw).toBeCloseTo(1.2);
  for (let i = 0; i < 40; i++) orbit(c, 0, 0, 0.1, true);
  expect(Math.abs(c.yaw)).toBeLessThan(0.05);
  c.yaw = 2; expect(resetChase(c)).toMatchObject({ yaw: 0, pitch: 0, fresh: true });
});

test('Q: crane mode only with the crane owned, not while a grab runs', () => {
  expect(toggleCrane(false, true)).toBe(true); expect(toggleCrane(true, true)).toBe(false);
  expect(toggleCrane(false, false)).toBe(false);
  expect(toggleCrane(true, true, true)).toBe(true); expect(toggleCrane(false, true, true)).toBe(false);
});

test('driving off, the arm eases to its parked pose in about a second; a running grab is left to finish', () => {
  const m = newMachine(); Object.assign(m.crane, { yaw: -2, ext: 6, lift: 1, drop: 0 });
  m.grabT = 0.5; expect(parkCrane(m, 0.5, ms)).toBe(true); expect(m.crane.yaw).toBe(-2);
  m.grabT = 0;
  let t = 0; while (parkCrane(m, 1 / 60, ms) && t < 3) t += 1 / 60;
  expect(t).toBeGreaterThan(0.4); expect(t).toBeLessThan(1.3);
  expect(m.crane).toEqual({ yaw: 0, ext: MACHINE.craneExt, lift: MACHINE.craneLift, drop: MACHINE.craneDrop });
});

test('a save made from the old crane seat loads as a plain truck (no seat is kept), the camera choice defaults to third person', () => {
  const m = newMachine(); m.placed = true; m.crane.yaw = 1.1;
  const d = { ...machineToSave(m), seated: true };
  const back = machineFromSave(JSON.parse(JSON.stringify(d)), ms);
  expect('seated' in back).toBe(false); expect(back.crane.yaw).toBeCloseTo(1.1);
  expect(DEFAULTS.truckCam).toBe('third'); expect(validate({}).truckCam).toBe('third');
  expect(validate({ truckCam: 'cab' }).truckCam).toBe('cab'); expect(validate({ truckCam: 'x' }).truckCam).toBe('third');
});
