// The water tank's hose (hangar `mwater` + crane bench `mwsuck`): a coiled hose on a reel at the tank's rear end. On foot you take its end in your hand (E at the reel), walk with it as far as it is long
// (a leash round the reel), hold the click at the sea to fill the machine's tank, and hang it back up (E at the reel). Pure rules, no DOM; the picture is render/hoseLine.js, the wiring is in main.js.
import * as THREE from 'three';
import { MACHINE, PLANET_RADIUS as R } from '../config.js';

const EPS = 1e-9;
/** The hose state: `out` = its end is in your hand (never saved: after a load it hangs on the reel). */
export function newHose() { return { out: false, kind: 'water' }; }

/** The hose's length in metres for the machine you own (0 = no water tank, so no hose). */
export const hoseLength = (ms) => (ms && ms.waterMax > 0 ? ms.hoseLen || 0 : 0);

/** Ground distance in metres between two points on the planet (any heights; nothing is allocated). */
export const groundDist = (a, b) => R * Math.acos(Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y + a.z * b.z) / (Math.hypot(a.x, a.y, a.z) * Math.hypot(b.x, b.y, b.z) || 1))));
const dist = groundDist;

/** The sand vacuum's hose length in metres (designer change 2026-12-18: the second hose, on the truck's right side; any owned machine has it). */
export const vacuumLength = (ms) => (ms && ms.owned ? MACHINE.vacuumLen : 0);
/** The length of the hose in your hand (`h.kind`: 'water' | 'vacuum'). */
export const activeLength = (h, ms) => (h.kind === 'vacuum' ? vacuumLength(ms) : hoseLength(ms));

/** Why E at a reel cannot take its hose (`kind` 'water' at the water reel | 'vacuum' at the sand vacuum's), or null when it can: 'notank' (no water tank / no machine) | 'far' (further than MACHINE.hoseRange from the reel) | 'out' (a hose is already in your hand: you cannot hold both) | 'covered' (the machine is under its tarp / not placed). */
export function takeBlock(h, ms, placed, d, kind = 'water') {
  if (!placed || !ms.owned || ms.covered) return 'covered';
  if (!((kind === 'vacuum' ? vacuumLength(ms) : hoseLength(ms)) > 0)) return 'notank';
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

/** Distance along the view (unit `view` from `eye`) to the point `p` when the ray passes within `tol` metres of it and the point is ahead of you; -1 when you are not looking at it. */
export function aimDist(eye, view, p, tol) {
  const dx = p.x - eye.x, dy = p.y - eye.y, dz = p.z - eye.z, t = dx * view.x + dy * view.y + dz * view.z;
  if (!(t > 0)) return -1;
  const px = dx - view.x * t, py = dy - view.y * t, pz = dz - view.z * t;
  return px * px + py * py + pz * pz <= tol * tol ? t : -1;
}
/** The falling stream's height (the glass's hole above the ground) and how close (m) to its axis the sand vacuum's nozzle catches it. */
export const STREAM_TOP = 8, STREAM_CATCH = 0.6;
const PILE_PAD = 0.35, AIM_STEP = 0.1, AIM_FAR = 8;
/** The sand vacuum's aim (designer change 2026-12-26): where the view ray first enters the visible sand pile (a cone `pileR` wide and `pileH` high round `base`, padded a little, never smaller than a small mound) or the falling
 *  stream (a thin column above `base` up to the glass). `up`: unit, the pile's axis. Returns the distance along the view and writes the point to `out`, or -1; `vacAim.stream` says the hit is in the stream. */
export function vacAim(eye, view, base, up, pileR, pileH, out) {
  const r = Math.max(0.8, pileR), h = Math.max(0.5, pileH);
  for (let t = 0.3; t <= AIM_FAR; t += AIM_STEP) {
    const x = eye.x + view.x * t - base.x, y = eye.y + view.y * t - base.y, z = eye.z + view.z * t - base.z;
    const a = x * up.x + y * up.y + z * up.z, radial = Math.sqrt(Math.max(0, x * x + y * y + z * z - a * a));
    const stream = a >= -0.3 && a <= STREAM_TOP && radial <= STREAM_CATCH;
    if (stream || (a >= -0.3 && a <= h + PILE_PAD && radial <= r * Math.max(0, 1 - Math.max(0, a) / h) + PILE_PAD)) {
      out.copy(eye).addScaledVector(view, t); vacAim.stream = stream; return t;
    }
  }
  vacAim.stream = false;
  return -1;
}
/** The vacuum / pour refusals as hint lines: result `reason` of game/machine.js suckSand / unloadWater / pourIntoCauldron (`what`: 'sand' | 'evap' | 'cauldron'). */
export function pourHint(reason, what) {
  if (reason === 'far') return 'Too far';
  if (reason === 'nofuel') return 'No fuel';
  if (what === 'sand') return reason === 'full' ? 'Bed full' : 'Pile empty';
  return reason === 'empty' ? 'Water tank empty' : what === 'cauldron' ? 'Cauldron full' : 'Evaporator full';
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
