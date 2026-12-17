// The sandbag wall (design §7.16): an octagon of sandbags placed in the sea touching your land. Pure rules, no DOM and no
// rendering. The wall is plain data: `{ c, t1, t2, rot, radius, water, cap, floor, ... }`
//   c       unit direction of the centre; t1, t2 the tangent axes there (t2 = t1 × c), so a point `m` metres from the
//           centre is c·R + t1·x + t2·y
//   rot     angle (in the t1/t2 plane) of corner 0; the corners are at rot + k·π/4
//   water   sips of seawater still inside (cap = full); floor = the lowest sea-floor height inside (the empty level)
// The heightfield asks `onBand` / `inside` / `level` (see Heightfield.setWall) so the wall top is walkable ground and
// the drained part of the seabed is dry. groundHeight is hot, so every test starts with one dot-product reject.
import { cellToDir } from '../world/cubeSphere.js';
import { PLANET_RADIUS as R, GRID_N, WALL_RADIUS, WALL_WATER, WALL_DEPTH_REF, WALL_MIN_WATER, WALL_TOP, WALL_THICKNESS, WALL_AHEAD, WALL_TOUCH, WALL_DRY_MARGIN, WALL_DRY_SHARE, LADDER_REACH, LADDER_WIDTH, LADDER_OFFSET, LADDER_FACE_COS } from '../config.js';

export { WALL_TOP };
/** The kinds of wall, weakest to strongest. */
export const WALL_KINDS = ['sandbag', 'stone', 'metal', 'giant'];
const HALF = WALL_THICKNESS / 2;
const fin = (x) => typeof x === 'number' && Number.isFinite(x);

