// The sea monster (step 7 task 3): a huge crab-kraken in the lair's pit, drawn from game/boss.js's state.
//   body (render/bossDeco.js: ancient and overgrown, designer change 2026-12-26): a plated carapace with barnacles, coral, anemones and moss, a lumpy head
//   with bone mandibles and teeth, six tentacles that curl out over the pit's rim, swaying seaweed on its rim and claws; two claws (an arm stretched to its target + a pincer) that slam the barricade or reach out through a gap; the
//   eyes (four glowing spheres with slit pupils and soft halos; the big pair on stalks) that are its weak spots; a hit flash; it rises / dives /
//   sinks by its `rise`, sways and bobs. Phase 3's ground slam shows a glowing ring round the pit first. Once beaten (stage 'drain') it is gone and
//   render/lairDrain.js draws the lair to pump out.
// Draw calls while it shows: body 1, seaweed 2 (the claws' bunches are one instanced mesh), claws 4, stalks 1, eyes 1, pupils 1, halos 1 (+ the ground ring while it glows). Hidden away from the atoll.
import * as THREE from 'three';
import { bodyGeometry, armGeometry, pincerGeometry, weedGeometry, weedMaterial, rimRoots, clawRoots } from './bossDeco.js';
import { PLANET_RADIUS as R } from '../config.js';
import { LAIR_DIR, LAIR_QUAT } from '../world/landmarks.js';
import { atollHeight } from '../world/seabed.js';
import { EYES, bodyLift, eyeLocal, SLAM_HIT, SLAM_TIME, SWIPE_HIT, SWIPE_TIME, GROUND_R } from '../game/boss.js';
import { segMid, segBearing } from '../game/barricade.js';

const SHOW = 700;

export function createBossView(scene) {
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
  // the seaweed: the rim's strands move with the body; the claws' bunches hang straight down wherever the pincers are
  const weed = weedMaterial();
  bodyG.add(new THREE.Mesh(weedGeometry(rimRoots()), weed.mat));
  const clawWeed = new THREE.InstancedMesh(weedGeometry(clawRoots(), 23), weed.mat, 2); clawWeed.frustumCulled = false; bodyG.add(clawWeed);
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
    /** nf = 0 day .. 1 night: the eyes glow brighter at night. */
    setNight(nf) { haloMat.opacity = 0.28 + 0.35 * (nf || 0); },
    /** Each frame: `lair` ({ stage, boss }), `camPos` the eye. */
    update(dt, lair, camPos) {
      time += dt;
      const l = Math.hypot(camPos.x, camPos.y, camPos.z) || 1;
      const near = Math.acos(Math.max(-1, Math.min(1, (camPos.x * LAIR_DIR.x + camPos.y * LAIR_DIR.y + camPos.z * LAIR_DIR.z) / l))) * R <= SHOW;
      const b = lair.boss, showBoss = near && lair.stage === 'boss' && b.rise > 0.001;
      root.visible = near && lair.stage === 'boss'; // (after the win the lair is render/lairDrain.js)
      yawG.visible = showBoss;
      if (!showBoss) { ring.visible = false; return; }
      yawG.rotation.y = b.yaw;
      const dying = b.state === 'dying';
      bodyG.position.y = bodyLift(b);
      bodyG.rotation.z = Math.sin(time * 0.7) * 0.02 + (dying ? (1 - b.rise) * 0.5 : 0);
      bodyG.rotation.x = Math.sin(time * 0.5) * 0.015 + (dying ? -(1 - b.rise) * 0.3 : 0);
      const flash = b.flash > 0 ? b.flash / 0.15 : 0;
      mat.emissive.setRGB(0.9 * flash, 0.9 * flash, 0.9 * flash); weed.mat.emissive.copy(mat.emissive); weed.time.value = time;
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
      claws.forEach((c, i) => { // each claw's weed: at its palm, upright
        _w.set(0, 0, c.pincer.position.z + 0.6).applyQuaternion(c.g.quaternion).add(c.g.position);
        clawWeed.setMatrixAt(i, _M.compose(_w, _Q.identity(), _S.set(1, 1, 1)));
      });
      clawWeed.instanceMatrix.needsUpdate = true;
      // the ground slam's warning glow
      ring.visible = b.groundTele >= 0;
      if (ring.visible) ringMat.opacity = 0.35 + 0.35 * Math.abs(Math.sin(time * 18));
    },
  };
}
export { segMid };
