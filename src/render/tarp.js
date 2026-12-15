// The machine's tarp: a canvas CURTAIN BOX hanging from the steel frame under the hangar roof (the frame, its four rods and the canvas top panel are part of the static hangar,
// render/hangar.js; TARPFRAME in world/landmarks.js holds their size). Covered: four pleated side curtains hang straight down to just above the floor, so nothing of the small
// machine can poke through. Bought the machine key: the curtains roll UP into the frame in TARP_SECONDS while a rolled bundle grows along each beam, and stay rolled up.
// One mesh for all four curtains (scaled in height from their top edge), one small mesh per bundle; nothing is allocated per frame.
import * as THREE from 'three';
import { TARPFRAME } from '../world/landmarks.js';

const clamp01 = (u) => Math.max(0, Math.min(1, u));
const ease = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };

/** The roll-up timeline for t in 0..1: `h` is the curtains' height factor (1 hanging, 0 gone) and `roll` how far the bundles along the beams have grown (0..1). Writes into `out` (no allocation). Pure. */
export function tarpPose(t, out) {
  t = clamp01(t);
  out.h = 1 - ease(t); out.roll = ease(t);
  return out;
}
export const TARP_SECONDS = 1.5;

export const CANVAS = '#938f68';
const HEM = 0.23; // the hem hangs this high above the hangar frame's floor line (the slab top is at 0.12), give or take its small wave
const R_MIN = 0.04, R_MAX = 0.19; // the rolled bundle's radius (the beam is 0.26 square: the roll sits half out of it)

/** The four curtains as one geometry, hangar-local, hung from y = 0 (the beams' middle) down to the hem; x, z from TARPFRAME. */
export function curtainGeometry(F = TARPFRAME) {
  const yc = F.bottom + F.beam / 2, H0 = yc - HEM, NY = 10, pos = [], col = [], idx = [], c = new THREE.Color();
  const sides = [[-F.x, F.z0, F.x, F.z0], [F.x, F.z0, F.x, F.z1], [F.x, F.z1, -F.x, F.z1], [-F.x, F.z1, -F.x, F.z0]]; // front/back run along x, the others along z
  sides.forEach(([xa, za, xb, zb], s) => {
    const len = Math.hypot(xb - xa, zb - za), nx = Math.max(6, Math.round(len / 0.3)), np = Math.round(len / 0.75), tx = (xb - xa) / len, tz = (zb - za) / len;
    const base = pos.length / 3;
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= nx; i++) {
      const u = i / nx, ty = j / NY, ph = Math.sin(2 * Math.PI * np * u + s), env = Math.pow(Math.sin(Math.PI * u), 0.7); // (no fold at the corners, so the box closes)
      const off = (0.012 + 0.07 * ty) * ph * env, y = -ty * (H0 + 0.03 * Math.sin(u * 17 + s * 2));
      pos.push(xa + tx * u * len - tz * off, y, za + tz * u * len + tx * off);
      c.set(CANVAS).multiplyScalar(0.95 + 0.14 * ph * (0.3 + 0.7 * ty) + 0.05 * Math.sin(i * 12.9898 + j * 78.233 + s) - 0.05 * (1 - ty)); col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
  const flat = geo.toNonIndexed(); geo.dispose(); flat.computeVertexNormals();
  return flat;
}

/** Build the tarp inside `parent` (the hangar group, hangar-local coordinates). Covered at first? No: off (rolled up) until setCovered(true). */
export function createTarp(parent, F = TARPFRAME) {
  const yc = F.bottom + F.beam / 2;
  const curtMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  const curtains = new THREE.Mesh(curtainGeometry(F), curtMat); curtains.position.y = yc; curtains.visible = false; parent.add(curtains);
  const rollMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(CANVAS).multiplyScalar(0.85), flatShading: true });
  const rollGeo = new THREE.CylinderGeometry(1, 1, 1, 10); // unit roll; rotated onto its beam, scaled by radius and length
  const lenX = 2 * F.x - 0.36, lenZ = F.z1 - F.z0 - 0.36; // the rolls stop 0.18 short of the corners
  const rolls = [[0, F.z0, true], [0, F.z1, true], [-F.x, (F.z0 + F.z1) / 2, false], [F.x, (F.z0 + F.z1) / 2, false]].map(([x, z, alongX]) => {
    const m = new THREE.Mesh(rollGeo, rollMat); m.position.set(x, yc, z); m.rotation.z = alongX ? Math.PI / 2 : 0; m.rotation.x = alongX ? 0 : Math.PI / 2; m.userData.len = alongX ? lenX : lenZ;
    m.visible = false; parent.add(m); return m;
  });
  const pose = { h: 1, roll: 0 };
  let state = 0, t = 0; // 0 rolled up, 1 hanging, 2 rolling up
  function apply() {
    tarpPose(t, pose);
    curtains.visible = state !== 0 && pose.h > 0.004; curtains.scale.y = Math.max(0.004, pose.h);
    const r = state === 1 ? 0 : R_MIN + (R_MAX - R_MIN) * pose.roll;
    for (const m of rolls) { m.visible = state !== 1; m.scale.set(r, m.userData.len, r); } // (the cylinder's own axis is y: the scale's middle number is its length)
  }
  function setState(s, tt) { state = s; t = tt; apply(); }
  setState(0, 1);
  return {
    /** Hang the curtains (true), or roll them up (false): from hanging they roll up over TARP_SECONDS, or at once with `instant`. Safe to call every frame. */
    setCovered(on, instant = false) {
      if (on) { if (state !== 1) setState(1, 0); return; }
      if (state !== 1 && !(instant && state === 2)) return;
      if (instant) setState(0, 1); else setState(2, 0);
    },
    tick(dt) { if (state !== 2) return; t += dt / TARP_SECONDS; if (t >= 1) setState(0, 1); else apply(); },
    /** Curtains hanging, or still rolling up? */
    shown() { return state !== 0; },
    /** The curtains are a wall you cannot walk through: while hanging and for the first half of the roll-up. */
    solid() { return state === 1 || (state === 2 && t < 0.5); },
    dispose() { parent.remove(curtains); rolls.forEach((m) => parent.remove(m)); curtains.geometry.dispose(); curtMat.dispose(); rollGeo.dispose(); rollMat.dispose(); },
  };
}
