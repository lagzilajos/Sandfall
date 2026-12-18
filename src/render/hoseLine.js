// The water hose, drawn as a chunky rubber hose with a ring collar every ~0.8 m and a rigid steel suction pipe at its far end. Two tubes (each ONE mesh whose rings are rewritten in place every frame, nothing is allocated per frame):
//  A: from the reel along the ground (terrain-following, bowing sideways with slack) up to the grip point `grip`, a spot just in front of and below the camera (just off the bottom of the view, so it seems to come out of the hand);
//  B: from there a curved tube (a cubic curve) forward and down to the top of the suction pipe, which stands in the water at the aimed point (a little sunk into it) or, when not aiming at water, hangs just above the ground in front of you.
// The collars are one InstancedMesh (a ring every COLLAR metres along both tubes), the pipe is one merged mesh (steel body, two yellow collars, a dark mouth, a coupling that swallows the hose's end). While the machine sucks a swelling runs along the hose
// and the suction swirl (render/swirl.js) turns round the pipe where it meets the water.
import * as THREE from 'three';
import { PLANET_RADIUS as R } from '../config.js';
import { createSwirl } from './swirl.js';
import { slackBow } from '../game/hose.js';
import { Batch } from './batch.js';

const SEG = 32, SEGB = 16, SIDES = 8, RAD = 0.052, COLLAR = 0.8, MAXC = 56, PIPE_L = 1.05, SINK = 0.08;
const BODY = '#26292d', ACCENT = '#f0a028', STEEL = '#aab4ba', VAC_BODY = '#c9a45a', VAC_ACCENT = '#8a6a32', VAC_THICK = 1.4; // (the sand vacuum's hose: thick, sand-coloured, dark ribs)
const smooth = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };

/** A tube mesh (rings x SIDES) whose positions are rewritten each frame. */
function tubeMesh(scene, rings, mat) {
  const pos = new Float32Array(rings * SIDES * 3), idx = [];
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < SIDES; j++) {
    const a = i * SIDES + j, b = i * SIDES + (j + 1) % SIDES, c = (i + 1) * SIDES + j, d = (i + 1) * SIDES + (j + 1) % SIDES;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 80); // (positions are relative to the mesh's own origin; the hose is never longer than that)
  const mesh = new THREE.Mesh(geo, mat); mesh.visible = false; mesh.frustumCulled = false; scene.add(mesh);
  return { mesh, geo, pos };
}

