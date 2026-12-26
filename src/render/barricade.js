// The barricade round the lair's pit (step 7 task 3): 8 straight segments in an octagon, each in one of three looks —
//   1 sandbags: courses of squashed burlap bags (rounded, so neighbours overlap without sharing a face) with a wooden stake at its first corner,
//   2 stone: a dark mortar core with dressed stones proud of both faces (gaps between them), coping stones on top and a square pillar at its first corner,
//   3 metal: a steel core plate, panels on both faces with seams, I-beam ribs with rivets, a yellow/black hazard rail on top and a steel post at its first corner.
// Each segment runs a little past both corners; the post at its first corner is wider and taller than any wall end that tucks into it, so two walls
// meeting at a corner never show coplanar faces. Damage: the pieces of a segment are sorted bottom to top (cracks first), so the draw range
// knocks the top courses off as it loses HP and shows crack slabs; a broken segment is a low heap of rubble, darker. Empty slots show a
// translucent ghost (one merged mesh); the slot you stand at gets a glowing yellow outline. One draw call per built segment (+ the ghosts); hidden away from the atoll.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PLANET_RADIUS as R, BARRICADE } from '../config.js';
import { LAIR_DIR } from '../world/landmarks.js';
import { SEGMENTS, SEG_LEN, segEnds, segMid, tierSpec, health, standing } from '../game/barricade.js';

const H = 1.6, EXT = 0.35, L = SEG_LEN + 2 * EXT; // wall height, run past each corner, full length
const SHOW = 400; // m: drawn while the camera is this close to the atoll's centre

// a seeded random so every segment of a tier looks the same build after build
function rand(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

/** A list of coloured pieces (each one geometry with a centre height), merged sorted by height. */
class Pieces {
  constructor() { this.list = []; this.cracks = [[], []]; }
  add(geo, color, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, crack = -1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.deleteAttribute('uv');
    g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)));
    _c.set(color);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (crack >= 0) this.cracks[crack].push(g); else this.list.push({ g, y });
    return this;
  }
  box(w, h, d, color, x, y, z, ry = 0, crack = -1) { return this.add(BOX, color, x, y, z, w, h, d, 0, ry, 0, crack); }
  /** Merge: [cracks of heavy damage, cracks of light damage, pieces bottom to top]. Returns { geo, crackB, crackA, heights: [[y, vertexEnd]...] }. */
  build() {
    const geos = [], heights = [];
    let n = 0;
    for (const g of this.cracks[1]) { geos.push(g); n += g.attributes.position.count; }
    const crackB = n;
    for (const g of this.cracks[0]) { geos.push(g); n += g.attributes.position.count; }
    const crackA = n;
    this.list.sort((a, b) => a.y - b.y);
    for (const p of this.list) { geos.push(p.g); n += p.g.attributes.position.count; heights.push([p.y, n]); }
    const geo = mergeGeometries(geos); geo.computeVertexNormals();
    return { geo, crackB, crackA, heights, total: n };
  }
}
const BOX = new THREE.BoxGeometry(1, 1, 1);
const BAG = new THREE.SphereGeometry(1, 8, 5);
const CONE = new THREE.ConeGeometry(1, 1, 5);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 7);

/** Crack slabs: thin dark zigzags through the wall's thickness, poking out of both faces (`depth` covers the wall and its bumps). */
function cracks(P, depth, color) {
  const r = rand(77);
  for (let set = 0; set < 2; set++) for (let k = 0; k < 3; k++) {
    let x = -L / 2 + 1.5 + (k + set * 0.5) * (L - 3) / 3 + r() * 0.8, y = 0.12;
    const top = set === 1 ? 0.55 * H : 0.82 * H;
    while (y < top) { const dy = 0.18 + r() * 0.14, dx = (r() - 0.5) * 0.35; P.add(BOX, color, x + dx / 2, y + dy / 2, 0, 0.05, dy + 0.03, depth, 0, 0, Math.atan2(dx, dy), set === 1 ? 1 : 0); x += dx; y += dy; }
  }
}

