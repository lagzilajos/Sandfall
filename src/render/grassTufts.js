// Little tufts of grass round the camera (designer 2026-12-25, High graphics only): one instanced mesh, on grass cells only,
// the same tufts in the same cell every time, fading out with distance and swaying a little.
import * as THREE from 'three';
import { PLANET_RADIUS as R, GRASS_HEIGHT, GRID_N } from '../config.js';
import { cellToDir, faceUVToDir, cellFace } from '../world/cubeSphere.js';
import { cellsInDisc } from '../world/heightfield.js';
import { onBand, inside } from '../game/wall.js';
import { tuftAllowed } from '../world/grass.js';
import { grassShade } from './grassColor.js';

export const TUFTS = { range: 27, perCell: 2, max: 4500, step: 3 }; // metres, tufts a cell, the most drawn, metres walked before a refill
// `range` is where a new game's tufts end; the Detail setting changes it (setRange)
const GRASS_RIM = 32; // the home island's grass ends about 28 m from the pole: further than this plus the range there is none

/** A tuft: five bent blades from one point, darker at the root. */
function tuftGeometry() {
  const pos = [], col = [];
  for (let k = 0; k < 5; k++) {
    const a = k * 2.4, ca = Math.cos(a), sa = Math.sin(a), h = 0.2 + 0.07 * ((k * 3) % 4) / 3, lean = 0.06 + 0.03 * (k % 3), w = 0.026;
    const at = (out, side, y) => [ca * out - sa * side, y, sa * out + ca * side];
    const bl = at(0.03, -w, -0.02), br = at(0.03, w, -0.02), ml = at(0.03 + lean * 0.35, -w * 0.7, h * 0.6), mr = at(0.03 + lean * 0.35, w * 0.7, h * 0.6), tip = at(0.03 + lean, 0, h);
    for (const [v, s] of [[bl, 0.85], [br, 0.85], [mr, 1.12], [bl, 0.85], [mr, 1.12], [ml, 1.12], [ml, 1.12], [mr, 1.12], [tip, 1.45]]) { pos.push(...v); col.push(s, s, s * 0.95); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const n = new Float32Array(pos.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; // lit like the flat ground under it
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  return g;
}

const hash = (a, b) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 1, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x27d4eb2f); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
const Y = new THREE.Vector3(0, 1, 0);

/** The tufts of one cell (seeded by it): [{ pos, quat, scale, color }], only where one may stand. */
export function cellTufts(hf, cell) {
  const out = [];
  const cellHeight = hf.height(cell);
  if (!(cellHeight > GRASS_HEIGHT) || hf.isPlayerSand(cell)) return out;
  const face = cellFace(cell), rest = cell - face * GRID_N * GRID_N, i = rest % GRID_N, j = Math.floor(rest / GRID_N);
  for (let k = 0; k < TUFTS.perCell; k++) {
    const rnd = (s) => hash(cell, k * 8 + s);
    const x = (k + 0.1 + 0.8 * rnd(0)) / TUFTS.perCell, y = 0.05 + 0.9 * rnd(1);
    const d = faceUVToDir(face, ((i + x) / GRID_N) * 2 - 1, ((j + y) / GRID_N) * 2 - 1);
    const ground = hf.baseGroundHeight(d);
    if (!tuftAllowed(d, { cellHeight, ground, playerSand: false })) continue;
    const up = new THREE.Vector3(d.x, d.y, d.z);
    out.push({
      pos: up.clone().multiplyScalar(R + ground), quat: new THREE.Quaternion().setFromUnitVectors(Y, up).multiply(new THREE.Quaternion().setFromAxisAngle(Y, rnd(2) * Math.PI * 2)),
      scale: 0.7 + 0.65 * rnd(3), color: grassShade(d, ground, new THREE.Color()),
    });
  }
  return out;
}

export function createGrassTufts(scene, heightfield) {
  const uniforms = { uTime: { value: 0 }, uRange: { value: TUFTS.range }, uEye: { value: new THREE.Vector3() }, uSway: { value: 1 } };
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = 'uniform float uTime;\nuniform float uSway;\nuniform float uRange;\nuniform vec3 uEye;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 root = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
transformed.x += sin(uTime * 1.8 + root.x * 0.9 + root.z * 0.7) * max(position.y, 0.0) * 0.22 * uSway;
transformed *= 1.0 - smoothstep(uRange * 0.6, uRange, distance(root, uEye));`);
    // both sides of a blade are lit the same, like the ground (the normal points up; don't turn it over on the back)
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  const mesh = new THREE.InstancedMesh(tuftGeometry(), material, TUFTS.max);
  mesh.count = 0; mesh.frustumCulled = false; mesh.userData.shadow = 'receive';
  mesh.setColorAt(0, new THREE.Color());
  scene.add(mesh);

  const cache = new Map(), centre = new THREE.Vector3(), at = new THREE.Vector3(Infinity, 0, 0);
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3(), d = { x: 0, y: 0, z: 0 };
  let dirty = true, wall = null, range = TUFTS.range;
  heightfield.onChange((list) => { for (const c of list) cache.delete(c); dirty = true; });

  function refill() {
    let n = 0;
    at.copy(centre); mesh.position.copy(centre);
    if (Math.acos(Math.min(1, centre.y / centre.length())) * R < GRASS_RIM + range) {
      const reach = range + TUFTS.step;
      for (const cell of cellsInDisc(centre, reach).keys()) {
        if (heightfield.height(cell) <= GRASS_HEIGHT) continue;
        if (wall) { cellToDir(cell, d); if (onBand(wall, d.x, d.y, d.z) || inside(wall, d.x, d.y, d.z)) continue; }
        let list = cache.get(cell);
        if (!list) cache.set(cell, list = cellTufts(heightfield, cell));
        for (const t of list) {
          if (n >= TUFTS.max) break;
          m4.compose(p.copy(t.pos).sub(centre), t.quat, s.setScalar(t.scale));
          mesh.setMatrixAt(n, m4); mesh.setColorAt(n, t.color); n++;
        }
      }
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    dirty = false;
  }

  return {
    mesh,
    setEnabled(on) { mesh.visible = on; },
    setSway(on) { uniforms.uSway.value = on ? 1 : 0; },
    /** How far the tufts grow (metres, the Detail setting): they fade out over the last part. */
    setRange(m) { if (m !== range) { range = m; uniforms.uRange.value = m; dirty = true; } },
    update(camPos, seconds) {
      if (!mesh.visible) return;
      uniforms.uTime.value = seconds; uniforms.uEye.value.copy(camPos);
      centre.copy(camPos).setLength(R);
      if (heightfield.wall !== wall) { wall = heightfield.wall; dirty = true; }
      if (dirty || centre.distanceTo(at) > TUFTS.step) refill();
    },
  };
}
