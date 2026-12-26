// The boss's lair on the far-side atoll (step 7, designer 2026-12-18): a whirlpool in the atoll's 14 m pit. Sand that lands inside it is swallowed
// (LAIR.wakeFill in all wakes the boss), then the boss fight (task 3) and the draining of the walled lair (game/drain.js). Pure logic, no rendering.
// `lair = { fill, stage, boss (game/boss.js), barricade (game/barricade.js) }`: stage 'vortex' (being filled; fill = sand) | 'boss' (awake) | 'drain' (beaten: fill = water pumped out) | 'done' (you flew home).
import { LAIR, LAIR_DRAIN } from '../config.js';
import { LAIR_DIR, groundDistance } from '../world/landmarks.js';
import { DOCKS, rideTarget } from './ferry.js';
import { newBoss, bossToSave, bossFromSave } from './boss.js';
import { newBarricade, barricadeToSave, barricadeFromSave } from './barricade.js';

export const LAIR_STAGES = ['vortex', 'boss', 'drain', 'done'];
/** The vortex bar shows within this many metres of the atoll's centre. */
export const LAIR_HUD_RANGE = 120;
/** Passing out within this many metres of the atoll's centre wakes you at the lair dock (the truck is there), not at home. */
export const ATOLL_RANGE = LAIR.rimOut + 30;

export function newLair() { return { fill: 0, stage: 'vortex', boss: newBoss(), barricade: newBarricade() }; }
/** The sea monster is beaten: its walled lair is to be pumped out (game/drain.js), starting full. */
export function bossBeaten(lair) { if (lair.stage !== 'boss') return false; lair.stage = 'drain'; lair.fill = 0; return true; }

/** Pour `amount` sand into the vortex (only while it is the vortex): up to what it still lacks of LAIR.wakeFill. When it is full the stage
 *  becomes 'boss' and `woke` is true (once). Returns { taken, woke }: what it swallowed (the rest stays with the thrower). */
export function addLairSand(lair, amount) {
  if (lair.stage !== 'vortex' || !(amount > 0)) return { taken: 0, woke: false };
  const taken = Math.max(0, Math.min(amount, LAIR.wakeFill - lair.fill));
  lair.fill = Math.round((lair.fill + taken) * 1e6) / 1e6; // (no float crumbs: the bar shows whole numbers)
  if (lair.fill >= LAIR.wakeFill - 1e-6) { lair.fill = LAIR.wakeFill; lair.stage = 'boss'; return { taken, woke: true }; }
  return { taken, woke: false };
}

/** Is the unit direction `dir` (where sand lands) inside the vortex (within LAIR.vortexR of the atoll's centre)? */
export function inVortex(dir) { return groundDistance(dir, LAIR_DIR) <= LAIR.vortexR; }
/** Does sand landing at `dir` go into the vortex now (it is inside the vortex and the vortex still takes sand)? */
export function vortexTakes(lair, dir) { return lair.stage === 'vortex' && inVortex(dir); }
/** How angry the whirlpool looks, 0 (calm, nothing in it) .. 1 (just about full). */
export function vortexAnger(lair) { return lair.stage === 'vortex' ? Math.max(0, Math.min(1, lair.fill / LAIR.wakeFill)) : 1; }
/** Within `range` metres of the atoll's centre? */
export function nearLair(pos, range = LAIR_HUD_RANGE) { return groundDistance(pos, LAIR_DIR) <= range; }

/** A sink for the sand-landing rules (game/sand.js throwSand, game/machine.js pour / grab): `at(dir)` says whether sand there goes into the
 *  vortex, `take(amount, dir)` swallows it and returns how much. `onTake(taken, woke, dir)` is called after each swallow that took something. */
export function lairSink(lair, onTake = null) {
  return {
    at: (dir) => vortexTakes(lair, dir),
    take(amount, dir) {
      const r = addLairSand(lair, amount);
      if (r.taken > 0 && onTake) onTake(r.taken, r.woke, dir);
      return r.taken;
    },
  };
}

/** Where you wake after passing out at `pos`: on the atoll (within ATOLL_RANGE) the lair dock's boarding spot facing the land
 *  ({ dir, facing }: unit vectors), elsewhere null (home). */
export function wakeSpot(pos) {
  if (groundDistance(pos, LAIR_DIR) > ATOLL_RANGE) return null;
  const t = rideTarget(DOCKS.islet); // (the ride from the islet ends at the lair dock)
  return { dir: t.stand, facing: t.facing };
}

// ---- the water barrel at the lair dock: always full, E fills your mug (the far side is thirsty work) ----
const D = DOCKS.lair;
/** The barrel's place: on the beach beside the jetty's land end, on the side away from the FERRY sign. */
export const LAIR_BARREL = { along: -D.len / 2 - 0.4, across: 4.6 }; // (its 1.9 m plank deck stays clear of the truck pad's planks)
export const LAIR_BARREL_DIR = D.local(LAIR_BARREL.along, LAIR_BARREL.across);
export const LAIR_BARREL_RANGE = 2.2;
export const LAIR_BARREL_SOLID = 0.6;
export function nearBarrel(pos, range = LAIR_BARREL_RANGE) { return groundDistance(pos, LAIR_BARREL_DIR) <= range; }
/** Fill the mug from the barrel (it never runs dry). Returns { ok, reason ('full'), moved }. */
export function barrelFill(surv, mugMax) {
  if (surv.mugSips >= mugMax - 1e-6) return { ok: false, reason: 'full', moved: 0 };
  const moved = mugMax - surv.mugSips;
  surv.mugSips = mugMax;
  return { ok: true, moved };
}

const fin = (x) => typeof x === 'number' && Number.isFinite(x);
export function lairToSave(lair) {
  return { fill: Math.round(lair.fill * 1000) / 1000, stage: lair.stage, boss: bossToSave(lair.boss || newBoss()), barricade: barricadeToSave(lair.barricade || newBarricade()) };
}
/** Older saves have none (a fresh vortex). A bad stage or fill is repaired. */
export function lairFromSave(d) {
  const l = newLair();
  if (!d || typeof d !== 'object') return l;
  l.boss = bossFromSave(d.boss); l.barricade = barricadeFromSave(d.barricade); // (older saves: a monster at full HP, no barricade)
  if (d.stage === 'hole') { l.stage = 'drain'; return l; } // (the old "fill the monster's hole" step: now the lair to pump out, nothing pumped yet)
  if (LAIR_STAGES.includes(d.stage)) l.stage = d.stage;
  if (fin(d.fill)) l.fill = Math.max(0, Math.min(l.stage === 'vortex' ? LAIR.wakeFill : l.stage === 'drain' ? LAIR_DRAIN.total : d.fill, d.fill));
  if (l.stage === 'vortex' && l.fill >= LAIR.wakeFill) l.stage = 'boss';
  if (l.stage === 'done') l.fill = LAIR_DRAIN.total;
  return l;
}
