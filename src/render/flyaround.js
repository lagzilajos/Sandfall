// The ending's fly-around (step 7 task 4, designer 2026-12-20): after the monster's hole is full the camera rises over the filled lair, follows the
// great circle across the planet, bending over the hidden ferry islet, to the home island and orbits it, ending on the hourglass (ENDING in config.js, ~14 s). The path is pure maths
// (flyPose), so it is tested; main.js runs it (input off, HUD hidden, fog and far plane pushed out, terrain chunks warmed along the way) and lets
// Esc / Space skip it.
import * as THREE from 'three';
import { ENDING, FERRY, LAIR, PLANET_RADIUS as R } from '../config.js';
import { LAIR_DIR, HOURGLASS_DIR, ISLET_DIR, dirFromPole } from '../world/landmarks.js';

const POLE = HOURGLASS_DIR;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _axis = new THREE.Vector3();
/** The point `k` of the way along the great circle from unit vector `a` to `b` (k may run a little past 0..1). Safe when a and b are the same or
 *  opposite points (then it turns about any axis square to a). */
export function slerpDir(a, b, k, out = new THREE.Vector3()) {
  _a.copy(a).normalize(); _b.copy(b).normalize();
  const dot = Math.max(-1, Math.min(1, _a.dot(_b))), om = Math.acos(dot);
  if (om < 1e-9) return out.copy(_a);
  const s = Math.sin(om);
  if (s < 1e-6) { // opposite points: any great circle through both will do
    _axis.set(1, 0, 0).cross(_a); if (_axis.lengthSq() < 1e-6) _axis.set(0, 0, 1).cross(_a);
    return out.copy(_a).applyAxisAngle(_axis.normalize(), om * k);
  }
  const wa = Math.sin((1 - k) * om) / s, wb = Math.sin(k * om) / s;
  return out.set(_a.x * wa + _b.x * wb, _a.y * wa + _b.y * wb, _a.z * wa + _b.z * wb).normalize();
}

const LAIR_ARC = LAIR_DIR.angleTo(POLE); // rad from the lair to the pole along the great circle
/** Where the trip ends and the orbit starts: `orbitR` m from the pole on the lair's side (the same great circle). */
export const ORBIT_START = dirFromPole(ENDING.orbitR, LAIR.phi);
/** Where the rise ends: `riseBack` m behind the lair (away from home), so the camera looks down on it and then sets off over it. */
export const RISE_TOP = slerpDir(LAIR_DIR, POLE, -ENDING.riseBack / (R * LAIR_ARC));
const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// The way home bends over the ferry's rock islet (designer change 2026-12-24): at the share `ISLET_S` of the trip, where the great circle is
// as far from the pole as the islet, the path is pulled by `BEND` onto the islet; the pull eases in from the start and out again before the orbit.
const ISLET_S = 1 - (FERRY.islet.dist - ENDING.orbitR) / (RISE_TOP.angleTo(ORBIT_START) * R);
const BEND = ISLET_DIR.clone().sub(slerpDir(RISE_TOP, ORBIT_START, ISLET_S));
/** The point the share `s` (0..1) of the way from the rise's top to the orbit, a unit direction. */
function travelDir(s, out) {
  slerpDir(RISE_TOP, ORBIT_START, s, out);
  return out.addScaledVector(BEND, ease(s < ISLET_S ? s / ISLET_S : (1 - s) / (1 - ISLET_S))).normalize();
}
const _islet = new THREE.Vector3(), _d = new THREE.Vector3(), _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _ahead = new THREE.Vector3(), _lair = new THREE.Vector3(), _home = new THREE.Vector3();

/** The camera at `t` s into the fly-around. `start`: the eye when it began (it eases from there), or null (it starts at the rise's top).
 *  `homeH`: the hourglass's ground height. Writes out.pos (the eye), out.look (what it looks at) and out.up (straight up there) and returns out. */
export function flyPose(t, start = null, homeH = 0, out = { pos: new THREE.Vector3(), look: new THREE.Vector3(), up: new THREE.Vector3() }) {
  const E = ENDING;
  _lair.copy(LAIR_DIR).multiplyScalar(R + 0.4);
  _home.copy(POLE).multiplyScalar(R + homeH + 2.5); // the hourglass's glass
  if (t < E.rise) { // up over the filled lair, looking down at it
    const k = ease(t / E.rise);
    _p1.copy(RISE_TOP).multiplyScalar(R + E.riseH);
    if (start) out.pos.copy(start).lerp(_p1, k); else out.pos.copy(_p1);
    out.look.copy(_lair);
  } else if (t < E.travel) { // home, high up half way (the planet's curve in view), looking ahead, down at the islet, then round at the hourglass
    const s = ease((t - E.rise) / (E.travel - E.rise));
    travelDir(s, _d);
    const h = E.riseH + (E.orbitH - E.riseH) * s + E.cruiseH * Math.sin(Math.PI * s);
    out.pos.copy(_d).multiplyScalar(R + h);
    const left = _d.angleTo(POLE); // rad still to go to the pole
    slerpDir(_d, POLE, left > 1e-6 ? Math.min(1, 350 / (R * left)) : 1, _ahead).multiplyScalar(R);
    _islet.copy(ISLET_DIR).multiplyScalar(R);
    out.look.copy(_lair).lerp(_ahead, ease(s / 0.22)).lerp(_islet, ease((s - 0.36) / 0.22)).lerp(_home, ease((s - 0.66) / 0.34));
  } else { // round the home island, ending on the hourglass
    const u = ease((t - E.travel) / (E.time - E.travel));
    _p0.copy(dirFromPole(E.orbitR, LAIR.phi + E.orbitSweep * u));
    out.pos.copy(_p0).multiplyScalar(R + E.orbitH);
    out.look.copy(_home);
  }
  out.up.copy(out.pos).normalize();
  return out;
}
/** 0..1 through the fly-around. */
export const flyProgress = (t) => Math.max(0, Math.min(1, t / ENDING.time));
const _pose = { pos: new THREE.Vector3(), look: new THREE.Vector3(), up: new THREE.Vector3() };
/** Where the camera will be `ahead` s from `t` (for warming the terrain chunks along the way): a unit direction. */
export function flyAheadDir(t, ahead, out = new THREE.Vector3()) {
  const p = flyPose(Math.min(ENDING.time, t + ahead), null, 0, _pose);
  return out.copy(p.pos).normalize();
}
