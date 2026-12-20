// The sea monster (step 7 task 3): a huge crab-kraken in the lair's pit, drawn from game/boss.js's state.
//   body (one merged vertex-coloured mesh): a spiny dark carapace, a lumpy head with bone mandibles and teeth, barnacles, and six tentacles that
//   curl out over the pit's rim; two claws (an arm stretched to its target + a pincer) that slam the barricade or reach out through a gap; the
//   eyes (four glowing spheres with slit pupils and soft halos; the big pair on stalks) that are its weak spots; a hit flash; it rises / dives /
//   sinks by its `rise`, sways and bobs. Phase 3's ground slam shows a glowing ring round the pit first. Once beaten (stage 'hole') a dry sand
//   bowl replaces the water in the pit (a placeholder for task 4's hole): it writes the vortex's stencil so the ocean is not drawn over it.
// Draw calls while it shows: body 1, claws 4, stalks 1, eyes 1, pupils 1, halos 1 (+ the ground ring while it glows). Hidden away from the atoll.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PLANET_RADIUS as R } from '../config.js';
import { LAIR_DIR, LAIR_QUAT } from '../world/landmarks.js';
import { atollHeight } from '../world/seabed.js';
import { EYES, bodyLift, eyeLocal, SLAM_HIT, SLAM_TIME, SWIPE_HIT, SWIPE_TIME, GROUND_R } from '../game/boss.js';
import { segMid, segBearing } from '../game/barricade.js';

const SHOW = 700;
const STENCIL_REF = 7; // the vortex's (render/vortex.js): the ocean is not drawn where this is written
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

class Batch {
  constructor() { this.list = []; }
  add(geo, color, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.deleteAttribute('uv'); if (g.attributes.normal) g.deleteAttribute('normal');
    g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)));
    _c.set(color);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.list.push(g); return this;
  }
  /** A tapered tube from a to b (radii ra, rb). */
  tube(a, b, ra, rb, color, seg = 7) {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length();
    const g = new THREE.CylinderGeometry(rb, ra, len, seg).toNonIndexed();
    g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)));
    return this.add(g, color, 0, 0, 0);
  }
  geo() { const g = mergeGeometries(this.list); g.computeVertexNormals(); return g; }
}
const ICO = new THREE.IcosahedronGeometry(1, 2), ICO1 = new THREE.IcosahedronGeometry(1, 1), CONE = new THREE.ConeGeometry(1, 1, 6), SPH = new THREE.SphereGeometry(1, 8, 6);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const COL = { shell: '#1f2b33', shell2: '#28363f', ridge: '#5a1d2b', belly: '#3a3440', head: '#2c3a44', bone: '#d8cfb0', barn: '#a9a596', tent: '#3b2533', tent2: '#58303f', claw: '#6e1c28', clawTip: '#e1d6b4' };

