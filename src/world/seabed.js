// Natural seabed: home island at the north pole (+Y), ocean deepening outward in rings, and the lair atoll on the far side (step 7).
import { ISLAND_ANGLE, RING_ANGLES, LAIR, FERRY, PLANET_RADIUS } from '../config.js';

/** The lair atoll's centre (unit vector; world/landmarks.js LAIR_DIR is the same point as a THREE.Vector3). */
export const LAIR_CENTRE = { x: Math.sin(LAIR.angle) * Math.sin(LAIR.phi), y: Math.cos(LAIR.angle), z: Math.sin(LAIR.angle) * Math.cos(LAIR.phi) };
/** The ferry's rock islet's centre (designer 2026-12-20): FERRY.islet.dist m from the pole toward compass FERRY.islet.phi. */
const _ia = FERRY.islet.dist / PLANET_RADIUS;
export const ISLET_CENTRE = { x: Math.sin(_ia) * Math.sin(FERRY.islet.phi), y: Math.cos(_ia), z: Math.sin(_ia) * Math.cos(FERRY.islet.phi) };
const ISLET_REACH = 45; // m from its centre where its slope has met the sea floor again
const COS_ISLET = Math.cos(ISLET_REACH / PLANET_RADIUS);
const LAIR_REACH = 90; // m from the atoll's centre where its slope has met the ocean floor again
const COS_REACH = Math.cos(LAIR_REACH / PLANET_RADIUS);
const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/** Natural height of the atoll `d` metres from its centre, `base` = the ocean floor it rises from (for d >= LAIR_REACH: base itself).
 *  The pit (the whirlpool, -40 m) inside vortexR - 4 m, its wall up to -4 m at vortexR, a gentle slope up to the beach at rimIn, the beach ring (0.3..0.44 m, never grass)
 *  out to rimOut, a wading strip down to -0.5 m 7 m further out, then down to the ocean floor. */
export function atollHeight(d, base) {
  const { vortexR, rimIn, rimOut } = LAIR;
  if (d <= vortexR - 4) return -40;
  if (d <= vortexR) return -40 + 36 * smooth((d - (vortexR - 4)) / 4);
  if (d <= rimIn) return -4 + 4.3 * smooth((d - vortexR) / (rimIn - vortexR));
  if (d <= rimOut) return 0.3 + 0.14 * Math.sin(Math.PI * (d - rimIn) / (rimOut - rimIn));
  if (d <= rimOut + 7) return 0.3 - 0.8 * (d - rimOut) / 7;
  if (d >= LAIR_REACH) return base;
  return Math.min(-0.3, -0.5 + (base + 0.5) * smooth((d - rimOut - 7) / (LAIR_REACH - rimOut - 7)));
}

/** Natural height of the rock islet `d` metres from its centre, `base` = the sea floor it rises from: a flat top 0.4 m above the sea (a clear area for the truck pad and the jetty's land end)
 *  out to r + 1 m, then a beach sloping to -0.9 m 6 m further out, down to the sea floor by ISLET_REACH. Never grass (<= 0.44). */
export function isletHeight(d, base) {
  const edge = FERRY.islet.r + 1;
  if (d <= edge) return 0.4;
  if (d <= edge + 6) return 0.4 - 1.3 * smooth((d - edge) / 6);
  if (d >= ISLET_REACH) return base;
  return Math.min(-0.3, -0.9 + (base + 0.9) * smooth((d - edge - 6) / (ISLET_REACH - edge - 6)));
}

export function angleFromPole(dir) {
  const l = Math.hypot(dir.x, dir.y, dir.z);
  return Math.acos(Math.max(-1, Math.min(1, dir.y / l)));
}

export function ringOf(angle) {
  for (let r = 0; r < RING_ANGLES.length; r++) if (angle < RING_ANGLES[r]) return r;
  return RING_ANGLES.length;
}

// Piecewise-linear depth profile (angle → height) outside the island.
const PROFILE = [
  [ISLAND_ANGLE, 0], [ISLAND_ANGLE + 0.02, -0.5], [0.70, -3], [1.57, -10], [2.44, -25], [Math.PI, -40],
];

function profile(a) {
  for (let k = 1; k < PROFILE.length; k++) {
    const [a1, h1] = PROFILE[k];
    if (a <= a1) { const [a0, h0] = PROFILE[k - 1]; return h0 + ((a - a0) / (a1 - a0)) * (h1 - h0); }
  }
  return PROFILE[PROFILE.length - 1][1];
}

// Deterministic 3D value noise in [-1, 1].
function hash(x, y, z) {
  let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295 * 2 - 1;
}
const fade = (t) => t * t * (3 - 2 * t);
export function valueNoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const tx = fade(x - xi), ty = fade(y - yi), tz = fade(z - zi);
  let r = 0;
  for (let dx = 0; dx < 2; dx++) for (let dy = 0; dy < 2; dy++) for (let dz = 0; dz < 2; dz++) {
    const w = (dx ? tx : 1 - tx) * (dy ? ty : 1 - ty) * (dz ? tz : 1 - tz);
    r += w * hash(xi + dx, yi + dy, zi + dz);
  }
  return r;
}

export function seabedHeight(dir) {
  const a = angleFromPole(dir);
  if (a < ISLAND_ANGLE) { const t = a / ISLAND_ANGLE; return 0.3 + 0.3 * (1 - t * t); }
  const l = Math.hypot(dir.x, dir.y, dir.z);
  const n = valueNoise((dir.x / l) * 40, (dir.y / l) * 40, (dir.z / l) * 40) * 0.3;
  const sea = Math.min(-0.3, profile(a) + n);
  const ci = (dir.x * ISLET_CENTRE.x + dir.y * ISLET_CENTRE.y + dir.z * ISLET_CENTRE.z) / l;
  if (ci > COS_ISLET) return isletHeight(Math.acos(Math.min(1, ci)) * PLANET_RADIUS, sea);
  const c = (dir.x * LAIR_CENTRE.x + dir.y * LAIR_CENTRE.y + dir.z * LAIR_CENTRE.z) / l;
  if (c <= COS_REACH) return sea;
  return atollHeight(Math.acos(Math.min(1, c)) * PLANET_RADIUS, sea);
}
