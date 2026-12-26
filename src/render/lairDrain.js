// The beaten sea monster's walled lair being pumped out (designer change 2026-12-26): the pit's walls and floor (a polar-grid bowl over the real
// seabed, game/drain.js pitFloor, with boulders and corals), and the water still inside the ring (a disc whose height follows the drained share).
// The pit lies below sea level, so like the vortex everything in it writes stencil 7, where the ocean is not drawn (render/vortex.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLANET_RADIUS as R } from '../config.js';
import { LAIR_DIR, LAIR_QUAT } from '../world/landmarks.js';
import { R_OUT, LIP_IN, PIT_BOTTOM, pitFloor, pitShown, drainFraction, waterLevel } from '../game/drain.js';

const SHOW = 700; // m: hidden further away
export const STENCIL_REF = 7; // the vortex's: the ocean is not drawn where this is written
export const PIT_STENCIL = { stencilWrite: true, stencilRef: STENCIL_REF, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp };
const WATER_R = LIP_IN - 0.05; // the water disc's radius (its edge hides under the bowl's wall)

function rand(seed) { let s = seed; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** A polar grid of radius `rMax`, y = `height(r)` less the planet's curve, facing up. */
function polar(rMax, nr, ns, height) {
  const pos = [], idx = [];
  for (let i = 0; i <= nr; i++) {
    const r = rMax * Math.pow(i / nr, 0.85);
    for (let j = 0; j < ns; j++) { const a = (j / ns) * Math.PI * 2; pos.push(Math.cos(a) * r, height(r, a) - r * r / (2 * R), Math.sin(a) * r); }
  }
  for (let i = 0; i < nr; i++) for (let j = 0; j < ns; j++) { const a = i * ns + j, b = i * ns + (j + 1) % ns, c = a + ns, d = b + ns; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function bowlGeometry() {
  const g = polar(R_OUT, 46, 80, pitFloor), p = g.attributes.position, col = new Float32Array(p.count * 3), rnd = rand(31);
  const tones = [[PIT_BOTTOM, '#5d6a55'], [-9, '#8a7a58'], [-7, '#6f6a60'], [-5, '#a08a62'], [-3.4, '#7d7568'], [-1.6, '#b8955c'], [0.3, '#f1d9a0'], [2, '#f1d9a0']].map(([y, c]) => [y, new THREE.Color(c)]);
  const c = new THREE.Color();
  for (let k = 0; k < p.count; k++) {
    const y = pitFloor(Math.hypot(p.getX(k), p.getZ(k)));
    let i = 1; while (i < tones.length - 1 && tones[i][0] < y) i++;
    const t = Math.max(0, Math.min(1, (y - tones[i - 1][0]) / (tones[i][0] - tones[i - 1][0])));
    c.copy(tones[i - 1][1]).lerp(tones[i][1], t).multiplyScalar(0.9 + rnd() * 0.18);
    col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** Boulders, corals and starfish on the walls and floor, each sunk a little into the bowl (none where the ship stands). */
function propsGeometry() {
  const rnd = rand(77), list = [];
  const add = (geo, color, r, a, lift, rx = 0, ry = 0) => {
    const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv');
    g.rotateX(rx); g.rotateY(ry);
    g.translate(Math.cos(a) * r, pitFloor(r) + lift - r * r / (2 * R), Math.sin(a) * r);
    list.push(g);
  };
  for (let i = 0; i < 34; i++) { // boulders
    const r = 4.2 + rnd() * 11, s = 0.35 + rnd() * 0.75;
    add(new THREE.DodecahedronGeometry(s, 0), ['#6b6660', '#7d7468', '#59605a'][i % 3], r, rnd() * Math.PI * 2, s * 0.15, rnd() * 3, rnd() * 3);
  }
  for (let i = 0; i < 16; i++) { // corals: a few stubby branches from one foot
    const r = 4 + rnd() * 10, a = rnd() * Math.PI * 2, color = ['#e8736a', '#f0a04c', '#d9639a'][i % 3];
    for (let k = 0; k < 3; k++) { const h = 0.6 + rnd() * 0.7, br = new THREE.ConeGeometry(0.11, h, 5); br.translate(0, h / 2, 0); br.rotateZ((k - 1) * 0.6 + (rnd() - 0.5) * 0.2); add(br, color, r, a, -0.12, 0, rnd() * 3); }
  }
  for (let i = 0; i < 9; i++) add(new THREE.ConeGeometry(0.4, 0.14, 5), '#ff8a3c', 3.2 + rnd() * 8, rnd() * Math.PI * 2, 0.1, 0, rnd() * 3); // starfish
  return mergeGeometries(list);
}

/** `water`: the ocean's material (kept on its stencil test while the pit shows); `waterMat`: the inner water's material (the sea's look). */
export function createLairDrainView(scene, hf, water, waterMat) {
  const root = new THREE.Group(); root.position.copy(LAIR_DIR).multiplyScalar(R); root.quaternion.copy(LAIR_QUAT); root.visible = false; scene.add(root);
  const bowl = new THREE.Mesh(bowlGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, ...PIT_STENCIL }));
  const props = new THREE.Mesh(propsGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...PIT_STENCIL }));
  Object.assign(waterMat, PIT_STENCIL, { transparent: true, opacity: 0.93 });
  const disc = new THREE.Mesh(polar(WATER_R, 24, 80, () => 0), waterMat); disc.renderOrder = 0.9; // (before the ocean, after the solid things)
  root.add(bowl, props, disc);
  let shown = -100;
  return {
    root,
    /** Each frame: `lair` ({ stage, fill }), `camPos` the eye. */
    update(dt, lair, camPos) {
      const l = Math.hypot(camPos.x, camPos.y, camPos.z) || 1;
      const near = Math.acos(Math.max(-1, Math.min(1, (camPos.x * LAIR_DIR.x + camPos.y * LAIR_DIR.y + camPos.z * LAIR_DIR.z) / l))) * R <= SHOW;
      root.visible = near && pitShown(lair, hf);
      if (!root.visible) { shown = -100; return; }
      if (water) water.stencilWrite = true; // (render/vortex.js turns the test off each frame it hides; this runs after it)
      const goal = waterLevel(drainFraction(lair));
      shown = shown < -50 ? goal : Math.max(goal, shown - 3 * dt); // (the last of it runs out over a couple of seconds)
      if (goal > shown) shown = goal;
      disc.position.y = shown; disc.visible = shown > PIT_BOTTOM - 0.25;
    },
    /** For tests and screenshots: the water's drawn height. */
    level: () => shown,
  };
}
