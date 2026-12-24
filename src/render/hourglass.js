// The giant broken hourglass at the north pole: frame, the top glass bulb with a hole in its bottom (the lower bulb is
// gone), the sand falling out of the hole and the pile it makes. Hourglass upgrades widen the hole.
import * as THREE from 'three';
import { PILE_MAX } from '../config.js';
import { placeOnPlanet } from './place.js';

const WOOD = new THREE.MeshLambertMaterial({ color: '#9a6a3c' });
const GLASS = new THREE.MeshPhongMaterial({ color: '#d8f4ff', transparent: true, opacity: 0.28, shininess: 120, side: THREE.DoubleSide, depthWrite: false });
const BASE = new THREE.MeshLambertMaterial({ color: '#8a5d34' });
const SAND = new THREE.MeshLambertMaterial({ color: '#f3d58c' });

export function createHourglass(scene, groundH) {
  const g = new THREE.Group();
  const H = 16, NECK = 8, BULB = 5.5;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 0.8, 8), WOOD); top.position.y = H; g.add(top);
  // base: a flat wooden platform sunk into the ground (top 3 cm above it) — you walk straight across it
  const base = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 0.3, 8), BASE); base.position.y = -0.12; base.userData.shadow = 'receive'; g.add(base);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, H, 6), WOOD);
    p.position.set(Math.cos(a) * 6, H / 2, Math.sin(a) * 6); g.add(p);
  }
  // upper bulb with sand inside; the hole at its bottom is rebuilt when the crack is upgraded
  const upper = new THREE.Mesh(undefined, GLASS);
  upper.position.y = (H + NECK) / 2 - 0.2; g.add(upper);
  const upperSand = new THREE.Mesh(new THREE.CylinderGeometry(BULB * 0.55, 0.45, (H - NECK) * 0.45, 16), SAND);
  upperSand.position.y = NECK + (H - NECK) * 0.25; g.add(upperSand);
  // jagged broken rim around the hole
  const rim = new THREE.Mesh(undefined, GLASS);
  rim.position.y = NECK - 0.2; g.add(rim);
  let holeLevel = -1, holeR = 0.2;
  function setHole(level) {
    holeLevel = level;
    holeR = 0.18 + 0.16 * Math.min(level, 5) + 0.07 * Math.max(0, level - 5); // crack 0 → 0.18 m, broken bottom → 0.98 m, sand geyser → 1.12 m (designer change 2026-12-18: two more steps)
    upper.geometry?.dispose();
    upper.geometry = new THREE.CylinderGeometry(BULB, holeR, H - NECK - 0.4, 16, 1, true);
    rim.geometry?.dispose();
    const rg = new THREE.ConeGeometry(holeR + 0.12, 0.45, 9, 1, true);
    const a = rg.attributes.position; // ragged edge: push the bottom ring's points up and down
    for (let i = 0; i < a.count; i++) if (a.getY(i) < 0) a.setY(i, a.getY(i) + ((i * 7) % 5) * 0.09);
    rim.geometry = rg; rim.rotation.x = Math.PI;
    upperSand.geometry.dispose();
    upperSand.geometry = new THREE.CylinderGeometry(BULB * 0.55, Math.max(0.45, holeR * 0.9), (H - NECK) * 0.45, 16);
  }
  setHole(0);
  // falling sand particles
  const N = 300, pos = new Float32Array(N * 3), speed = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3 + 1] = Math.random() * NECK; speed[i] = 1 + Math.random() * 0.5; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stream = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#f3d58c', size: 0.045 }));
  stream.frustumCulled = false; g.add(stream);
  // pile
  const pile = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 16), SAND);
  g.add(pile);

  placeOnPlanet(g, { x: 0, y: 1, z: 0 }, groundH);
  scene.add(g);

  return {
    group: g,
    /** crackLevel: the hourglass upgrade level (0 = hairline crack): a bigger hole and a thicker, faster stream. */
    update(dt, pileAmount, crackLevel = 0) {
      if (crackLevel !== holeLevel) setHole(crackLevel);
      const w = holeR * 1.6, fall = 1 + crackLevel * 0.25;
      // a thin trickle shows only some of the grains; a broken bottom shows them all
      const shown = Math.round(N * (0.35 + 0.13 * crackLevel));
      for (let i = 0; i < N; i++) {
        let y = pos[i * 3 + 1] - speed[i] * fall * dt;
        if (y < 0.3) { y = NECK - Math.random() * 0.5; pos[i * 3] = (Math.random() - 0.5) * w; pos[i * 3 + 2] = (Math.random() - 0.5) * w; }
        pos[i * 3 + 1] = i < shown ? y : -100;
      }
      pg.attributes.position.needsUpdate = true;
      // the pile: nothing when empty, a small mound for a little sand, up to a big heap when full
      const f = Math.max(0, Math.min(1, pileAmount / PILE_MAX));
      pile.visible = pileAmount >= 0.05;
      const r = 0.35 + 3.65 * Math.sqrt(f), h = 0.08 + 2.5 * f + 0.25 * Math.min(1, pileAmount / 4);
      pile.scale.set(r, h, r); pile.position.y = h / 2 - 0.02;
    },
  };
}