function frameOf(c) {
  const ref = Math.abs(c.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  let t1 = { x: ref.y * c.z - ref.z * c.y, y: ref.z * c.x - ref.x * c.z, z: ref.x * c.y - ref.y * c.x };
  const l = Math.hypot(t1.x, t1.y, t1.z); t1 = { x: t1.x / l, y: t1.y / l, z: t1.z / l };
  const t2 = { x: t1.y * c.z - t1.z * c.y, y: t1.z * c.x - t1.x * c.z, z: t1.x * c.y - t1.y * c.x };
  return { t1, t2 };
}

/** A wall (no water or floor yet unless given). `dir` need not be normalised. */
export function makeWall(dir, rot, { radius = WALL_RADIUS, water = WALL_WATER, cap = water, floor = -0.1, kind = 'sandbag' } = {}) {
  const l = Math.hypot(dir.x, dir.y, dir.z), c = { x: dir.x / l, y: dir.y / l, z: dir.z / l };
  const { t1, t2 } = frameOf(c);
  const apothem = radius * Math.cos(Math.PI / 8);
  const nx = [], ny = [];
  for (let k = 0; k < 8; k++) { const a = rot + (k + 0.5) * Math.PI / 4; nx.push(Math.cos(a)); ny.push(Math.sin(a)); }
  return { c, t1, t2, rot, radius, apothem, nx, ny, cosMin: Math.cos((radius + 3) / R), water, cap, floor, kind };
}

/** The octagonal "norm" of a point: how far out it is measured along the nearest edge normal (apothem = on the outline),
 *  or Infinity when it is clearly nowhere near the wall. Fast reject first. */
function norm(w, x, y, z) {
  const l = Math.hypot(x, y, z);
  const c = w.c, dc = (x * c.x + y * c.y + z * c.z) / l;
  if (dc < w.cosMin) return Infinity;
  const k = R / l, t1 = w.t1, t2 = w.t2;
  const ox = (x * t1.x + y * t1.y + z * t1.z) * k, oy = (x * t2.x + y * t2.y + z * t2.z) * k;
  let m = -Infinity;
  for (let i = 0; i < 8; i++) { const v = ox * w.nx[i] + oy * w.ny[i]; if (v > m) m = v; }
  return m;
}
/** On the walkable top of the wall (a band THICKNESS wide centred on the outline). */
export function onBand(w, x, y, z) { const m = norm(w, x, y, z); return m >= w.apothem - HALF && m <= w.apothem + HALF; }
/** Strictly inside the enclosure (not on the wall top). */
export function inside(w, x, y, z) { return norm(w, x, y, z) < w.apothem - HALF; }
/** Current water surface inside, relative to sea level: 0 when full, `floor` when empty. */
export function level(w) { return w.floor * (1 - Math.max(0, Math.min(1, w.water / w.cap))); }

/** Where the drawn water surface inside sits (relative to the ocean around it): level(w), but never less than MIN_SCOOP_DROP below
 *  the sea once any water has gone, so the very first scoop visibly lowers the water even over a shallow floor. 0 while full. */
export const MIN_SCOOP_DROP = 0.015;
export function visualLevel(w) { return w.water >= w.cap - 1e-6 ? 0 : Math.min(level(w), -MIN_SCOOP_DROP); }

/** Margin (m above sea level) for "this spot is land" when deciding which bag columns to hide. */
export const LAND_MARGIN = 0.05;
/** Is the bag column centred at local (x, y), `len` metres long along direction (ux, uy), on land? Only when the terrain
 *  WITHOUT the wall is >= LAND_MARGIN at the centre and at both ends, so shoreline columns stay and leave no gap. */
export function columnOnLand(hf, w, x, y, ux, uy, len) {
  const h = (px, py) => hf.baseGroundHeight(localToDir(w, px, py, _d));
  if (h(x, y) < LAND_MARGIN) return false;
  const e = len / 2;
  return h(x - ux * e, y - uy * e) >= LAND_MARGIN && h(x + ux * e, y + uy * e) >= LAND_MARGIN;
}

/** Length (m) of one bag column along a wall side: a side is cut into ceil(length / BAG_LEN) equal columns. */
export const BAG_LEN = 0.55;
/** The columns of side k: its start corner (ax, ay), unit direction (ux, uy), the overhang `ext` at each end (so the corners close),
 *  the count n and the step. Shared by the bag drawing, the frozen layout and the ground lookup. */
export function sideColumns(w, k) {
  const cs = corners(w), [ax, ay] = cs[k], [bx, by] = cs[(k + 1) % 8];
  const L = Math.hypot(bx - ax, by - ay), ext = HALF * Math.tan(Math.PI / 8), total = L + 2 * ext, n = Math.ceil(total / BAG_LEN);
  return { ax, ay, ux: (bx - ax) / L, uy: (by - ay) / L, ext, n, step: total / n };
}
/** Freeze the wall's bag layout: w.cols = 8 strings (one per side) with a char per column, '1' = bagged, '0' = the island is the wall
 *  there (columnOnLand, judged on the terrain as it is now: call it when the wall is placed or loaded, before the inside is filled).
 *  The ground on the wall top then stays at WALL_TOP over the bags whatever sand is thrown under them later. */
export function freezeCols(hf, w) {
  w.cols = [];
  for (let k = 0; k < 8; k++) {
    const { ax, ay, ux, uy, ext, n, step } = sideColumns(w, k);
    let s = '';
    for (let i = 0; i < n; i++) { const t = -ext + (i + 0.5) * step; s += columnOnLand(hf, w, ax + ux * t, ay + uy * t, ux, uy, step) ? '0' : '1'; }
    w.cols.push(s);
  }
  return w.cols;
}
/** Is the wall top here made of bags (a frozen bagged column)? For a point already known to be on the band. Without a frozen layout: true. */
export function bagAt(w, x, y, z) {
  if (!w.cols) return true;
  const l = Math.hypot(x, y, z), k = R / l;
  const ox = (x * w.t1.x + y * w.t1.y + z * w.t1.z) * k, oy = (x * w.t2.x + y * w.t2.y + z * w.t2.z) * k;
  let m = -Infinity, side = 0;
  for (let i = 0; i < 8; i++) { const v = ox * w.nx[i] + oy * w.ny[i]; if (v > m) { m = v; side = i; } }
  const { ax, ay, ux, uy, ext, n, step } = sideColumns(w, side);
  const i = Math.max(0, Math.min(n - 1, Math.floor(((ox - ax) * ux + (oy - ay) * uy + ext) / step)));
  return w.cols[side][i] !== '0';
}

/** Local metres (x along t1, y along t2) → unit direction on the sphere. */
export function localToDir(w, x, y, out = { x: 0, y: 0, z: 0 }) {
  const px = w.c.x * R + w.t1.x * x + w.t2.x * y, py = w.c.y * R + w.t1.y * x + w.t2.y * y, pz = w.c.z * R + w.t1.z * x + w.t2.z * y;
  const l = Math.hypot(px, py, pz); out.x = px / l; out.y = py / l; out.z = pz / l; return out;
}
export function corners(w) {
  return Array.from({ length: 8 }, (_, k) => { const a = w.rot + k * Math.PI / 4; return [Math.cos(a) * w.radius, Math.sin(a) * w.radius]; });
}
/** Ground distance (metres) from a position to the wall's outline (0 on it). */
export function distanceToOutline(w, p) {
  const l = Math.hypot(p.x, p.y, p.z), k = R / l;
  const ox = (p.x * w.t1.x + p.y * w.t1.y + p.z * w.t1.z) * k, oy = (p.x * w.t2.x + p.y * w.t2.y + p.z * w.t2.z) * k;
  if ((p.x * w.c.x + p.y * w.c.y + p.z * w.c.z) / l < w.cosMin - 0.01) return Infinity;
  const cs = corners(w);
  let best = Infinity;
  for (let i = 0; i < 8; i++) {
    const [ax, ay] = cs[i], [bx, by] = cs[(i + 1) % 8], dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((ox - ax) * dx + (oy - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(ox - ax - dx * t, oy - ay - dy * t));
  }
  return best;
}

/** Is the wall rotation `rot` such that a corner points back at the player (forward = tangent unit vector)? */
export function rotFacing(c, forward) {
  const { t1, t2 } = frameOf(c);
  return Math.atan2(-(forward.x * t2.x + forward.y * t2.y + forward.z * t2.z), -(forward.x * t1.x + forward.y * t1.y + forward.z * t1.z));
}
/** Where the ghost goes: AHEAD in front of the player's feet, `radius` + WALL_AHEAD metres out along the ground. */
export function ghostCentre(pos, forward, radius = WALL_RADIUS) {
  const l = Math.hypot(pos.x, pos.y, pos.z), d = radius + WALL_AHEAD;
  const x = pos.x / l * R + forward.x * d, y = pos.y / l * R + forward.y * d, z = pos.z / l * R + forward.z * d;
  const n = Math.hypot(x, y, z);
  return { x: x / n, y: y / n, z: z / n };
}

/** Sample points inside the octagon on a square grid (every `step` metres): [[x, y], …] in local metres. */
function interiorSamples(w, step = 0.6) {
  const out = [], n = Math.ceil(w.radius / step);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const x = i * step, y = j * step;
    let m = -Infinity;
    for (let k = 0; k < 8; k++) m = Math.max(m, x * w.nx[k] + y * w.ny[k]);
    if (m < w.apothem - HALF) out.push([x, y]);
  }
  return out;
}
const _d = { x: 0, y: 0, z: 0 };

/** A wall may go over a bay as long as at least this share of its inside is water (the rest can be land: it just has no bags there). */
export const WET_MIN = 0.3;

/** Can a wall go here? Rules: the centre is wet (its base ground is below sea level; shallows you could wade in are fine), part of the outline touches your land (walkable
 *  ground, or dry land within WALL_TOUCH), and at least WET_MIN (30%) of the inside is water (a bay with land around it is fine), and
 *  the deepest sea floor inside is no deeper than `maxDepth` m. Returns { valid, reason: null|'centre'|'land'|'dry'|'deep', wall, deepest }
 *  (deepest = metres below sea level of the lowest interior sample, >= 0; NaN when 'centre', 'land' or 'dry' stopped it first).
 *  The heightfield must not have a wall set (the ground is read as it is without it). */
/** The short ghost label for a refused placement reason (null when there is none to show). */
export const REASON_LABEL = { centre: 'on land', land: 'too far from shore', dry: 'not enough water' };
export function checkPlacement(hf, dir, rot, radius = WALL_RADIUS, maxDepth = Infinity, kind = 'sandbag') {
  const w = makeWall(dir, rot, { radius, kind });
  const ground = (x, y) => (hf.baseGroundHeight || hf.groundHeight).call(hf, localToDir(w, x, y, _d));
  if (ground(0, 0) >= 0) return { valid: false, reason: 'centre', wall: w, deepest: NaN };
  const cs = corners(w);
  let touches = false;
  outer: for (let i = 0; i < 8; i++) {
    const [ax, ay] = cs[i], [bx, by] = cs[(i + 1) % 8];
    for (let s = 0; s < 3; s++) {
      const t = s / 3, d = localToDir(w, ax + (bx - ax) * t, ay + (by - ay) * t, _d);
      if (hf.walkable(d) || hf.nearLand(d, WALL_TOUCH)) { touches = true; break outer; }
    }
  }
  if (!touches) return { valid: false, reason: 'land', wall: w, deepest: NaN };
  const pts = interiorSamples(w);
  let wet = 0, floor = 0, deep = 0;
  for (const [x, y] of pts) { const g = ground(x, y); if (g < 0) { wet++; deep -= g; } if (g < floor) floor = g; }
  if (wet < WET_MIN * pts.length) return { valid: false, reason: 'dry', wall: w, deepest: NaN };
  const deepest = Math.max(0, -floor);
  if (deepest > maxDepth + 1e-9) return { valid: false, reason: 'deep', wall: w, deepest };
  w.floor = Math.min(floor, -0.05);
  w.depth = deep / pts.length; // mean water depth over the whole inside (dry spots count as 0)
  return { valid: true, reason: null, wall: w, deepest };
}

/** Sips of seawater a wall holds: `base` (the wall's WALL_WATER) up to WALL_DEPTH_REF of mean depth inside, more in proportion when
 *  deeper, so a wall out in deep water needs a lot more pumping (design §7.20). */
// designer change 2026-12-17: the water is in proportion to the mean depth all the way down (a shallow or half-dry wall holds less and drains
// in fewer pumps), never less than WALL_MIN_WATER sips; a depth that is not a number counts as WALL_DEPTH_REF (the old base amount).
export function waterFor(base, depth) { const d = Number.isFinite(depth) ? Math.max(0, depth) : WALL_DEPTH_REF; return Math.max(WALL_MIN_WATER, Math.round(base * d / WALL_DEPTH_REF)); }

/** The lowest ground (m above sea level) inside the wall as it is now: the heightfield's ground height over the interior samples (the band
 *  under the bags is not sampled). The sample points are cached on the wall (it never moves). */
export function lowestGround(hf, w) {
  const pts = w._samples || (w._samples = interiorSamples(w));
  let low = Infinity;
  for (const [x, y] of pts) { const g = hf.groundHeight(localToDir(w, x, y, _d)); if (g < low) low = g; }
  return low;
}

/** When (almost) no water can be seen inside any more the wall is done, so empty it (water = 0): the share of the inside whose ground
 *  still lies under the drawn surface (visualLevel, less `margin`) is at most `share` (a puddle too small to see in the deepest
 *  spot does not keep the pump busy). Returns true when it did. A wall with no water is left alone. */
export function settleDry(hf, w, margin = WALL_DRY_MARGIN, share = WALL_DRY_SHARE) {
  if (!w || w.water <= 1e-6) return false;
  const pts = w._samples || (w._samples = interiorSamples(w)), lvl = visualLevel(w) - margin, limit = share * pts.length;
  let wet = 0;
  for (const [x, y] of pts) if (hf.groundHeight(localToDir(w, x, y, _d)) < lvl && ++wet > limit) return false;
  w.water = 0;
  return true;
}

/** Take up to `amount` sips of seawater out of the enclosure. Returns how much was taken. */
export function drain(w, amount) {
  const take = Math.max(0, Math.min(amount, w.water));
  w.water -= take;
  if (w.water < 1e-6) w.water = 0;
  return take;
}

/** Is side k bagged (a wall, not island) along the ladder's width? Judged on the frozen bag columns (w.cols); without them: yes. */
export function sideBagged(w, k) {
  if (!w.cols) return true;
  const { n, step, ext } = sideColumns(w, k), half = (n * step - 2 * ext) / 2, s = w.cols[k];
  for (let i = 0; i < n; i++) if (Math.abs(-ext + (i + 0.5) * step - half) <= step / 2 + LADDER_WIDTH / 2 && s[i] === '0') return false;
  return true;
}
/** The wall's ladder (design §7.16): on the inner face of the side whose outward direction points most toward the island (the
 *  north pole, +Y). A side that is island over the ladder's width (no wall there, so no pit to climb out of) is skipped, taking the
 *  next best one. Worked out from the wall data alone (the frozen bag columns are saved), so it is the same after a save and load.
 *  Cached on the wall. { k, nx, ny: the side's outward normal (local), x, y: the middle of its inner face (local metres),
 *  out, in, along: world unit vectors (plain {x,y,z} tangents at the wall's centre) outward, into the pit and along the side }. */
export function ladderEdge(w) {
  if (w._ladderEdge && w._ladderCols === w.cols) return w._ladderEdge;
  let k = -1, best = -Infinity, any = 0, anyBest = -Infinity;
  for (let i = 0; i < 8; i++) {
    const v = w.t1.y * w.nx[i] + w.t2.y * w.ny[i];
    if (v > anyBest + 1e-9) { anyBest = v; any = i; }
    if (v > best + 1e-9 && sideBagged(w, i)) { best = v; k = i; }
  }
  if (k < 0) k = any;
  const nx = w.nx[k], ny = w.ny[k], r = w.apothem - HALF;
  const out = { x: w.t1.x * nx + w.t2.x * ny, y: w.t1.y * nx + w.t2.y * ny, z: w.t1.z * nx + w.t2.z * ny };
  const along = { x: -w.t1.x * ny + w.t2.x * nx, y: -w.t1.y * ny + w.t2.y * nx, z: -w.t1.z * ny + w.t2.z * nx };
  w._ladderCols = w.cols;
  return (w._ladderEdge = { k, nx, ny, x: nx * r, y: ny * r, out, in: { x: -out.x, y: -out.y, z: -out.z }, along });
}
/** Where the ladder is: its base on the pit floor (the lowest base ground along its width) and its top at WALL_TOP.
 *  { k, x, y (local metres, on the ladder's plane), dir (unit direction of the ladder), bottom, top (m above sea), normal (the
 *  inward unit tangent), along (unit tangent along the side) }. */
export function ladderSpot(w, hf) {
  const e = ladderEdge(w), d = w.apothem - HALF - LADDER_OFFSET;
  const px = e.nx * d, py = e.ny * d, sx = -e.ny, sy = e.nx;
  let bottom = Infinity;
  for (const s of [-LADDER_WIDTH / 2, 0, LADDER_WIDTH / 2]) bottom = Math.min(bottom, hf.baseGroundHeight(localToDir(w, px + sx * s, py + sy * s, _d)));
  return { k: e.k, x: px, y: py, dir: localToDir(w, px, py, { x: 0, y: 0, z: 0 }), bottom, top: WALL_TOP, normal: e.in, along: e.along };
}

/** Where a position (world metres) and a forward vector stand against the ladder's side: depth = metres into the pit from the
 *  inner face (negative on the wall top), lat = metres off the ladder's middle along the face, face = cosine of the angle between
 *  your forward and the wall (1 = looking straight at the ladder). null when you are nowhere near the wall. Allocation-free besides the result. */
export function ladderRel(w, pos, fwd) {
  const l = Math.hypot(pos.x, pos.y, pos.z);
  if ((pos.x * w.c.x + pos.y * w.c.y + pos.z * w.c.z) / l < w.cosMin) return null;
  const e = ladderEdge(w), k = R / l;
  const ox = (pos.x * w.t1.x + pos.y * w.t1.y + pos.z * w.t1.z) * k, oy = (pos.x * w.t2.x + pos.y * w.t2.y + pos.z * w.t2.z) * k;
  return { depth: w.apothem - HALF - (ox * e.nx + oy * e.ny), lat: -ox * e.ny + oy * e.nx, face: fwd.x * e.out.x + fwd.y * e.out.y + fwd.z * e.out.z };
}
/** Can you grab the ladder from the pit here: in the pit within LADDER_REACH of the wall, at the ladder, facing it (within 60 degrees)?
 *  Returns the ladderRel or null. */
export function nearLadder(w, pos, fwd) {
  const r = ladderRel(w, pos, fwd);
  return r && r.depth >= 0 && r.depth <= LADDER_REACH && Math.abs(r.lat) <= LADDER_WIDTH * 0.9 && r.face >= LADDER_FACE_COS ? r : null;
}
/** The world direction of the point `depth` metres into the pit from the inner face and `lat` along it (for placing a climber). */
export function ladderPoint(w, depth, lat, out = { x: 0, y: 0, z: 0 }) {
  const e = ladderEdge(w), r = w.apothem - HALF - depth;
  return localToDir(w, e.nx * r - e.ny * lat, e.ny * r + e.nx * lat, out);
}

/** The grid cells inside the octagon (judged by where each cell's centre is), sampled every 0.3 m. Cached on the wall (it never
 *  moves), so asking again is free. Shared by fillBand and pickupBlock. */
export function insideCells(hf, w) {
  if (w._insideCells) return w._insideCells;
  const step = 0.3, n = Math.ceil((w.radius + 1) / step), seen = new Set(), d = { x: 0, y: 0, z: 0 };
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const c = hf.cellAt(localToDir(w, i * step, j * step, d));
    if (seen.has(c)) continue;
    cellToDir(c, d);
    if (inside(w, d.x, d.y, d.z)) seen.add(c);
  }
  return (w._insideCells = [...seen]);
}

