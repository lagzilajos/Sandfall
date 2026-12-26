// The sea monster's shapes (designer change 2026-12-26: ancient and overgrown). Everything is low-poly and merged into few meshes:
//   the body (one vertex-coloured mesh): the dark carapace under rows of chamfered shell plates in mossy tones, barnacle clusters, branching pink and orange
//   coral, anemones and tufts of moss, the head, mandibles and the six tentacles; the arm and the pincer (with its own plates, barnacles and coral);
//   the seaweed (its own mesh, so it can sway: every vertex has a `sway` weight, 0 at the root, 1 at the tip) hanging from the shell's rim and, as a
//   second bunch drawn twice (instanced), from the claws. Separate pieces tilt and sink into each other: no two faces are ever in one plane.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

class Batch {
  constructor() { this.list = []; }
  push(g, color) {
    _c.set(color);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.list.push(g); return this;
  }
  prep(geo) { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.deleteAttribute('uv'); if (g.attributes.normal) g.deleteAttribute('normal'); return g; }
  add(geo, color, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
    const g = this.prep(geo); g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)));
    return this.push(g, color);
  }
  /** `geo` stood on the point `at` with its +y along `normal`, turned `spin` round it. */
  on(geo, color, at, normal, sx, sy = sx, sz = sx, spin = 0) {
    const g = this.prep(geo);
    _q.setFromUnitVectors(UP, _p.copy(normal).normalize()).multiply(_q2.setFromAxisAngle(UP, spin));
    g.applyMatrix4(_m.compose(at, _q, _s.set(sx, sy, sz)));
    return this.push(g, color);
  }
  /** A tapered tube from a to b (radii ra, rb). */
  tube(a, b, ra, rb, color, seg = 7) {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length();
    const g = this.prep(new THREE.CylinderGeometry(rb, ra, len, seg));
    g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(1, 1, 1)));
    return this.push(g, color);
  }
  geo() { const g = mergeGeometries(this.list); g.computeVertexNormals(); return g; }
}
const ICO = new THREE.IcosahedronGeometry(1, 2), ICO1 = new THREE.IcosahedronGeometry(1, 1), ICO0 = new THREE.IcosahedronGeometry(1, 0), CONE = new THREE.ConeGeometry(1, 1, 6), SPH = new THREE.SphereGeometry(1, 8, 6);
const PLATE = new THREE.CylinderGeometry(0.62, 1, 1, 6); // a six-sided shell plate with chamfered sides
const CUP = new THREE.CylinderGeometry(0.55, 1, 1, 7), HOLE = new THREE.CylinderGeometry(1, 1, 1, 7); // a barnacle and its dark mouth

export const COL = { shell: '#1f3036', plate: ['#44646a', '#557270', '#66804f', '#50636d', '#7a8558'], ridge: '#6a2230', belly: '#3a3440', head: '#2c3f46', bone: '#d8cfb0', barn: ['#c2bca8', '#a9a596', '#8f9288'], hole: '#2a2320', tent: '#3b2533', tent2: '#58303f', claw: '#6e1c28', claw2: '#57202e', clawTip: '#e1d6b4', coral: ['#ff6f8e', '#ff9a45', '#e9535f', '#ffb0a0'], moss: ['#4f7a35', '#6c8f3a', '#356b4a'], anem: ['#b061d6', '#2fc2a8', '#ff7ab0'], weed: ['#2f6b3a', '#4c8a32', '#1f5a4a', '#6f8c2e'] };

const rand = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