export function createHoseLine(scene, heightfield) {
  const mat = new THREE.MeshLambertMaterial({ color: BODY, flatShading: true });
  const A = tubeMesh(scene, SEG + 1, mat), B = tubeMesh(scene, SEGB + 1, mat);
  // the collars: one ring (axis along z) instanced
  const ringGeo = new THREE.CylinderGeometry(RAD * 1.5, RAD * 1.5, 0.075, SIDES, 1).rotateX(Math.PI / 2), ringMat = new THREE.MeshLambertMaterial({ color: ACCENT, flatShading: true });
  let vac = false; // the hose in hand is the sand vacuum's (st.kind === 'vacuum')
  const rings = new THREE.InstancedMesh(ringGeo, ringMat, MAXC); rings.count = 0; rings.visible = false; rings.frustumCulled = false; scene.add(rings);
  // the suction pipe: built standing on its bottom (y up), placed with a matrix each frame
  const pb = new Batch();
  pb.cyl(0.062, 0.062, PIPE_L, 8, STEEL, 0, PIPE_L / 2, 0); // the pipe
  pb.cyl(0.07, 0.07, 0.06, 8, '#2f3438', 0, 0.01, 0); // the mouth (dark, a little longer than the pipe's end)
  for (const y of [0.34, 0.72]) pb.cyl(0.098, 0.098, 0.08, 8, ACCENT, 0, y, 0); // two collars
  pb.cyl(0.11, 0.08, 0.16, 8, '#7d868c', 0, PIPE_L - 0.04, 0); // the coupling that takes the hose's end
  const pipeMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), pipe = pb.mesh(pipeMat);
  pipe.matrixAutoUpdate = false; pipe.visible = false; pipe.frustumCulled = false; scene.add(pipe);
  const vb = new Batch(); // the vacuum's pipe: a fat sand-coloured tube with a wide flared mouth, ribs and the coupling
  vb.cyl(0.085, 0.085, PIPE_L, 8, VAC_BODY, 0, PIPE_L / 2 + 0.06, 0);
  vb.cyl(0.085, 0.14, 0.2, 8, VAC_ACCENT, 0, 0.1, 0); // the flared mouth (its lip a hair above the ground at the tip)
  for (const y of [0.4, 0.76]) vb.cyl(0.108, 0.108, 0.07, 8, VAC_ACCENT, 0, y, 0); // two ribs
  vb.cyl(0.13, 0.1, 0.16, 8, '#7d868c', 0, PIPE_L + 0.02, 0); // the coupling that takes the hose's end
  const pipeV = vb.mesh(pipeMat); pipeV.matrixAutoUpdate = false; pipeV.visible = false; pipeV.frustumCulled = false; scene.add(pipeV);
  const swirl = createSwirl(scene, { kind: 'water' }), swirlSand = createSwirl(scene, { kind: 'sand' });
  const V = () => new THREE.Vector3();
  const a0 = V(), b0 = V(), P = V(), D = V(), T = V(), S = V(), U = V(), Q = V(), up = V(), pdir = V(), top = V(), c1 = V(), c2 = V(), base = V(), X = V(), Y = V(), Z = V();
  const dirs = Array.from({ length: SEG + 1 }, V), ctr = Array.from({ length: SEG + 1 }, V), ctrB = Array.from({ length: SEGB + 1 }, V);
  const mx = new THREE.Matrix4(), eye = V();
  let clock = 0, swirlOn = false, nC = 0;
  const gh = (v) => Math.max(0, heightfield.groundHeight(v)); // the hose lies on the ground, never under the sea

  const addRing = (p, t) => { // a collar at p, its axis along t (unit)
    if (nC >= MAXC || p.distanceToSquared(eye) < 0.81) return; // (none within 0.9 m of the camera)
    X.crossVectors(t, up); if (X.lengthSq() < 1e-8) X.set(1, 0, 0); X.normalize(); Y.crossVectors(t, X); // (X across, Y = Z x X: right-handed)
    mx.makeBasis(X, Y, t).setPosition(p); rings.setMatrixAt(nC++, mx);
  };
  /** Collars every COLLAR metres along a chain of points (arc length measured on the chain; `phase` = metres already used). Returns the new phase. */
  const collars = (pts, n, phase) => {
    let acc = phase; // distance walked so far counting from the chain's start offset
    for (let i = 0; i < n; i++) {
      const seg = P.copy(pts[i + 1]).sub(pts[i]).length();
      let s = COLLAR - acc; // distance into this segment where the next collar goes (acc = metres since the last collar)
      while (s <= seg) { D.copy(pts[i]).addScaledVector(T.copy(pts[i + 1]).sub(pts[i]).normalize(), s); addRing(D, T); s += COLLAR; }
      acc = seg - (s - COLLAR);
    }
    return acc;
  };

  return {
    /** st: { on, start (world: where the hose leaves the reel), len (the hose's length in m), hip (world: behind and below the camera, where both tubes meet), grip (world: ahead of and below the view's edge, the second control point), eye (the camera), fwd / right (unit, horizontal), tip (world: where the pipe stands: on the water's surface, or the pipe's
     *  bottom in the air when not aiming), aim (the tip is on the water), sucking } */
    update(dt, st) {
      if (!st.on) { A.mesh.visible = B.mesh.visible = rings.visible = pipe.visible = pipeV.visible = false; swirl.update(dt, false); swirlSand.update(dt, false); return; }
      vac = st.kind === 'vacuum'; mat.color.set(vac ? VAC_BODY : BODY); ringMat.color.set(vac ? VAC_ACCENT : ACCENT);
      A.mesh.visible = B.mesh.visible = rings.visible = true; pipe.visible = !vac; pipeV.visible = vac; clock += dt; eye.copy(st.eye);
      const RADV = vac ? RAD * VAC_THICK : RAD;
      // ---- A: reel -> grip along the ground
      a0.copy(st.start).normalize(); b0.copy(st.hip).normalize();
      const th = Math.acos(Math.max(-1, Math.min(1, a0.dot(b0)))), d = th * R, sinT = Math.sin(th);
      const startLift = Math.max(0, st.start.length() - R - gh(a0)), gripLift = Math.max(0, st.hip.length() - R - gh(b0) - RAD * 0.9);
      const dropLen = Math.max(0.3, Math.min(0.9, d * 0.5)), endLen = Math.max(0.5, Math.min(1.6, d * 0.5));
      const bow = slackBow(d, st.len), sway = st.sucking ? 0 : 1;
      A.mesh.position.copy(st.start); B.mesh.position.copy(st.hip);
      for (let i = 0; i <= SEG; i++) {
        const t = i / SEG;
        if (sinT > 1e-6) D.copy(a0).multiplyScalar(Math.sin((1 - t) * th) / sinT).addScaledVector(b0, Math.sin(t * th) / sinT); else D.copy(a0);
        if (i === 0) { T.copy(b0).sub(a0); T.addScaledVector(a0, -T.dot(a0)); if (T.lengthSq() < 1e-14) T.set(1, 0, 0).addScaledVector(a0, -a0.x); T.normalize(); S.crossVectors(a0, T).normalize(); } // (the side vector, fixed for the whole hose)
        const b = bow * Math.sin(Math.PI * t) * sway;
        if (b > 1e-4) D.addScaledVector(S, b / R); D.normalize();
        const s = t * d, lift = startLift * (1 - smooth(s / dropLen)) + gripLift * smooth((s - (d - endLen)) / endLen);
        ctr[i].copy(D).multiplyScalar(R + gh(D) + RAD * 0.9 + lift); dirs[i].copy(D);
      }
      ctr[SEG].copy(st.hip); // (the tubes meet exactly at the grip point)
      for (let i = 0; i <= SEG; i++) {
        const t = i / SEG;
        T.copy(ctr[Math.min(SEG, i + 1)]).sub(ctr[Math.max(0, i - 1)]);
        U.copy(dirs[i]); S.crossVectors(U, T); if (S.lengthSq() < 1e-12) S.set(1, 0, 0); S.normalize(); Q.crossVectors(S, T).normalize(); if (Q.dot(U) < 0) Q.negate();
        let r = RADV;
        if (st.sucking) r *= 1 + 0.3 * Math.max(0, Math.sin(Math.PI * 2 * (t * 5 + clock * 2.2))); // swellings run towards the reel
        for (let j = 0; j < SIDES; j++) {
          const a = j * Math.PI * 2 / SIDES + 0.5, k = (i * SIDES + j) * 3;
          P.copy(ctr[i]).addScaledVector(S, Math.cos(a) * r).addScaledVector(Q, Math.sin(a) * r).sub(st.start);
          A.pos[k] = P.x; A.pos[k + 1] = P.y; A.pos[k + 2] = P.z;
        }
      }
      A.geo.attributes.position.needsUpdate = true;
      // ---- the pipe: stands up from the tip (sunk into the water when aiming), its coupling at the top
      up.copy(st.tip).normalize();
      // (standing straight up in the water; hanging in the air it leans back towards you, its bottom low over the ground)
      if (st.aim) pdir.copy(up); else pdir.copy(up).multiplyScalar(0.8).addScaledVector(st.fwd, -0.6).normalize();
      base.copy(st.tip).addScaledVector(up, st.aim ? -SINK : 0);
      top.copy(base).addScaledVector(pdir, PIPE_L);
      X.crossVectors(pdir, st.fwd); if (X.lengthSq() < 1e-8) X.set(1, 0, 0); X.normalize(); Z.crossVectors(X, pdir); // the pipe's own frame (y = its axis)
      mx.makeBasis(X, pdir, Z).setPosition(base); const pp = vac ? pipeV : pipe; pp.matrix.copy(mx); pp.matrixWorldNeedsUpdate = true;
      // ---- B: grip -> the pipe's top (a cubic curve: forward, drooping, then straight down into the pipe)
      const dist = P.copy(top).sub(st.grip).length(), swing = st.sucking ? 0 : Math.sin(clock * 1.3) * 0.04;
      c1.copy(st.grip).addScaledVector(st.fwd, 0.2 * dist).addScaledVector(up, st.aim ? -0.1 * dist : -0.25 * dist - 0.2); // (a sag when it hangs)
      c2.copy(top).addScaledVector(pdir, 0.35 + 0.12 * dist).addScaledVector(st.right, swing);
      top.addScaledVector(pdir, -0.05); // (the hose's end sinks into the coupling)
      for (let i = 0; i <= SEGB; i++) {
        const t = i / SEGB, u = 1 - t, w0 = u * u * u, w1 = 3 * u * u * t, w2 = 3 * u * t * t, w3 = t * t * t;
        ctrB[i].set(0, 0, 0).addScaledVector(st.hip, w0).addScaledVector(c1, w1).addScaledVector(c2, w2).addScaledVector(top, w3);
      }
      for (let i = 0; i <= SEGB; i++) {
        const t = i / SEGB;
        T.copy(ctrB[Math.min(SEGB, i + 1)]).sub(ctrB[Math.max(0, i - 1)]).normalize();
        S.crossVectors(T, st.right); if (S.lengthSq() < 1e-8) S.set(0, 1, 0); S.normalize(); Q.crossVectors(S, T).normalize();
        let r = RADV;
        if (st.sucking) r *= 1 + 0.3 * Math.max(0, Math.sin(Math.PI * 2 * ((1 + t * 0.4) * 5 + clock * 2.2)));
        for (let j = 0; j < SIDES; j++) {
          const a = j * Math.PI * 2 / SIDES + 0.5, k = (i * SIDES + j) * 3;
          P.copy(ctrB[i]).addScaledVector(S, Math.cos(a) * r).addScaledVector(Q, Math.sin(a) * r).sub(st.hip);
          B.pos[k] = P.x; B.pos[k + 1] = P.y; B.pos[k + 2] = P.z;
        }
      }
      B.geo.attributes.position.needsUpdate = true;
      // ---- collars: one at the grip joint (hides the seam), then every COLLAR m along B, and every COLLAR m along A (measured from the grip back to the reel)
      nC = 0;
      T.copy(ctrB[1]).sub(ctrB[0]).normalize(); addRing(st.hip, T);
      collars(ctrB, SEGB, 0);
      // (A is walked from the grip back to the reel, so the collars stay put relative to the hand)
      collarsRev(ctr, SEG);
      rings.count = nC; rings.instanceMatrix.needsUpdate = true;
      swirlOn = !!(st.sucking && st.aim);
      const sw = vac ? swirlSand : swirl; (vac ? swirl : swirlSand).update(dt, false);
      if (swirlOn) sw.setAt(st.tip, up);
      sw.update(dt, swirlOn);
    },
    dispose() { scene.remove(A.mesh); scene.remove(B.mesh); scene.remove(rings); scene.remove(pipe); A.geo.dispose(); B.geo.dispose(); ringGeo.dispose(); pipe.geometry.dispose(); pipeV.geometry.dispose(); scene.remove(pipeV); pipeMat.dispose(); mat.dispose(); ringMat.dispose(); swirl.dispose(); swirlSand.dispose(); },
  };

  /** collars along a chain walked from its LAST point back to the first (the chain A runs reel -> grip) */
  function collarsRev(pts, n) {
    let acc = 0;
    for (let i = n; i > 0; i--) {
      const seg = P.copy(pts[i]).sub(pts[i - 1]).length();
      T.copy(pts[i - 1]).sub(pts[i]).normalize();
      let s = COLLAR - acc;
      while (s <= seg) { D.copy(pts[i]).addScaledVector(T, s); addRing(D, T); s += COLLAR; }
      acc = seg - (s - COLLAR);
    }
  }
}
