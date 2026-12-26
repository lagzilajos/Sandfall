// Night crabs and their bubbles (spec §7.9). Low-poly crabs: a wide shell, six stepping legs, two claws (the right one bigger), eye stalks, and spikes on the big
// ones. Every part kind is ONE shared InstancedMesh over all crabs (colour per instance by tier), so the whole herd costs about 8 draw calls however many are out.
// A crab flashes white when hit (hitCrab sets `flash`), raises its claws and splashes while it washes, and tips over when beaten. Bubbles are translucent pale-blue
// spheres with a highlight and pop into little droplets. No two parts share a face: every part sinks into its neighbour by a visible margin.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CRABS as C, PLANET_RADIUS as R } from '../config.js';

const MAX_CRABS = 12, SPIKES = 8, DROPS = 6;
const SHELL = { x: 0.5, y: 0.2, z: 0.38, cy: 0.26 }; // the shell is a squashed sphere (half sizes) centred cy above the feet
const HIP = { x: 0.34, y: 0.2, zs: [-0.22, 0, 0.22] };
const SHOULDER = { x: 0.3, y: 0.27, z: 0.3 };
const LOOK = [ // by tier
  { shell: '#f0592f', legs: '#c63d1d', spikes: '#f0592f', eyes: '#141414' },
  { shell: '#b0161c', legs: '#86101a', spikes: '#b0161c', eyes: '#141414' },
  { shell: '#4b2b6e', legs: '#37204f', spikes: '#e4dcc0', eyes: '#141414' },
  { shell: '#25202c', legs: '#16131c', spikes: '#8a2038', eyes: '#ffb12a' },
].map((l) => ({ shell: new THREE.Color(l.shell), legs: new THREE.Color(l.legs), spikes: new THREE.Color(l.spikes), eyes: new THREE.Color(l.eyes) }));
const WHITE = new THREE.Color(1, 1, 1);
const FLASH = new THREE.Color(2.6, 2.6, 2.6);

const strip = (g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; };
const moved = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { g = strip(g); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1))); return g; };
const scaled = (g, x, y, z) => { g = strip(g); g.scale(x, y, z); return g; };
const cyl = (r, h, seg = 6) => new THREE.CylinderGeometry(r, r, h, seg);

function shellGeometry() {
  const parts = [moved(scaled(new THREE.SphereGeometry(1, 16, 9), SHELL.x, SHELL.y, SHELL.z), 0, SHELL.cy, 0)];
  for (const s of [-1, 1]) parts.push(moved(cyl(0.025, 0.2), s * 0.17, 0.42, 0.3)); // eye stalks (their feet sunk into the shell, their tops inside the eyes)
  return mergeGeometries(parts);
}
const eyeGeometry = () => strip(new THREE.SphereGeometry(0.058, 8, 6));
/** One leg, pointing +x from the hip: an upper part up and out, a knee, a lower part down to the floor. */
function legGeometry() {
  const up = [0.2, 0.14], low = [0.36, -0.2]; // knee and foot (relative to the hip)
  const seg = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy); return moved(cyl(0.028, len + 0.04), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, 0, 0, Math.atan2(-dx, dy)); };
  return mergeGeometries([seg([0, 0], up), seg(up, low), moved(new THREE.SphereGeometry(0.04, 6, 5), up[0], up[1], 0)]);
}
/** One claw, pointing +z from the shoulder: an arm, a palm and two fingers (a gap between them). */
function clawGeometry() {
  return mergeGeometries([
    moved(cyl(0.035, 0.34), 0, 0, 0.17, Math.PI / 2, 0, 0), // arm
    moved(scaled(new THREE.SphereGeometry(1, 10, 7), 0.11, 0.075, 0.15), 0, 0, 0.4), // palm
    moved(new THREE.BoxGeometry(0.04, 0.032, 0.2), 0, 0.034, 0.54, -0.08, 0, 0), // upper finger (tilts up)
    moved(new THREE.BoxGeometry(0.04, 0.032, 0.2), 0, -0.034, 0.54, 0.08, 0, 0), // lower finger (tilts down)
  ]);
}
const spikeGeometry = () => moved(new THREE.ConeGeometry(0.045, 0.17, 5), 0, 0.055, 0);
const SPIKE_AT = Array.from({ length: SPIKES }, (_, i) => { // spread over the shell's top: [x, z] on an ellipse
  const a = (i / SPIKES) * Math.PI * 2 + 0.3, r = i % 2 ? 0.62 : 0.34;
  return [Math.cos(a) * SHELL.x * r, Math.sin(a) * SHELL.z * r];
});