/** Can the wall be picked up? null when yes, else why not, in this order: 'water' (seawater still inside: pump or scoop it all
 *  out), 'sand' (the inside isn't filled up yet: some cell inside is still below 0, i.e. not land), 'pump' (a hand pump stands
 *  on the wall: pick it up first). `pump` is the pump's state ({ placed }) or null. Without `hf` the sand check is skipped. */
export function pickupBlock(w, pump = null, hf = null) {
  if (!w) return 'none';
  if (w.water > 1e-6) return 'water';
  if (hf) for (const c of insideCells(hf, w)) if (hf.height(c) < 0) return 'sand';
  if (pump && pump.placed) return 'pump';
  return null;
}

/** Is the view ray (eye position + unit view direction, in world metres) pointing at the water inside, within `reach` metres? */
export function aimedAtInnerWater(w, eye, view, reach = 4.5) {
  if (!w || w.water <= 1e-6) return false;
  const lv = level(w);
  for (let t = 0.2; t <= reach; t += 0.2) {
    const x = eye.x + view.x * t, y = eye.y + view.y * t, z = eye.z + view.z * t;
    if (Math.hypot(x, y, z) - R <= lv + 1e-3) return inside(w, x, y, z);
  }
  return false;
}

/** The part of a wall that goes in a save. */
export function wallToSave(w) {
  return { dir: [w.c.x, w.c.y, w.c.z], rot: w.rot, water: w.water, cap: w.cap, floor: w.floor, radius: w.radius, kind: w.kind, cols: w.cols };
}
/** Rebuild from a save, or null when it isn't a sane wall. */
export function wallFromSave(d) {
  if (!d || !Array.isArray(d.dir) || d.dir.length !== 3 || !d.dir.every(fin) || !fin(d.rot) || !fin(d.water)) return null;
  if (Math.hypot(...d.dir) < 0.5) return null;
  const radius = fin(d.radius) && d.radius > 0.5 && d.radius < 60 ? d.radius : WALL_RADIUS;
  const cap = fin(d.cap) && d.cap > 0 ? d.cap : WALL_WATER;
  const floor = fin(d.floor) && d.floor < 0 && d.floor > -200 ? d.floor : -1;
  const kind = WALL_KINDS.includes(d.kind) ? d.kind : 'sandbag';
  const w = makeWall({ x: d.dir[0], y: d.dir[1], z: d.dir[2] }, d.rot, { radius, cap, water: Math.max(0, Math.min(cap, d.water)), floor, kind });
  // the frozen bag columns (older saves have none: Heightfield.setWall works them out from the terrain)
  if (Array.isArray(d.cols) && d.cols.length === 8 && d.cols.every((s, k) => typeof s === 'string' && /^[01]+$/.test(s) && s.length === sideColumns(w, k).n)) w.cols = d.cols.slice();
  return w;
}

