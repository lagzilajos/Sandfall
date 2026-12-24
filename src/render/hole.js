// The beaten sea monster's hole (step 7 task 4, designer 2026-12-20): stage 'hole' leaves the lair's pit as a big dry sand crater. One mesh, a polar
// grid round the atoll's centre: a bowl ~12 m deep, its wall following the pit's slope, a low sand lip on the beach whose outer edge dips under the
// beach (so the two never share a face). Sand that goes in (lair.fill / LAIR.holeFill) lifts a flat fresh-sand floor from the bottom to the rim (by the bowl's volume).
// The bowl always sits a clear margin above the real terrain under it (the pit's slope, and sand that landed on it), so no sea-coloured terrain
// shows through. It lies below sea level, so like the vortex it writes stencil 7, where the ocean is not drawn (render/vortex.js).
// When the hole is full main.js turns the pit into land (game/lair.js fillPit) and the stage becomes 'done': the mesh hides, the terrain is the ground.
import * as THREE from 'three';
import { PLANET_RADIUS as R } from '../config.js';
import { LAIR_DIR, LAIR_QUAT } from '../world/landmarks.js';
import { atollHeight } from '../world/seabed.js';
import { holeFraction } from '../game/lair.js';

const SHOW = 700; // m: hidden further away
const STENCIL_REF = 7; // the vortex's: the ocean is not drawn where this is written
const R_OUT = 21.5; // the lip's outer edge (under the beach)
const LIP_IN = 17; // inside: the bowl; outside: the lip
export const HOLE_BOTTOM = -12; // the empty bowl's deepest point
export const HOLE_FULL = 0.4; // the floor's height when it is full (the lip stands a little higher)
const MARGIN = 0.25; // the bowl stays this far above the terrain under it

/** The highest the pit's natural slope gets within ±1.6 m of r (the terrain's corners and triangles can't rise above it there). */
function envelope(r) { let m = -Infinity; for (let k = -4; k <= 4; k++) m = Math.max(m, atollHeight(Math.max(0, r + k * 0.4), -40)); return m; }
const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/** The empty hole's height at r m from the centre (no fill, before the real terrain is taken into account). */
export function holeBase(r) {
  if (r < LIP_IN) return Math.max(envelope(r) + MARGIN, HOLE_BOTTOM + 0.045 * r * r);
  const crest = Math.max(envelope(LIP_IN) + MARGIN, 0.62);
  return crest - (crest - 0.12) * smooth((r - 18.8) / (R_OUT - 18.8));
}
/** The sand (m³) the empty bowl holds under a flat floor at height `F`: rings of the profile (holeBase) inside the lip. */
function bowlVolume(F) { let v = 0; for (let i = 0; i < 400; i++) { const r = (i + 0.5) * (LIP_IN / 400); v += 2 * Math.PI * r * (LIP_IN / 400) * Math.max(0, F - holeBase(r)); } return v; }
const STEPS = 128; // the volume at evenly spaced floor heights, integrated once (rising, so it can be inverted by searching it)
let volumes = null;
/** The floor's height for a fill fraction 0..1 (designer change 2026-12-24): the sand fills the bowl by volume, so the floor rises fast in the narrow
 *  bottom and slowly near the wide top. */
export function floorHeight(f) {
  if (!(f > 0)) return HOLE_BOTTOM;
  if (f >= 1) return HOLE_FULL;
  const step = (HOLE_FULL - HOLE_BOTTOM) / STEPS;
  volumes ||= Array.from({ length: STEPS + 1 }, (_, i) => bowlVolume(HOLE_BOTTOM + i * step));
  const v = f * volumes[STEPS];
  let lo = 0, hi = STEPS;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (volumes[m] <= v) lo = m; else hi = m; }
  return HOLE_BOTTOM + step * (lo + (v - volumes[lo]) / (volumes[hi] - volumes[lo]));
}

const WET = new THREE.Color('#2f86a3'), DAMP = new THREE.Color('#b8955c'), SAND = new THREE.Color('#f1d9a0'), FRESH = new THREE.Color('#ffe9a8');

