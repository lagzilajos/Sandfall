// The giant broken hourglass at the north pole: frame, the top glass bulb with a hole in its bottom (the lower bulb is
// gone), the sand falling out of the hole and the pile it makes. Hourglass upgrades widen the hole.
import * as THREE from 'three';
import { pileShape } from '../game/sand.js';
import { frustumOf } from '../game/cullview.js';
import { placeOnPlanet } from './place.js';
import { Batch, jitter } from './batch.js';

const WOOD = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const GLASS = new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, shininess: 120, side: THREE.DoubleSide, depthWrite: false });
const EDGE = new THREE.MeshPhongMaterial({ color: '#f2fdff', emissive: '#3a5560', transparent: true, opacity: 0.7, shininess: 120, side: THREE.DoubleSide, depthWrite: false });
const SAND = new THREE.MeshLambertMaterial({ color: '#f3d58c' });
const K = { wood: '#9a6a3c', woodL: '#ae7c48', woodD: '#6e4524', base: '#8a5d34', baseL: '#9a6b3e', baseD: '#754c29', brass: '#d9a638', brassD: '#a67a22' };

const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

/** A turned post H high: [profile, colour] sections that meet ring to ring (foot, shaft with carved bands, capital). */
function post(B, x, z, H) {
  const sec = (pts, col) => B.add(lathe(pts, 10), col, x, 0, z);
  sec([[0.5, -0.1], [0.5, 0.45], [0.42, 0.6]], K.woodD);
  sec([[0.42, 0.6], [0.31, 0.9], [0.45, 1.15], [0.45, 1.3], [0.3, 1.5]], K.woodL);
  sec([[0.3, 1.5], [0.43, 2.6], [0.33, H / 2 - 0.7]], K.wood);
  sec([[0.33, H / 2 - 0.7], [0.48, H / 2 - 0.5], [0.34, H / 2 - 0.25], [0.46, H / 2], [0.34, H / 2 + 0.25], [0.48, H / 2 + 0.5], [0.33, H / 2 + 0.7]], K.woodL);
  sec([[0.33, H / 2 + 0.7], [0.4, H - 3], [0.29, H - 1.6]], K.wood);
  sec([[0.29, H - 1.6], [0.45, H - 1.35], [0.45, H - 1.2], [0.31, H - 0.95]], K.woodL);
  sec([[0.31, H - 0.95], [0.5, H - 0.6], [0.5, H - 0.3]], K.woodD);
}

