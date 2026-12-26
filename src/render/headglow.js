// The truck's lamps at night, faked (designer change 2026-12-24): a real SpotLight cost about 13-20 % fps with the truck in view (every lit
// fragment pays for it), so there is no dynamic light any more. Two additive meshes instead: a soft glow draped over the ground ahead and a
// short beam from each lamp (designer change 2026-12-26: much bigger and brighter, with a warm core near the truck). Both are black at their edges (additive: black adds nothing), so no texture is needed and nothing
// recompiles when they come on. The glow's vertices are laid on the ground again only when the truck or the ground has changed.
import * as THREE from 'three';
import { PLANET_RADIUS as R } from '../config.js';

export const HEADLAMP = { color: '#fff0d2', warm: '#ffd68a', reach: 33, near: 0.6, halfNear: 2, halfFar: 8, glow: 0.13, core: 0.07, beam: 0.02, beamLen: 6, beamR: 1.1 }; // metres ahead of the front bumper; glow / core / beam: additive strength at the brightest
const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/** The glow's strength 0..1 at `s` 0..1 along it (bumper to reach) and `u` -1..1 across it: nothing on any edge, brightest near the truck. Pure. */
export function glowShade(s, u) { return smooth(s / 0.16) * smooth((1 - s) / 0.65) * smooth((1 - Math.abs(u)) / 0.75); }
/** The warm core's share 0..1 at the same spot: a hot patch a few metres ahead of the bumper. Pure. */
export function coreShade(s, u) { return smooth(s / 0.14) * smooth((0.5 - s) / 0.4) * Math.max(0, 1 - u * u) ** 2; }

const NZ = 30, NX = 12, BEAM_SIDES = 10, LIFT = 0.1;
const additive = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

/** `parent`: the machine's group (+z its front, origin on the ground); `hf`: the heightfield. */
export function createHeadGlow(parent, hf) {
  const root = new THREE.Group(); root.name = 'headglow'; root.visible = false; parent.add(root);
  const tint = new THREE.Color(HEADLAMP.color);
  const colours = (n, shade) => { const c = new Float32Array(n * 3); for (let k = 0; k < n; k++) { const v = shade(k); c[k * 3] = tint.r * v; c[k * 3 + 1] = tint.g * v; c[k * 3 + 2] = tint.b * v; } return new THREE.BufferAttribute(c, 3); };
  // the ground glow
  const n = (NZ + 1) * (NX + 1), pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3), idx = [];
  for (let i = 0; i < NZ; i++) for (let j = 0; j < NX; j++) { const a = i * (NX + 1) + j, b = a + 1, c = a + NX + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const glowGeo = new THREE.BufferGeometry(); glowGeo.setIndex(idx); glowGeo.setAttribute('position', pos);
  const warm = new THREE.Color(HEADLAMP.warm), col = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) {
    const t = Math.floor(k / (NX + 1)) / NZ, u = ((k % (NX + 1)) / NX) * 2 - 1, g = HEADLAMP.glow * glowShade(t, u), c = HEADLAMP.core * coreShade(t, u);
    col[k * 3] = tint.r * g + warm.r * c; col[k * 3 + 1] = tint.g * g + warm.g * c; col[k * 3 + 2] = tint.b * g + warm.b * c;
  }
  glowGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const glowMat = additive(); glowMat.polygonOffset = true; glowMat.polygonOffsetFactor = -2; glowMat.polygonOffsetUnits = -2;
  const glow = new THREE.Mesh(glowGeo, glowMat); root.add(glow); // (its bounds are worked out when it is draped, so it is culled with the truck)
  // the two beams: open cones from the lamps, fading to nothing at their far end (rebuilt when the look changes)
  const beamGeo = new THREE.BufferGeometry(), bn = 2 * 2 * BEAM_SIDES, bpos = new THREE.BufferAttribute(new Float32Array(bn * 3), 3), bidx = [];
  for (let c = 0; c < 2; c++) for (let j = 0; j < BEAM_SIDES; j++) { const o = c * 2 * BEAM_SIDES, a = o + j, b = o + (j + 1) % BEAM_SIDES; bidx.push(a, b, a + BEAM_SIDES, b, b + BEAM_SIDES, a + BEAM_SIDES); }
  beamGeo.setIndex(bidx); beamGeo.setAttribute('position', bpos);
  beamGeo.setAttribute('color', colours(bn, (k) => (k % (2 * BEAM_SIDES) < BEAM_SIDES ? HEADLAMP.beam : 0)));
  const beamMat = additive(); const beams = new THREE.Mesh(beamGeo, beamMat); root.add(beams);

  let dirty = true, front = 0, level = 0;
  const _w = new THREE.Vector3(), _q = new THREE.Quaternion();
  function drape() {
    parent.updateWorldMatrix(true, false); _q.copy(parent.quaternion).invert();
    for (let i = 0; i <= NZ; i++) {
      const s = i / NZ, z = front + HEADLAMP.near + (HEADLAMP.reach - HEADLAMP.near) * s, half = HEADLAMP.halfNear + (HEADLAMP.halfFar - HEADLAMP.halfNear) * s;
      for (let j = 0; j <= NX; j++) {
        _w.set((j / NX * 2 - 1) * half, 0, z).applyMatrix4(parent.matrixWorld).normalize();
        _w.multiplyScalar(R + Math.max(0, hf.groundHeight(_w)) + LIFT).sub(parent.position).applyQuaternion(_q);
        pos.setXYZ(i * (NX + 1) + j, _w.x, _w.y, _w.z);
      }
    }
    pos.needsUpdate = true; glowGeo.computeBoundingSphere(); dirty = false;
  }
  hf.onChange?.(() => { dirty = true; });
  return {
    root,
    /** The lamps of the look in view: `x` apart from the middle, `y` high, the lenses' front at `z`. */
    setLamps(x, y, z) {
      front = z; dirty = true;
      for (let c = 0; c < 2; c++) for (let j = 0; j < BEAM_SIDES; j++) {
        const a = (j / BEAM_SIDES) * Math.PI * 2, cx = (c ? 1 : -1) * x, o = c * 2 * BEAM_SIDES;
        bpos.setXYZ(o + j, cx + Math.cos(a) * 0.09, y + Math.sin(a) * 0.09, z + 0.03);
        bpos.setXYZ(o + BEAM_SIDES + j, cx + Math.cos(a) * HEADLAMP.beamR, Math.max(0.05, y * 0.45 + Math.sin(a) * HEADLAMP.beamR * 0.6), z + HEADLAMP.beamLen);
      }
      bpos.needsUpdate = true; beamGeo.computeBoundingSphere();
    },
    /** The truck moved. */
    moved() { dirty = true; },
    /** 0 off .. 1 full. */
    setLevel(lv) {
      level = lv; root.visible = lv > 0.01;
      if (!root.visible) return;
      glowMat.opacity = beamMat.opacity = lv;
      if (dirty) drape();
    },
    level: () => (root.visible ? level : 0),
    dispose() { glowGeo.dispose(); beamGeo.dispose(); glowMat.dispose(); beamMat.dispose(); },
  };
}
