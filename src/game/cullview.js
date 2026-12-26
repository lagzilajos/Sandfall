// The admin's culling view (designer 2026-12-26): the pure parts. A debug camera looks down on the player while only what the
// player's own camera would draw is drawn (render/cullView.js).
import * as THREE from 'three';

export const CULL_CAM = { back: 25, up: 30, min: 12, max: 120, step: 1.15 }; // metres behind and above the player; the wheel's range and step
export const CULL_DIST = Math.hypot(CULL_CAM.back, CULL_CAM.up); // the debug camera's distance from the player at the start

/** V switches the view, only in admin mode; leaving admin mode switches it off. */
export const routeCullKey = (adminOn, on, pressed) => adminOn && (pressed ? !on : on);

/** The debug camera's distance after `notches` of the mouse wheel (towards you = farther). */
export const zoomCull = (dist, notches) => Math.max(CULL_CAM.min, Math.min(CULL_CAM.max, dist * CULL_CAM.step ** notches));

/** The four corners of `camera`'s view `d` metres ahead of the eye (its matrixWorld must be current): top left, top right, bottom right, bottom left. */
export function frustumCorners(camera, d, out = [0, 1, 2, 3].map(() => new THREE.Vector3())) {
  const h = (Math.tan((camera.fov * Math.PI) / 360) * d) / camera.zoom, w = h * camera.aspect;
  [[-w, h], [w, h], [w, -h], [-w, -h]].forEach(([x, y], i) => out[i].set(x, y, -d).applyMatrix4(camera.matrixWorld));
  return out;
}

const _m = new THREE.Matrix4();
/** What `camera` sees, as three's own culling takes it. */
export function frustumOf(camera, out = new THREE.Frustum()) {
  camera.updateMatrixWorld();
  return out.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
}

/** True when three would cull this object for a camera with this frustum (objects that are never culled stay). */
export function outsideView(object, frustum) {
  if (!(object.isMesh || object.isLine || object.isPoints || object.isSprite) || !object.frustumCulled) return false;
  return !(object.isSprite ? frustum.intersectsSprite(object) : frustum.intersectsObject(object));
}

/** Take everything under `root` that is outside `frustum` out of the next render (its shadow too) by emptying its layers;
 *  `visible` is never touched, so the game's own showing and hiding is left alone. `out` gets [object, mask] pairs for `restoreCulled`. */
export function cullOutside(root, frustum, out = []) {
  if (!root.visible) return out;
  if (outsideView(root, frustum)) { out.push(root, root.layers.mask); root.layers.mask = 0; }
  for (const c of root.children) cullOutside(c, frustum, out);
  return out;
}
export function restoreCulled(list) {
  for (let i = 0; i < list.length; i += 2) list[i].layers.mask = list[i + 1];
  list.length = 0;
}

/** How far the sea's horizon is from an eye `h` metres up on a planet of radius `R`. */
export const horizonDistance = (h, R) => Math.sqrt(Math.max(0, h) * (2 * R + Math.max(0, h)));
