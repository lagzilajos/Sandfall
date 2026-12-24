// The sea thing's look (designer 2026-12-24): a soft dark shadow circling under the surface (one transparent disc), then a
// tentacle (one tapered tube rebuilt each frame, plus a row of suckers) that rises beside you, curls over you and goes down.
// Both are hidden while unused. Pure picture: the state and timing are in game/seagrab.js.
import * as THREE from 'three';
import { PLANET_RADIUS as R } from '../config.js';
import { oceanPoint } from './ocean.js';

const SEGS = 18, SIDES = 8, LENGTH = 4.0, BASE_R = 0.3, TIP_R = 0.035;
const SUCKERS = 12;
const smooth = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };

/** A flat blob in the xz plane, long along x with a thinning tail; black, opaque in the middle and fading to nothing at the edge. */
function shadowGeometry() {
  const around = 28, rings = [0, 0.45, 0.75, 1], alpha = [0.95, 0.9, 0.55, 0];
  const pos = [], col = [], idx = [];
  for (let r = 0; r < rings.length; r++) for (let i = 0; i < around; i++) {
    const a = (i / around) * Math.PI * 2, c = Math.cos(a);
    const tail = c < 0 ? 1 + 0.9 * c * c * c * c : 1; // stretched out behind
    pos.push(c * 2.1 * rings[r] * tail, 0, Math.sin(a) * 0.95 * rings[r] * (c < 0 ? 1 + 0.45 * c : 1));
    col.push(0.004, 0.02, 0.035, alpha[r]);
  }
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < around; i++) {
    const a = r * around + i, b = r * around + ((i + 1) % around), c = a + around, d = b + around;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  return g;
}

