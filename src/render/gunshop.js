// The gun shop (designer 2026-12-17): a small wooden kiosk beside the shop hut. Open front with a counter, a roof that slopes down toward the back, a sign above with a painted crosshair
// and a sand ball, guns hung on a pegboard, a target board on the right wall and a lantern that glows at night. Everything static is ONE merged mesh (the lantern's glass is a second one,
// so it can glow). Parts never share a face: boxes overlap by a few centimetres or sit clearly apart.
import * as THREE from 'three';
import { placeOnPlanet } from './place.js';
import { GUNSHOP, GUNSHOP_DIR, GUNSHOP_SPIN } from '../world/landmarks.js';
import { Batch, C, shade, jitter } from './batch.js';
import { keyGeometry, KEY_MAT } from './keyModel.js';

const _q = new THREE.Quaternion(), _e = new THREE.Euler();
const ease = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const clamp01 = (u) => Math.max(0, Math.min(1, u));

const SPH = new THREE.SphereGeometry(1, 10, 8);
const sphere = (S, r, color, x, y, z, sx = 1, sy = 1, sz = 1) => S.add(SPH, color, x, y, z, 0, 0, 0, new THREE.Vector3(r * sx, r * sy, r * sz));

/** A sand gun prop lying along x (muzzle toward +x) with its middle at (x, y, z). */
function addGun(S, x, y, z) {
  S.box(0.26, 0.12, 0.08, C.metal, x, y, z); // receiver
  S.box(0.45, 0.055, 0.055, C.iron, x + 0.305, y + 0.01, z); // barrel (starts inside the receiver)
  S.box(0.06, 0.08, 0.08, C.dark, x + 0.52, y + 0.01, z); // muzzle
  S.box(0.3, 0.1, 0.06, C.wood2, x - 0.24, y - 0.015, z); // stock
  S.box(0.06, 0.15, 0.06, C.wood1, x - 0.05, y - 0.115, z, 0, 0, 0.25); // grip
  S.cyl(0.06, 0.04, 0.1, 8, C.sand, x + 0.02, y + 0.1, z); // the sand hopper on top
}

