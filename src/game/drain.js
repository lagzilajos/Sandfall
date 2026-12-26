// Draining the beaten sea monster's lair (designer change 2026-12-26): the barricade ring keeps the sea out, so the water inside it can be pumped out;
// the spaceship lies at the bottom. Pure rules (no rendering): the pit's dry floor, the water level for a drained share, where the hose may aim.
// Lair stage 'drain': `lair.fill` = water pumped out so far (0..LAIR_DRAIN.total). 'done': you flew away; the pit stays dry.
import { LAIR, LAIR_DRAIN, PLANET_RADIUS as R } from '../config.js';
import { LAIR_DIR, groundDistance } from '../world/landmarks.js';
import { atollHeight } from '../world/seabed.js';
import { surfaceHit } from './hose.js';
import { MID_R } from './barricade.js';

export const R_OUT = 21.5; // the sand lip's outer edge (under the beach)
export const LIP_IN = 17; // inside: the bowl; outside: the lip
export const PIT_BOTTOM = -12; // the dry bowl's deepest point
export const WATER_TOP = 0.1; // the inner water's height before any is pumped
export const WATER_LAST = -6.1; // ... just before the last drop (above the ship's nose, so the ship stays hidden)
const MARGIN = 0.25; // the bowl stays this far above the terrain under it
/** The barricade segment that opens as a gate once the lair is dry: the one facing the ferry dock. */
export const GATE_SEGMENT = 0;

/** The highest the pit's natural slope gets within ±1.6 m of r (the terrain's corners and triangles can't rise above it there). */
function envelope(r) { let m = -Infinity; for (let k = -4; k <= 4; k++) m = Math.max(m, atollHeight(Math.max(0, r + k * 0.4), -40)); return m; }
const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/** The dry pit's height at r m from the centre (the bowl, then the low sand lip the barricade stands on). */
export function pitFloor(r) {
  if (r < LIP_IN) return Math.max(envelope(r) + MARGIN, PIT_BOTTOM + 0.045 * r * r);
  const crest = Math.max(envelope(LIP_IN) + MARGIN, 0.62);
  return crest - (crest - 0.12) * smooth((r - 18.8) / (R_OUT - 18.8));
}

/** 0..1: how much of the lair is pumped out ('done': 1; before the win: 0). */
export function drainFraction(lair) { return lair.stage === 'done' ? 1 : lair.stage === 'drain' ? Math.max(0, Math.min(1, lair.fill / LAIR_DRAIN.total)) : 0; }
export const isDry = (lair) => drainFraction(lair) >= 1;
/** The spaceship is there to board: the lair is pumped dry and you have not flown away yet. */
export const shipThere = (lair) => lair.stage === 'drain' && isDry(lair);
export function nearShip(lair, pos) { return shipThere(lair) && groundDistance(pos, LAIR_DIR) <= LAIR_DRAIN.shipRange; }
/** The inner water's height (m above the sea) for a drained share `f`; at 1 it is gone (under the pit's floor). */
export function waterLevel(f) { return f >= 1 ? PIT_BOTTOM - 0.3 : WATER_TOP + (WATER_LAST - WATER_TOP) * Math.max(0, f); }
/** Pump `amount` out (only while draining): returns { taken, finished } (`finished` once: that was the last of it). */
export function drainLair(lair, amount) {
  if (lair.stage !== 'drain' || !(amount > 0)) return { taken: 0, finished: false };
  const taken = Math.max(0, Math.min(amount, LAIR_DRAIN.total - lair.fill));
  if (!(taken > 0)) return { taken: 0, finished: false };
  lair.fill = Math.round((lair.fill + taken) * 1e6) / 1e6;
  if (lair.fill >= LAIR_DRAIN.total - 1e-6) { lair.fill = LAIR_DRAIN.total; return { taken, finished: true }; }
  return { taken, finished: false };
}

/** Is the view ray on the lair's inner water? Writes the hit point to `out`. The barricade does not block the aim (you look over it). */
export function lairAim(lair, eye, view, out) {
  if (lair.stage !== 'drain' || isDry(lair)) return false;
  if (!surfaceHit(eye, view, R + waterLevel(drainFraction(lair)), LAIR_DRAIN.reach, out)) return false;
  return groundDistance(out, LAIR_DIR) <= LIP_IN;
}

/** Had the old ending turned this pit into land (a save from before the drain)? Then there is nothing to draw or open there. */
export const pitFilled = (hf) => hf.baseGroundHeight(LAIR_DIR) >= 0;
/** Is the dry pit's lip (and, once pumped out, its bowl) part of the world now? */
export const pitShown = (lair, hf) => (lair.stage === 'drain' || lair.stage === 'done') && !pitFilled(hf);

/** Keep the heightfield in step with the lair: `hf.pit(dir)` = the walkable ground over the pit's lip and, once dry, its bowl (null: the terrain);
 *  `hf.pitBlock`: no sand goes in this close to the centre (inside the ring once the water is being kept out). Call after a load and on a change. */
export function syncLairPit(hf, lair) {
  const won = lair.stage === 'drain' || lair.stage === 'done';
  hf.pit = null; hf.pitBlock = won ? MID_R : LAIR.vortexR;
  if (!pitShown(lair, hf)) return;
  const dry = isDry(lair), cos = Math.cos(R_OUT / R);
  hf.pit = (dir) => {
    const l = Math.hypot(dir.x, dir.y, dir.z) || 1;
    if ((dir.x * LAIR_DIR.x + dir.y * LAIR_DIR.y + dir.z * LAIR_DIR.z) / l < cos) return null;
    const r = groundDistance(dir, LAIR_DIR);
    if (r < LIP_IN) return dry ? pitFloor(r) : null;
    return r <= R_OUT ? Math.max(hf.baseGroundHeight(dir), pitFloor(r)) : null;
  };
}
