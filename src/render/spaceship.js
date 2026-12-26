// Your spaceship (designer change 2026-12-26), at the bottom of the pumped-out lair: a white and orange low-poly lander with a round window,
// four landing legs, a hatch and a bit of seaweed from its time down there. Its parts overlap clearly or meet edge to edge (no shared faces).
// It stands below sea level, so it writes the pit's stencil. The lift-off drives its hatch, flames and height (render/liftoff.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLANET_RADIUS as R } from '../config.js';
import { LAIR_DIR, LAIR_QUAT } from '../world/landmarks.js';
import { PIT_STENCIL } from './lairDrain.js';
import { SHIP_Y, liftHeight, hatchShut, thrust } from './liftoff.js';

const WHITE = '#f4f2ea', ORANGE = '#f07a26', DARK = '#3a3f46', GLASS = '#2a6f9c';
function paint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv');
  return g;
}
const lathe = (pts, color) => paint(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 14), color);
/** A rod from a to b. */
function rod(a, b, radius, color) {
  const d = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(radius, radius, d.length(), 6);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return paint(g, color);
}

function hullGeometry() {
  const list = [
    lathe([[0, 1.25], [0.95, 1.25], [1.3, 1.9], [1.38, 3.0], [1.2, 3.9], [0.85, 4.6]], WHITE),
    lathe([[0.85, 4.6], [0.45, 5.2], [0, 5.55]], ORANGE), // the nose (meets the hull edge to edge)
    lathe([[0.45, 0.75], [0.78, 0.75], [0.55, 1.45]], DARK), // the engine bell, its top inside the hull
  ];
  const band = new THREE.TorusGeometry(1.33, 0.13, 6, 28); band.rotateX(Math.PI / 2); band.translate(0, 2.25, 0); list.push(paint(band, ORANGE));
  const tip = new THREE.CylinderGeometry(0.04, 0.04, 0.6, 5); tip.translate(0, 5.75, 0); list.push(paint(tip, DARK));
  const bulb = new THREE.IcosahedronGeometry(0.12, 0); bulb.translate(0, 6.08, 0); list.push(paint(bulb, ORANGE));
  // the round window (front, +z)
  const frame = new THREE.TorusGeometry(0.46, 0.11, 6, 18); frame.translate(0, 3.45, 1.34); list.push(paint(frame, ORANGE));
  const glass = new THREE.SphereGeometry(0.42, 14, 10); glass.scale(1, 1, 0.45); glass.translate(0, 3.45, 1.27); list.push(paint(glass, GLASS));
  const glint = new THREE.SphereGeometry(0.09, 6, 5); glint.scale(1, 1, 0.4); glint.translate(-0.14, 3.6, 1.46); list.push(paint(glint, '#dff6ff'));
  // the doorway behind the hatch
  const door = new THREE.BoxGeometry(0.72, 1.0, 0.3); door.translate(0, 1.95, 1.17); list.push(paint(door, '#20252c'));
  // four landing legs with round feet, between the front and the sides
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2, s = Math.sin(a), c = Math.cos(a);
    const foot = new THREE.Vector3(s * 2.25, 0.12, c * 2.25);
    list.push(rod(new THREE.Vector3(s * 1.15, 2.45, c * 1.15), foot, 0.11, ORANGE), rod(new THREE.Vector3(s * 0.85, 1.35, c * 0.85), foot.clone().multiplyScalar(0.8).setY(0.6), 0.07, DARK));
    const pad = new THREE.CylinderGeometry(0.34, 0.44, 0.2, 8); pad.translate(foot.x, 0.08, foot.z); list.push(paint(pad, DARK));
  }
  return mergeGeometries(list);
}
function weedGeometry() {
  const list = [];
  const strand = (from, len, lean, color) => {
    let p = from.clone();
    for (let k = 0; k < 5; k++) {
      const q = p.clone().add(new THREE.Vector3(lean.x + Math.sin(k * 1.9) * 0.09, -len / 5, lean.z + Math.cos(k * 2.3) * 0.09));
      list.push(rod(p, q, 0.075 - k * 0.01, color)); p = q;
    }
  };
  for (const [x, y, z, len] of [[1.36, 2.4, 0.33, 1.5], [1.27, 2.35, 0.62, 0.9], [-0.98, 2.5, -1.02, 1.8], [0.45, 4.55, 0.82, 0.9], [-1.11, 1.55, 1.13, 1.2]]) {
    strand(new THREE.Vector3(x, y, z), len, new THREE.Vector3(x * 0.03, 0, z * 0.03), len > 1 ? '#2f8a3e' : '#48a84a');
  }
  return mergeGeometries(list);
}

export function createSpaceship(scene, water = null) {
  const root = new THREE.Group(); root.quaternion.copy(LAIR_QUAT); root.visible = false; scene.add(root);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...PIT_STENCIL });
  const body = new THREE.Group(); body.rotation.y = 0.6; root.add(body); // the window faces the ferry dock's side
  body.add(new THREE.Mesh(hullGeometry(), mat), new THREE.Mesh(weedGeometry(), mat));
  const hinge = new THREE.Group(); hinge.position.set(0, 1.45, 1.42); body.add(hinge);
  const flap = new THREE.BoxGeometry(0.84, 1.14, 0.1); flap.translate(0, 0.55, 0);
  hinge.add(new THREE.Mesh(paint(flap, ORANGE), mat));
  const flameMat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...PIT_STENCIL });
  const flame = (radius, len, color, opacity) => { const g = new THREE.ConeGeometry(radius, len, 10, 1, true); g.rotateX(Math.PI); g.translate(0, -len / 2, 0); const m = new THREE.Mesh(g, flameMat(color, opacity)); m.position.y = 0.9; body.add(m); return m; };
  const outer = flame(0.75, 4.2, '#ff7a1e', 0.75), inner = flame(0.42, 2.6, '#fff0b0', 0.9);
  const glow = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 1), flameMat('#ffb347', 0.5)); glow.position.y = 0.75; body.add(glow);
  let time = 0;
  return {
    root,
    /** Each frame: `show`, and `t` s into the lift-off (null: parked, hatch open, engines cold). */
    update(dt, show, t = null) {
      root.visible = show;
      if (!show) return;
      time += dt;
      if (water) water.stencilWrite = true;
      const h = t === null ? 0 : liftHeight(t), shut = t === null ? 0 : hatchShut(t), k = t === null ? 0 : thrust(t);
      root.position.copy(LAIR_DIR).multiplyScalar(R + SHIP_Y + h);
      hinge.rotation.x = 2.05 * (1 - shut);
      const flick = 0.85 + 0.15 * Math.sin(time * 40) * Math.sin(time * 23);
      for (const m of [outer, inner]) { m.visible = k > 0; m.scale.set(k, k * flick * (h > 1 ? 1.5 : 0.35), k); }
      glow.visible = k > 0; glow.scale.setScalar(k * flick);
    },
  };
}