/** When the wall is picked up, the ring of ground under it keeps the shape of what was built inside: every grid cell under the
 *  wall's band that borders inside cells which are land (height >= 0) is raised to the average height of those land cells, so
 *  it becomes player sand like thrown sand (changed + saved, terrain chunks updated). Where the inside is still water the band
 *  stays as it is, and so does any band cell that is already land. Call BEFORE hf.setWall(null). Returns the cells raised. */
export function fillBand(hf, w) {
  if (!w) return [];
  const step = 0.3, n = Math.ceil((w.radius + 1) / step), cell = (R * Math.PI / 2) / GRID_N;
  const bandCells = new Set(), d = { x: 0, y: 0, z: 0 };
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    localToDir(w, i * step, j * step, d);
    if (onBand(w, d.x, d.y, d.z)) bandCells.add(hf.cellAt(d));
  }
  const inCells = insideCells(hf, w);
  const pos = (c) => { const q = cellToDir(c, { x: 0, y: 0, z: 0 }); return q; };
  const inPos = inCells.map((c) => [c, pos(c)]);
  const raised = [], newH = [];
  for (const c of bandCells) {
    if (hf.height(c) >= 0) continue;
    const p = pos(c);
    let sum = 0, cnt = 0;
    for (const [o, q] of inPos) {
      if (o === c || hf.height(o) < 0) continue;
      const dist = Math.acos(Math.max(-1, Math.min(1, p.x * q.x + p.y * q.y + p.z * q.z))) * R;
      if (dist <= cell * 1.6) { sum += hf.height(o); cnt++; }
    }
    if (cnt) { raised.push(c); newH.push(sum / cnt); }
  }
  raised.forEach((c, k) => hf.setHeight(c, newH[k], true)); // all decided first, so the order doesn't matter
  if (raised.length) hf.emit(raised);
  return raised;
}