export function createHourglass(scene, groundH) {
  const g = new THREE.Group();
  const H = 16, NECK = 8, BULB = 5.5;
  const W = new Batch(); // the frame: top cap and posts
  // top cap: an eight-sided slab with a moulded edge (two steps), brass fittings over the posts
  W.add(lathe([[0, H - 0.45], [6.25, H - 0.45], [6.7, H - 0.25]], 8), K.woodD);
  W.add(lathe([[6.7, H - 0.25], [6.7, H + 0.02], [6.45, H + 0.14]], 8), K.woodL);
  W.add(lathe([[6.45, H + 0.14], [6.6, H + 0.22], [6.6, H + 0.34], [6.3, H + 0.45]], 8), K.wood);
  W.add(lathe([[6.3, H + 0.45], [4.6, H + 0.45], [4.4, H + 0.62], [0, H + 0.68]], 8), K.woodD);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4, x = Math.cos(a) * 6, z = Math.sin(a) * 6, ry = -a;
    post(W, x, z, H);
    W.bev(0.62, 1.06, 0.8, 0.09, K.brass, Math.cos(a) * 6.5, H + 0.04, Math.sin(a) * 6.5, 0, ry, 0); // corner fitting wrapped round the cap's edge
    W.bev(0.72, 0.14, 0.9, 0.04, K.brassD, Math.cos(a) * 6.5, H + 0.62, Math.sin(a) * 6.5, 0, ry, 0);
    W.add(new THREE.SphereGeometry(0.24, 10, 6), K.brass, Math.cos(a) * 6.5, H + 0.88, Math.sin(a) * 6.5);
  }
  W.add(new THREE.TorusGeometry(3.7, 0.16, 6, 32), K.brass, 0, H - 0.47, 0, Math.PI / 2); // the collar the bulb hangs in
  g.add(W.mesh(WOOD));
  // base: a flat wooden platform sunk into the ground (top 3 cm above it) — you walk straight across it
  const P = new Batch();
  P.add(new THREE.CylinderGeometry(7, 7, 0.3, 8), K.base, 0, -0.12, 0);
  const ring = (r0, r1, y, col) => P.add(lathe([[r1, y - 0.05], [r1, y], [r0, y], [r0, y - 0.05]], 8), col); // inlaid rings, barely proud
  ring(5.0, 5.5, 0.05, K.baseD); ring(2.6, 3.0, 0.05, K.baseL); ring(6.55, 7.02, 0.055, K.woodD);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    P.add(new THREE.CylinderGeometry(0.68, 0.72, 0.2, 12), K.brassD, Math.cos(a) * 6, -0.01, Math.sin(a) * 6); // the post's shoe
  }
  const base = P.mesh(WOOD); base.userData.shadow = 'receive'; g.add(base);
  // upper bulb with sand inside; the hole at its bottom is rebuilt when the crack is upgraded
  const upper = new THREE.Mesh(undefined, GLASS); g.add(upper);
  const upperSand = new THREE.Mesh(undefined, SAND); g.add(upperSand);
  // the broken edge round the hole and the cracks running up from it
  const rim = new THREE.Mesh(undefined, EDGE); g.add(rim);
  const Y0 = NECK, Y1 = H - 0.4; // the bulb's bottom and top
  /** The rounded bulb's radius at height fraction u (0 = the hole, 1 = the top). */
  const bulbR = (u, hole) => (u < 0.68 ? hole + (BULB - hole) * Math.sin((u / 0.68) * Math.PI / 2) : BULB - 1.85 * ((u - 0.68) / 0.32) ** 2);
  function bulbGeometry(hole) {
    const pts = []; for (let i = 0; i <= 20; i++) { const u = i / 20; pts.push([bulbR(u, hole), Y0 + (Y1 - Y0) * u]); }
    const geo = lathe(pts, 40), p = geo.attributes.position, col = new Float32Array(p.count * 4), base = new THREE.Color('#d8f4ff');
    for (let i = 0; i < p.count; i++) { // vertex colour + alpha: two bright reflection bands down the glass and a denser lip at the top
      const s = Math.floor(i / 21), u = (i % 21) / 20, hi = (s === 3 || s === 4 ? 1 : s === 7 || s === 23 || s === 24 ? 0.6 : s === 33 ? 0.4 : 0) * Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.1) / 0.85)));
      const lip = u > 0.92 ? 0.2 : 0;
      col.set([base.r + (1 - base.r) * hi, base.g + (1 - base.g) * hi, 1, 0.24 + 0.44 * hi + lip], i * 4);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
    return geo;
  }
  /** Thin jagged ribbons on the glass: the cracks (longer with every upgrade) and the hole's ragged lip. */
  function edgeGeometry(hole, level) {
    const v = [];
    const at = (u, a, lift = 1.006) => { const r = bulbR(u, hole) * lift + 0.012; return [Math.sin(a) * r, Y0 + (Y1 - Y0) * u, Math.cos(a) * r]; };
    const quad = (p, q, r, s) => v.push(...p, ...q, ...r, ...p, ...r, ...s);
    for (let c = 0; c < 5; c++) {
      let u = 0, a = c * 1.2566 + 0.5 + 0.4 * jitter(c);
      const reach = (0.1 + 0.035 * Math.min(level, 7)) * (c % 2 ? 0.65 : 1), n = 7;
      for (let i = 0; i < n; i++) {
        const u1 = u + reach / n, a1 = a + jitter(c * 9 + i) * 0.16 * (i % 2 ? 1 : -1), w = 0.075 * (1 - i / (n + 1));
        const da = (uu) => w / Math.max(0.5, bulbR(uu, hole));
        quad(at(u, a - da(u)), at(u, a + da(u)), at(u1, a1 + da(u1) * 0.7), at(u1, a1 - da(u1) * 0.7));
        u = u1; a = a1;
      }
    }
    const n = 18, lipR = hole + 0.02;
    for (let i = 0; i < n; i++) { // the ragged lip: jagged teeth hanging from the hole
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2, drop = 0.05 + 0.22 * Math.abs(jitter(i + 3)) ** 2;
      const p0 = [Math.sin(a0) * lipR, Y0 + 0.03, Math.cos(a0) * lipR], p1 = [Math.sin(a1) * lipR, Y0 + 0.03, Math.cos(a1) * lipR];
      v.push(...p0, ...p1, Math.sin(am) * (hole + 0.08), Y0 - drop, Math.cos(am) * (hole + 0.08));
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.computeVertexNormals();
    return geo;
  }
  let holeLevel = -1, holeR = 0.2;
  function setHole(level) {
    holeLevel = level;
    holeR = 0.18 + 0.16 * Math.min(level, 5) + 0.07 * Math.max(0, level - 5); // crack 0 → 0.18 m, broken bottom → 0.98 m, sand geyser → 1.12 m (designer change 2026-12-18: two more steps)
    upper.geometry?.dispose();
    upper.geometry = bulbGeometry(holeR);
    rim.geometry?.dispose();
    rim.geometry = edgeGeometry(holeR, level);
    // the sand fills the bottom of the bulb up to 11.8 m, with a funnel dip in its top
    const pts = [[0, Y0 + 0.08]], top = 11.8, uTop = (top - Y0) / (Y1 - Y0);
    pts.push([Math.max(0.3, holeR * 0.85), Y0 + 0.08]);
    for (let i = 1; i <= 8; i++) { const u = (uTop * i) / 8; pts.push([Math.max(0.45, bulbR(u, holeR) * 0.68), Y0 + (Y1 - Y0) * u]); }
    pts.push([1.6, top - 0.15], [0, top - 0.8]);
    upperSand.geometry?.dispose();
    upperSand.geometry = lathe(pts, 24);
  }
  setHole(0);
  // falling sand particles
  const N = 300, pos = new Float32Array(N * 3), speed = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3 + 1] = Math.random() * NECK; speed[i] = 1 + Math.random() * 0.5; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stream = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#f3d58c', size: 0.045 }));
  pg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, NECK / 2, 0), NECK / 2 + 1.5); g.add(stream); // (the whole fall, whatever the grains do: the spent ones parked below don't count)
  // pile
  const pile = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 16), SAND);
  g.add(pile);

  placeOnPlanet(g, { x: 0, y: 1, z: 0 }, groundH);
  scene.add(g);

  const frustum = new THREE.Frustum(), sphere = new THREE.Sphere();
  /** Can `eye` (the player's camera, whose far plane is the View distance) see the falling sand? */
  function streamSeen(eye) {
    g.updateWorldMatrix(true, true);
    return frustumOf(eye, frustum).intersectsSphere(sphere.copy(pg.boundingSphere).applyMatrix4(stream.matrixWorld));
  }

  return {
    group: g,
    /** crackLevel: the hourglass upgrade level (0 = hairline crack): a bigger hole and a thicker, faster stream.
     *  `eye`: the player's camera; while it can't see the fall, the grains are neither moved nor drawn (designer change 2026-12-26).
     *  The sand itself keeps coming: that is game/sand.js tickPile, which never looks. */
    update(dt, pileAmount, crackLevel = 0, eye = null) {
      if (crackLevel !== holeLevel) setHole(crackLevel);
      const w = holeR * 1.6, fall = 1 + crackLevel * 0.25;
      // a thin trickle shows only some of the grains; a broken bottom shows them all
      const shown = Math.round(N * (0.35 + 0.13 * crackLevel));
      stream.visible = !eye || streamSeen(eye);
      for (let i = 0; stream.visible && i < N; i++) {
        let y = pos[i * 3 + 1] - speed[i] * fall * dt;
        if (y < 0.3) { y = NECK - Math.random() * 0.5; pos[i * 3] = (Math.random() - 0.5) * w; pos[i * 3 + 2] = (Math.random() - 0.5) * w; }
        pos[i * 3 + 1] = i < shown ? y : -100;
      }
      if (stream.visible) pg.attributes.position.needsUpdate = true;
      // the pile: nothing when empty, a small mound for a little sand, up to a big heap when full
      pile.visible = pileAmount >= 0.05;
      const { r, h } = pileShape(pileAmount);
      pile.scale.set(r, h, r); pile.position.y = h / 2 - 0.02;
    },
  };
}