export function createGunShop(scene, heightfield) {
  const { hw: W, hd: D, t: T, frontH, backH, counterZ } = GUNSHOP;
  const g = new THREE.Group();
  const MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const S = new Batch();
  const slope = (frontH - backH) / (2 * D), th = Math.atan(slope), cth = Math.cos(th);
  const under = (z) => backH + (z + D) * slope; // the roof's underside at depth z
  const ROOF_T = 0.12;

  // walls: vertical planks (alternating tones); the side ones follow the sloping roof, their tops end inside the roof boards
  { const n = 14, w = (2 * (W - 0.05)) / n, tb = under(-D + T / 2) + 0.06;
    for (let i = 0; i < n; i++) S.bev(w, tb + 0.4, T, 0.016, shade(i % 2 ? C.wood2 : C.wood1, 0.11 * jitter(i)), -(W - 0.05) + w * (i + 0.5), (tb - 0.4) / 2, -D + T / 2); // back wall
    const m = 12, l = (2 * (D - 0.05)) / m;
    for (const sx of [-1, 1]) for (let i = 0; i < m; i++) {
      const z = -(D - 0.05) + l * (i + 0.5), top = under(z) + 0.06;
      S.bev(T, top + 0.4, l, 0.016, shade(i % 2 ? C.wood2 : C.wood1, 0.11 * jitter(i + 20 + sx)), sx * (W - T / 2), (top - 0.4) / 2, z); // side walls
    } }
  // corner posts (stick out 3 cm past the plank faces), a header beam across the open front, base trim along the back
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const zc = sz * (D - 0.07), top = under(zc) + 0.06;
    S.bev(0.2, top + 0.4, 0.2, 0.028, C.dark, sx * (W - 0.07), (top - 0.4) / 2, zc);
  }
  S.bev(2 * (W - 0.12), 0.22, 0.16, 0.025, C.dark, 0, under(D - 0.07) + 0.05 - 0.11, D - 0.07); // front header
  S.box(2 * W + 0.06, 0.14, 0.05, C.dark, 0, 0.07, -D - 0.005); // back base trim

  // roof: six boards across, sloping down toward the back, under rows of shingles; barge boards down both sides
  const top = (z, lift) => under(z) + (ROOF_T + lift) / cth; // height of a point `lift` above the boards' top face
  for (let i = 0; i < 6; i++) S.box(0.8, ROOF_T, 3.9 / cth, C.roof2, -2 + 0.4 + i * 0.8, top(0, -ROOF_T / 2), 0, -th, 0, 0);
  { const rows = 7, len = 3.84, step = len / rows;
    for (let r = 0; r < rows; r++) {
      const z = -len / 2 + step * (r + 0.5), n = r % 2 ? 11 : 10, w = 4.74 / 10;
      for (let i = 0; i < n; i++) {
        const x0 = Math.max(-2.37, -2.37 + w * (i - (r % 2 ? 0.5 : 0))), x1 = Math.min(2.37, -2.37 + w * (i + (r % 2 ? 0.5 : 1)));
        S.bev(x1 - x0 - 0.018, 0.045, step / cth + 0.07, 0.01, shade(i % 3 ? C.roof1 : C.roof2, 0.16 * jitter(r * 13 + i)), (x0 + x1) / 2, top(z, 0.028), z, -th + 0.065, 0, 0); // (the edge toward the back stands a little proud)
      }
    } }
  for (const sx of [-1, 1]) S.bev(0.08, 0.17, 3.94 / cth, 0.015, C.dark, sx * 2.4, top(0, -0.05), 0, -th, 0, 0);
  S.bev(4.86, 0.14, 0.07, 0.014, C.dark, 0, under(D + 0.45) + 0.04, D + 0.46, -th, 0, 0); // the edge board along the front eaves

  // the counter across the open front
  const CZ = counterZ, CT = 1.0;
  S.bev(3.5, CT, 0.6, 0.025, C.wood2, 0, CT / 2, CZ); // base (front face at CZ + 0.3)
  for (let i = 0; i < 14; i++) S.bev(0.25, CT - 0.12, 0.03, 0.008, shade(i % 2 ? C.wood1 : C.wood2, 0.1 * jitter(i + 60)), -1.625 + i * 0.25, CT / 2 - 0.02, CZ + 0.3); // planked front (sunk 1.5 cm)
  S.bev(3.7, 0.07, 0.8, 0.018, C.dark, 0, CT, CZ + 0.05); // the top plate
  S.box(3.52, 0.07, 0.05, C.dark, 0, 0.1, CZ + 0.31); // a kick board
  for (const x of [-1.7, 1.7]) for (const y of [0.25, 0.75]) S.bev(0.1, 0.09, 0.05, 0.012, C.iron, x, y, CZ + 0.305); // iron corner plates
  S.cyl(0.24, 0.17, 0.12, 10, C.stone, -1.15, CT + 0.08, CZ + 0.1); // a bowl of sand balls
  for (const [dx, dy, dz] of [[0, 0.1, 0], [0.12, 0.09, 0.07], [-0.1, 0.09, -0.07], [0.04, 0.09, -0.14], [-0.08, 0.1, 0.12], [0.02, 0.2, 0.0]]) sphere(S, 0.075, C.sand, -1.15 + dx, CT + 0.13 + dy, CZ + 0.1 + dz);
  S.box(0.5, 0.05, 0.14, C.dark, 0.7, CT + 0.045, CZ + 0.15); // a gun on a stand
  addGun(S, 0.64, CT + 0.14, CZ + 0.15);
  S.box(0.62, 0.36, 0.04, C.cream, 1.35, CT + 0.21, CZ - 0.05, -0.25, 0, 0); S.box(0.66, 0.05, 0.08, C.dark, 1.35, CT + 0.035, CZ - 0.08); // a small price board leaning back
  S.box(0.3, 0.05, 0.02, C.red, 1.35, CT + 0.29, CZ - 0.07, -0.25, 0, 0);

  // inside: a pegboard on the back wall with guns on it, and a shelf of tubs
  const BZ = -D + T; // the back wall's inner face
  S.box(3.0, 0.7, 0.04, C.dark, 0, 1.45, BZ);
  for (const gx of [-0.95, 0, 0.95]) addGun(S, gx - 0.15, 1.45, BZ + 0.03);
  S.box(3.0, 0.04, 0.26, C.wood1, 0, 1.0, BZ + 0.1); for (const x of [-1.2, -0.6, 0.0, 0.6, 1.2]) S.cyl(0.09, 0.09, 0.2, 8, C.pail, x, 1.12, BZ + 0.1);
  for (const sx of [-1, 1]) S.box(0.04, 0.12, 0.2, C.dark, sx * 1.4, 0.94, BZ + 0.08);

  // the lantern's chain and caps (the glass is its own mesh)
  const LZ = 0.35, LY = 1.95, lTop = under(LZ) + 0.05;
  S.cyl(0.012, 0.012, lTop - (LY + 0.14), 4, C.iron, 0, (lTop + LY + 0.14) / 2, LZ);
  S.cyl(0.1, 0.1, 0.04, 6, C.dark, 0, LY + 0.12, LZ); S.cyl(0.1, 0.1, 0.04, 6, C.dark, 0, LY - 0.12, LZ);

  // the sign above the roof front: a board on two posts, a painted crosshair and a sand ball
  const SY = 3.4, SZ = 1.2;
  for (const sx of [-1.2, 1.2]) S.box(0.12, 0.8, 0.14, C.dark, sx, SY - 0.6, SZ);
  for (let i = 0; i < 4; i++) S.box(3.0, 0.2, 0.1, shade(C.cream, -0.07 * (i % 2)), 0, SY - 0.3 + 0.2 * i, SZ); // boards
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) S.add(new THREE.SphereGeometry(0.045, 6, 4), C.brass, sx * 1.535, SY + sy * 0.435, SZ + 0.065);
  S.box(3.12, 0.07, 0.12, C.dark, 0, SY + 0.435, SZ); S.box(3.12, 0.07, 0.12, C.dark, 0, SY - 0.435, SZ);
  for (const sx of [-1, 1]) S.box(0.07, 0.94, 0.12, C.dark, sx * 1.535, SY, SZ);
  const FZ = SZ + 0.05;
  S.add(new THREE.TorusGeometry(0.26, 0.026, 5, 20), C.red, -0.75, SY, FZ);
  S.box(0.85, 0.04, 0.03, C.red, -0.75, SY, FZ); S.box(0.04, 0.85, 0.03, C.red, -0.75, SY, FZ + 0.004);
  for (const [x, r] of [[-0.1, 0.045], [0.12, 0.055], [0.34, 0.065]]) sphere(S, r, C.sand, x, SY, FZ + 0.005);
  sphere(S, 0.24, C.sand, 0.85, SY, FZ + 0.005);

  // the target board on the right wall (outside)
  const TY = 1.4, TZ = 0.1;
  S.box(0.12, 0.95, 0.95, C.wood2, W + 0.03, TY, TZ);
  [[0.4, C.red], [0.3, C.cream], [0.2, C.red], [0.1, C.cream], [0.04, C.red]].forEach(([r, col], k) => S.cyl(r, r, 0.03, 14, col, W + 0.1 + 0.012 * k, TY, TZ, 0, 0, Math.PI / 2));
  for (const [dy, dz] of [[0.12, 0.2], [-0.15, -0.12]]) sphere(S, 0.04, C.sand, W + 0.17, TY + dy, TZ + dz);

  g.add(S.mesh(MAT));

  // ---------- the roll-down shutter across the open front, with a chain and a padlock (until the Gun shop key opens it) ----------
  // It stands clearly in front of the header (2.5 cm gap) between two guide rails that overlap the corner posts; the roller box above it holds it when rolled up.
  const FADE = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }); // chains and the padlock (they fade out)
  const keyMat = KEY_MAT.clone();
  const SZ0 = D + 0.085, SLAT_T = 0.05, RX = W - 0.075, SH_TOP = 2.4; // slat plane centre z, slat thickness, rail centre x, top of the lowered shutter
  { const B = new Batch();
    for (const sx of [-1, 1]) B.box(0.13, 2.44, 0.15, C.dark, sx * RX, 1.22, D + 0.025); // guide rails (z 1.45..1.60): overlap the posts by 8 cm
    B.box(2 * (W - 0.2), 0.24, 0.16, C.dark, 0, 2.58, D + 0.06); // the roller box above the slats (its back overlaps the header by 3 cm)
    g.add(B.mesh(MAT)); }
  const shutter = new THREE.Group(); shutter.position.set(0, SH_TOP, 0); g.add(shutter); // pivot at the top: it rolls up by squashing toward it
  { const B = new Batch(), n = 12, h = SH_TOP / n;
    for (let i = 0; i < n; i++) B.box(2 * (W - 0.1), h, SLAT_T, i % 2 ? C.wood1 : C.wood2, 0, -h * (i + 0.5), SZ0);
    shutter.add(B.mesh(MAT)); }
  const chainRoot = new THREE.Group(); g.add(chainRoot);
  const linkGeo = new THREE.TorusGeometry(0.03, 0.012, 4, 6);
  const KZ = SZ0 + SLAT_T / 2 + 0.055, px = RX;
  function chain(x0, y0, x1, y1, sag) {
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.round(len / 0.066), B = new Batch(), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const at = (u) => [x0 + (x1 - x0) * u - mx, y0 + (y1 - y0) * u - sag * (1 - (2 * u - 1) ** 2) - my];
    for (let i = 0; i <= n; i++) {
      const u = i / n, [x, y] = at(u), [xa, ya] = at(Math.max(0, u - 0.02)), [xb, yb] = at(Math.min(1, u + 0.02)), th = Math.atan2(yb - ya, xb - xa);
      _q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), th);
      if (i % 2) _q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
      _e.setFromQuaternion(_q);
      B.add(linkGeo, C.iron, x, y, 0, _e.x, _e.y, _e.z, new THREE.Vector3(1.5, 1, 1));
    }
    const grp = new THREE.Group(); grp.add(B.mesh(FADE)); grp.position.set(mx, my, KZ); chainRoot.add(grp);
    return grp;
  }
  const chains = [chain(-px, 0.4, px, 2.0, 0.03), chain(px, 0.4, -px, 2.0, 0.03), chain(-px, 1.2, px, 1.2, 0.1)];
  const anchors = (() => { const B = new Batch(); for (const sx of [-1, 1]) for (const y of [0.4, 1.2, 2.0]) B.box(0.1, 0.1, 0.06, C.iron, sx * px, y, KZ - 0.045); // plates bolted on the rails' fronts (1.5 cm into them), the chains hang from their fronts
    const m = B.mesh(MAT); g.add(m); return m; })();
  const lock = new THREE.Group(); lock.position.set(0, 1.2, KZ + 0.03); chainRoot.add(lock);
  { const B = new Batch(); B.box(0.17, 0.2, 0.08, C.brass, 0, 0, 0); B.box(0.19, 0.05, 0.09, C.goldDark, 0, -0.09, 0); B.box(0.02, 0.05, 0.012, C.iron, 0, -0.02, 0.043); B.add(new THREE.SphereGeometry(0.014, 6, 4), C.iron, 0, 0.01, 0.043);
    lock.add(B.mesh(FADE)); }
  const shackle = new THREE.Group(); shackle.position.set(-0.052, 0.1, 0); lock.add(shackle);
  { const B = new Batch(); B.add(new THREE.TorusGeometry(0.052, 0.013, 5, 8, Math.PI), C.iron, 0.052, 0, 0); B.cyl(0.013, 0.013, 0.05, 5, C.iron, 0.104, -0.025, 0); B.cyl(0.013, 0.013, 0.05, 5, C.iron, 0, -0.025, 0);
    shackle.add(B.mesh(FADE)); }
  const key = new THREE.Mesh(keyGeometry(), keyMat); key.visible = false; lock.add(key);
  const KEYHOLE = new THREE.Vector3(0, -0.02, 0.043 + 0.1);

  const GLOW = new THREE.MeshLambertMaterial({ color: '#ffd27a', emissive: '#ffb45c', emissiveIntensity: 0.1 });
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.22, 8), GLOW); lamp.position.set(0, LY, LZ); g.add(lamp);

  placeOnPlanet(g, GUNSHOP_DIR, heightfield.groundHeight(GUNSHOP_DIR), GUNSHOP_SPIN);
  scene.add(g);
  g.updateMatrixWorld(true);

  // ---------- state and the unlock animation (the hut's: key in, turn, shackle pops, chains and lock fall, then the shutter rolls up) ----------
  let phase = 'locked', t = 0, rise = 0;
  const keyStart = new THREE.Vector3(), keyTilt = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _z = new THREE.Vector3(0, 0, 1);
  const T_KEY = 0.9, T_TURN = 0.5, T_POP = 0.4, T_FALL = T_KEY + T_TURN + T_POP, T_DOOR = T_FALL + 0.55, T_END = T_DOOR + 1.4;
  const fall = chains.map((c, i) => ({ c, y0: c.position.y, x0: c.position.x, tilt: [0.5, 0.35, 0.8][i], spin: [0.4, -0.5, 0.15][i], delay: [0, 0.07, 0.14][i] }));
  const lockY0 = lock.position.y;
  const setRise = (r) => { rise = r; shutter.scale.y = Math.max(0.02, 1 - r); shutter.visible = r < 0.985; };
  function resetLocked() {
    phase = 'locked'; t = 0; setRise(0);
    chainRoot.visible = true; anchors.visible = true; key.visible = false; FADE.opacity = 1; FADE.transparent = false; keyMat.opacity = 1; keyMat.transparent = false;
    for (const f of fall) { f.c.position.set(f.x0, f.y0, KZ); f.c.rotation.set(0, 0, 0); }
    lock.position.set(0, lockY0, KZ + 0.03); lock.rotation.set(0, 0, 0); shackle.position.set(-0.052, 0.1, 0); shackle.rotation.set(0, 0, 0); key.parent !== lock && lock.add(key);
  }
  function setOpen() { phase = 'open'; setRise(1); chainRoot.visible = false; anchors.visible = false; key.visible = false; }
  resetLocked();
  function applyAnim() {
    if (t < T_KEY) {
      const u = ease(t / T_KEY); key.visible = true;
      key.position.lerpVectors(keyStart, KEYHOLE, u); key.position.y += 0.05 * Math.sin(u * Math.PI);
      key.quaternion.slerpQuaternions(keyTilt, _qa.identity(), u);
    } else {
      key.position.copy(KEYHOLE); key.quaternion.setFromAxisAngle(_z, ease((t - T_KEY) / T_TURN) * (Math.PI / 2));
    }
    const pop = ease((t - T_KEY - T_TURN) / T_POP);
    shackle.position.y = 0.1 + 0.045 * pop; shackle.rotation.y = -2.0 * pop;
    const tau = t - T_FALL;
    if (tau > 0) {
      FADE.transparent = true; keyMat.transparent = true;
      const op = 1 - clamp01((tau - 0.5) / 0.7); FADE.opacity = op; keyMat.opacity = op;
      const drop = (tt, y0) => Math.min(y0 - 0.1, 0.5 * 9 * tt * tt);
      lock.position.y = lockY0 - drop(tau, lockY0); lock.rotation.x = Math.min(1.1, 1.4 * tau * tau); lock.rotation.z = 0.5 * Math.min(tau, 0.6);
      for (const f of fall) {
        const tt = Math.max(0, tau - f.delay);
        f.c.position.y = f.y0 - drop(tt, f.y0); f.c.rotation.x = f.tilt * Math.min(1, tt * 2.2); f.c.rotation.z = f.spin * Math.min(1, tt * 1.5);
      }
      if (op <= 0) { chainRoot.visible = false; anchors.visible = false; key.visible = false; }
    }
    if (t > T_DOOR) setRise(ease((t - T_DOOR) / (T_END - T_DOOR)));
  }
  return {
    group: g,
    get phase() { return phase; },
    /** Show the kiosk as open (instant: a loaded save) or locked again (a different save loaded). */
    setUnlocked(on) { if (on) { if (phase === 'locked') setOpen(); } else if (phase !== 'locked') resetLocked(); },
    /** E at the shutter with the key: `from` is a world point near your hand where the key starts. */
    startUnlock(from) {
      if (phase !== 'locked') return;
      phase = 'anim'; t = 0; g.updateMatrixWorld(true);
      keyStart.copy(lock.worldToLocal(from.clone()));
      keyTilt.setFromEuler(_e.set(0.5, -0.9, 0.4));
      key.visible = true; key.position.copy(keyStart); key.quaternion.copy(keyTilt);
    },
    update(dt) {
      if (phase !== 'anim') return;
      t += dt;
      if (t >= T_END) { setOpen(); return; }
      applyAnim();
    },
    /** Night: the lantern glows (nf = 0 day .. 1 night). */
    setNight(nf) { GLOW.emissiveIntensity = 0.1 + 1.0 * nf; },
  };
}