/** `hf`: the heightfield (sand landing on the slope lifts the bowl over it); `water`: the ocean's material (kept on its stencil test while the hole shows). */
export function createHoleView(scene, hf, water = null) {
  const root = new THREE.Group(); root.position.copy(LAIR_DIR).multiplyScalar(R); root.quaternion.copy(LAIR_QUAT); root.visible = false; scene.add(root);
  const NR = 46, NS = 80;
  const rs = []; for (let i = 0; i <= NR; i++) rs.push(R_OUT * Math.pow(i / NR, 0.85));
  const n = (NR + 1) * NS, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), base = new Float32Array(n), xs = new Float32Array(n), zs = new Float32Array(n), dirs = [];
  const _w = new THREE.Vector3();
  for (let i = 0; i <= NR; i++) for (let j = 0; j < NS; j++) {
    const k = i * NS + j, a = (j / NS) * Math.PI * 2, r = rs[i];
    xs[k] = Math.cos(a) * r; zs[k] = Math.sin(a) * r; base[k] = holeBase(r);
    _w.set(xs[k], 0, zs[k]).applyQuaternion(LAIR_QUAT).addScaledVector(LAIR_DIR, R).normalize(); dirs.push({ x: _w.x, y: _w.y, z: _w.z });
  }
  const idx = [];
  for (let i = 0; i < NR; i++) for (let j = 0; j < NS; j++) { const a = i * NS + j, b = i * NS + (j + 1) % NS, c = a + NS, d = b + NS; idx.push(a, b, c, b, d, c); } // (facing up)
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, stencilWrite: true, stencilRef: STENCIL_REF, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; root.add(mesh);

  const ground = new Float32Array(n).fill(-Infinity); // the real terrain under each vertex inside the lip (+ the margin), refreshed when sand lands there
  let groundDirty = true, drain = -1, shownF = -1, shownDrain = -1, rebuildT = 0;
  const _c = new THREE.Color();
  function sampleGround() {
    for (let i = 0; i <= NR; i++) {
      if (rs[i] >= LIP_IN) break;
      for (let j = 0; j < NS; j++) { const k = i * NS + j; ground[k] = hf.baseGroundHeight(dirs[k]) + MARGIN; }
    }
    groundDirty = false;
  }
  function rebuild(f, dr) {
    const F = floorHeight(f);
    for (let k = 0; k < n; k++) {
      const r = Math.hypot(xs[k], zs[k]), inBowl = r < LIP_IN;
      const wall = inBowl ? Math.max(base[k], ground[k]) : base[k];
      const filled = inBowl && f > 0 && F >= wall;
      const dry = filled ? F : wall;
      const y = 0.1 + (dry - 0.1) * dr; // draining: from flat water down to the dry crater
      pos[k * 3] = xs[k]; pos[k * 3 + 1] = y - r * r / (2 * R); pos[k * 3 + 2] = zs[k];
      if (filled) _c.copy(FRESH); else _c.copy(DAMP).lerp(SAND, smooth((wall - HOLE_BOTTOM) / (0.3 - HOLE_BOTTOM)));
      if (dr < 1) _c.lerp(WET, 1 - dr);
      col[k * 3] = _c.r; col[k * 3 + 1] = _c.g; col[k * 3 + 2] = _c.b;
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.computeVertexNormals();
    shownF = f; shownDrain = dr;
  }
  // sand landing on the pit's slope (outside the part that takes sand) lifts the bowl there
  hf.onChange(() => { groundDirty = true; }); // (resampled at most 4 times a second, and only while the hole shows)

  return {
    root,
    /** Each frame: `lair` ({ stage, fill }), `camPos` the eye. */
    update(dt, lair, camPos) {
      const l = Math.hypot(camPos.x, camPos.y, camPos.z) || 1;
      const near = Math.acos(Math.max(-1, Math.min(1, (camPos.x * LAIR_DIR.x + camPos.y * LAIR_DIR.y + camPos.z * LAIR_DIR.z) / l))) * R <= SHOW;
      const on = near && lair.stage === 'hole';
      root.visible = on;
      if (!on) { if (lair.stage !== 'hole') drain = -1; return; }
      if (water) water.stencilWrite = true; // (render/vortex.js turns the test off each frame it hides; this runs after it)
      if (drain < 0) drain = lair.fill > 0 ? 1 : 0; // (a loaded hole is already dry; the fresh win drains over 3 s)
      if (drain < 1) drain = Math.min(1, drain + dt / 3);
      rebuildT -= dt;
      const f = holeFraction(lair);
      if (groundDirty && rebuildT <= 0) { sampleGround(); shownF = -1; }
      if ((Math.abs(f - shownF) > 1e-4 || drain !== shownDrain) && (rebuildT <= 0 || drain < 1 || shownF < 0)) { rebuild(f, drain); rebuildT = 0.25; }
    },
    /** For tests and screenshots: the floor's current height (local, before the curvature). */
    floor: () => floorHeight(shownF < 0 ? 0 : shownF),
  };
}
