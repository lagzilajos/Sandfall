// "Finish the ring" (designer 2026-12-26): plan the land still missing from the next ring's goal, what it costs in sand, and how it is paid.
// Pure logic, no rendering. The plan follows the building rules: only next to land, only in an open ring, not where the water is too deep for
// sand, never in or on the placed wall, over a water station's spot, a jetty or the lair atoll (with its hole).
import { PLANET, PLANET_RADIUS as R, GRID_N as N, BEACH_HEIGHT, DEEP_SAND_LIMIT, AUTOFILL, LAIR, WATER_STATIONS } from '../config.js';
import { CELL_COUNT, cellToDir, dirToCell, faceUVToDir } from '../world/cubeSphere.js';
import { CELL_SIZE } from '../world/heightfield.js';
import { ringOf, angleFromPole } from '../world/seabed.js';
import { LAIR_DIR, groundDistance } from '../world/landmarks.js';
import { landArea } from './planet.js';
import { inside, onBand } from './wall.js';
import { DOCKS } from './ferry.js';
import { SPOTS } from './stations.js';

const DOCK_LIST = Object.values(DOCKS);

/** The four cells sharing an edge with cell `i` (across cube-face seams too). */
export function neighbours(i, out = []) {
  const f = Math.floor(i / (N * N)), r = i - f * N * N, y = Math.floor(r / N), x = r - y * N;
  const at = (a, b) => (a >= 0 && a < N && b >= 0 && b < N ? f * N * N + b * N + a : dirToCell(faceUVToDir(f, ((a + 0.5) / N) * 2 - 1, ((b + 0.5) / N) * 2 - 1)));
  out[0] = at(x - 1, y); out[1] = at(x + 1, y); out[2] = at(x, y - 1); out[3] = at(x, y + 1);
  return out;
}

const _d = { x: 0, y: 0, z: 0 };
/** May the game build cell `c` into land now? `open` = planet.open. */
export function fillable(hf, c, open) {
  const h = hf.height(c);
  if (hf.seabed(c) >= 0 || h >= 0 || -h >= DEEP_SAND_LIMIT) return false; // natural ground, already land, or too deep for sand
  const d = cellToDir(c, _d), w = hf.wall;
  if (ringOf(angleFromPole(d)) >= open) return false;
  if (w && (inside(w, d.x, d.y, d.z) || onBand(w, d.x, d.y, d.z))) return false;
  if (groundDistance(d, LAIR_DIR) <= LAIR.rimOut + CELL_SIZE) return false;
  for (const k of DOCK_LIST) if (groundDistance(d, k.mid) <= k.len / 2 + 3) return false;
  for (const s of SPOTS) if (groundDistance(d, s.dir) <= WATER_STATIONS.radius + CELL_SIZE / 2) return false;
  return true;
}

/** Sand it takes to bring cell `c` up to beach height. */
export const cellCost = (hf, c) => Math.max(0, BEACH_HEIGHT - hf.height(c));

/** The plan for the next ring, or null when every ring is open: { ok, reason ('room' when there are not enough buildable cells), need (cells),
 *  cells (in building order: each touches land or an earlier one), costs (sand per cell), total (sand) }. It grows outward from the home
 *  island's coast layer by layer, the shallowest cells of a layer first. */
export function planFill(hf, planet) {
  const goal = PLANET.goals[planet.open - 1];
  if (goal === undefined) return null;
  const need = Math.max(0, Math.ceil((goal - landArea(planet)) / (CELL_SIZE * CELL_SIZE) - 1e-9)) + AUTOFILL.margin;
  const seen = new Uint8Array(CELL_COUNT), land = [], nb = [], cells = [], costs = [];
  let next = [], total = 0;
  const visit = (c) => {
    if (seen[c]) return;
    seen[c] = 1;
    if (hf.height(c) >= 0) land.push(c); else if (fillable(hf, c, planet.open)) next.push(c);
  };
  const flood = () => { while (land.length) { neighbours(land.pop(), nb); for (const c of nb) visit(c); } };
  visit(dirToCell({ x: 0, y: 1, z: 0 })); flood();
  while (next.length && cells.length < need) {
    const layer = next.sort((a, b) => cellCost(hf, a) - cellCost(hf, b) || a - b);
    next = [];
    for (const c of layer) {
      if (cells.length >= need) break;
      const cost = cellCost(hf, c);
      cells.push(c); costs.push(cost); total += cost;
      neighbours(c, nb); for (const n of nb) visit(n);
    }
    flood(); // (a cell just built may touch a separate patch of land: it joins the coast)
  }
  const ok = cells.length >= need;
  return { ok, reason: ok ? null : 'room', need, cells, costs, total };
}

/** Take `amount` sand from { bed, pile, bank } in that order: returns what to take from each, or null when they don't hold enough. */
export function spendOrder(amount, { bed = 0, pile = 0, bank = 0 }) {
  if (bed + pile + bank + 1e-6 < amount) return null;
  let left = amount;
  const take = (have) => { const t = Math.min(Math.max(0, have), left); left -= t; return t; };
  return { bed: take(bed), pile: take(pile), bank: take(bank) };
}

/** The order the streak builds the cells in: the plan cut into `bands` passes from the coast outward, each running round the island, back and forth. */
export function showOrder(cells, bands = AUTOFILL.bands) {
  const out = [], size = Math.ceil(cells.length / bands);
  for (let b = 0; b * size < cells.length; b++) {
    const pass = cells.slice(b * size, (b + 1) * size).map((c) => { const d = cellToDir(c, _d); return [Math.atan2(d.x, d.z), c]; });
    pass.sort((p, q) => (b % 2 ? q[0] - p[0] : p[0] - q[0]));
    for (const p of pass) out.push(p[1]);
  }
  return out;
}

export const SHOW_TIME = AUTOFILL.out + AUTOFILL.sweep + AUTOFILL.hold + AUTOFILL.back;
/** Where the show is at `t` seconds: zoom (0 = at your eyes, 1 = high above, eased), sweep (0..1 of the land built), done. */
export function showPhase(t) {
  const { out, sweep, hold, back } = AUTOFILL, ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  return { zoom: t < out + sweep + hold ? ease(t / out) : 1 - ease((t - out - sweep - hold) / back), sweep: Math.max(0, Math.min(1, (t - out) / sweep)), done: t >= SHOW_TIME };
}
