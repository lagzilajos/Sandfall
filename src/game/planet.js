// The planet meter: how much land you have made (player sand, whole planet) and how many rings are open (spec §7.4, §5.2).
// Pure logic: no rendering. Ring 0 (the shallows) is always open; each goal reached opens the next ring, and rings never close again.
import { PLANET } from '../config.js';
import { CELL_SIZE } from '../world/heightfield.js';
import { CELL_COUNT } from '../world/cubeSphere.js';
import { ringOf, angleFromPole } from '../world/seabed.js';

const MAX_OPEN = PLANET.goals.length + 1;

export function newPlanet() {
  return { open: 1, cells: 0, flags: null };
}

/** Land made, in m². */
export function landArea(planet) { return planet.cells * CELL_SIZE * CELL_SIZE; }

/** Count player-sand cells from scratch (the saved changed cells) and remember each cell's state for the incremental updates. */
export function recount(planet, hf) {
  const flags = planet.flags || (planet.flags = new Uint8Array(CELL_COUNT));
  flags.fill(0);
  let n = 0;
  for (const i of hf.changedCells()) if (hf.isPlayerSand(i)) { flags[i] = 1; n++; }
  planet.cells = n;
  return n;
}

/** Count once now, then follow the heightfield's change events (every path that changes heights emits the cells it touched). */
export function trackLand(planet, hf) {
  recount(planet, hf);
  hf.onChange((list) => {
    const flags = planet.flags;
    for (let k = 0; k < list.length; k++) {
      const i = list[k], now = hf.isPlayerSand(i) ? 1 : 0;
      if (flags[i] !== now) { flags[i] = now; planet.cells += now ? 1 : -1; }
    }
  });
}

/** Open the rings whose goals are reached (never closes one). Returns true when at least one ring just opened. */
export function updatePlanet(planet) {
  const area = landArea(planet);
  let open = 1;
  for (const g of PLANET.goals) if (area >= g) open++;
  if (open > planet.open) { planet.open = Math.min(MAX_OPEN, open); return true; }
  return false;
}

/** Is `dir` in a ring that is still closed (a wall can't go there)? */
export function ringLocked(planet, dir) { return ringOf(angleFromPole(dir)) >= planet.open; }

/** What the HUD bar shows: the next ring to open and the land toward its goal, or null goal when every ring is open. */
export function planetProgress(planet) {
  const area = landArea(planet);
  if (planet.open >= MAX_OPEN) return { area, name: null, goal: null };
  return { area, name: PLANET.names[planet.open], goal: PLANET.goals[planet.open - 1] };
}

export const planetToSave = (p) => ({ open: p.open });
/** Older saves have none: 1 (updatePlanet works the real number out from the land after the load). */
export function planetFromSave(d) {
  const o = d && Number.isInteger(d.open) ? d.open : 1;
  return { open: Math.max(1, Math.min(MAX_OPEN, o)) };
}
