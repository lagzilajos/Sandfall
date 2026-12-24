// Water in your cupped hands (design §7.21): with bare hands and no sand in them, E at seawater scoops HAND_SEA sips up in both hands, like
// the sand pile but with water. It is what you can carry to the fuel cauldron once the pump has retired the pail (F pours it in). It is
// transient: switching away from slot 1, a click (spill), swimming or loading a game empties the hands. Pure rules, no DOM.
import { HAND_SEA, PLANET_RADIUS } from '../config.js';
import { drain } from './wall.js';

/** sips: seawater in your hands (0..HAND_SEA). */
export function newHandSea() { return { sips: 0 }; }

/** Is the view ray over the open sea close by? It hits the sea surface (radius PLANET_RADIUS) within `reach` metres, where the sea floor is
 *  below the surface (`groundAt(dir)` = ground height of a unit direction; negative = under water). Stand at the water's edge and look down. */
export function aimedAtOpenSea(eye, view, groundAt, reach = 3.2, step = 0.1) {
  for (let t = step; t <= reach + 1e-9; t += step) {
    const x = eye.x + view.x * t, y = eye.y + view.y * t, z = eye.z + view.z * t, r = Math.hypot(x, y, z);
    if (r - PLANET_RADIUS <= 0) return groundAt({ x: x / r, y: y / r, z: z / r }) < -0.02;
  }
  return false;
}

/** null when E can scoop into your hands, else why not: 'swimming' | 'full' | 'noWater' (not aimed at seawater). Carried sand doesn't matter: it
 *  rides in the bag at your hip, so your hands are free (designer change 2026-12-24). ctx: { swimming, source: 'wall' | 'sea' | null, wall }. */
export function scoopHandBlock(h, ctx) {
  if (ctx.swimming) return 'swimming';
  if (!ctx.source) return 'noWater';
  if (h.sips >= HAND_SEA - 1e-6) return 'full';
  if (ctx.source === 'wall' && (!ctx.wall || ctx.wall.water <= 1e-6)) return 'noWater';
  return null;
}
/** E: scoop. Water from inside the wall comes out of the enclosure (like the pail); the open sea is endless. Returns { ok, reason, taken }. */
export function scoopHandSea(h, ctx) {
  const reason = scoopHandBlock(h, ctx);
  if (reason) return { ok: false, reason, taken: 0 };
  const want = HAND_SEA - h.sips, taken = ctx.source === 'wall' ? drain(ctx.wall, want) : want;
  h.sips = Math.min(HAND_SEA, h.sips + taken);
  return { ok: taken > 0, taken };
}
/** The water runs out of your hands (click, switching slot, swimming). Returns what was spilled. */
export function spillHandSea(h) { const s = h.sips; h.sips = 0; return s; }
