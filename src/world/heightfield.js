// Height of every grid cell, relative to sea level. Sand can raise cells up to BEACH_HEIGHT.
import { CELL_COUNT, dirToCell, cellToDir, faceUVToDir, dirToFaceUV } from './cubeSphere.js';
import { seabedHeight } from './seabed.js';
import { BEACH_HEIGHT, PLANET_RADIUS, GRID_N, WADE_DEPTH, WADE_DIST } from '../config.js';
import { onBand, inside, level, bagAt, freezeCols, WALL_TOP } from '../game/wall.js';
import { deckHeight } from '../game/ferry.js';

export const CELL_SIZE = (PLANET_RADIUS * Math.PI / 2) / GRID_N;

/** Cells within `radius` metres of dir (sampled on the tangent plane, seam-safe) → Map(cell → weight 0..1). */
export function cellsInDisc(dir, radius) {
  const l = Math.hypot(dir.x, dir.y, dir.z);
  const n = { x: dir.x / l, y: dir.y / l, z: dir.z / l };
  // tangent basis
  const ref = Math.abs(n.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  let t1 = { x: ref.y * n.z - ref.z * n.y, y: ref.z * n.x - ref.x * n.z, z: ref.x * n.y - ref.y * n.x };
  const tl = Math.hypot(t1.x, t1.y, t1.z); t1 = { x: t1.x / tl, y: t1.y / tl, z: t1.z / tl };
  const t2 = { x: n.y * t1.z - n.z * t1.y, y: n.z * t1.x - n.x * t1.z, z: n.x * t1.y - n.y * t1.x };

  const step = CELL_SIZE / 2;
  const falloff = radius + step;
  const weights = new Map();
  const steps = Math.ceil(radius / step);
  const p = { x: 0, y: 0, z: 0 };
  for (let a = -steps; a <= steps; a++) for (let b = -steps; b <= steps; b++) {
    const ox = a * step, oy = b * step, d = Math.hypot(ox, oy);
    if (d > radius) continue;
    p.x = n.x + (ox * t1.x + oy * t2.x) / PLANET_RADIUS;
    p.y = n.y + (ox * t1.y + oy * t2.y) / PLANET_RADIUS;
    p.z = n.z + (ox * t1.z + oy * t2.z) / PLANET_RADIUS;
    const c = dirToCell(p), w = 1 - d / falloff;
    if (!(weights.get(c) >= w)) weights.set(c, w);
  }
  return weights;
}

let sharedSeabed = null;
function buildSeabed() {
  if (sharedSeabed) return sharedSeabed;
  const s = new Float32Array(CELL_COUNT);
  const d = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < CELL_COUNT; i++) s[i] = seabedHeight(cellToDir(i, d));
  return (sharedSeabed = s);
}

export class Heightfield {
  constructor() {
    this.seabedArr = buildSeabed();
    this.heights = new Float32Array(this.seabedArr);
    this.changed = new Set();
    this.listeners = [];
    this.wadeDist = WADE_DIST; // boots upgrade raises this
    this.wall = null; // the placed wall (game/wall.js), or null: its top is ground and its drained inside is dry
  }
  height(i) { return this.heights[i]; }
  seabed(i) { return this.seabedArr[i]; }
  cellAt(dir) { return dirToCell(dir); }
  heightAtDir(dir) { return this.heights[dirToCell(dir)]; }
  isLand(i) { return this.heights[i] >= 0; }

