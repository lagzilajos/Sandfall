// The palm trees (designer 2026-12-25): a curved trunk of stacked rings, arching fishbone fronds and coconuts, all of them
// in one vertex-coloured mesh (one draw call). The wind moves the crowns in the vertex shader, and their shadows with them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { placeOnPlanet } from './place.js';
import { dirFromPole, PALM_SPOTS } from '../world/landmarks.js';
import { palmShape } from '../world/palmShape.js';

const BARK = new THREE.Color('#916238'), BAND = new THREE.Color('#b3875a'), NUT = new THREE.Color('#7a5127'), BUD = new THREE.Color('#7f8f34');
const LEAF = new THREE.Color('#55c24e'), LEAF_DEEP = new THREE.Color('#36a548'), LEAF_OLD = new THREE.Color('#c4b73e'), RIB = new THREE.Color('#b4cc58');
const UP = new THREE.Vector3(0, 1, 0);
const CROWN_SWAY = 0.07, TIP_SWAY = 0.16; // metres

/** Give a geometry one colour and its sway: `sway(x, y, z)` → the metres each vertex moves. */
function paint(geo, color, sway) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const p = g.attributes.position, col = new Float32Array(p.count * 3), sw = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) { color.toArray(col, i * 3); sw[i] = sway(p.getX(i), p.getY(i), p.getZ(i)); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSwayAmount', new THREE.BufferAttribute(sw, 1));
  return g;
}