/** A branching coral clump growing from `at` along `dir`. */
function coral(B, r, at, dir, size, color) {
  const grow = (from, d, len, rad, depth) => {
    const to = from.clone().addScaledVector(d, len);
    B.tube(from, to, rad, rad * 0.65, color, 5);
    if (depth <= 0) { B.add(ICO0, color, to.x, to.y, to.z, rad * 1.25); return; }
    const n = depth > 1 ? 3 : 2;
    for (let k = 0; k < n; k++) {
      const child = d.clone().add(V(r() - 0.5, r() - 0.35, r() - 0.5).multiplyScalar(1.5)).normalize();
      grow(from.clone().addScaledVector(d, len * (0.72 + 0.2 * r())), child, len * 0.72, rad * 0.62, depth - 1);
    }
  };
  grow(at, dir.clone().normalize(), size, size * 0.24, 2);
}
/** A cluster of barnacles on a surface point. */
function barnacles(B, r, at, normal, n, size) {
  const t = V(1, 0, 0); if (Math.abs(normal.x) > 0.9) t.set(0, 0, 1);
  t.addScaledVector(normal, -t.dot(normal)).normalize(); const u = V(0, 0, 0).crossVectors(normal, t);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r(), d = i ? size * (0.9 + 0.55 * Math.sqrt(i)) : 0, s = size * (i ? 0.55 + r() * 0.4 : 1), h = s * (0.9 + r() * 0.5);
    const p = at.clone().addScaledVector(t, Math.cos(a) * d).addScaledVector(u, Math.sin(a) * d), nn = normal.clone().add(V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.45)).normalize();
    B.on(CUP, COL.barn[i % 3], p.clone().addScaledVector(nn, h * 0.3), nn, s, h, s, a);
    B.on(HOLE, COL.hole, p.clone().addScaledVector(nn, h * 0.8 + 0.015), nn, s * 0.34, 0.05, s * 0.34, a);
  }
}
/** An anemone: a stubby foot and a crown of soft arms. */
function anemone(B, r, at, normal, size, color) {
  const n = normal.clone().normalize(), top = at.clone().addScaledVector(n, size * 0.8);
  B.tube(at.clone().addScaledVector(n, -size * 0.2), top, size * 0.5, size * 0.42, color, 7);
  for (let k = 0; k < 9; k++) {
    const d = n.clone().multiplyScalar(0.9).add(V(Math.cos(k * 0.7), r() * 0.3, Math.sin(k * 0.7)).multiplyScalar(0.8)).normalize();
    B.tube(top.clone().addScaledVector(n, -size * 0.1), top.clone().addScaledVector(d, size * (0.8 + r() * 0.4)), size * 0.11, size * 0.05, color, 4);
  }
}

// the carapace's ellipsoid (the hit sphere is game/boss.js BODY[0])
const SC = V(0, 2.2, 0), SR = V(5.2, 2.6, 4.6);
/** A point of the shell at azimuth `az` (0 = front, +z) and elevation `el`, `out` m above it, with its normal. */
export function shellPoint(az, el, out = 0) {
  const c = Math.cos(el), p = V(Math.sin(az) * c * SR.x, Math.sin(el) * SR.y, Math.cos(az) * c * SR.z);
  const n = V(p.x / (SR.x * SR.x), p.y / (SR.y * SR.y), p.z / (SR.z * SR.z)).normalize();
  return { p: p.add(SC).addScaledVector(n, out), n };
}
/** Is this azimuth at the front (where the head and the eyes' stalks are: nothing tall grows there)? */
const front = (az) => Math.cos(az) > 0.55;

