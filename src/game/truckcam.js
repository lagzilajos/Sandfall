// The truck's third-person camera and the crane mode's toggle (designer change 2026-12-26). Pure math (three vectors only): no DOM, no rendering; main.js puts the result on the camera.
import * as THREE from 'three';
import { PLANET_RADIUS as R } from '../config.js';

/** Per truck look (small, medium, giant): metres behind and above the truck, and how far ahead of it the camera looks. */
export const CHASE = [{ back: 9, height: 5.8, ahead: 3 }, { back: 10.5, height: 6.4, ahead: 3.5 }, { back: 12, height: 7, ahead: 4 }];
export const EYE_CLEAR = 1; // m the camera stays above the ground / the sea
const PITCH = [-0.35, 0.8], ELEV = [0.05, 1.35]; // how far the mouse tilts the orbit, and the limits of the camera's elevation (radians)
const RECENTRE_AFTER = 1, RECENTRE_RATE = 3, TURN_RATE = 6, HEIGHT_RATE = 10;

export function newChase() { return { yaw: 0, pitch: 0, idle: 0, fresh: true, fwd: new THREE.Vector3(1, 0, 0), h: 0 }; }
/** Back to straight behind; the next frame jumps there (no swooping in). */
export function resetChase(c) { c.yaw = c.pitch = c.idle = 0; c.fresh = true; return c; }

/** The mouse turns the camera round (all the way) and tilts it (clamped). With `recentre` (you are driving) it swings back behind once the mouse has rested a moment. */
export function orbit(c, dx = 0, dy = 0, dt = 0, recentre = false) {
  c.yaw += dx; c.yaw -= Math.PI * 2 * Math.round(c.yaw / (Math.PI * 2));
  c.pitch = Math.max(PITCH[0], Math.min(PITCH[1], c.pitch + dy));
  if (dx || dy) c.idle = 0;
  else if (recentre) {
    c.idle += dt;
    if (c.idle > RECENTRE_AFTER) { const k = Math.exp(-dt * RECENTRE_RATE); c.yaw *= k; c.pitch *= k; }
  }
  return c;
}

/** Never below the ground or the sea's surface: pushes `eye` out along the planet's up to at least `clear` metres above it. `groundOf(unitDir)` = ground height (m, negative under the sea). */
export function clampEye(eye, groundOf, clear = EYE_CLEAR) {
  const len = eye.length();
  if (len < 1e-6) return eye;
  _dir.copy(eye).divideScalar(len);
  const min = R + Math.max(0, groundOf(_dir)) + clear;
  if (len < min) eye.multiplyScalar(min / len);
  return eye;
}

const _dir = new THREE.Vector3(), _up = new THREE.Vector3(), _f = new THREE.Vector3(), _look = new THREE.Vector3();
/** One frame: the eye round `pivot` (a world point on the ground), `back` m behind along `fwd` (turned by the orbit) and `height` m up. The heading and the pivot's height are eased so nothing jitters.
 *  Writes the eye to `outEye` and the view's flat direction to `outLook`. */
export function chaseEye(c, pivot, fwd, back, height, dt, groundOf, outEye, outLook) {
  const r = pivot.length();
  _up.copy(pivot).divideScalar(r);
  _f.copy(fwd).addScaledVector(_up, -fwd.dot(_up)).normalize();
  if (c.fresh) { c.fresh = false; c.fwd.copy(_f); c.h = r; }
  else {
    c.fwd.lerp(_f, 1 - Math.exp(-dt * TURN_RATE));
    c.fwd.addScaledVector(_up, -c.fwd.dot(_up));
    if (c.fwd.lengthSq() < 1e-6) c.fwd.copy(_f); else c.fwd.normalize();
    c.h += (r - c.h) * (1 - Math.exp(-dt * HEIGHT_RATE));
  }
  _look.copy(c.fwd).applyAxisAngle(_up, -c.yaw);
  const d = Math.hypot(back, height), e = Math.max(ELEV[0], Math.min(ELEV[1], Math.atan2(height, back) + c.pitch));
  outEye.copy(_up).multiplyScalar(c.h + d * Math.sin(e)).addScaledVector(_look, -d * Math.cos(e));
  clampEye(outEye, groundOf);
  outLook.copy(_look);
  return outEye;
}

/** Q in the truck: crane mode on / off. Only with the crane owned, and not while a grab runs. */
export function toggleCrane(on, owned, busy = false) { return busy ? on : !on && !!owned; }
