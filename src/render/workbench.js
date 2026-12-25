// The workbench: a wooden table with a sand tray. The sand in the tray grows with the sand you've put in.
import * as THREE from 'three';
import { placeOnPlanet } from './place.js';
import { WORKBENCH_DIR, WORKBENCH_SPIN } from '../world/landmarks.js';
import { Batch, jitter } from './batch.js';

const SAND = new THREE.MeshLambertMaterial({ color: '#f1d79a' });
const K = { wood: '#a8753f', woodL: '#b9854c', woodD: '#8a5c32', dark: '#6b4524', metal: '#9aa3a9', metalD: '#565e64', red: '#c4483a', rope: '#c9a36a', pail: '#3f9b6a' };

export function createWorkbench(scene, heightfield) {
  const g = new THREE.Group();
  const S = new Batch();
  // thick worktop of three planks with bevelled edges (its surface is at 0.9)
  [K.wood, K.woodL, K.wood].forEach((c, i) => S.bev(1.5, 0.12, 0.25, 0.016, c, 0, 0.84, -0.25 + 0.25 * i));
  for (const sx of [-1, 1]) S.bev(0.07, 0.14, 0.77, 0.014, K.woodD, sx * 0.755, 0.835, 0); // end caps
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.bev(0.11, 0.82, 0.11, 0.018, K.dark, sx * 0.64, 0.4, sz * 0.29); // legs
  for (const sz of [-1, 1]) { S.bev(1.3, 0.09, 0.05, 0.01, K.woodD, 0, 0.73, sz * 0.29); S.bev(1.3, 0.07, 0.06, 0.012, K.dark, 0, 0.23, sz * 0.29); } // aprons and rails
  for (const sx of [-1, 1]) { // side braces
    S.box(0.045, 0.06, 0.66, K.woodD, sx * 0.64, 0.48, 0, 0.62, 0, 0);
    S.bev(0.06, 0.07, 0.56, 0.012, K.dark, sx * 0.64, 0.23, 0);
  }
  for (let i = 0; i < 4; i++) S.bev(0.31, 0.04, 0.58, 0.01, i % 2 ? K.woodL : K.woodD, -0.48 + 0.32 * i, 0.28, 0); // lower shelf boards
  // on the shelf: a small pail and a coil of rope
  S.cyl(0.11, 0.085, 0.2, 12, K.pail, -0.35, 0.39, 0); S.add(new THREE.TorusGeometry(0.11, 0.01, 5, 14), K.metalD, -0.35, 0.49, 0, Math.PI / 2);
  for (let i = 0; i < 2; i++) S.add(new THREE.TorusGeometry(0.11 - 0.02 * i, 0.022, 6, 16), K.rope, 0.3, 0.318 + 0.034 * i, 0.02, Math.PI / 2);
  // sand tray on the left half
  S.box(0.62, 0.03, 0.5, K.dark, -0.33, 0.915, 0);
  for (const [w, d, x, z] of [[0.66, 0.04, -0.33, 0.24], [0.66, 0.04, -0.33, -0.24], [0.04, 0.46, -0.64, 0], [0.04, 0.46, -0.02, 0]]) S.bev(w, 0.1, d, 0.01, K.woodD, x, 0.95, z);
  // the vice on the front right corner: two jaws, a screw and its bar
  S.bev(0.16, 0.1, 0.07, 0.014, K.metalD, 0.56, 0.93, 0.31); S.bev(0.16, 0.13, 0.05, 0.012, K.metalD, 0.56, 0.895, 0.425);
  for (const z of [0.337, 0.408]) S.box(0.17, 0.035, 0.014, K.metal, 0.56, 0.968, z); // jaw faces
  S.cyl(0.022, 0.022, 0.19, 8, K.metal, 0.56, 0.895, 0.4, Math.PI / 2, 0, 0); S.cyl(0.01, 0.01, 0.17, 6, K.metal, 0.56, 0.895, 0.485, 0, 0, Math.PI / 2 - 0.5);
  // a hammer, a hand saw, a chisel and a few nails lying on the right half
  S.cyl(0.018, 0.022, 0.32, 8, K.woodL, 0.27, 0.92, 0.02, Math.PI / 2, 0, -0.4); S.bev(0.15, 0.06, 0.06, 0.012, K.metalD, 0.33, 0.93, -0.12, 0, 0.4, 0);
  S.box(0.34, 0.012, 0.11, K.metal, 0.42, 0.905, -0.25, 0, -0.12, 0); S.bev(0.11, 0.035, 0.13, 0.01, K.red, 0.21, 0.915, -0.275, 0, -0.12, 0);
  S.cyl(0.012, 0.012, 0.13, 6, K.metal, 0.14, 0.914, 0.21, 0, 0, Math.PI / 2); S.cyl(0.022, 0.022, 0.09, 8, K.red, 0.04, 0.922, 0.21, 0, 0, Math.PI / 2);
  for (let i = 0; i < 4; i++) S.cyl(0.006, 0.006, 0.07, 4, K.metalD, 0.2 + 0.05 * i, 0.906, 0.3 + 0.02 * jitter(i), Math.PI / 2, 0, jitter(i + 5));
  // tools hanging from pegs on the right end: a wrench and a mallet
  for (const z of [-0.16, 0.16]) S.cyl(0.012, 0.012, 0.07, 6, K.metalD, 0.81, 0.84, z, 0, 0, Math.PI / 2);
  S.box(0.02, 0.28, 0.04, K.metal, 0.825, 0.7, -0.16); S.add(new THREE.TorusGeometry(0.036, 0.013, 5, 10), K.metal, 0.825, 0.54, -0.16, 0, Math.PI / 2, 0);
  S.cyl(0.016, 0.016, 0.26, 8, K.woodL, 0.825, 0.72, 0.16); S.bev(0.07, 0.09, 0.15, 0.015, K.woodD, 0.825, 0.56, 0.16);
  g.add(S.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
  const heap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), SAND);
  heap.position.set(-0.33, 0.93, 0); heap.scale.set(1, 0.01, 0.85); g.add(heap);
  // stands against the hut's front wall beside the door, facing out the same way as the hut
  placeOnPlanet(g, WORKBENCH_DIR, heightfield.groundHeight(WORKBENCH_DIR), WORKBENCH_SPIN);
  scene.add(g);
  g.updateMatrixWorld(true);
  let shown = -1;
  return {
    /** World position 0.5 m above the middle of the table top (for the floating sand counter). */
    labelAnchor(out) { return g.localToWorld(out.set(0, 1.4, 0)); },
    /** Show how much sand is banked (heap grows quickly at first, then slowly). */
    update(bank) {
      const k = Math.min(1, Math.sqrt(bank / 60));
      if (k === shown) return;
      shown = k; heap.visible = bank > 0; heap.scale.y = 0.05 + 0.45 * k;
    },
  };
}