  /** Cells touching grid corner (i, j) of a face (i, j in 0..GRID_N). 4 cells, or 3 at a cube corner. */
  cornerCells(face, i, j) {
    // Step half a cell diagonally in face coordinates; stepping past a face edge lands on the neighbour face.
    const u = (i / GRID_N) * 2 - 1, v = (j / GRID_N) * 2 - 1, e = 1 / GRID_N, out = new Set(), d = { x: 0, y: 0, z: 0 };
    for (const a of [-e, e]) for (const b of [-e, e]) out.add(dirToCell(faceUVToDir(face, u + a, v + b, d)));
    return [...out];
  }
  /** Ground surface height at a grid corner. If any touching cell is land, the corner takes the highest one
   *  (so every land cell is fully walkable, even a 1-cell-wide strip); under water it is the mean (smooth seabed). */
  cornerHeight(face, i, j) {
    return this.cornerInfo(face, i, j).h;
  }
  cornerInfo(face, i, j) {
    const cells = this.cornerCells(face, i, j);
    let s = 0, max = -Infinity, ps = false;
    for (const c of cells) {
      const h = this.heights[c];
      s += h; if (h > max) max = h;
      if (this.isPlayerSand(c)) ps = true;
    }
    const h = max >= 0 ? max : s / cells.length;
    return { h, playerSand: ps && h >= 0 };
  }
  /** Put a wall in the world (or take it away with null). */
  setWall(w) { this.wall = w || null; if (w && !w.cols) freezeCols(this, w); } // (the bag columns are frozen on the terrain as it is now)
  /** The ground you stand on: the terrain (or a ferry jetty's deck over it), except on top of the wall, which is ground at WALL_TOP wherever a bag column stands (frozen when
   *  the wall was placed, so sand filled in under it later doesn't lower it) or the sea floor is below sea level; on island columns the wall adds nothing. */
  groundHeight(dir, decks = true) {
    if (this.pit) { const p = this.pit(dir); if (p !== null) return p; } // (the beaten monster's pumped-out lair, game/drain.js)
    const g = decks ? Math.max(this.baseGroundHeight(dir), deckHeight(dir)) : this.baseGroundHeight(dir), w = this.wall; // (the ferry jetties' decks are ground too)
    if (!w || !onBand(w, dir.x, dir.y, dir.z)) return g;
    return g < 0 || bagAt(w, dir.x, dir.y, dir.z) ? Math.max(g, WALL_TOP) : g;
  }
  /** Continuous terrain surface through the grid corners — exactly the surface the terrain mesh draws (no wall). */
  baseGroundHeight(dir) {
    const { face, u, v } = dirToFaceUV(dir);
    const x = Math.min(GRID_N, Math.max(0, ((u + 1) / 2) * GRID_N));
    const y = Math.min(GRID_N, Math.max(0, ((v + 1) / 2) * GRID_N));
    const i = Math.min(GRID_N - 1, Math.floor(x)), j = Math.min(GRID_N - 1, Math.floor(y));
    const fx = x - i, fy = y - j;
    const h00 = this.cornerHeight(face, i, j), h10 = this.cornerHeight(face, i + 1, j);
    const h01 = this.cornerHeight(face, i, j + 1), h11 = this.cornerHeight(face, i + 1, j + 1);
    // Same two triangles the terrain mesh draws (split along corner10–corner01).
    return fx + fy <= 1
      ? h00 + (h10 - h00) * fx + (h01 - h00) * fy
      : h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fy);
  }
  /** Is there dry ground (not counting the ferry jetties' decks) within `dist` metres of dir? Checked on two rings of points around it, measured from the
   *  real (sloped) shoreline, so the wading zone hugs the shore smoothly. */
  nearLand(dir, dist = this.wadeDist) {
    const l = Math.hypot(dir.x, dir.y, dir.z), n = { x: dir.x / l, y: dir.y / l, z: dir.z / l };
    const ref = Math.abs(n.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
    let t1 = { x: ref.y * n.z - ref.z * n.y, y: ref.z * n.x - ref.x * n.z, z: ref.x * n.y - ref.y * n.x };
    const tl = Math.hypot(t1.x, t1.y, t1.z); t1 = { x: t1.x / tl, y: t1.y / tl, z: t1.z / tl };
    const t2 = { x: n.y * t1.z - n.z * t1.y, y: n.z * t1.x - n.x * t1.z, z: n.x * t1.y - n.y * t1.x };
    const p = { x: 0, y: 0, z: 0 };
    for (const r of [dist, dist * 0.5]) for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, ox = Math.cos(a) * r / PLANET_RADIUS, oy = Math.sin(a) * r / PLANET_RADIUS;
      p.x = n.x + ox * t1.x + oy * t2.x; p.y = n.y + ox * t1.y + oy * t2.y; p.z = n.z + ox * t1.z + oy * t2.z;
      if (this.groundHeight(p, false) >= 0) return true; // (a jetty's deck is not shore: you can't step off it into the sea beside it; it works like a rail)
    }
    return false;
  }
  /** Where the player can stand: dry ground, or shallow water (≤ WADE_DEPTH) within wadeDist metres of land (WADE_DIST without boots). */
  walkable(dir) {
    if (this.pit && this.pit(dir) !== null) return true; // (dry ground even where it is below the sea)
    const g = this.groundHeight(dir);
    if (g >= 0) return true;
    // inside the wall: dry wherever the seabed is above the water that is left in there, otherwise it is sea you can't enter
    const w = this.wall;
    if (w && inside(w, dir.x, dir.y, dir.z)) return g >= level(w) - 1e-6;
    return g >= -WADE_DEPTH && this.nearLand(dir);
  }
  /** Dry ground: the drawn ground is above the water. */
  standable(dir) { return this.groundHeight(dir) >= 0; }
  isPlayerSand(i) { return this.seabedArr[i] < 0 && this.heights[i] >= 0; }
  changedCells() { return this.changed.values(); }
  onChange(cb) { this.listeners.push(cb); }
  emit(list) { for (const cb of this.listeners) cb(list); }

  setHeight(i, h, silent = false) {
    this.heights[i] = h;
    if (this.heights[i] !== this.seabedArr[i]) this.changed.add(i); else this.changed.delete(i);
    if (!silent) this.emit([i]);
  }

  /** How much more sand cell i can take: only cells that were originally sea, up to BEACH_HEIGHT. */
  capacity(i) { return this.seabedArr[i] < 0 ? Math.max(0, BEACH_HEIGHT - this.heights[i]) : 0; }

  /** Spread `amount` sand around `dir` within `radius` metres. Returns amount actually used. */
  addSand(dir, amount, radius) {
    if (!(amount > 0)) return 0;
    const weights = cellsInDisc(dir, radius);

    let remaining = amount, used = 0;
    const touched = new Set();
    for (let pass = 0; pass < 6 && remaining > 1e-9; pass++) {
      let totalW = 0;
      for (const [c, w] of weights) if (this.capacity(c) > 0) totalW += w;
      if (totalW === 0) break;
      const budget = remaining;
      for (const [c, w] of weights) {
        const cap = this.capacity(c);
        if (cap <= 0) continue;
        const give = Math.min(cap, (budget * w) / totalW);
        const before = this.heights[c];
        this.heights[c] = Math.min(BEACH_HEIGHT, before + give);
        const actual = this.heights[c] - before;
        if (actual > 0) { used += actual; remaining -= actual; touched.add(c); this.changed.add(c); }
      }
    }
    this.placed = (this.placed || 0) + used; // (all sand put into the world: main counts the rise for the end screen)
    if (touched.size) this.emit([...touched]);
    return used;
  }

  /** Pour `amount` sand into exactly these cells, like water: the lowest cells rise first toward a common level, so they fill
   *  evenly. Same rules as addSand (only cells that were originally sea, capped at BEACH_HEIGHT; natural land takes nothing),
   *  and no other cell is touched. Returns the amount actually used. */
  addSandCells(cells, amount) {
    if (!(amount > 0)) return 0;
    const open = [];
    for (const c of cells) if (this.capacity(c) > 1e-9) open.push(c);
    if (!open.length) return 0;
    open.sort((a, b) => this.heights[a] - this.heights[b]);
    // find the water level L: cells below it are raised to it (capacity is up to BEACH_HEIGHT, so L never exceeds it)
    let sum = 0, k = 0, level = BEACH_HEIGHT;
    for (; k < open.length; k++) {
      const h = this.heights[open[k]];
      const next = k + 1 < open.length ? this.heights[open[k + 1]] : BEACH_HEIGHT;
      sum += h; // heights of the first k+1 cells, combined
      const need = (k + 1) * Math.min(next, BEACH_HEIGHT) - sum; // sand to lift the first k+1 cells up to `next`
      if (need >= amount - 1e-12) { level = (sum + amount) / (k + 1); break; }
    }
    level = Math.min(level, BEACH_HEIGHT);
    let used = 0;
    const touched = [];
    for (const c of open) {
      const before = this.heights[c];
      if (before >= level) break;
      this.heights[c] = level;
      used += level - before; this.changed.add(c); touched.push(c);
    }
    if (touched.length) this.emit(touched);
    this.placed = (this.placed || 0) + Math.min(used, amount);
    return Math.min(used, amount);
  }
}
