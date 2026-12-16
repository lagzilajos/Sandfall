// The treasure radar (hangar, RADAR in config.js): which finds on the seabed around the machine its cab screen shows. Pure helpers, no DOM.
// A blip is { angle, dist, value }: `angle` is where the find lies relative to the way the machine faces (0 = straight ahead, + = to the right, radians,
// -PI..PI), `dist` the distance along the ground (metres), `value` its coin value. Finds you already took never show.
import { PLANET_RADIUS as R, RADAR } from '../config.js';
import { valueOf } from './treasure.js';

/** The colour of a dot by the find's coin value (grey-bronze cheap, then green, blue, purple, gold for the best). */
export function blipColor(value) {
  let c = RADAR.colors[0].color;
  for (const e of RADAR.colors) if (value >= e.from) c = e.color;
  return c;
}
/** The index of a value's colour step (0 = cheapest .. RADAR.colors.length - 1). */
export function blipTier(value) {
  let t = 0;
  for (let i = 0; i < RADAR.colors.length; i++) if (value >= RADAR.colors[i].from) t = i;
  return t;
}

/** The radar's range in metres for a number of owned steps (0 = no radar). */
export const radarRangeFor = (steps) => (steps > 0 ? RADAR.ranges[Math.min(steps, RADAR.ranges.length) - 1] : 0);

const COS_EPS = 1e-9;
/** The most valuable finds within `range` metres (the nearer first on equal value), best first, written into `out` (blip objects are reused, so `out` is never reallocated once
 *  it has grown to `max`; at most `max` blips, RADAR.blips = 25). Returns how many blips `out[0..n)` hold. `lists` is an array of find lists (the generated field's and the
 *  loose finds), `collected` the Set of ids already taken, `pos` your position, `forward` the unit tangent you face. `out.top` is set to
 *  the most valuable find in range (the nearest of equals), a reused { angle, dist, value } even when it is not among the nearest `max`
 *  (`out.hasTop` says whether there is one). */
export function radarBlips(lists, collected, pos, forward, range, out, max = RADAR.blips) {
  const l = Math.hypot(pos.x, pos.y, pos.z) || 1, ux = pos.x / l, uy = pos.y / l, uz = pos.z / l;
  // right = forward x up (forward is a tangent, so this is a unit vector in the ground plane)
  const rx = forward.y * uz - forward.z * uy, ry = forward.z * ux - forward.x * uz, rz = forward.x * uy - forward.y * ux;
  const cosRange = Math.cos(Math.min(Math.PI, range / R));
  let n = 0, topV = -1, topD = Infinity;
  if (!out.top) out.top = { angle: 0, dist: 0, value: 0 };
  const top = out.top;
  let topFound = false;
  for (let li = 0; li < lists.length; li++) {
    const list = lists[li];
    for (let i = 0; i < list.length; i++) {
      const f = list[i], d = f.dir;
      const c = d[0] * ux + d[1] * uy + d[2] * uz;
      if (c < cosRange - COS_EPS) continue; // not within range: one dot product
      if (collected && collected.has(f.id)) continue;
      const dist = Math.acos(c > 1 ? 1 : c) * R;
      if (dist > range) continue;
      const value = valueOf(f.kind);
      const hx = d[0] - ux * c, hy = d[1] - uy * c, hz = d[2] - uz * c; // the find's direction projected onto the ground plane
      const angle = dist < 1e-6 ? 0 : Math.atan2(hx * rx + hy * ry + hz * rz, hx * forward.x + hy * forward.y + hz * forward.z);
      if (value > topV || (value === topV && dist < topD)) { topV = value; topD = dist; top.angle = angle; top.dist = dist; top.value = value; topFound = true; }
      if (n >= max) { const w = out[max - 1]; if (value < w.value || (value === w.value && dist >= w.dist)) continue; }
      // insert ranked: most valuable first, the nearer one first on equal value (the worst drops out once `max` blips are held)
      let j = n < max ? n : max - 1;
      const slot = n < max ? (out[n] || { angle: 0, dist: 0, value: 0 }) : out[max - 1];
      while (j > 0 && (out[j - 1].value < value || (out[j - 1].value === value && out[j - 1].dist > dist))) { out[j] = out[j - 1]; j--; }
      out[j] = slot; slot.angle = angle; slot.dist = dist; slot.value = value;
      if (n < max) n++;
    }
  }
  out.hasTop = topFound;
  return n;
}
