// The gun shop (designer 2026-12-17): a small wooden kiosk beside the shop hut. Open front with a counter, a roof that slopes down toward the back, a sign above with a painted crosshair
// and a sand ball, guns hung on a pegboard, a target board on the right wall and a lantern that glows at night. Everything static is ONE merged mesh (the lantern's glass is a second one,
// so it can glow). Parts never share a face: boxes overlap by a few centimetres or sit clearly apart.
import * as THREE from 'three';
import { placeOnPlanet } from './place.js';
import { GUNSHOP, GUNSHOP_DIR, GUNSHOP_SPIN } from '../world/landmarks.js';
import { Batch, C } from './batch.js';

const SPH = new THREE.SphereGeometry(1, 10, 8);
const sphere = (S, r, color, x, y, z, sx = 1, sy = 1, sz = 1) => S.add(SPH, color, x, y, z, 0, 0, 0, new THREE.Vector3(r * sx, r * sy, r * sz));

/** A sand gun prop lying along x (muzzle toward +x) with its middle at (x, y, z). */
function addGun(S, x, y, z) {
  S.box(0.26, 0.12, 0.08, C.metal, x, y, z); // receiver
  S.box(0.45, 0.055, 0.055, C.iron, x + 0.305, y + 0.01, z); // barrel (starts inside the receiver)
  S.box(0.06, 0.08, 0.08, C.dark, x + 0.52, y + 0.01, z); // muzzle
  S.box(0.3, 0.1, 0.06, C.wood2, x - 0.24, y - 0.015, z); // stock
  S.box(0.06, 0.15, 0.06, C.wood1, x - 0.05, y - 0.115, z, 0, 0, 0.25); // grip
  S.cyl(0.06, 0.04, 0.1, 8, C.sand, x + 0.02, y + 0.1, z); // the sand hopper on top
}

