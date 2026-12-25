// Sun (and moon) shadows round the player (graphics pass 3, designer 2026-12-24): one shadow map for the one directional light,
// a box that follows the player. Nothing shimmers because the box only moves in whole texels and the light's direction only in
// small steps. The terrain only receives (so it can never shadow itself); solid lit things cast.
import * as THREE from 'three';
import { SHADOW } from '../config.js';

// three's soft filter samples the map some 36 times a pixel: far too slow on weak graphics (about half the frame rate over the ground).
// This one blends the four nearest texels, which still gives a smooth edge.
const SOFT = `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
  vec2 texel = vec2( 1.0 ) / shadowMapSize;
  vec2 f = fract( shadowCoord.xy * shadowMapSize + 0.5 );
  vec2 uv = shadowCoord.xy - f * texel;
  shadow = mix(
    mix( texture2DCompare( shadowMap, uv, shadowCoord.z ), texture2DCompare( shadowMap, uv + vec2( texel.x, 0.0 ), shadowCoord.z ), f.x ),
    mix( texture2DCompare( shadowMap, uv + vec2( 0.0, texel.y ), shadowCoord.z ), texture2DCompare( shadowMap, uv + texel, shadowCoord.z ), f.x ),
    f.y );
`;
export const cheapSoft = (chunk) => chunk.replace(/#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)[\s\S]*?(?=#elif defined\( SHADOWMAP_TYPE_VSM \))/, SOFT);
THREE.ShaderChunk.shadowmap_pars_fragment = cheapSoft(THREE.ShaderChunk.shadowmap_pars_fragment);

const _r = new THREE.Vector3(), _u = new THREE.Vector3();
/** The reference "up" of the light's camera for a light from `dir` (unit, toward the light). */
export const shadowUp = (dir, out = new THREE.Vector3()) => (Math.abs(dir.z) < 0.95 ? out.set(0, 0, 1) : out.set(1, 0, 0));
/** `centre` moved to the nearest whole texel across the light's view. */
export function snapToTexel(centre, dir, texel, out = new THREE.Vector3()) {
  _r.crossVectors(shadowUp(dir, _u), dir).normalize(); // the shadow camera's right and up (as three's lookAt makes them)
  _u.crossVectors(dir, _r);
  const a = centre.dot(_r), b = centre.dot(_u);
  return out.copy(centre).addScaledVector(_r, Math.round(a / texel) * texel - a).addScaledVector(_u, Math.round(b / texel) * texel - b);
}
/** Keep `held` until `dir` has turned more than `step` rad away from it. */
export function holdDir(held, dir, step) { if (held.angleTo(dir) > step) held.copy(dir); return held; }

export function createSunShadow(scene, light) {
  const s = light.shadow;
  s.mapSize.set(SHADOW.map, SHADOW.map);
  Object.assign(s.camera, { left: -SHADOW.half, right: SHADOW.half, top: SHADOW.half, bottom: -SHADOW.half, near: 1, far: SHADOW.dist * 2 });
  s.camera.updateProjectionMatrix();
  s.bias = SHADOW.bias; s.normalBias = SHADOW.normalBias;
  scene.add(light.target);
  const held = new THREE.Vector3(0, 1, 0), c = new THREE.Vector3();
  let half = SHADOW.half;
  return {
    /** How far each way the shadows reach (metres, the Detail setting). */
    setHalf(m) {
      if (m === half) return;
      half = m;
      Object.assign(s.camera, { left: -m, right: m, top: m, bottom: -m });
      s.camera.updateProjectionMatrix();
    },
    /** Aim the light from `dir` (unit) at the ground under the eye `eye`. */
    follow(dir, eye, eyeHeight) {
      holdDir(held, dir, SHADOW.turnStep);
      c.copy(eye).setLength(eye.length() - eyeHeight);
      snapToTexel(c, held, (2 * half) / SHADOW.map, light.target.position);
      shadowUp(held, s.camera.up);
      light.position.copy(light.target.position).addScaledVector(held, SHADOW.dist);
    },
  };
}

/** Too small to leave a shadow anyone would see (bolts, knobs, handles): not worth a draw call. */
function tiny(mesh) {
  if (mesh.isInstancedMesh) return false;
  const g = mesh.geometry;
  if (!g.boundingSphere) g.computeBoundingSphere();
  return !!g.boundingSphere && g.boundingSphere.radius * Math.max(mesh.scale.x, mesh.scale.y, mesh.scale.z) < SHADOW.minCaster;
}
const LIT = (m) => !!(m && (m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshStandardMaterial) && !m.transparent);
/** Set the shadow flags on everything under `root`: solid lit meshes cast. `userData.shadow` on a node rules its whole subtree:
 *  'none' = neither, 'receive' = only receives (flat things on the ground), 'both', 'keep' = leave the flags alone. */
export function markShadows(root, rule = null) {
  const r = root.userData.shadow || rule;
  if (r === 'keep') return;
  if (root.isMesh) {
    root.castShadow = r !== 'none' && r !== 'receive' && LIT(root.material) && !tiny(root);
    root.receiveShadow = r === 'receive' || r === 'both';
  }
  for (const c of root.children) markShadows(c, r);
}