export function bodyGeometry() {
  const B = new Batch(), r = rand(9);
  B.add(ICO, COL.shell, SC.x, SC.y, SC.z, SR.x, SR.y, SR.z); // carapace
  B.add(ICO1, COL.plate[3], 0, 3.4, -0.6, 4.0, 1.9, 3.3); // the raised back
  B.add(ICO1, COL.belly, 0, 0.6, 0.4, 4.6, 1.6, 4.2); // underside, lower and wider at the front
  // rows of old shell plates, each a little higher or lower than its neighbours
  for (const [el, n, size] of [[0.2, 17, 1.12], [0.55, 14, 1.15], [0.92, 10, 1.1], [1.28, 5, 1.0]]) for (let i = 0; i < n; i++) {
    const az = ((i + (n % 2) * 0.3 + r() * 0.25) / n) * Math.PI * 2;
    const back = Math.max(0, -Math.cos(az)) * Math.cos(el);
    const s = shellPoint(az, el + (r() - 0.5) * 0.1, 0.06 + r() * 0.16 + (el > 0.5 ? back * 0.35 : 0));
    B.on(PLATE, COL.plate[Math.floor(r() * COL.plate.length)], s.p, s.n.add(V(r() - 0.5, 0, r() - 0.5).multiplyScalar(0.18)).normalize(), size * (0.85 + r() * 0.3), 0.34 + r() * 0.16, size * (0.75 + r() * 0.25), r() * 6);
  }
  for (let i = 0; i < 20; i++) { // jagged teeth of shell round the rim
    const az = (i / 20) * Math.PI * 2, s = shellPoint(az, -0.02, 0.1);
    B.on(CONE, i % 2 ? COL.ridge : COL.plate[1], s.p, s.n.add(V(0, i % 2 ? 0.5 : -0.2, 0)).normalize(), 0.34, 0.9 + r() * 0.6, 0.34);
  }
  for (let i = 0; i < 9; i++) { // spines along the back
    const a = (i / 9) * Math.PI * 2, rr = i % 2 ? 3.3 : 2.0, x = Math.sin(a) * rr, z = Math.cos(a) * rr * 0.85 - 0.6;
    if (z > 1) continue;
    B.add(CONE, COL.ridge, x, 4.85 - (rr - 2) * 0.55, z, 0.45, 2.0, 0.45, z * 0.08, 0, -x * 0.1);
  }
  for (let i = 0; i < 4; i++) B.add(CONE, COL.ridge, 0, 5.55 - i * 0.05, -2.4 + i * 1.1, 0.5, 1.7, 0.5, -0.2, 0, 0); // the crest
  // the head, with a brow of plates
  B.add(ICO1, COL.head, 0, 3.6, 3.4, 2.6, 1.8, 1.9);
  for (const [x, y, z, s, rx, rz] of [[0, 5.3, 3.3, 0.85, 0.28, 0], [-1.65, 4.85, 3.55, 0.7, 0.5, 0.55], [1.65, 4.85, 3.55, 0.7, 0.5, -0.55], [-2.35, 3.7, 3.7, 0.65, 0.3, 1.2], [2.35, 3.7, 3.7, 0.65, 0.3, -1.2]]) B.add(PLATE, COL.plate[(x > 0) + 1], x, y, z, s, 0.3, s * 0.8, rx, 0.3, rz);
  for (const s of [-1, 1]) {
    B.add(CONE, COL.bone, s * 0.95, 2.35, 5.1, 0.32, 1.7, 0.32, 0.5, 0, s * 0.35); // mandibles (sunk into the head)
    B.add(CONE, COL.bone, s * 1.6, 2.9, 4.7, 0.26, 1.3, 0.26, 0.65, 0, s * 0.6);
    barnacles(B, r, V(s * 2.3, 4.1, 4.0), V(s * 0.8, 0.3, 0.5).normalize(), 4, 0.2);
    for (let k = 0; k < 4; k++) B.tube(V(s * (0.5 + k * 0.45), 2.6, 4.75 - k * 0.2), V(s * (0.6 + k * 0.55), 1.2 - (k % 2) * 0.4, 5.0 - k * 0.2), 0.1, 0.02, COL.weed[k % 4], 4); // old feelers like a beard
  }
  for (let i = 0; i < 7; i++) { const x = -0.9 + i * 0.3; B.add(CONE, COL.bone, x, 2.95, 5.0 - Math.abs(x) * 0.25, 0.09, 0.4, 0.09, Math.PI, 0, 0); } // teeth hanging from the lip
  // what has grown on it
  for (let i = 0; i < 16; i++) { // barnacle clusters
    const az = r() * Math.PI * 2, el = 0.12 + r() * 0.9;
    if (front(az) && el > 0.5) continue;
    const s = shellPoint(az, el, 0.3);
    barnacles(B, r, s.p, s.n, 3 + Math.floor(r() * 4), 0.2 + r() * 0.16);
  }
  [[2.0, 0.75, 1.15, 0], [-2.1, 0.62, 1.3, 1], [3.0, 0.98, 1.45, 2], [-2.9, 0.4, 1.0, 3], [1.35, 0.42, 0.95, 1], [-1.3, 0.85, 0.9, 0], [2.5, 0.25, 0.8, 3]].forEach(([az, el, size, c]) => {
    const s = shellPoint(az, el, 0.2);
    coral(B, r, s.p, s.n.add(V(0, 0.5, 0)), size, COL.coral[c]);
    coral(B, r, shellPoint(az + 0.22, el - 0.08, 0.2).p, s.n, size * 0.6, COL.coral[(c + 1) % 4]);
  });
  [[1.6, 0.75], [-1.75, 0.3], [2.6, 0.55], [-2.55, 0.85], [-0.9, 0.3], [0.95, 0.28], [3.1, 0.35]].forEach(([az, el], i) => {
    const s = shellPoint(az, el, 0.22); anemone(B, r, s.p, s.n, 0.42 + r() * 0.16, COL.anem[i % 3]);
  });
  for (let i = 0; i < 34; i++) { // moss and small plants
    const az = r() * Math.PI * 2, el = 0.2 + r() * 1.1, s = shellPoint(az, el, 0.24);
    B.on(ICO0, COL.moss[i % 3], s.p, s.n, 0.3 + r() * 0.35, 0.12 + r() * 0.08, 0.3 + r() * 0.3, r() * 6);
    if (i % 4 === 0 && !(front(az) && el > 0.4)) for (let k = 0; k < 4; k++) B.tube(s.p, s.p.clone().addScaledVector(s.n, 0.5 + r() * 0.4).add(V(r() - 0.5, r() * 0.3, r() - 0.5).multiplyScalar(0.6)), 0.07, 0.015, COL.weed[k % 4], 4);
  }
  for (let k = 0; k < 6; k++) { // tentacles curling over the rim and down the pit wall
    const a = Math.PI * 0.2 + (k / 6) * Math.PI * 1.6 + Math.PI, pts = [];
    for (let j = 0; j <= 6; j++) { const t = j / 6, rr = 4.0 + t * 9.5, y = 1.0 + Math.sin(t * Math.PI) * 2.6 - t * t * 4.0; pts.push(V(Math.sin(a + t * 0.35) * rr, y, Math.cos(a + t * 0.35) * rr)); }
    for (let j = 0; j < 6; j++) {
      const ra = 0.95 * (1 - j / 7) + 0.12, rb = 0.95 * (1 - (j + 1) / 7) + 0.1;
      B.tube(pts[j], pts[j + 1], ra, rb, j & 1 ? COL.tent2 : COL.tent);
      if (j > 0) B.add(ICO1, COL.tent2, pts[j].x, pts[j].y, pts[j].z, ra * 1.04); // (the joints are round)
      if (j === 1 || (j === 3 && k % 2)) barnacles(B, r, pts[j].clone().add(V(0, ra * 0.95, 0)), V(0, 1, 0), 3, 0.17);
    }
  }
  return B.geo();
}
/** The claw's arm: a tube along +z from 0 to 1 (scaled to length, so only rings and long ridges grow on it). */
export function armGeometry() {
  const B = new Batch();
  B.tube(V(0, 0, -0.4), V(0, 0, 1.0), 0.85, 0.55, COL.claw, 8);
  for (let i = 1; i < 5; i++) B.add(SPH, COL.ridge, 0, 0, i * 0.2, 0.75 - i * 0.05, 0.75 - i * 0.05, 0.08); // joints (rings proud of the arm)
  B.tube(V(0, 0.72, 0.03), V(0, 0.52, 0.93), 0.2, 0.12, COL.plate[2], 5); // a mossy ridge on top
  B.tube(V(0.6, 0.36, 0.06), V(0.42, 0.25, 0.9), 0.13, 0.08, COL.plate[1], 5);
  return B.geo();
}
/** The pincer, its palm at the origin, fingers along +z. */
export function pincerGeometry() {
  const B = new Batch(), r = rand(41);
  B.add(ICO1, COL.claw, 0, 0, 0.6, 1.25, 0.95, 1.6);
  B.add(CONE, COL.clawTip, 0, 0.55, 2.6, 0.5, 2.4, 0.4, Math.PI / 2 + 0.2, 0, 0);
  B.add(CONE, COL.clawTip, 0, -0.45, 2.4, 0.4, 2.0, 0.34, Math.PI / 2 - 0.2, 0, 0);
  for (let i = 0; i < 4; i++) B.add(CONE, COL.bone, 0, 0.3 - i * 0.012, 1.95 + i * 0.36, 0.09, 0.42, 0.09, Math.PI + 0.1, 0, 0); // teeth on the upper finger
  for (const [x, y, z, s, rz] of [[0, 0.92, 0.4, 0.85, 0], [-0.75, 0.68, 0.9, 0.65, 0.8], [0.8, 0.66, 0.2, 0.7, -0.8], [-1.12, 0, 0.35, 0.6, 1.57], [1.14, 0.05, 0.9, 0.55, -1.57]]) B.add(PLATE, COL.plate[Math.floor(r() * 5)], x, y, z, s, 0.3, s * 0.95, 0.05, r(), rz);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) B.add(CONE, COL.ridge, s * 1.1, 0.35, -0.1 + i * 0.55, 0.2, 0.75, 0.2, 0, 0, -s * 1.1);
  barnacles(B, r, V(-0.35, 1.1, 1.0), V(-0.2, 1, 0.2).normalize(), 5, 0.22);
  barnacles(B, r, V(1.12, 0.3, 0.4), V(1, 0.35, 0).normalize(), 4, 0.2);
  coral(B, r, V(0.45, 0.95, -0.15), V(0.2, 1, -0.3), 0.65, COL.coral[1]);
  coral(B, r, V(-0.85, 0.6, -0.1), V(-0.7, 0.8, -0.3), 0.5, COL.coral[0]);
  anemone(B, r, V(0.3, 1.0, 0.95), V(0.1, 1, 0.2), 0.28, COL.anem[1]);
  return B.geo();
}