export function createCrabsView(scene, heightfield) {
  const body = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#2b1814' });
  const mk = (geo, mat, cap) => {
    const m = new THREE.InstancedMesh(geo, mat, cap); m.count = 0; m.frustumCulled = false; for (let i = 0; i < cap; i++) m.setColorAt(i, WHITE); scene.add(m); return m;
  };
  const shells = mk(shellGeometry(), body, MAX_CRABS), legs = mk(legGeometry(), body, MAX_CRABS * 6), claws = mk(clawGeometry(), body, MAX_CRABS * 2);
  const spikes = mk(spikeGeometry(), body, MAX_CRABS * SPIKES);
  const eyes = mk(eyeGeometry(), new THREE.MeshBasicMaterial({ color: '#ffffff' }), MAX_CRABS * 2);
  const dropMat = new THREE.MeshBasicMaterial({ color: '#e8f8ff', transparent: true, opacity: 0.8, depthWrite: false });
  const fx = mk(strip(new THREE.SphereGeometry(0.05, 6, 5)), dropMat, MAX_CRABS * DROPS + 8 * DROPS);
  const bubbleMat = new THREE.MeshPhongMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.5, shininess: 100, specular: '#ffffff', emissive: '#3b6a8c', depthWrite: false });
  const bubbles = mk(strip(new THREE.SphereGeometry(0.3, 14, 10)), bubbleMat, C.maxBubbles);
  const lights = mk(strip(new THREE.SphereGeometry(0.055, 8, 6)), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false }), C.maxBubbles);
  bubbles.renderOrder = 4; lights.renderOrder = 5; fx.renderOrder = 4;

  const _B = new THREE.Matrix4(), _L = new THREE.Matrix4(), _M = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler();
  const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _r = new THREE.Vector3(), _up = new THREE.Vector3(), _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3(), _ref = new THREE.Vector3(), _c = new THREE.Color();
  let time = 0;
  const local = (x, y, z, rx, ry, rz, sx = 1, sy = sx, sz = sx) => _L.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
  const put = (mesh, i, color) => { _M.multiplyMatrices(_B, _L); mesh.setMatrixAt(i, _M); mesh.setColorAt(i, color); };

  /** Where the feet stand: the ground, but never deeper than 1 m under the water (so crabs show through it). */
  const footY = (dir) => Math.max(-1.0, heightfield.groundHeight(dir));

  return {
    stats: { crabs: 0 },
    /** Draw the crabs and bubbles of `cs` (game/crabs.js). dt = seconds. */
    update(dt, cs) {
      time += dt;
      let nc = 0, nl = 0, ncl = 0, ns = 0, ne = 0, nf = 0;
      for (const c of cs.list) {
        if (nc >= MAX_CRABS) break;
        const look = LOOK[c.tier], flashing = c.flash > 0, dead = c.state === 'dead';
        const k = dead ? Math.min(1, c.deadT / C.deadTime) : 0, S = c.scale * (1 - 0.6 * k);
        _up.copy(c.dir); _r.crossVectors(_up, c.fwd).normalize();
        const bob = c.state === 'wash' ? Math.sin(time * 14) * 0.03 : 0;
        _B.makeBasis(_r, _up, c.fwd); _B.setPosition(_p.copy(c.dir).multiplyScalar(R + footY(c.dir) + bob - 0.25 * k * c.scale));
        _B.multiply(_L.compose(_s.set(0, 0, 0), _q.setFromAxisAngle(_p.set(0, 0, 1), Math.PI * k), _r.set(S, S, S))); // tipping over when dead, and shrinking
        const shell = flashing ? FLASH : look.shell, legCol = flashing ? FLASH : look.legs;
        local(0, 0, 0, 0, 0, 0); put(shells, nc, shell);
        // legs: a tripod gait that follows the walked distance (idle legs shuffle a little)
        const phase = c.walk * 7 + (c.state === 'wash' ? time * 6 : 0);
        for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 3; i++) {
          const ph = phase + (((i + (side > 0 ? 1 : 0)) & 1) ? Math.PI : 0), swing = Math.sin(ph) * 0.38, lift = Math.max(0, Math.cos(ph)) * 0.32;
          _L.compose(_p.set(side * HIP.x, HIP.y, HIP.zs[i]), _q.setFromEuler(_e.set(0, (side < 0 ? Math.PI : 0) + swing * side, lift)), _s.set(1, 1, 1)); // (the left legs turn half way round)
          put(legs, nl++, legCol);
        }
        // claws: the right one is bigger; they wave up while washing and spar a little otherwise
        const washing = c.state === 'wash', wave = washing ? -1.15 + Math.sin(time * 9) * 0.3 : -0.12 + Math.sin(time * 2 + c.id) * 0.06;
        for (let side = -1; side <= 1; side += 2) {
          const big = side > 0 ? 1.35 : 0.85, w = washing ? wave + side * 0.2 * Math.sin(time * 9) : wave;
          local(side * SHOULDER.x, SHOULDER.y, SHOULDER.z, w, side * 0.28, 0, big);
          put(claws, ncl++, flashing ? FLASH : look.shell);
        }
        // eyes
        for (const side of [-1, 1]) { local(side * 0.17, 0.53, 0.3, 0, 0, 0); put(eyes, ne++, flashing ? FLASH : look.eyes); }
        // spikes on the big ones
        if (c.tier >= 2) for (let i = 0; i < SPIKES; i++) {
          const [x, z] = SPIKE_AT[i], e = Math.max(0, 1 - (x / SHELL.x) ** 2 - (z / SHELL.z) ** 2), y = SHELL.cy + SHELL.y * Math.sqrt(e) - 0.03, big = c.tier === 3 ? 1.5 : 1;
          local(x, y, z, (z / SHELL.z) * 0.5, 0, -(x / SHELL.x) * 0.5, big);
          put(spikes, ns++, flashing ? FLASH : look.spikes);
        }
        // the splash while washing: droplets thrown up in front of the claws
        if (washing) for (let i = 0; i < DROPS; i++) {
          const f = (time * 1.4 + i / DROPS) % 1, a = (i / DROPS) * Math.PI * 2 + c.id, rad = 0.35 + f * 0.5;
          const sc = Math.sin(Math.PI * f) * 1.3 + 0.1;
          _L.compose(_p.set(Math.cos(a) * rad * 0.8, 0.3 + Math.sin(Math.PI * f) * 0.75, 0.55 + Math.sin(a) * rad * 0.7), _q.identity(), _s.set(sc, sc, sc));
          _M.multiplyMatrices(_B, _L); fx.setMatrixAt(nf++, _M);
        }
        nc++;
      }
      shells.count = nc; legs.count = nl; claws.count = ncl; eyes.count = ne; spikes.count = ns;
      for (const m of [shells, legs, claws, eyes, spikes]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
      this.stats.crabs = nc;

      // bubbles (and their highlights)
      let nb = 0;
      for (const b of cs.bubbles) {
        if (!b.alive) continue;
        const k = b.big ? 2.2 : 1; // (the sea monster's bubbles are big, and float higher: over the barricade)
        const h = Math.max(0, heightfield.groundHeight(b.dir)) + (b.big ? 1.9 : 1.0), wob = 1 + Math.sin(time * 9 + b.life * 3) * 0.06;
        _p.copy(b.dir).multiplyScalar(R + h);
        bubbles.setMatrixAt(nb, _M.compose(_p, _q.identity(), _s.set(wob * k, k / wob, wob * k)));
        _r.crossVectors(b.dir, b.fwd);
        lights.setMatrixAt(nb, _M.compose(_p.addScaledVector(b.dir, 0.15 * k).addScaledVector(_r, -0.1 * k).addScaledVector(b.fwd, 0.14 * k), _q.identity(), _s.set(k, k, k)));
        nb++;
      }
      bubbles.count = lights.count = nb; bubbles.instanceMatrix.needsUpdate = lights.instanceMatrix.needsUpdate = true;

      // pops: six droplets fly out and shrink
      for (const p of cs.pops) {
        if (p.t < 0) continue;
        _up.copy(p.dir); _ref.set(0, 1, 0); if (Math.abs(_up.y) > 0.9) _ref.set(1, 0, 0);
        _t1.crossVectors(_up, _ref).normalize(); _t2.crossVectors(_up, _t1);
        const f = p.t / 0.4, rad = 0.12 + f * 0.9, sc = Math.max(0.01, (1 - f) * 1.4);
        const h = Math.max(0, heightfield.groundHeight(p.dir)) + (p.big ? 1.6 : 1.0);
        for (let i = 0; i < DROPS; i++) {
          const a = (i / DROPS) * Math.PI * 2;
          _p.copy(_up).multiplyScalar(R + h + f * 0.25 - f * f * 0.5).addScaledVector(_t1, Math.cos(a) * rad).addScaledVector(_t2, Math.sin(a) * rad);
          fx.setMatrixAt(nf++, _M.compose(_p, _q.identity(), _s.set(sc, sc, sc)));
        }
      }
      fx.count = nf; fx.instanceMatrix.needsUpdate = true;
    },
    /** Hide everything (a load). */
    clear() { for (const m of [shells, legs, claws, eyes, spikes, fx, bubbles, lights]) m.count = 0; },
  };
}
