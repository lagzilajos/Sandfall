// The "Finish the ring" show (designer 2026-12-26): the camera rises over the island, a bright sand-gold comet with a trail (you, sped up) races
// along the planned cells and each comes up out of the sea as it passes, then the camera comes back to exactly where you stood and looked.
// The plan and the timeline are pure (game/autofill.js); this moves the camera, raises the cells and draws the comet. It also owns the
// small "Filling…" bar, the only thing on screen besides the world while it runs.
import * as THREE from 'three';
import { AUTOFILL, BEACH_HEIGHT, PLANET_RADIUS as R } from '../config.js';
import { cellToDir } from '../world/cubeSphere.js';
import { dirFromPole, groundDistance, HOURGLASS_DIR } from '../world/landmarks.js';
import { showOrder, showPhase, SHOW_TIME } from '../game/autofill.js';

const TRAIL = 90, TRAIL_SPAN = 0.075; // trail pieces, and how much of the whole sweep the trail covers
const APPLY_EVERY = 0.08; // s between terrain changes (the ground is rebuilt at most this often)
const HEAD_H = 3; // the comet's height above the sea (m)

export function createAutofillShow(scene, heightfield) {
  // ---- the comet: a white-hot core and a gold glow, then the trail (all additive, never hidden by the fog)
  const ball = new THREE.IcosahedronGeometry(1, 1);
  const glow = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const comet = new THREE.Group(); comet.visible = false; scene.add(comet);
  const core = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color: '#fffbe6', fog: false })); core.scale.setScalar(1.4);
  const halo = new THREE.Mesh(ball, glow('#ffc247', 0.55)); halo.scale.setScalar(4.4);
  const head = new THREE.Group(); head.add(core, halo); comet.add(head);
  const trail = new THREE.InstancedMesh(ball, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7, depthWrite: false, fog: false }), TRAIL); // (normal blending: additive gold turns pale blue over the sea)
  trail.frustumCulled = false; comet.add(trail);
  trail.renderOrder = 1100; halo.renderOrder = 1101; // (after the sea and the sky: they write no depth, so anything drawn later would paint over them)
  const col = new THREE.Color();
  for (let i = 0; i < TRAIL; i++) trail.setColorAt(i, col.set('#ffd45a').lerp(new THREE.Color('#e08a1e'), i / TRAIL)); // (bright at the head, deeper gold toward the tail)

  const bar = document.createElement('div');
  bar.id = 'fillbar';
  bar.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);display:none;width:240px;padding:8px 14px 10px;border-radius:12px;background:rgba(30,20,10,.6);color:#fff3c4;font:700 15px system-ui,sans-serif;text-align:center;pointer-events:none;z-index:5';
  bar.innerHTML = '<div>Filling…</div><div style="margin-top:6px;height:6px;border-radius:3px;background:rgba(255,255,255,.2);overflow:hidden"><i style="display:block;height:100%;width:0;background:#ffd45a"></i></div><small style="display:block;margin-top:5px;font-weight:400;font-size:12px;opacity:.8">Space / Esc — skip</small>';
  document.body.append(bar);
  const barFill = bar.querySelector('i');

  const eye = new THREE.Vector3(), top = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), m = new THREE.Matrix4(), p = new THREE.Vector3(), d = new THREE.Vector3(), mx = new THREE.Matrix4();
  let order = [], from = null, path = [], t = 0, started = 0, done = 0, applyT = 0;

  /** Raise the cells the comet has passed: each takes AUTOFILL.rise s to come up. */
  function apply(sweep) {
    const n = order.length, lag = AUTOFILL.rise / AUTOFILL.sweep, at = sweep * (1 + lag), touched = [];
    started = Math.max(started, Math.min(n, Math.ceil(sweep * n)));
    for (let k = done; k < started; k++) {
      const k01 = Math.max(0, Math.min(1, (at - k / n) / lag)), h = k01 >= 1 ? BEACH_HEIGHT : from[k] + (BEACH_HEIGHT - from[k]) * k01;
      if (h > heightfield.height(order[k])) { heightfield.setHeight(order[k], h, true); touched.push(order[k]); }
    }
    while (done < started && heightfield.height(order[done]) >= BEACH_HEIGHT - 1e-6) done++;
    if (touched.length) heightfield.emit(touched);
  }

  /** The point `u` (0..1) of the way along the comet's path, at its height. */
  function at(u, out) {
    const s = Math.max(0, Math.min(1, u)) * (path.length - 1), i = Math.min(path.length - 2, Math.floor(s));
    return out.copy(path[i]).lerp(path[i + 1], s - i).normalize().multiplyScalar(R + HEAD_H);
  }

  function drawComet(sweep) {
    comet.visible = sweep > 0 && sweep < 1;
    if (!comet.visible) return;
    at(sweep, head.position);
    halo.scale.setScalar(4.4 + 0.6 * Math.sin(t * 30));
    for (let i = 0; i < TRAIL; i++) {
      const s = 2.6 * (1 - i / TRAIL) + 0.2;
      at(sweep - (i + 1) / TRAIL * TRAIL_SPAN, p);
      trail.setMatrixAt(i, mx.makeScale(s, s, s).setPosition(p));
    }
    trail.instanceMatrix.needsUpdate = true;
  }

  const show = {
    on: false,
    /** `plan` (game/autofill.js planFill), `camera` as it is now (where it comes back to), `playerPos` (the view from above leans to your side). */
    start(plan, camera, playerPos) {
      order = showOrder(plan.cells);
      from = order.map((c) => heightfield.height(c));
      // the comet's path: the cells' places, smoothed (a few hundred points, so it sweeps rather than jitters)
      const points = Math.max(2, Math.min(420, order.length)), per = order.length / points;
      path = [];
      for (let i = 0; i < points; i++) {
        const sum = new THREE.Vector3();
        for (let k = Math.floor(i * per); k < Math.max(Math.floor(i * per) + 1, Math.floor((i + 1) * per)); k++) sum.add(d.copy(cellToDir(order[Math.min(k, order.length - 1)], d)));
        path.push(sum.normalize());
      }
      if (path.length < 2) path.push(path[0].clone());
      let reach = 40;
      for (const c of order) reach = Math.max(reach, groundDistance(cellToDir(c, d), HOURGLASS_DIR));
      const [lo, hi] = AUTOFILL.height, height = Math.max(lo, Math.min(hi, reach * 1.9));
      eye.copy(camera.position); q0.copy(camera.quaternion);
      top.copy(dirFromPole(height * 0.42, Math.atan2(playerPos.x, playerPos.z))).multiplyScalar(R + height);
      p.copy(HOURGLASS_DIR).multiplyScalar(R);
      q1.setFromRotationMatrix(m.lookAt(top, p, d.copy(top).normalize()));
      t = 0; started = 0; done = 0; applyT = 0; show.on = true;
      bar.style.display = 'block'; barFill.style.width = '0';
    },
    /** One frame: moves the camera, raises the land. Returns true on the frame the show ends (every cell built, the camera back). */
    update(dt, camera, skip = false) {
      t = skip ? SHOW_TIME : t + dt;
      const ph = showPhase(t);
      camera.position.copy(eye).lerp(top, ph.zoom); camera.quaternion.copy(q0).slerp(q1, ph.zoom);
      applyT -= dt;
      if (ph.done || (ph.sweep > 0 && applyT <= 0)) { applyT = APPLY_EVERY; apply(ph.sweep); }
      drawComet(ph.sweep);
      barFill.style.width = `${(ph.sweep * 100).toFixed(1)}%`;
      if (!ph.done) return false;
      show.on = false; comet.visible = false; bar.style.display = 'none'; order = []; path = []; from = null;
      return true;
    },
  };
  return show;
}