/** One frond in its own frame: the crown at the origin, growing out along +x. */
function frond(f, out) {
  const pos = [], col = [], sw = [], c = new THREE.Color();
  const L = f.length, rib = (t) => new THREE.Vector3(L * t * Math.cos(f.pitch) * (1 - 0.08 * t) + 0.04, L * (Math.sin(f.pitch) * t - f.droop * t * t), 0);
  const tri = (color, ...pts) => { for (const [v, t] of pts) { pos.push(v.x, v.y, v.z); col.push(color.r, color.g, color.b); sw.push(CROWN_SWAY + TIP_SWAY * t * t); } };
  const half = (t) => 0.055 * (1 - t) + 0.012;
  const side = (t, s, w) => { const p = rib(t); p.z += s * w; return p; };
  const ridge = (t) => { const p = rib(t); p.y += 0.07 * (1 - t) + 0.01; return p; };
  const RIBS = 8, K = 11;
  c.copy(RIB).lerp(LEAF_OLD, f.yellow);
  for (let k = 0; k < RIBS; k++) { // the central rib: a little roof along the arch
    const a = k / RIBS, b = (k + 1) / RIBS;
    for (const s of [-1, 1]) {
      tri(c, [side(a, s, half(a)), a], [side(b, s, half(b)), b], [ridge(b), b]);
      tri(c, [side(a, s, half(a)), a], [ridge(b), b], [ridge(a), a]);
    }
  }
  const step = 0.9 / K;
  for (let k = 0; k < K; k++) { // the leaflets, both sides of the rib, with a gap between neighbours
    const t0 = 0.07 + k * step, t1 = t0 + step * 0.86;
    const len = 0.22 + 0.72 * Math.sin(Math.PI * Math.min(1, t0 * 0.85 + 0.12));
    c.copy(k % 2 ? LEAF : LEAF_DEEP).lerp(LEAF_OLD, f.yellow);
    for (const s of [-1, 1]) {
      const a = side(t0, s, half(t0)), b = side(t1, s, half(t1));
      const tip = (t, fwd) => { const p = rib(Math.min(1, t)); p.z += s * len; p.y -= len * 0.42; p.x += fwd; return p; };
      const d = tip(t1, len * 0.42), e = tip(t0 + step * 0.45, len * 0.42);
      tri(c, [a, t0], [b, t1], [d, t1]);
      tri(c, [a, t0], [d, t1], [e, t0 + 0.05]);
    }
  }
  const end = rib(1.08); // the pointed end
  tri(c.copy(LEAF).lerp(LEAF_OLD, f.yellow), [side(0.9, -1, 0.09), 0.9], [end, 1], [side(0.9, 1, 0.09), 0.9]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aSwayAmount', new THREE.Float32BufferAttribute(sw, 1));
  g.computeVertexNormals();
  out.push(g);
  return g;
}

/** A whole palm, standing on the origin. */
export function palmGeometry(shape) {
  const parts = [];
  const H = shape.height, lx = Math.cos(shape.leanDir) * shape.lean, lz = Math.sin(shape.leanDir) * shape.lean;
  const centre = (u) => new THREE.Vector3(lx * u * u, H * u, lz * u * u);
  const n = Math.round(H / 0.48), q = new THREE.Quaternion(), dir = new THREE.Vector3();
  const trunkSway = (x, y) => CROWN_SWAY * Math.max(0, Math.min(1, y / H)) ** 2;
  for (let i = 0; i < n; i++) { // rings, each flaring at its top; the next one starts inside it
    const u0 = i / n, a = centre(u0), b = centre((i + 1) / n), rad = 0.32 - 0.14 * u0;
    dir.copy(b).sub(a); const len = dir.length(); dir.normalize();
    const below = i === 0 ? 0.35 : 0.07;
    const g = new THREE.CylinderGeometry(rad * 1.13, rad * 0.88, len + below, 7);
    g.applyQuaternion(q.setFromUnitVectors(UP, dir));
    const mid = a.clone().addScaledVector(dir, (len - below) / 2);
    g.translate(mid.x, mid.y, mid.z);
    parts.push(paint(g, i % 2 ? BAND : BARK, trunkSway));
  }
  const top = centre(1);
  const crown = () => CROWN_SWAY;
  parts.push(paint(new THREE.IcosahedronGeometry(0.27, 0).translate(top.x, top.y + 0.04, top.z), BUD, crown));
  for (let i = 0; i < shape.coconuts; i++) {
    const a = shape.phase + (i / 4) * Math.PI * 2;
    parts.push(paint(new THREE.IcosahedronGeometry(0.175, 1).translate(top.x + Math.cos(a) * 0.29, top.y - 0.25 - (i % 2) * 0.04, top.z + Math.sin(a) * 0.29), NUT, crown));
  }
  for (const f of shape.fronds) frond(f, parts).rotateY(f.azimuth).translate(top.x, top.y + 0.08, top.z);
  return mergeGeometries(parts);
}

export function createPalms(scene, heightfield) {
  // the sway ends `uSwayFar` metres from the eye `uEye` (the shadows' pass has its own camera, so the eye is handed in)
  const uniforms = { uTime: { value: 0 }, uEye: { value: new THREE.Vector3() }, uSwayFar: { value: 50 },
    uClearA: { value: new THREE.Vector3() }, uClearB: { value: new THREE.Vector3() }, uClear: { value: 0 } }; // the third-person truck's view: nothing of a palm within ~4 m of the line from the camera to the truck
  const holder = new THREE.Object3D();
  const all = PALM_SPOTS.map(([m, phi], i) => {
    const d = dirFromPole(m, phi), shape = palmShape([m, phi]), g = palmGeometry(shape);
    placeOnPlanet(holder, d, heightfield.groundHeight(d) - 0.1, i).updateMatrix();
    // the wind blows one way over the whole island (+x), with a little bob
    const up = d.clone().normalize(), wind = new THREE.Vector3(1, 0, 0.35).addScaledVector(up, -up.x).normalize().addScaledVector(up, 0.25);
    g.applyMatrix4(holder.matrix);
    const amount = g.attributes.aSwayAmount, sway = new Float32Array(amount.count * 3), phase = new Float32Array(amount.count).fill(shape.phase);
    for (let k = 0; k < amount.count; k++) wind.clone().multiplyScalar(amount.getX(k)).toArray(sway, k * 3);
    g.deleteAttribute('aSwayAmount');
    g.setAttribute('aSway', new THREE.BufferAttribute(sway, 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    return g;
  });
  const sway = (material) => {
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      if (material.isMeshLambertMaterial) { // (the seen palms only: their shadows stay)
        s.fragmentShader = 'uniform vec3 uClearA;\nuniform vec3 uClearB;\nuniform float uClear;\nvarying vec3 vPalm;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\nif (uClear > 0.5) { vec3 ab = uClearB - uClearA, ap = vPalm - uClearA; float off = length(ap - ab * clamp(dot(ap, ab) / max(dot(ab, ab), 0.001), 0.0, 1.0)); if (off < 3.0 + fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.0058))))) discard; }');
      }
      // a little of the leaf's own colour shines through, so the shaded undersides stay green, not muddy
      s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor * 0.14;');
      s.vertexShader = 'varying vec3 vPalm;\nuniform float uTime;\nuniform vec3 uEye;\nuniform float uSwayFar;\nattribute vec3 aSway;\nattribute float aPhase;\n' + s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed += aSway * (sin(uTime * 1.3 + aPhase) * 0.75 + sin(uTime * 2.9 + aPhase * 1.7 + position.x * 1.5 + position.z * 1.5) * 0.25) * (1.0 - smoothstep(uSwayFar * 0.8, uSwayFar + 0.001, distance(position, uEye)));\nvPalm = transformed;');
    };
    material.customProgramCacheKey = () => `palmSway-${material.type}`;
    return material;
  };
  // (both sides: a leaf seen from below is the same triangle, lit from below, so there is nothing coplanar to flicker)
  const mesh = new THREE.Mesh(mergeGeometries(all), sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true })));
  mesh.customDepthMaterial = sway(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }));
  scene.add(mesh);
  return {
    mesh,
    update(seconds, eye) { uniforms.uTime.value = seconds; uniforms.uEye.value.copy(eye); },
    /** See through the palms between `eye` and `target` (world points); no arguments: show them all. */
    clearView(eye, target) { uniforms.uClear.value = eye ? 1 : 0; if (eye) { uniforms.uClearA.value.copy(eye); uniforms.uClearB.value.copy(target); } },
    /** How far from the eye the crowns still move (metres, the Detail setting); 0 = not at all. */
    setSwayFar(m) { uniforms.uSwayFar.value = m; },
  };
}