function sandbagTier() {
  const P = new Pieces(), r = rand(11), tones = ['#c9a36a', '#bf9a5f', '#d2ae74', '#b89058'];
  for (let k = 0; k < 5; k++) { // courses of bags, every other one half a bag along
    const y = 0.12 + k * 0.33, off = (k & 1) * 0.375;
    for (let x = -L / 2 + 0.38 + off; x < L / 2 - 0.3; x += 0.75) P.add(BAG, tones[Math.floor(r() * 4)], x, y, 0, 0.43 + r() * 0.03, 0.2, 0.46 - k * 0.015, 0, (r() - 0.5) * 0.12, (r() - 0.5) * 0.06);
  }
  P.add(CYL, '#7a5532', -L / 2 + EXT, 0.95, 0, 0.13, 2.1, 0.13); // the stake at its first corner
  P.add(CONE, '#7a5532', -L / 2 + EXT, 2.1, 0, 0.13, 0.22, 0.13);
  cracks(P, 1.05, '#5c4426');
  return P;
}
function stoneTier() {
  const P = new Pieces(), r = rand(23), tones = ['#9b9486', '#8a8478', '#a9a293', '#938c7f'];
  P.box(L, 1.5, 0.62, '#615c53', 0, 0.7, 0); // the mortar core (its foot under the sand)
  for (const side of [-1, 1]) for (let k = 0; k < 4; k++) { // dressed stones on both faces, gaps between them
    const y0 = -0.06 + k * 0.38;
    let x = -L / 2 + (k & 1 ? 0.35 : 0.05);
    while (x < L / 2 - 0.3) {
      const w = Math.min(0.7 + r() * 0.6, L / 2 - x), pr = 0.05 + r() * 0.07;
      if (w > 0.25) P.box(w, 0.32, 0.12 + pr, tones[Math.floor(r() * 4)], x + w / 2, y0 + 0.16, side * (0.31 - 0.06 + (0.12 + pr) / 2));
      x += w + 0.06;
    }
  }
  for (let x = -L / 2 + 0.05; x < L / 2 - 0.2; x += 1.05) P.box(Math.min(1.0, L / 2 - x), 0.24, 0.92, '#b3ac9c', x + Math.min(1.0, L / 2 - x) / 2, 1.52, 0); // coping stones (gaps between)
  P.box(1.3, H + 0.25, 1.3, '#8f887b', -L / 2 + EXT, (H + 0.25) / 2 - 0.15, 0); // the pillar at its first corner
  P.box(1.46, 0.18, 1.46, '#b3ac9c', -L / 2 + EXT, H + 0.17, 0);
  cracks(P, 1.08, '#2e2a25');
  return P;
}
function metalTier() {
  const P = new Pieces(), r = rand(5);
  P.box(L, 1.58, 0.3, '#56606a', 0, 0.79 - 0.12, 0); // the core plate
  for (const side of [-1, 1]) {
    for (let x = -L / 2 + 0.15; x < L / 2 - 0.5; x += 2.0) { const w = Math.min(1.88, L / 2 - x - 0.05); P.box(w, 1.3, 0.09, r() < 0.5 ? '#6d7882' : '#66707a', x + w / 2, 0.75, side * (0.15 + 0.03)); } // panels (seams between)
    for (let x = -L / 2 + 2.08; x < L / 2 - 0.3; x += 2.0) { // I-beam ribs with rivets
      P.box(0.22, 1.6, 0.26, '#3c434a', x, 0.68, side * (0.15 + 0.1));
      for (let y = 0.2; y < 1.4; y += 0.3) P.box(0.06, 0.06, 0.06, '#9aa3ab', x, y, side * (0.15 + 0.24));
    }
  }
  let i = 0;
  for (let x = -L / 2; x < L / 2 - 1e-6; x += 0.5, i++) { const w = Math.min(0.5, L / 2 - x); P.box(w, 0.14, 0.48, i & 1 ? '#1d1d1d' : '#f2c230', x + w / 2, 1.52, 0); } // the hazard rail (stripes meet edge to edge)
  for (let x = -L / 2 + 0.6; x < L / 2 - 0.4; x += 0.9) P.add(CONE, '#8d969e', x, 1.69, 0, 0.06, 0.24, 0.06); // spikes along the top
  P.box(1.0, H + 0.32, 1.0, '#3c434a', -L / 2 + EXT, (H + 0.32) / 2 - 0.15, 0); // the steel post at its first corner
  P.box(1.12, 0.1, 1.12, '#f2c230', -L / 2 + EXT, H + 0.2, 0);
  cracks(P, 0.9, '#15181b');
  return P;
}

/** Segment i's frame: origin on the ground at its middle (a little sunk), x along the wall (corner i → i+1), y up, z out from the pit. */
function segFrame(i, hf, out) {
  const [a, b] = segEnds(i), mid = segMid(i);
  const up = mid.clone(), x = b.clone().sub(a); x.addScaledVector(up, -x.dot(up)).normalize();
  const z = new THREE.Vector3().crossVectors(x, up).normalize();
  if (z.dot(mid.clone().sub(LAIR_DIR)) < 0) z.negate();
  const xx = new THREE.Vector3().crossVectors(up, z).normalize(); // (right-handed: x = y × z)
  const g = hf ? Math.max(0, hf.groundHeight(mid)) : 0.3;
  out.makeBasis(xx, up, z).setPosition(mid.clone().multiplyScalar(R + g - 0.08));
  return xx.dot(x) > 0; // (x runs from corner i to i+1: the post sits at its first corner)
}

