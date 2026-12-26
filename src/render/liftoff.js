// The ending's lift-off (designer change 2026-12-26), pure maths so it is tested: where the spaceship and the camera are `t` s into the cutscene
// (ENDING in config.js). The hatch shuts, the engines glow, then the ship climbs out of the pit and up out of the planet; the camera follows it.
import * as THREE from 'three';
import { ENDING, PLANET_RADIUS as R } from '../config.js';
import { LAIR_DIR, LAIR_QUAT } from '../world/landmarks.js';
import { PIT_BOTTOM } from '../game/drain.js';

export const SHIP_Y = PIT_BOTTOM + 0.15; // the parked ship's feet (m above the sea)
const CAM_BEARING = 0.6; // the ferry dock's side: the camera starts on the rim there
const clamp01 = (x) => Math.max(0, Math.min(1, x));
/** Metres the ship has climbed. */
export function liftHeight(t) { const a = clamp01((t - ENDING.ignite) / (ENDING.time - ENDING.ignite)); return ENDING.top * (0.06 * a * a + 0.94 * a * a * a * a); }
/** 0 open .. 1 shut. */
export const hatchShut = (t) => clamp01((t - 0.2) / (ENDING.hatch - 0.2));
/** 0 cold .. 1 full thrust. */
export const thrust = (t) => clamp01((t - ENDING.hatch) / (ENDING.ignite - ENDING.hatch));
/** The camera at `t`: writes out.pos (the eye), out.look and out.up (world) and returns out. */
export function liftPose(t, out = { pos: new THREE.Vector3(), look: new THREE.Vector3(), up: new THREE.Vector3() }) {
  const h = liftHeight(t), a = clamp01((t - ENDING.ignite) / (ENDING.time - ENDING.ignite));
  const r = 16 + 22 * a, y = Math.max(3.2, h * 0.93 - 7);
  out.pos.set(Math.sin(CAM_BEARING) * r, y, Math.cos(CAM_BEARING) * r).applyQuaternion(LAIR_QUAT).addScaledVector(LAIR_DIR, R);
  out.look.copy(LAIR_DIR).multiplyScalar(R + SHIP_Y + 3 + h);
  out.up.copy(LAIR_DIR);
  return out;
}
