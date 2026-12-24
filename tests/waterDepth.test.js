import { describe, it, expect } from 'vitest';
import { Heightfield } from '../src/world/heightfield.js';
import { dirToCell } from '../src/world/cubeSphere.js';
import { ATLAS_W, ATLAS_H, atlasIndex, encodeHeight, fillRect, dirtyRects } from '../src/render/waterDepth.js';
import { GRID_N } from '../src/config.js';

describe('the sea depth atlas', () => {
  const hf = new Heightfield(), data = new Uint8Array(ATLAS_W * ATLAS_H);

  it('holds the height the terrain mesh draws at each corner, also on face edges', () => {
    for (const [f, i, j] of [[0, 0, 0], [0, GRID_N, 5], [2, 640, 640], [2, 700, 661], [3, 12, GRID_N], [5, 1, 1]]) {
      fillRect(hf, data, f, i, j, i, j);
      expect(data[atlasIndex(f, i, j)]).toBe(encodeHeight(hf.cornerHeight(f, i, j)));
    }
  });

  it('marks the changed corners, across a face seam too', () => {
    const inner = dirtyRects(hf, [2 * GRID_N * GRID_N + 10 * GRID_N + 20]);
    expect([...inner]).toEqual([[2, [20, 10, 21, 11]]]);
    expect(dirtyRects(hf, [2 * GRID_N * GRID_N + 500 * GRID_N]).size).toBeGreaterThan(1); // a cell on the edge of face 2
  });

  it('follows sand thrown into the sea', () => {
    const d = { x: 0, y: Math.cos(0.06), z: Math.sin(0.06) }, cells = [];
    hf.onChange((list) => cells.push(...list));
    hf.addSand(d, 200, 2);
    expect(cells).toContain(dirToCell(d));
    const after = new Uint8Array(ATLAS_W * ATLAS_H);
    for (const [f, [i0, j0, i1, j1]] of dirtyRects(hf, cells)) {
      fillRect(hf, after, f, i0, j0, i1, j1);
      expect(after[atlasIndex(f, i1, j1)]).toBe(encodeHeight(hf.cornerHeight(f, i1, j1)));
    }
  });
});