export function createBarricadeView(scene, heightfield) {
  const tiers = [sandbagTier(), stoneTier(), metalTier()].map((p) => p.build());
  const group = new THREE.Group(); group.visible = false; scene.add(group);
  const segs = [];
  for (let i = 0; i < SEGMENTS; i++) {
    const frame = new THREE.Matrix4(), forward = segFrame(i, heightfield, frame);
    if (!forward) frame.multiply(new THREE.Matrix4().makeRotationY(Math.PI)); // (keep the post at corner i)
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const mesh = new THREE.Mesh(tiers[0].geo.clone(), mat); mesh.matrixAutoUpdate = false; mesh.matrix.copy(frame); mesh.visible = false;
    group.add(mesh);
    segs.push({ mesh, frame, tier: 0, shown: -1 });
  }
  // ghosts: one translucent box per empty slot (merged), and a brighter one where you stand
  const ghostMat = new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true, opacity: 0.3, depthWrite: false });
  const ghost = new THREE.Mesh(new THREE.BufferGeometry(), ghostMat); ghost.renderOrder = 3; group.add(ghost);
  const hiMat = new THREE.LineBasicMaterial({ color: '#ffe066', transparent: true, opacity: 0.9, depthWrite: false });
  const hiBox = new THREE.BoxGeometry(SEG_LEN - 0.3, H + 0.04, 0.96); hiBox.translate(0, H / 2, 0);
  const hi = new THREE.LineSegments(new THREE.EdgesGeometry(hiBox), hiMat); hi.matrixAutoUpdate = false; hi.renderOrder = 3; hi.visible = false; group.add(hi);
  let ghostKey = '', shakeT = 0, time = 0;
  const DARK = new THREE.Color('#6b625a'), WHITE = new THREE.Color(1, 1, 1), _c2 = new THREE.Color(), _sh = new THREE.Matrix4();

  function rebuildGhosts(bar) {
    const list = [];
    for (let i = 0; i < SEGMENTS; i++) if (bar.tier[i] === 0) { const g = new THREE.BoxGeometry(SEG_LEN - 0.4, H, 0.9); g.translate(0, H / 2, 0); g.applyMatrix4(segs[i].frame); list.push(g); }
    ghost.geometry.dispose();
    ghost.geometry = list.length ? mergeGeometries(list) : new THREE.BufferGeometry();
    ghost.visible = list.length > 0;
  }
  /** The draw range that shows segment i at health f (cracks first, then pieces up to a height). */
  function rangeFor(t, f, broken) {
    const keep = broken ? 0.33 : f >= 0.66 ? 1.01 : f >= 0.33 ? 0.9 : 0.7;
    const start = broken || f >= 0.66 ? t.crackA : f >= 0.33 ? t.crackB : 0;
    let end = t.crackA;
    for (const [y, e] of t.heights) { if (y <= keep * H) end = e; else break; }
    return [start, end - start];
  }

  return {
    group,
    /** The barricade shakes (the monster dives) for `s` seconds. */
    shake(s) { shakeT = Math.max(shakeT, s); },
    /** Each frame: `bar` the barricade state, `camPos` the eye, `slot` the slot you stand at (-1: none), `ghosts` whether the empty slots show. */
    update(dt, bar, camPos, slot = -1, ghosts = true, low = false, gate = -1) { // low: after the win the ring settles into the sand (you see over it); gate: an opened segment
      time += dt; shakeT = Math.max(0, shakeT - dt);
      const l = Math.hypot(camPos.x, camPos.y, camPos.z) || 1;
      const near = Math.acos(Math.max(-1, Math.min(1, (camPos.x * LAIR_DIR.x + camPos.y * LAIR_DIR.y + camPos.z * LAIR_DIR.z) / l))) * R <= SHOW;
      group.visible = near;
      if (!near) return;
      const key = bar.tier.join('');
      if (key !== ghostKey) { ghostKey = key; rebuildGhosts(bar); }
      ghost.visible = ghosts && bar.tier.some((t) => t === 0);
      ghostMat.opacity = (slot >= 0 ? 0.14 : 0.26) + 0.06 * Math.sin(time * 3); // (fainter while you stand at a slot: you look through it)
      hi.visible = slot >= 0;
      if (slot >= 0) { hi.matrix.copy(segs[slot].frame); hiMat.opacity = 0.65 + 0.3 * Math.sin(time * 6); }
      for (let i = 0; i < SEGMENTS; i++) {
        const s = segs[i], t = bar.tier[i];
        s.mesh.visible = t > 0 && i !== gate;
        if (t === 0) continue;
        const td = tiers[t - 1];
        if (s.tier !== t) { s.tier = t; s.mesh.geometry.dispose(); s.mesh.geometry = td.geo.clone(); }
        const f = health(bar, i), broken = !standing(bar, i);
        const [start, count] = rangeFor(td, f, broken);
        s.mesh.geometry.setDrawRange(start, count);
        s.mesh.material.color.copy(_c2.copy(WHITE).lerp(DARK, broken ? 0.7 : (1 - f) * 0.45));
        s.mesh.matrix.copy(s.frame);
        if (low) s.mesh.matrix.multiply(_sh.makeScale(1, 0.55, 1));
        if (shakeT > 0) s.mesh.matrix.multiply(_sh.makeTranslation(Math.sin(time * 47 + i) * 0.05, Math.abs(Math.sin(time * 31 + i * 2)) * 0.04, Math.sin(time * 39 + i * 3) * 0.05));
      }
    },
    /** For tests and screenshots: the vertex ranges of each tier. */
    tiers,
  };
}
export const BARRICADE_LEN = L;
export { BARRICADE };