function bodyGeometry() {
  const B = new Batch();
  B.add(ICO, COL.shell, 0, 2.2, 0, 5.2, 2.6, 4.6); // carapace
  B.add(ICO1, COL.shell2, 0, 3.4, -0.6, 4.0, 1.9, 3.3); // the raised back plate
  B.add(ICO1, COL.belly, 0, 0.6, 0.4, 4.6, 1.6, 4.2); // underside, lower and wider at the front
  for (let i = 0; i < 9; i++) { // spines along the back and round the edge
    const a = (i / 9) * Math.PI * 2, r = i % 2 ? 3.3 : 2.0, x = Math.sin(a) * r, z = Math.cos(a) * r * 0.85 - 0.6;
    B.add(CONE, COL.ridge, x, 4.6 - (r - 2) * 0.55, z, 0.42, 1.8, 0.42, z * 0.08, 0, -x * 0.1);
  }
  for (let i = 0; i < 4; i++) B.add(CONE, COL.ridge, 0, 5.3 - i * 0.05, -2.4 + i * 1.1, 0.5, 1.6, 0.5, -0.2, 0, 0); // the crest
  B.add(ICO1, COL.head, 0, 3.6, 3.4, 2.6, 1.8, 1.9); // head
  for (const s of [-1, 1]) {
    B.add(CONE, COL.bone, s * 0.95, 2.35, 5.1, 0.32, 1.7, 0.32, 0.5, 0, s * 0.35); // mandibles (sunk into the head)
    B.add(CONE, COL.bone, s * 1.6, 2.9, 4.7, 0.26, 1.3, 0.26, 0.65, 0, s * 0.6);
  }
  for (let i = 0; i < 7; i++) { const x = -0.9 + i * 0.3; B.add(CONE, COL.bone, x, 2.95, 5.0 - Math.abs(x) * 0.25, 0.09, 0.4, 0.09, Math.PI, 0, 0); } // teeth hanging from the lip
  const r = (() => { let s = 9; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
  for (let i = 0; i < 16; i++) { // barnacles on the shell (sunk halfway)
    const a = r() * Math.PI * 2, t = 0.35 + r() * 0.5, x = Math.sin(a) * 5.2 * t, z = Math.cos(a) * 4.6 * t;
    const y = 2.2 + 2.6 * Math.sqrt(Math.max(0, 1 - t * t)) - 0.12;
    B.add(SPH, COL.barn, x, y, z, 0.22 + r() * 0.18, 0.16, 0.22 + r() * 0.18);
  }
  for (let k = 0; k < 6; k++) { // tentacles curling over the rim and down the pit wall
    const a = Math.PI * 0.2 + (k / 6) * Math.PI * 1.6 + Math.PI, pts = [];
    for (let j = 0; j <= 6; j++) { const t = j / 6, rr = 4.0 + t * 9.5, y = 1.0 + Math.sin(t * Math.PI) * 2.6 - t * t * 4.0; pts.push(V(Math.sin(a + t * 0.35) * rr, y, Math.cos(a + t * 0.35) * rr)); }
    for (let j = 0; j < 6; j++) B.tube(pts[j], pts[j + 1], 0.95 * (1 - j / 7) + 0.12, 0.95 * (1 - (j + 1) / 7) + 0.1, j & 1 ? COL.tent2 : COL.tent);
  }
  return B.geo();
}
/** The claw's arm: a tube along +z from 0 to 1 (scaled to length). */
function armGeometry() {
  const B = new Batch();
  B.tube(V(0, 0, -0.4), V(0, 0, 1.0), 0.85, 0.55, COL.claw, 8);
  for (let i = 1; i < 5; i++) B.add(SPH, COL.ridge, 0, 0, i * 0.2, 0.75 - i * 0.05, 0.75 - i * 0.05, 0.08); // joints (rings proud of the arm)
  return B.geo();
}
/** The pincer, its palm at the origin, fingers along +z. */
function pincerGeometry() {
  const B = new Batch();
  B.add(ICO1, COL.claw, 0, 0, 0.6, 1.25, 0.95, 1.6);
  B.add(CONE, COL.clawTip, 0, 0.55, 2.6, 0.5, 2.4, 0.4, Math.PI / 2 + 0.2, 0, 0);
  B.add(CONE, COL.clawTip, 0, -0.45, 2.4, 0.4, 2.0, 0.34, Math.PI / 2 - 0.2, 0, 0);
  return B.geo();
}
/** The dry bowl left in the pit (the hole's placeholder): a polar grid, its height set by drain 0 (flat water) .. 1 (dry sand bowl). */
function holeGeometry(nr = 30, ns = 64) {
  const pos = [], idx = [], rs = [];
  for (let i = 0; i <= nr; i++) rs.push(17.8 * Math.pow(i / nr, 1.2));
  for (let i = 0; i <= nr; i++) for (let j = 0; j < ns; j++) { const a = (j / ns) * Math.PI * 2; pos.push(Math.cos(a) * rs[i], 0, Math.sin(a) * rs[i]); }
  for (let i = 0; i < nr; i++) for (let j = 0; j < ns; j++) { const a = i * ns + j, b = i * ns + (j + 1) % ns, c = a + ns, d = b + ns; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.userData.rs = rs; g.userData.ns = ns;
  return g;
}
/** The bowl's height at r m from the centre when dry: the sand slope over the pit wall, down to a bowl 12 m deep (above the real -40 m pit). */
export function holeDepth(r) { const k = Math.max(0, Math.min(1, (r - 8) / 3)) * (1 - 0.5 * Math.max(0, Math.min(1, (r - 17) / 0.8))); return Math.max(-12, atollHeight(r, -40)) + 0.12 + 0.6 * k; } // (lifted well clear of the coarse terrain on the pit's slope)

export function createBossView(scene, water = null) {
  const root = new THREE.Group(); root.position.copy(LAIR_DIR).multiplyScalar(R); root.quaternion.copy(LAIR_QUAT); root.visible = false; scene.add(root);
  const yawG = new THREE.Group(); root.add(yawG);
  const bodyG = new THREE.Group(); yawG.add(bodyG);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#000000' });
  const body = new THREE.Mesh(bodyGeometry(), mat); bodyG.add(body);
  const armGeo = armGeometry(), pincerGeo = pincerGeometry();
  const claws = [-1, 1].map((side) => {
    const g = new THREE.Group(); bodyG.add(g); g.position.set(side * 4.3, 2.6, 2.4);
    const arm = new THREE.Mesh(armGeo, mat), pincer = new THREE.Mesh(pincerGeo, mat); g.add(arm); g.add(pincer);
    return { side, g, arm, pincer };
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ffe23a' });
  const eyes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), eyeMat, EYES.length); bodyG.add(eyes);
  const pupils = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#120a06' }), EYES.length); bodyG.add(pupils);
  const haloMat = new THREE.MeshBasicMaterial({ color: '#ffb23a', transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending });
  const halos = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), haloMat, EYES.length); halos.renderOrder = 5; bodyG.add(halos);
  const stalks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.34, 1, 7), mat, 2); bodyG.add(stalks);
  for (const m of [eyes, pupils, halos, stalks]) m.frustumCulled = false;
  // phase 3's ground slam: a glowing ring from the pit's edge out to its reach
  const ringGeo = new THREE.RingGeometry(14, GROUND_R, 72, 2); ringGeo.rotateX(-Math.PI / 2);
  { const p = ringGeo.attributes.position; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, Math.max(0.12, atollHeight(r, -40)) + 0.25 - r * r / (2 * R)); } }
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ff5a1f', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(ringGeo, ringMat); ring.visible = false; ring.renderOrder = 4; root.add(ring);
  // the dry hole (stage 'hole' / 'done')
  const holeGeo = holeGeometry();
  const holeMat = new THREE.MeshLambertMaterial({ color: '#2f86a3', stencilWrite: true, stencilRef: STENCIL_REF, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  const hole = new THREE.Mesh(holeGeo, holeMat); hole.visible = false; root.add(hole);
  let drain = -1; const WET = new THREE.Color('#2f86a3'), DAMP = new THREE.Color('#a88f5e'), DRY = new THREE.Color('#d9bf86');
  function setDrain(k) {
    const p = holeGeo.attributes.position, { rs, ns } = holeGeo.userData;
    for (let i = 0; i < rs.length; i++) { const r = rs[i], y = (0.1 + (holeDepth(r) - 0.1) * k) - r * r / (2 * R); for (let j = 0; j < ns; j++) p.setY(i * ns + j, y); }
    p.needsUpdate = true; holeGeo.computeVertexNormals(); holeGeo.computeBoundingSphere();
    holeMat.color.copy(k < 0.5 ? _c.copy(WET).lerp(DAMP, k * 2) : _c.copy(DAMP).lerp(DRY, (k - 0.5) * 2));
  }

  const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _t = new THREE.Vector3(), _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _S = new THREE.Vector3(), _Z = new THREE.Vector3(0, 0, 1), _Yv = new THREE.Vector3(0, 1, 0);
  const _rest = new THREE.Vector3(), _inv = new THREE.Matrix4();
  let time = 0;
  /** Point the claw (in the body's frame) at `target` (body frame): the arm stretches, the pincer sits at its end. */
  function aim(c, target, open) {
    _v.copy(target).sub(c.g.position); const len = Math.max(2, _v.length()); _v.divideScalar(len);
    c.g.quaternion.setFromUnitVectors(_Z, _v);
    c.arm.scale.set(1, 1, len - 1.2); c.pincer.position.set(0, 0, len - 1.2);
    c.pincer.rotation.z = c.side * 0.3 + open;
  }
  /** A world direction at `r` m from the atoll's centre on bearing `a` and `h` m up, in the body's frame. */
  function atBearing(a, r, h, out) { out.set(Math.sin(a) * r, h, Math.cos(a) * r); out.applyMatrix4(_inv); return out; }

  return {
    root,
    /** True while the dry hole shows (main keeps the ocean's stencil test on). */
    holeShown: () => hole.visible,
    /** nf = 0 day .. 1 night: the eyes glow brighter at night. */
    setNight(nf) { haloMat.opacity = 0.28 + 0.35 * (nf || 0); },
    /** Each frame: `lair` ({ stage, boss }), `camPos` the eye. */
    update(dt, lair, camPos) {
      time += dt;
      const l = Math.hypot(camPos.x, camPos.y, camPos.z) || 1;
      const near = Math.acos(Math.max(-1, Math.min(1, (camPos.x * LAIR_DIR.x + camPos.y * LAIR_DIR.y + camPos.z * LAIR_DIR.z) / l))) * R <= SHOW;
      const b = lair.boss, showBoss = near && lair.stage === 'boss' && b.rise > 0.001;
      root.visible = near && (lair.stage !== 'vortex');
      // the hole after the win: the water drains away over 3 s
      const holeOn = near && (lair.stage === 'hole' || lair.stage === 'done');
      if (holeOn && drain < 0) drain = 0;
      if (!holeOn) drain = -1;
      hole.visible = holeOn;
      if (holeOn && drain < 1) { drain = Math.min(1, drain + dt / 3); setDrain(drain); }
      if (water && holeOn) water.stencilWrite = true; // (render/vortex.js turns the test off each frame it hides; this runs after it)
      yawG.visible = showBoss;
      if (!showBoss) { ring.visible = false; return; }
      yawG.rotation.y = b.yaw;
      const dying = b.state === 'dying';
      bodyG.position.y = bodyLift(b);
      bodyG.rotation.z = Math.sin(time * 0.7) * 0.02 + (dying ? (1 - b.rise) * 0.5 : 0);
      bodyG.rotation.x = Math.sin(time * 0.5) * 0.015 + (dying ? -(1 - b.rise) * 0.3 : 0);
      const flash = b.flash > 0 ? b.flash / 0.15 : 0;
      mat.emissive.setRGB(0.9 * flash, 0.9 * flash, 0.9 * flash);
      eyeMat.color.set(b.phase >= 2 ? '#ff4a2a' : b.phase === 1 ? '#ffb02a' : '#ffe23a'); haloMat.color.copy(eyeMat.color);
      // eyes, pupils (slits facing forward), halos and the stalks of the big pair
      for (let i = 0; i < EYES.length; i++) {
        const e = EYES[i]; eyeLocal(b, i, _v);
        const blink = (Math.sin(time * 0.6 + i * 1.7) > 0.985) ? 0.15 : 1;
        eyes.setMatrixAt(i, _M.compose(_v, _Q.identity(), _S.set(e.r, e.r * blink, e.r)));
        pupils.setMatrixAt(i, _M.compose(_w.copy(_v).add(_t.set(0, 0, e.r * 0.8)), _Q.identity(), _S.set(e.r * 0.22, e.r * 1.3 * blink, e.r * 0.5)));
        halos.setMatrixAt(i, _M.compose(_v, _Q.identity(), _S.setScalar(e.r * (1.9 + 0.15 * Math.sin(time * 4 + i)))));
        if (e.stalk) { _w.set(...e.stalk); _t.subVectors(_v, _w); const len = _t.length(); stalks.setMatrixAt(i, _M.compose(_w.addScaledVector(_t, 0.5), _Q.setFromUnitVectors(_Yv, _t.normalize()), _S.set(1, len, 1))); }
      }
      for (const m of [eyes, pupils, halos, stalks]) m.instanceMatrix.needsUpdate = true;
      // the claws: resting, slamming the segment it faces, or reaching out through a gap
      root.updateMatrixWorld(true); _inv.copy(bodyG.matrixWorld).invert().multiply(root.matrixWorld);
      for (const c of claws) {
        _rest.set(c.side * 7.5, 3.6 + Math.sin(time * 1.3 + c.side) * 0.5, 6.5);
        let open = 0.15 + 0.1 * Math.sin(time * 2 + c.side);
        if (c.side > 0 && b.slamAnim >= 0 && b.slamSeg >= 0) { // the right claw slams
          const a = segBearing(b.slamSeg), t = b.slamAnim; atBearing(a, 18.2, 2.0, _t);
          if (t < SLAM_HIT - 0.15) { const k = t / (SLAM_HIT - 0.15); _w.copy(_t); _w.y += 7; aim(c, _v.copy(_rest).lerp(_w, k * k * (3 - 2 * k)), 0.5); }
          else if (t < SLAM_HIT) { const k = (t - (SLAM_HIT - 0.15)) / 0.15; _w.copy(_t); _w.y += 7; aim(c, _v.copy(_w).lerp(_t, k * k), 0.1); }
          else { const k = Math.max(0, (t - SLAM_HIT - 0.15) / (SLAM_TIME - SLAM_HIT - 0.15)); aim(c, _v.copy(_t).lerp(_rest, k), 0.1); }
          continue;
        }
        if (c.side < 0 && b.swipeAnim >= 0 && b.swipeSeg >= 0) { // the left claw reaches out through the gap and sweeps across it
          const a = segBearing(b.swipeSeg), t = b.swipeAnim;
          const k1 = Math.min(1, t / 0.35), sweep = Math.max(-1, Math.min(1, (t - 0.35) / ((SWIPE_TIME - 0.35) * 0.6) * 2 - 1));
          atBearing(a + sweep * 0.22, 25, 1.4, _t);
          if (t < 0.35) aim(c, _v.copy(_rest).lerp(_t, k1 * k1), 0.6);
          else if (t < SWIPE_TIME - 0.2) aim(c, _t, 0.6 - 0.5 * Math.min(1, (t - SWIPE_HIT + 0.1) * 4));
          else aim(c, _v.copy(_t).lerp(_rest, (t - (SWIPE_TIME - 0.2)) / 0.2), 0.2);
          continue;
        }
        if (dying) _rest.y -= 2;
        aim(c, _rest, open);
      }
      // the ground slam's warning glow
      ring.visible = b.groundTele >= 0;
      if (ring.visible) ringMat.opacity = 0.35 + 0.35 * Math.abs(Math.sin(time * 18));
    },
  };
}
export { segMid };
