// The terrain's height at every grid corner, packed for the water shader (render/waterLook.js): one byte per corner, the six cube faces
// side by side in a 3 × 2 atlas. It is exactly the surface the near terrain mesh draws (Heightfield.cornerHeight), so the sea can
// colour itself by the real depth under it and put its foam on the real shore line. Pure data, no DOM and no GPU.
import { GRID_N } from '../config.js';

const N = GRID_N;
export const TILE = N + 1;                       // corners along a face's side
export const ATLAS_W = 3 * TILE, ATLAS_H = 2 * TILE;
export const H_MIN = -8, H_MAX = 0.5;            // m: heights are clamped to this range (deeper than 8 m all looks the same)

export const encodeHeight = (h) => Math.round((Math.max(H_MIN, Math.min(H_MAX, h)) - H_MIN) / (H_MAX - H_MIN) * 255);
export const atlasIndex = (face, i, j) => (Math.floor(face / 3) * TILE + j) * ATLAS_W + (face % 3) * TILE + i;

/** Write the corners i0..i1 × j0..j1 of `face` into the atlas `out`. */
export function fillRect(hf, out, face, i0, j0, i1, j1) {
  const H = hf.heights, base = face * N * N;
  for (let j = j0; j <= j1; j++) {
    const row = atlasIndex(face, 0, j), inner = j > 0 && j < N;
    for (let i = i0; i <= i1; i++) {
      let h;
      if (inner && i > 0 && i < N) { // the same rule as Heightfield.cornerInfo, straight from the four cells (fast)
        const k = base + (j - 1) * N + i - 1, a = H[k], b = H[k + 1], c = H[k + N], d = H[k + N + 1];
        const max = Math.max(a, b, c, d);
        h = max >= 0 ? max : (a + b + c + d) / 4;
      } else h = hf.cornerHeight(face, i, j); // a face edge: the neighbours are on another face
      out[row + i] = encodeHeight(h);
    }
  }
}

/** The rectangles of corners (per face) that a change of these cells can move: Map(face → [i0, j0, i1, j1]). */
export function dirtyRects(hf, cells, rects = new Map()) {
  const add = (c) => {
    const f = Math.floor(c / (N * N)), r = c - f * N * N, j = Math.floor(r / N), i = r - j * N;
    const q = rects.get(f);
    if (!q) rects.set(f, [i, j, i + 1, j + 1]);
    else { q[0] = Math.min(q[0], i); q[1] = Math.min(q[1], j); q[2] = Math.max(q[2], i + 1); q[3] = Math.max(q[3], j + 1); }
  };
  for (const c of cells) {
    add(c);
    const f = Math.floor(c / (N * N)), r = c - f * N * N, j = Math.floor(r / N), i = r - j * N;
    if (i > 0 && j > 0 && i < N - 1 && j < N - 1) continue;
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) for (const o of hf.cornerCells(f, i + a, j + b)) add(o); // across a face seam
  }
  return rects;
}