/** Strands of seaweed hanging from each root ([x, y, z, length, width]): flat tapering ribbons with a few leaves; `sway` 0 at the root .. 1 at the tip. */
export function weedGeometry(roots, seed = 5) {
  const r = rand(seed), pos = [], col = [], sway = [], SEG = 6;
  const tri = (pts, ws, color) => { _c.set(color); pts.forEach((p, i) => { pos.push(p.x, p.y, p.z); col.push(_c.r, _c.g, _c.b); sway.push(ws[i]); }); };
  for (const [x, y, z, len, width] of roots) {
    const color = COL.weed[Math.floor(r() * 4)], yaw = r() * Math.PI, side = V(Math.cos(yaw), 0, Math.sin(yaw)), pts = [];
    for (let i = 0; i <= SEG; i++) { const t = i / SEG; pts.push(V(x + Math.sin(t * 5 + yaw * 3) * 0.22 * t, y - len * t, z + Math.cos(t * 4 + yaw) * 0.18 * t)); }
    for (let i = 0; i < SEG; i++) {
      const a = i / SEG, b = (i + 1) / SEG, wa = width * (1 - a * 0.8), wb = width * (1 - b * 0.8);
      const a0 = pts[i].clone().addScaledVector(side, -wa / 2), a1 = pts[i].clone().addScaledVector(side, wa / 2), b0 = pts[i + 1].clone().addScaledVector(side, -wb / 2), b1 = pts[i + 1].clone().addScaledVector(side, wb / 2);
      tri([a0, b0, a1], [a, b, a], color); tri([a1, b0, b1], [a, b, b], color);
      if (i % 2 === 1) { // a leaf to one side
        const s = i % 4 === 1 ? 1 : -1, tip = pts[i].clone().addScaledVector(side, s * width * 1.7).add(V(0, -len * 0.09, 0.05));
        tri([pts[i], pts[i + 1], tip], [a, b, b], COL.weed[(i + 1) % 4]);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('sway', new THREE.Float32BufferAttribute(sway, 1));
  g.computeVertexNormals();
  return g;
}
/** The roots round the shell's rim (none across the face). */
export function rimRoots() {
  const r = rand(17), out = [];
  for (let i = 0; i < 34; i++) {
    const az = (i / 34) * Math.PI * 2 + r() * 0.1;
    if (Math.cos(az) > 0.72) continue;
    const s = shellPoint(az, 0.04 + r() * 0.25, 0.32);
    out.push([s.p.x, s.p.y, s.p.z, 1.6 + r() * 2.6, 0.28 + r() * 0.24]);
  }
  return out;
}
/** The roots under a claw's palm (in a frame standing at the palm, y up). */
export const clawRoots = () => [[-0.9, -0.35, 0.2, 2.2, 0.3], [0.8, -0.4, -0.3, 1.6, 0.34], [0.1, -0.75, 0.5, 2.8, 0.28], [-0.4, -0.65, -0.5, 1.4, 0.26], [1.05, -0.2, 0.6, 1.9, 0.22]];

/** A Lambert material whose vertices wave by their `sway` weight (`time` uniform in seconds). */
export function weedMaterial() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#000000' });
  const time = { value: 0 };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSway = time;
    sh.vertexShader = 'attribute float sway;\nuniform float uSway;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed.x += sin(uSway * 1.7 + position.y * 0.9 + position.x * 1.3) * 0.42 * sway;\n  transformed.z += cos(uSway * 1.3 + position.y * 0.7 + position.z * 1.1) * 0.34 * sway;');
  };
  return { mat, time };
}
