// Terrain drawn as chunk meshes. Chunks past the horizon are hidden, far chunks use a low-detail mesh,
// and Three.js frustum culling skips chunks outside the view.
import * as THREE from 'three';
import { GRID_N, CHUNK_CELLS, PLANET_RADIUS, LOD_FAR_DISTANCE } from '../config.js';
import { faceUVToDir } from '../world/cubeSphere.js';
import { seabedColor } from './seabedColor.js';
import { landColor } from './grassColor.js';
import { beyondHorizon, pickLod } from './visibility.js';

const R = PLANET_RADIUS;
const PER_FACE = GRID_N / CHUNK_CELLS;
const MAX_BUILDS_PER_FRAME = 12;
const LOD_RANGE = { min: 80, max: 240 }; // metres: how close / far the detailed mesh may end, whatever the view distance


const C_PLAYER = new THREE.Color('#ffe9a8');

export class TerrainChunks {
  constructor(scene, heightfield) {
    this.hf = heightfield;
    this.lodFar = LOD_FAR_DISTANCE;
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.group = new THREE.Group();
    this.group.userData.shadow = 'keep';
    scene.add(this.group);
    this.chunks = [];
    this.byCell = new Map();
    const tmp = { x: 0, y: 0, z: 0 };
    for (let f = 0; f < 6; f++) for (let cj = 0; cj < PER_FACE; cj++) for (let ci = 0; ci < PER_FACE; ci++) {
      const uv = (k) => (k / GRID_N) * 2 - 1;
      const i0 = ci * CHUNK_CELLS, j0 = cj * CHUNK_CELLS, i1 = i0 + CHUNK_CELLS, j1 = j0 + CHUNK_CELLS;
      const c = faceUVToDir(f, uv((i0 + i1) / 2), uv((j0 + j1) / 2));
      let ar = 0;
      for (const [a, b] of [[i0, j0], [i1, j0], [i0, j1], [i1, j1]]) {
        const d = faceUVToDir(f, uv(a), uv(b), tmp);
        ar = Math.max(ar, Math.acos(Math.min(1, d.x * c.x + d.y * c.y + d.z * c.z)));
      }
      const chunk = { f, i0, j0, center: new THREE.Vector3(c.x, c.y, c.z), angR: ar, maxH: 0.1,
        meshes: [null, null], dirty: [true, true], lod: -1 };
      this.chunks.push(chunk);
    }
    heightfield.onChange((list) => this.markDirty(list));
  }

  /** The View distance setting, as a multiple of the default (1 = as the game always was): the detailed ground reaches that much further. */
  setViewScale(k) { this.lodFar = Math.max(LOD_RANGE.min, Math.min(LOD_RANGE.max, LOD_FAR_DISTANCE * k)); }

  chunkOfCell(idx) {
    const NN = GRID_N * GRID_N, f = Math.floor(idx / NN), r = idx - f * NN;
    const j = Math.floor(r / GRID_N), i = r - j * GRID_N;
    return f * PER_FACE * PER_FACE + Math.floor(j / CHUNK_CELLS) * PER_FACE + Math.floor(i / CHUNK_CELLS);
  }

  markDirty(idxList) {
    // A cell changes the heights of its 4 corners; every chunk with one of those corners as a vertex
    // is exactly the set of chunks of the cells touching that corner (this also crosses face seams).
    const seen = new Set(), NN = GRID_N * GRID_N;
    for (const idx of idxList) {
      const f = Math.floor(idx / NN), r = idx - f * NN, j = Math.floor(r / GRID_N), i = r - j * GRID_N;
      for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        for (const c of this.hf.cornerCells(f, i + a, j + b)) seen.add(this.chunkOfCell(c));
      }
    }
    for (const k of seen) { const c = this.chunks[k]; c.dirty[0] = c.dirty[1] = true; }
  }

  cornerDir(f, i, j, out) { return faceUVToDir(f, (i / GRID_N) * 2 - 1, (j / GRID_N) * 2 - 1, out); }

  build(chunk, lod) {
    const step = lod === 0 ? 1 : 4;
    const n = CHUNK_CELLS / step + 1;
    const pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3);
    const d = { x: 0, y: 0, z: 0 }, c = new THREE.Color();
    let maxH = -Infinity;
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
      this.cornerDir(chunk.f, chunk.i0 + a * step, chunk.j0 + b * step, d);
      // Same surface the player walks on (Heightfield.groundHeight).
      const { h, playerSand } = this.hf.cornerInfo(chunk.f, chunk.i0 + a * step, chunk.j0 + b * step);
      maxH = Math.max(maxH, h);
      const r = R + h, k = (b * n + a) * 3;
      pos[k] = d.x * r; pos[k + 1] = d.y * r; pos[k + 2] = d.z * r;
      if (h >= 0) { if (playerSand) c.copy(C_PLAYER); else landColor(d, h, c); }
      else seabedColor(-h, c);
      col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
    }
    const idx = [];
    for (let b = 0; b < n - 1; b++) for (let a = 0; a < n - 1; a++) {
      const p = b * n + a;
      idx.push(p, p + 1, p + n, p + 1, p + n + 1, p + n);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    chunk.maxH = maxH;
    const old = chunk.meshes[lod];
    if (old) { this.group.remove(old); old.geometry.dispose(); }
    const m = new THREE.Mesh(g, this.material);
    m.receiveShadow = true; // (receive only: the ground can never shadow itself)
    m.visible = false;
    chunk.meshes[lod] = m;
    chunk.dirty[lod] = false;
    this.group.add(m);
  }

  /** Build the coarse (LOD 1) mesh of every chunk within `ang` rad of the unit direction `dir` that needs one, up to `budget` builds (the ending's
   *  fly-around warms the chunks ahead of the camera, so the far ground is there when it gets there). Returns how many it built. */
  warm(dir, ang, budget = 24) {
    const cos = Math.cos(ang);
    let builds = 0;
    for (const chunk of this.chunks) {
      if (builds >= budget) break;
      if (!chunk.dirty[1] || chunk.center.dot(dir) < cos) continue;
      this.build(chunk, 1); builds++;
    }
    return builds;
  }

  /** `budget`: chunk builds allowed this frame (more while the ending's fly-around crosses the planet). */
  update(camera, budget = MAX_BUILDS_PER_FRAME) {
    const cam = camera.position;
    let builds = 0, visible = 0;
    const tmp = new THREE.Vector3();
    for (const chunk of this.chunks) {
      const hidden = beyondHorizon(cam, chunk.center, chunk.angR, chunk.maxH, R);
      let want = -1;
      const near = tmp.copy(chunk.center).multiplyScalar(R).distanceTo(cam) - chunk.angR * R;
      if (!hidden && near <= camera.far * 2) want = pickLod(near, this.lodFar); // (twice: the corners of a wide view reach past the far plane's depth)
      if (want >= 0 && chunk.dirty[want] && builds < budget) {
        // Prefer near chunks first: near LOD0 always, far ones too while budget lasts.
        this.build(chunk, want); builds++;
      }
      for (let l = 0; l < 2; l++) {
        const m = chunk.meshes[l];
        if (!m) continue;
        // Show the wanted LOD; fall back to the other one while the wanted mesh is not built yet.
        const show = want >= 0 && (l === want ? !!m : !chunk.meshes[want]);
        m.visible = show;
        if (show) visible++;
      }
    }
    this.lastStats = { visible, total: this.chunks.length };
  }

  stats() { return this.lastStats || { visible: 0, total: this.chunks.length }; }
}
