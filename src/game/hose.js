// The water tank's hose (hangar `mwater` + crane bench `mwsuck`): a coiled hose on a reel at the tank's rear end. On foot you take its end in your hand (E at the reel), walk with it as far as it is long
// (a leash round the reel), hold the click at the sea to fill the machine's tank, and hang it back up (E at the reel). Pure rules, no DOM; the picture is render/hoseLine.js, the wiring is in main.js.
import * as THREE from 'three';
import { MACHINE, PLANET_RADIUS as R } from '../config.js';

const EPS = 1e-9;
/** The hose state: `out` = its end is in your hand (never saved: after a load it hangs on the reel). */
export function newHose() { return { out: false }; }

/** The hose's length in metres for the machine you own (0 = no water tank, so no hose). */
export const hoseLength = (ms) => (ms && ms.waterMax > 0 ? ms.hoseLen || 0 : 0);

/** Ground distance in metres between two points on the planet (any heights; nothing is allocated). */
export const groundDist = (a, b) => R * Math.acos(Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y + a.z * b.z) / (Math.hypot(a.x, a.y, a.z) * Math.hypot(b.x, b.y, b.z) || 1))));
const dist = groundDist;

/** Why E at the reel cannot take the hose, or null when it can: 'notank' (no water tank) | 'far' (further than MACHINE.hoseRange from the reel) | 'out' (already in your hand) | 'covered' (the machine is under its tarp / not placed). */
export function takeBlock(h, ms, placed, d) {
  if (!placed || !ms.owned || ms.covered) return 'covered';
  if (!(hoseLength(ms) > 0)) return 'notank';
  if (h.out) return 'out';
  if (!(d <= (MACHINE.hoseRange ?? 1.5))) return 'far';
  return null;
}
/** Can E at the reel hang the hose (its end in hand, close enough to the reel)? */
export const hangOk = (h, d) => !!h.out && d <= (MACHINE.hoseRange ?? 1.5);

const _a = new THREE.Vector3(), _b = new THREE.Vector3();
/** The leash: keep the unit direction `p` at most `maxLen` metres (along the ground) from the reel's unit direction `reel`. Moves `p` back along the great circle towards the reel when it is further out, and returns true then
 *  (the hose is at its end). `p` and `reel` must be unit vectors. */
export function leash(reel, p, maxLen) {
  const d = dist(reel, p);
  if (!(d > maxLen + EPS)) return false;
  const th = d / R, t = Math.max(0, maxLen) / d; // slerp from the reel to p by the share t of the angle
  const s = Math.sin(th);
  if (s < 1e-9) return false;
  _a.copy(reel).multiplyScalar(Math.sin((1 - t) * th) / s); _b.copy(p).multiplyScalar(Math.sin(t * th) / s);
  p.copy(_a).add(_b).normalize();
  return true;
}

/** The short hint line for a refused suck: result `reason` of game/machine.js suckWater. */
export function suckHint(reason) {
  return reason === 'nofuel' ? 'No fuel' : reason === 'full' ? 'Tank full' : reason === 'notank' ? 'No water tank' : reason === 'notwall' ? 'Only inside a wall' : 'No water here';
}

/** The hose's sag: how far the hose bows sideways at its middle (metres) for a straight reel-to-hand distance `d` and the length `len` it may have: nothing when taut, up to 0.18 of the distance when slack. */
export function slackBow(d, len) { return len > 0 ? 0.18 * d * Math.max(0, 1 - d / len) * 1.6 : 0; }

/** Where the view ray (from `eye`, unit `view`) first meets the sphere of radius `radius` round the planet's centre within `reach` metres: the water's surface when `radius` = PLANET_RADIUS (+ the wall's level).
 *  Writes the hit point to `out` and returns true; false when it does not come down to it in reach (looking up or away). */
export function surfaceHit(eye, view, radius, reach, out) {
  const b = eye.dot(view), c = eye.lengthSq() - radius * radius, disc = b * b - c;
  if (disc < 0) return false;
  const t = -b - Math.sqrt(disc); // the nearer crossing (from above the surface it is the one on the way down)
  if (!(t > 0) || t > reach) return false;
  out.copy(eye).addScaledVector(view, t);
  return true;
}