export function createSeaGrabView(scene) {
  const shadow = new THREE.Mesh(shadowGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  shadow.renderOrder = 2; // painted just on top of the ocean (under it, the water washes it out too much to see at this low eye height)
  shadow.frustumCulled = false; shadow.visible = false; scene.add(shadow);
  const flat = Float32Array.from(shadow.geometry.attributes.position.array); // the blob's own shape

  // the tentacle: SEGS + 1 rings of SIDES vertices and one point closing the tip
  const geo = new THREE.BufferGeometry();
  const verts = new Float32Array(((SEGS + 1) * SIDES + 1) * 3), idx = [];
  for (let s = 0; s < SEGS; s++) for (let i = 0; i < SIDES; i++) {
    const a = s * SIDES + i, b = s * SIDES + ((i + 1) % SIDES), c = a + SIDES, d = b + SIDES;
    idx.push(a, b, c, b, d, c);
  }
  for (let i = 0; i < SIDES; i++) idx.push(SEGS * SIDES + i, SEGS * SIDES + ((i + 1) % SIDES), (SEGS + 1) * SIDES);
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setIndex(idx);
  const tentacle = new THREE.Group(); tentacle.visible = false; scene.add(tentacle);
  const skin = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ color: '#3f2a5e', emissive: '#140c22', shininess: 60, specular: '#4f8f78', flatShading: true }));
  skin.frustumCulled = false; tentacle.add(skin);
  const suckers = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshPhongMaterial({ color: '#b98fc4', emissive: '#221326', flatShading: true }), SUCKERS);
  suckers.frustumCulled = false; tentacle.add(suckers);

  let fade = 0, angle = 0, active = false, grabbing = false, time = 0;
  const up = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(); // the circle's frame round the player
  const base = new THREE.Vector3(), gUp = new THREE.Vector3(), toward = new THREE.Vector3(), side = new THREE.Vector3(); // the tentacle's frame
  const _d = new THREE.Vector3(), _p = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
  const _dir = new THREE.Vector3(), _n = new THREE.Vector3(), _b = new THREE.Vector3(), _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();

  function updateShadow(dt, state, player) {
    const on = state.phase !== 'idle';
    if (on && !active) { t1.copy(player.forward); angle = -1.2; } // it comes in ahead of you, from the left
    active = on;
    if (on) up.copy(player.pos).normalize(); // (fading out it stays where you left it)
    fade = on ? Math.min(1, fade + dt / 1.5) : Math.max(0, fade - dt / 1.2);
    shadow.visible = fade > 0;
    if (!shadow.visible) return;
    const near = state.phase === 'grab' ? 1 : state.progress; // the circle tightens as the time runs out
    angle += dt * (0.9 + 0.8 * near);
    const radius = 3.2 - 1.3 * near;
    t1.addScaledVector(up, -t1.dot(up)).normalize(); t2.crossVectors(t1, up);
    _d.copy(up).multiplyScalar(R).addScaledVector(t1, Math.cos(angle) * radius).addScaledVector(t2, Math.sin(angle) * radius).normalize();
    oceanPoint(_d, _p); // the drawn water sags below the nominal sea level: follow it
    shadow.position.copy(_p);
    _y.copy(_d);
    _x.copy(t1).multiplyScalar(-Math.sin(angle)).addScaledVector(t2, Math.cos(angle)); // head first along the circle
    _x.addScaledVector(_y, -_x.dot(_y)).normalize(); _z.crossVectors(_x, _y);
    shadow.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
    const size = 0.7 + 0.3 * fade, at = shadow.geometry.attributes.position; // fading out it shrinks away
    for (let i = 0; i < at.count; i++) { // lay every point of the blob on the drawn sea (the ocean is made of flat triangles)
      _v.set(flat[i * 3] * size, 0, flat[i * 3 + 2] * size).applyQuaternion(shadow.quaternion).add(shadow.position);
      _b.copy(_v).normalize(); oceanPoint(_b, _n); _n.addScaledVector(_b, 0.03).sub(shadow.position).applyQuaternion(_q.copy(shadow.quaternion).invert());
      at.setXYZ(i, _n.x, _n.y, _n.z);
    }
    _q.identity(); at.needsUpdate = true;
    shadow.material.opacity = 0.72 * fade;
  }

  function updateTentacle(state, player) {
    if (state.phase !== 'grab') { grabbing = false; tentacle.visible = false; return; }
    if (!grabbing) { // where it comes up: ahead and to the right of where you look, curling back over you
      grabbing = true;
      gUp.copy(player.pos).normalize();
      _x.crossVectors(player.forward, gUp).normalize();
      _d.copy(player.pos).addScaledVector(player.forward, 2.9).addScaledVector(_x, 1.0).normalize();
      oceanPoint(_d, base);
      toward.copy(player.pos).normalize().multiplyScalar(base.length()).sub(base);
      toward.addScaledVector(gUp, -toward.dot(gUp)).normalize();
      side.crossVectors(gUp, toward);
    }
    tentacle.visible = true;
    const p = state.progress;
    const rise = smooth(p / 0.4), curl = 0.7 + 3.4 * smooth((p - 0.2) / 0.55), sink = smooth((p - 0.62) / 0.38);
    const depth = -3.6 + 2.5 * rise - 1.2 * sink; // the root stays under water
    const step = LENGTH / SEGS;
    _p.copy(base).addScaledVector(gUp, depth);
    let sucker = 0;
    for (let s = 0; s <= SEGS; s++) {
      const u = s / SEGS;
      const th = curl * u * Math.sqrt(u) + 0.12 * Math.sin(u * 7 - time * 9) * u, psi = -0.35 * curl * u * u;
      _dir.copy(gUp).multiplyScalar(Math.cos(th)).addScaledVector(toward, Math.sin(th) * Math.cos(psi)).addScaledVector(side, Math.sin(th) * Math.sin(psi)).normalize();
      _n.crossVectors(_dir, side).normalize(); _b.crossVectors(_dir, _n); // _n: the inner side of the curl
      const r = TIP_R + (BASE_R - TIP_R) * (1 - u);
      for (let i = 0; i < SIDES; i++) {
        const a = (i / SIDES) * Math.PI * 2;
        _v.copy(_p).addScaledVector(_n, Math.cos(a) * r).addScaledVector(_b, Math.sin(a) * r).sub(base);
        verts.set([_v.x, _v.y, _v.z], (s * SIDES + i) * 3);
      }
      if (s >= SEGS - SUCKERS && sucker < SUCKERS) { // half sunk into the skin, on the inner side
        _v.copy(_p).addScaledVector(_n, -r * 0.92).sub(base);
        suckers.setMatrixAt(sucker++, _m.compose(_v, _q, _s.setScalar(r * 0.36)));
      }
      if (s < SEGS) _p.addScaledVector(_dir, step);
    }
    _v.copy(_p).addScaledVector(_dir, 0.12).sub(base);
    verts.set([_v.x, _v.y, _v.z], (SEGS + 1) * SIDES * 3);
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
    suckers.instanceMatrix.needsUpdate = true;
    tentacle.position.copy(base);
  }

  return {
    shadow, tentacle,
    update(dt, state, player) { time += dt; updateShadow(dt, state, player); updateTentacle(state, player); },
    /** Put both away at once (the ferry ride, the ending, waking up). */
    hide() { fade = 0; active = false; grabbing = false; shadow.visible = false; tentacle.visible = false; },
  };
}
