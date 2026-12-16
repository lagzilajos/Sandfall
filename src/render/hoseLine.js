// The water hose lying on the ground: a thin six-sided tube from the reel to your hand, drawn as ONE mesh with a fixed number of rings whose positions are rewritten in place every frame (nothing is allocated per frame).
// The rings follow the terrain (and the water's surface over the sea), the hose leaves the reel's coil with a short drop and rises to your hand at the other end, bows sideways a little when it has slack, and while the
// machine sucks a swelling runs along it towards the reel. The suction swirl (render/swirl.js, the same one the motor pump's intake and the machine's side hose use) lies where the nozzle meets the water.
import * as THREE from 'three';
import { PLANET_RADIUS as R } from '../config.js';
import { createSwirl } from './swirl.js';
import { slackBow } from '../game/hose.js';

const SEG = 32, SIDES = 6, RAD = 0.055;
const smooth = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };

export function createHoseLine(scene, heightfield) {
  const nV = (SEG + 1) * SIDES, pos = new Float32Array(nV * 3), idx = [];
  for (let i = 0; i < SEG; i++) for (let j = 0; j < SIDES; j++) {
    const a = i * SIDES + j, b = i * SIDES + (j + 1) % SIDES, c = (i + 1) * SIDES + j, d = (i + 1) * SIDES + (j + 1) % SIDES;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60); // (positions are relative to the start; the hose is never longer than that)
  const mat = new THREE.MeshLambertMaterial({ color: '#4b5158', flatShading: true });
  const mesh = new THREE.Mesh(geo, mat); mesh.visible = false; mesh.frustumCulled = false; scene.add(mesh);
  const swirl = createSwirl(scene, { kind: 'water' });
  const A = new THREE.Vector3(), Bv = new THREE.Vector3(), P = new THREE.Vector3(), D = new THREE.Vector3(), T = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3(), Q = new THREE.Vector3();
  const dirs = Array.from({ length: SEG + 1 }, () => new THREE.Vector3()), ctr = Array.from({ length: SEG + 1 }, () => new THREE.Vector3());
  let clock = 0, swirlOn = false;
  const gh = (v) => Math.max(0, heightfield.groundHeight(v)); // the hose lies on the ground, never under the sea
  return {
    /** st: { on, start (world: where the hose leaves the reel), end (world: its free end), endLift (m the end is held above the ground), len (the hose's length in m), sucking, swirlAt (world point on the water or null), up (unit, at the swirl) } */
    update(dt, st) {
      if (!st.on) { mesh.visible = false; swirl.update(dt, false); return; }
      mesh.visible = true; clock += dt;
      A.copy(st.start).normalize(); Bv.copy(st.end).normalize();
      const th = Math.acos(Math.max(-1, Math.min(1, A.dot(Bv)))), d = th * R, sinT = Math.sin(th);
      const startLift = Math.max(0, st.start.length() - R - gh(A)), dropLen = Math.max(0.3, Math.min(0.9, d * 0.5)), endLen = Math.max(0.3, Math.min(1.0, d * 0.5));
      const bow = slackBow(d, st.len), sway = st.sucking ? 0 : 1;
      mesh.position.copy(st.start);
      for (let i = 0; i <= SEG; i++) {
        const t = i / SEG;
        if (sinT > 1e-6) D.copy(A).multiplyScalar(Math.sin((1 - t) * th) / sinT).addScaledVector(Bv, Math.sin(t * th) / sinT); else D.copy(A);
        // sideways bow: perpendicular to the path in the ground's plane
        if (i === 0) { T.copy(Bv).sub(A); T.addScaledVector(A, -T.dot(A)); if (T.lengthSq() < 1e-14) T.set(1, 0, 0).addScaledVector(A, -A.x); T.normalize(); S.crossVectors(A, T).normalize(); } // (the side vector, fixed for the whole hose)
        const b = bow * Math.sin(Math.PI * t) * sway;
        if (b > 1e-4) D.addScaledVector(S, b / R); D.normalize();
        const s = t * d, lift = startLift * (1 - smooth(s / dropLen)) + (st.endLift || 0) * smooth((s - (d - endLen)) / endLen);
        ctr[i].copy(D).multiplyScalar(R + gh(D) + RAD * 0.9 + lift); dirs[i].copy(D);
      }
      for (let i = 0; i <= SEG; i++) {
        const t = i / SEG;
        T.copy(ctr[Math.min(SEG, i + 1)]).sub(ctr[Math.max(0, i - 1)]); // the path's direction here
        U.copy(dirs[i]); S.crossVectors(U, T); if (S.lengthSq() < 1e-12) S.set(1, 0, 0); S.normalize(); Q.crossVectors(S, T).normalize(); if (Q.dot(U) < 0) Q.negate(); // across the path, and the tube's own up
        let r = RAD;
        if (st.sucking) r *= 1 + 0.45 * Math.max(0, Math.sin(Math.PI * 2 * (t * 5 + clock * 2.2))); // swellings run towards the reel
        if (i >= SEG - 1) r *= 1.35; // a sleeve at the nozzle
        for (let j = 0; j < SIDES; j++) {
          const a = j * Math.PI * 2 / SIDES + 0.5, k = (i * SIDES + j) * 3;
          P.copy(ctr[i]).addScaledVector(S, Math.cos(a) * r).addScaledVector(Q, Math.sin(a) * r).sub(st.start);
          pos[k] = P.x; pos[k + 1] = P.y; pos[k + 2] = P.z;
        }
      }
      geo.attributes.position.needsUpdate = true;
      swirlOn = !!(st.sucking && st.swirlAt);
      if (swirlOn) swirl.setAt(st.swirlAt, st.up);
      swirl.update(dt, swirlOn);
    },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); swirl.dispose(); },
  };
}