export function createGunShop(scene, heightfield) {
  const { hw: W, hd: D, t: T, frontH, backH, counterZ } = GUNSHOP;
  const g = new THREE.Group();
  const MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const S = new Batch();
  const slope = (frontH - backH) / (2 * D), th = Math.atan(slope), cth = Math.cos(th);
  const under = (z) => backH + (z + D) * slope; // the roof's underside at depth z
  const ROOF_T = 0.12;

  // walls: vertical planks (alternating tones); the side ones follow the sloping roof, their tops end inside the roof boards
  { const n = 14, w = (2 * (W - 0.05)) / n, tb = under(-D + T / 2) + 0.06;
    for (let i = 0; i < n; i++) S.box(w, tb + 0.4, T, i % 2 ? C.wood2 : C.wood1, -(W - 0.05) + w * (i + 0.5), (tb - 0.4) / 2, -D + T / 2); // back wall
    const m = 12, l = (2 * (D - 0.05)) / m;
    for (const sx of [-1, 1]) for (let i = 0; i < m; i++) {
      const z = -(D - 0.05) + l * (i + 0.5), top = under(z) + 0.06;
      S.box(T, top + 0.4, l, i % 2 ? C.wood2 : C.wood1, sx * (W - T / 2), (top - 0.4) / 2, z); // side walls
    } }
  // corner posts (stick out 3 cm past the plank faces), a header beam across the open front, base trim along the back
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const zc = sz * (D - 0.07), top = under(zc) + 0.06;
    S.box(0.2, top + 0.4, 0.2, C.dark, sx * (W - 0.07), (top - 0.4) / 2, zc);
  }
  S.box(2 * (W - 0.12), 0.22, 0.16, C.dark, 0, under(D - 0.07) + 0.05 - 0.11, D - 0.07); // front header
  S.box(2 * W + 0.06, 0.14, 0.05, C.dark, 0, 0.07, -D - 0.005); // back base trim

  // roof: six boards across, sloping down toward the back
  for (let i = 0; i < 6; i++) S.box(0.8, ROOF_T, 3.9 / cth, i % 2 ? C.roof2 : C.roof1, -2 + 0.4 + i * 0.8, under(0) + ROOF_T / (2 * cth), 0, -th, 0, 0);
  S.box(4.8, 0.1, 0.06, C.dark, 0, under(D + 0.45) - 0.01, D + 0.45, -th, 0, 0); // a dark edge board along the front eaves

  // the counter across the open front
  const CZ = counterZ, CT = 1.0;
  S.box(3.5, CT, 0.6, C.wood2, 0, CT / 2, CZ); // base (front face at CZ + 0.3)
  for (let i = 0; i < 14; i++) S.box(0.25, CT - 0.12, 0.03, i % 2 ? C.wood1 : C.wood2, -1.625 + i * 0.25, CT / 2 - 0.02, CZ + 0.3); // planked front (sunk 1.5 cm)
  S.box(3.7, 0.06, 0.8, C.dark, 0, CT, CZ + 0.05); // the top plate
  S.cyl(0.24, 0.17, 0.12, 10, C.stone, -1.15, CT + 0.08, CZ + 0.1); // a bowl of sand balls
  for (const [dx, dy, dz] of [[0, 0.1, 0], [0.12, 0.09, 0.07], [-0.1, 0.09, -0.07], [0.04, 0.09, -0.14], [-0.08, 0.1, 0.12], [0.02, 0.2, 0.0]]) sphere(S, 0.075, C.sand, -1.15 + dx, CT + 0.13 + dy, CZ + 0.1 + dz);
  S.box(0.5, 0.05, 0.14, C.dark, 0.7, CT + 0.045, CZ + 0.15); // a gun on a stand
  addGun(S, 0.64, CT + 0.14, CZ + 0.15);
  S.box(0.62, 0.36, 0.04, C.cream, 1.35, CT + 0.21, CZ - 0.05, -0.25, 0, 0); S.box(0.66, 0.05, 0.08, C.dark, 1.35, CT + 0.035, CZ - 0.08); // a small price board leaning back
  S.box(0.3, 0.05, 0.02, C.red, 1.35, CT + 0.29, CZ - 0.07, -0.25, 0, 0);

  // inside: a pegboard on the back wall with guns on it, and a shelf of tubs
  const BZ = -D + T; // the back wall's inner face
  S.box(3.0, 0.7, 0.04, C.dark, 0, 1.45, BZ);
  for (const gx of [-0.95, 0, 0.95]) addGun(S, gx - 0.15, 1.45, BZ + 0.03);
  S.box(3.0, 0.04, 0.26, C.wood1, 0, 1.0, BZ + 0.1); for (const x of [-1.2, -0.6, 0.0, 0.6, 1.2]) S.cyl(0.09, 0.09, 0.2, 8, C.pail, x, 1.12, BZ + 0.1);
  for (const sx of [-1, 1]) S.box(0.04, 0.12, 0.2, C.dark, sx * 1.4, 0.94, BZ + 0.08);

  // the lantern's chain and caps (the glass is its own mesh)
  const LZ = 0.35, LY = 1.95, lTop = under(LZ) + 0.05;
  S.cyl(0.012, 0.012, lTop - (LY + 0.14), 4, C.iron, 0, (lTop + LY + 0.14) / 2, LZ);
  S.cyl(0.1, 0.1, 0.04, 6, C.dark, 0, LY + 0.12, LZ); S.cyl(0.1, 0.1, 0.04, 6, C.dark, 0, LY - 0.12, LZ);

  // the sign above the roof front: a board on two posts, a painted crosshair and a sand ball
  const SY = 3.4, SZ = 1.2;
  for (const sx of [-1.2, 1.2]) S.box(0.12, 0.8, 0.14, C.dark, sx, SY - 0.6, SZ);
  S.box(3.0, 0.8, 0.1, C.cream, 0, SY, SZ);
  S.box(3.12, 0.07, 0.12, C.dark, 0, SY + 0.435, SZ); S.box(3.12, 0.07, 0.12, C.dark, 0, SY - 0.435, SZ);
  for (const sx of [-1, 1]) S.box(0.07, 0.94, 0.12, C.dark, sx * 1.535, SY, SZ);
  const FZ = SZ + 0.05;
  S.add(new THREE.TorusGeometry(0.26, 0.026, 5, 20), C.red, -0.75, SY, FZ);
  S.box(0.85, 0.04, 0.03, C.red, -0.75, SY, FZ); S.box(0.04, 0.85, 0.03, C.red, -0.75, SY, FZ + 0.004);
  for (const [x, r] of [[-0.1, 0.045], [0.12, 0.055], [0.34, 0.065]]) sphere(S, r, C.sand, x, SY, FZ + 0.005);
  sphere(S, 0.24, C.sand, 0.85, SY, FZ + 0.005);

  // the target board on the right wall (outside)
  const TY = 1.4, TZ = 0.1;
  S.box(0.12, 0.95, 0.95, C.wood2, W + 0.03, TY, TZ);
  [[0.4, C.red], [0.3, C.cream], [0.2, C.red], [0.1, C.cream], [0.04, C.red]].forEach(([r, col], k) => S.cyl(r, r, 0.03, 14, col, W + 0.1 + 0.012 * k, TY, TZ, 0, 0, Math.PI / 2));
  for (const [dy, dz] of [[0.12, 0.2], [-0.15, -0.12]]) sphere(S, 0.04, C.sand, W + 0.17, TY + dy, TZ + dz);

  g.add(S.mesh(MAT));
  const GLOW = new THREE.MeshLambertMaterial({ color: '#ffd27a', emissive: '#ffb45c', emissiveIntensity: 0.1 });
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.22, 8), GLOW); lamp.position.set(0, LY, LZ); g.add(lamp);

  placeOnPlanet(g, GUNSHOP_DIR, heightfield.groundHeight(GUNSHOP_DIR), GUNSHOP_SPIN);
  scene.add(g);
  return {
    group: g,
    /** Night: the lantern glows (nf = 0 day .. 1 night). */
    setNight(nf) { GLOW.emissiveIntensity = 0.1 + 1.0 * nf; },
  };
}
