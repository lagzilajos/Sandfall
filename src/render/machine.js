// The big machine's model: three low-poly looks (0 a small Unimog-like truck, 1 a medium one, 2 a giant with a high cab and a railing), each built with BOTH
// running gears (four wheels, or two crawler tracks - the hangar's Tracks upgrade picks which one shows), each with a cab, a bed that shows a sand heap (scaled by the fill), a crane with a clamshell grab behind the cab and a side hose that swings out
// to the hourglass pile / the fuel cauldron (with the phase-1 swirl at its end). Model frame: +z is the front, +y up, origin on the ground at the circle's centre.
// All the static metal of a look is ONE merged vertex-coloured mesh, the glass is one more, the chrome one more, so a look costs about 20 draw calls. Designer change 2026-12-18 (look pass): chamfered / raked / tapered
// parts (loft, prism, revolve below), real tyres with tread, mud flaps, a saddle tank, a tool box, bumper warning stripes, mirrors, an exhaust stack, work lamps, a lift ram and a dirt blend on the lower panels. Every mesh is built once;
// setLook only toggles the visibility of the look and its gear; update() only turns existing meshes (no allocation per frame).
import * as THREE from 'three';
import { MACHINE, PLANET_RADIUS, lookAtStep } from '../config.js';
import { boomRise, bedSand, bedSandLevel, bedSandMound, bedSandBump } from '../game/machine.js';
import { Batch } from './batch.js';
import { createSwirl } from './swirl.js';
import { createRadarScreen } from './radarScreen.js';
import { createHeadGlow } from './headglow.js';
import { mirrorMaterial } from './mirrors.js';

const clamp01 = (u) => Math.max(0, Math.min(1, u));
const ease = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

/** The jaws' open / close animation for t in 0..1 (pure). A pick (kind 1) closes them from half open to shut and the sand in them grows to full (load 1); a drop (kind -1) opens them wide (0..0.35), lets the sand go
 *  (it shrinks away between 0.3 and 0.7) and closes them back to half open (0.65..1). `open` 0 = shut, 0.5 = resting, 1 = wide; `load` is the share of the load that is still in the jaws. */
export function jawAnim(kind, t) {
  t = clamp01(t);
  if (kind > 0) return { open: 0.5 * (1 - ease(t / 0.8)), load: ease(t / 0.8) };
  return { open: t < 0.35 ? 0.5 + 0.5 * ease(t / 0.35) : 1 - 0.5 * ease((t - 0.65) / 0.35), load: 1 - ease((t - 0.3) / 0.4) };
}
const LOADED_OPEN = 0.3, OPEN_REST = 0.5, OPEN_MAX_RAD = 0.6; // resting half open; fully open is 0.6 rad per jaw

export { boomRise }; // (the boom's geometry is pure and lives in game/machine.js, which clamps the grab's cable with it)

export { tarpPose, TARP_SECONDS } from './tarp.js'; // (the tarp is a curtain box under the hangar roof, built with the hangar and driven from here: see render/tarp.js)

// (designer change 2026-12-18, truck look pass: an industrial yellow a little less saturated, a darker accent, black rubber, a dirt tone for the lower panels)
const K = { paint: '#f5b335', paint2: '#cf8a22', dark: '#2a2c30', tyre: '#1f2022', grey: '#6d727a', steel: '#9aa1a8', red: '#c7352b', red2: '#9f2a22', light: '#fff0b0', sand: '#e3c88a', hose: '#3a3d42', floor: '#4a4d52',
  dirt: '#7a6446', rubber: '#18191b', stripe: '#f2c230', tail: '#b3261e', mirror: '#a9c3cf' };

// ---- Shape helpers for the look pass (designer change 2026-12-18: the truck was all plain boxes and looked like a toy). Every helper returns a non-indexed BufferGeometry with normals,
// so it goes into a Batch like a box. A `loft` sweeps chamfered rectangles along an axis (tapers, rakes and bevels with one call); a `prism` extrudes a convex polygon; `revolve` turns a closed profile round the x axis.
const _ta = new THREE.Vector3(), _tb = new THREE.Vector3(), _tn = new THREE.Vector3(), _tc = new THREE.Vector3();
const AXMAP = { y: (a, b, t) => [a, t, b], z: (a, b, t) => [a, b, t], x: (a, b, t) => [t, b, a] };
/** Triangles from point `rings` (equal counts, each a closed loop), consecutive rings joined by quads, both end rings capped; every face is turned to point away from its local middle. */
function solidFromRings(rings, closedEnds = true) {
  const out = [], ctr = rings.map((r) => r.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / r.length));
  const tri = (a, b, c, mid) => {
    _ta.subVectors(b, a); _tb.subVectors(c, a); _tn.crossVectors(_ta, _tb); if (_tn.lengthSq() < 1e-14) return;
    _tc.copy(a).add(b).add(c).multiplyScalar(1 / 3).sub(mid);
    if (_tn.dot(_tc) < 0) out.push(a, c, b); else out.push(a, b, c);
  };
  for (let i = 0; i + 1 < rings.length; i++) {
    const A = rings[i], Bq = rings[i + 1], mid = ctr[i].clone().add(ctr[i + 1]).multiplyScalar(0.5), n = A.length;
    for (let j = 0; j < n; j++) { const j2 = (j + 1) % n; tri(A[j], A[j2], Bq[j2], mid); tri(A[j], Bq[j2], Bq[j], mid); }
  }
  if (closedEnds) for (const [i, nb] of [[0, 1], [rings.length - 1, rings.length - 2]]) {
    const R = rings[i], c = ctr[i], mid = ctr[nb]; // (a cap faces away from the next ring's middle)
    for (let j = 0; j < R.length; j++) tri(c, R[j], R[(j + 1) % R.length], mid);
  }
  const pos = new Float32Array(out.length * 3); out.forEach((p, q) => { pos[q * 3] = p.x; pos[q * 3 + 1] = p.y; pos[q * 3 + 2] = p.z; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
/** A solid swept through `secs` along `axis` ('y': sections in (x, z); 'z': in (x, y); 'x': in (z, y)). Each section {t, a0, a1, b0, b1, c} is a rectangle with its corners cut by c. */
export function loft(secs, axis = 'y') {
  const map = AXMAP[axis];
  const rings = secs.map((s) => {
    const { a0, a1, b0, b1 } = s, c = Math.max(0, Math.min(s.c || 0, (a1 - a0) / 2.01, (b1 - b0) / 2.01));
    return [[a0 + c, b0], [a1 - c, b0], [a1, b0 + c], [a1, b1 - c], [a1 - c, b1], [a0 + c, b1], [a0, b1 - c], [a0, b0 + c]].map(([a, b]) => new THREE.Vector3(...map(a, b, s.t)));
  });
  return solidFromRings(rings);
}
/** A rectangle section for loft: a half width `hw` round `ac` and the range b0..b1 at `t`, corners cut by c. */
const sec = (t, ac, hw, b0, b1, c = 0) => ({ t, a0: ac - hw, a1: ac + hw, b0, b1, c });
/** A convex polygon `pts` [[a, b]...] (in loft's section plane for `axis`) extruded from t0 to t1. */
export function prism(pts, t0, t1, axis = 'z') { const map = AXMAP[axis]; return solidFromRings([t0, t1].map((t) => pts.map(([a, b]) => new THREE.Vector3(...map(a, b, t))))); }
/** A closed convex profile [[radius, x]...] turned round the x axis in `segs` steps (tyres). */
export function revolve(profile, segs) {
  const rings = [];
  for (let i = 0; i < segs; i++) { const a = i / segs * Math.PI * 2; rings.push(profile.map(([r, x]) => new THREE.Vector3(x, Math.cos(a) * r, Math.sin(a) * r))); }
  const out = [], n = profile.length, rc = profile.reduce((s, p) => s + p[0], 0) / n, xc = profile.reduce((s, p) => s + p[1], 0) / n;
  for (let i = 0; i < segs; i++) {
    const A = rings[i], Bq = rings[(i + 1) % segs], am = (i + 0.5) / segs * Math.PI * 2, mid = new THREE.Vector3(xc, Math.cos(am) * rc, Math.sin(am) * rc);
    for (let j = 0; j < n; j++) {
      const j2 = (j + 1) % n;
      for (const [a, b, c] of [[A[j], A[j2], Bq[j2]], [A[j], Bq[j2], Bq[j]]]) {
        _ta.subVectors(b, a); _tb.subVectors(c, a); _tn.crossVectors(_ta, _tb); if (_tn.lengthSq() < 1e-14) continue;
        _tc.copy(a).add(b).add(c).multiplyScalar(1 / 3).sub(mid); if (_tn.dot(_tc) < 0) out.push(a, c, b); else out.push(a, b, c);
      }
    }
  }
  const pos = new Float32Array(out.length * 3); out.forEach((p, q) => { pos[q * 3] = p.x; pos[q * 3 + 1] = p.y; pos[q * 3 + 2] = p.z; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
const _gc0 = new THREE.Color(), _gc1 = new THREE.Color();
/** Repaint the last part added to batch `b` with a vertical blend: colour `bot` at y0 and below, `top` at y1 and above (the dirt on the lower panels). */
function grime(b, top, bot, y0, y1) {
  const g = b.list[b.list.length - 1], p = g.attributes.position, col = g.attributes.color; _gc0.set(bot); _gc1.set(top);
  for (let i = 0; i < p.count; i++) { const u = clamp01((p.getY(i) - y0) / (y1 - y0)); col.setXYZ(i, lerp(_gc0.r, _gc1.r, u), lerp(_gc0.g, _gc1.g, u), lerp(_gc0.b, _gc1.b, u)); }
  return b;
}
const dirty = (c, f = 0.45) => '#' + new THREE.Color(c).lerp(new THREE.Color(K.dirt), f).getHexString();

// The bed's sand: a box-like body filling the bed's inside, its top a grid whose heights are set from the fill (flat level plus a gentle mound near full, a little fixed facet noise).
const BN = 8, bedSandMat = new THREE.MeshLambertMaterial({ color: K.sand, flatShading: true, side: THREE.DoubleSide });
function makeBedSand(sd, y0) {
  const n = BN + 1, pos = new Float32Array((n * n + 4 * n) * 3), top = [], idx = [], noise = new Float32Array(n * n);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  const zc = (sd.z0 + sd.z1) / 2, hl = (sd.z1 - sd.z0) / 2;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const edge = i === 0 || j === 0 || i === BN || j === BN, q = j * n + i, jx = edge ? 0 : rnd() * 0.5, jz = edge ? 0 : rnd() * 0.5;
    const u = (i + jx) / BN * 2 - 1, v = (j + jz) / BN * 2 - 1; top.push({ u, v });
    pos[q * 3] = u * sd.hw; pos[q * 3 + 2] = zc + v * hl; noise[q] = edge ? 0 : rnd() * 0.04 * sd.k;
  }
  for (let j = 0; j < BN; j++) for (let i = 0; i < BN; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; if ((i + j) & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
  // the four sides: each top edge vertex gets a twin on the bottom (y0)
  const side = (list) => { const base = n * n + sideCount++ * n; for (let t = 0; t < n; t++) { const q = list[t]; pos[(base + t) * 3] = pos[q * 3]; pos[(base + t) * 3 + 1] = y0; pos[(base + t) * 3 + 2] = pos[q * 3 + 2]; } for (let t = 0; t < BN; t++) idx.push(list[t], base + t, list[t + 1], list[t + 1], base + t, base + t + 1); };
  let sideCount = 0; const row = (j) => Array.from({ length: n }, (_, i) => j * n + i), col = (i) => Array.from({ length: n }, (_, j) => j * n + i);
  side(row(0)); side(row(BN)); side(col(0)); side(col(BN));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, bedSandMat); m.userData = { top, noise, y0, fill: -1, n };
  return m;
}
function setBedSand(m, sd, f) {
  const { top, noise } = m.userData, p = m.geometry.attributes.position.array, lvl = bedSandLevel(sd, f), mound = bedSandMound(sd, f), ny = Math.min(1, f * 4);
  for (let q = 0; q < top.length; q++) p[q * 3 + 1] = lvl + mound * bedSandBump(top[q].u, top[q].v) + noise[q] * ny;
  // side twins keep y0; the top edge vertices (noise 0, bump 0) sit at the flat level
  m.geometry.attributes.position.needsUpdate = true; m.geometry.computeBoundingSphere(); m.userData.fill = f; // (the bounds follow the heap: it is culled with the truck)
}

const _v = new THREE.Vector3(), _up = new THREE.Vector3(), _fwd = new THREE.Vector3(), _right = new THREE.Vector3(), _m = new THREE.Matrix4(), _qInv = new THREE.Quaternion();
const _tgt = { x: 0, y: 0, z: 0 };

// Per look: k = size factor, deck = height of the load deck, bed/cab = z ranges, hw = half width of the body, eye from the config. `rs`: how far the rear part (bed, rear axle / tracks, rear deck) sits back of the cab's and the column's
// front part, to make room for the crane seat between the column and the bed (designer change 2026-12-17); the numbers below are for the first bed step, every further bed step grows the bed (and what is behind its front wall) by config `bedGrow`.
const BASE = [
  { k: 1, hl: 1.4, rs: 0.44, hw: 0.95, fh: 0.3, deck: 1.27, wheels: { z: [1.0, -1.64], x: 0.88, r: 0.615, w: 0.4 }, tracks: { x: 1.1, h: 0.82, w: 0.55, z: 1.52, zc: -0.22 }, cab: { z0: 0.3, z1: 1.35, hw: 0.85, y1: 3.47 }, bed: { z0: -1.94, z1: -0.76, wall: 0.5 },
    crane: {}, hose: { x: -1.0, y: 1.25, z: -0.1 }, rail: false },
  { k: 1.47, hl: 2.05, rs: 0.46, hw: 1.3, fh: 0.4, deck: 1.86, wheels: { z: [1.5, -2.06], x: 1.2, r: 0.9, w: 0.6 }, tracks: { x: 1.15, h: 1.195, w: 0.8, z: 1.88, zc: -0.23 }, cab: { z0: 0.55, z1: 1.9, hw: 1.15, y1: 4.46 }, bed: { z0: -2.68, z1: -0.79, wall: 0.7 },
    crane: {}, hose: { x: -1.4, y: 1.7, z: 0.0 }, rail: false },
  { k: 2.13, hl: 3.0, rs: 0.49, hw: 2.0, fh: 0.5, deck: 2.36, wheels: { z: [2.0, -2.64], x: 1.72, r: 1.137, w: 0.85 }, tracks: { x: 1.65, h: 1.41, w: 1.1, z: 2.695, zc: -0.245 }, cab: { z0: 0.9, z1: 2.8, hw: 1.55, y1: 5.66, riser: 3.16 }, bed: { z0: -3.71, z1: -1.26, wall: 0.9 },
    crane: {}, hose: { x: -2.1, y: 2.5, z: 0.1 }, rail: true },
];
// Derived placements (no two parts may share a face or sit inside each other): the wheels / tracks stand clear OUTSIDE the body (bw = half width of the bed floor), the side hose's
// socket sits on the bed's left wall a little above the deck. The running gear is in proportion to the body again: the tyres' radius is half the deck height (less the mudguards),
// the mudguards are arches of angled segments (+-50 degrees, `ext` metres each way along z) hugging the tyre tops and meeting the body's underside at the deck, and the tracks are as tall as the
// body allows (their flange just under the tanks). The water tanks sit between the arches ({z0, z1}), so they show from the side.
/** Look `i` as it is built for bed step `step` 0..3: `grow` metres longer than step 0 (the bed's rear end, the rear axle / the tracks' rear end, the rear deck with the chest and the reel move back by it). */
function deriveLook(i, step) {
  const o = structuredClone(BASE[i]), cfg = MACHINE.looks[i], grow = (cfg.bedGrow ? cfg.bedGrow[step] : 0) * (o.bed.z1 - o.bed.z0);
  o.step = step; o.grow = grow;
  o.bed.z0 -= grow; o.wheels.z[1] -= grow; o.tracks.z += grow / 2; o.tracks.zc -= grow / 2; // (the tracks' rear end follows, the front end stays)
  o.hr = -o.bed.z0 - 0.11; // the chassis frame's and the rear bumper's distance behind the middle (designer change 2026-12-18: no rear deck any more; the bumper's back face sits 4 cm behind the bed's rear wall, the reel, the chest shelf and the water tank hang on it)
  o.cab.z0 = cfg.cabRear; // (the cab's rear wall: game/machine.js entryKind reads it too)
  o.crane.py = cfg.cranePy; o.crane.s = cfg.craneS;
  o.crane.x = cfg.post.x; o.crane.z = cfg.post.z; o.spot = cfg.spot; // (the crane post and the ground spot below the seat live in config: game/machine.js reads them too)
  const bw = o.hw - 0.05, wh = o.wheels;
  wh.r = (o.deck - 0.04 * o.k) / 2; o.tracks.h = (o.deck - 0.43 * o.k) / 1.04; // tyre top + a 4 cm gap + a 5 cm arch = the deck + 0.05 k, the tracks' flange top 0.34 k under the deck
  wh.gap = 0.04 * o.k; wh.th = 0.05 * o.k; wh.step = 20 * Math.PI / 180; wh.segs = 2; // the arch: 2 * segs + 1 plates, each turned by `step` from the one before
  wh.ext = (wh.r + wh.gap + wh.th) / Math.cos(wh.step / 2) * Math.sin((wh.segs + 0.5) * wh.step) + 0.02 * o.k; // how far the arch reaches from the wheel's centre along z
  o.wheels.x = bw + 0.08 * o.k + o.wheels.w / 2; o.tracks.x = bw + 0.04 * o.k + o.tracks.w / 2;
  o.hose.x = bw + 0.39 * o.k; o.hose.y = o.deck + 0.3 * o.k; o.hose.z = o.bed.z0 + 0.62 * (o.bed.z1 - o.bed.z0); // the side hose's socket on the bed's LEFT wall (designer change 2026-12-17: the crane seat and its ledge are on the right, so the hose no longer hangs in the operator's view), behind the middle
  // designer change 2026-12-17: the crane column stands directly behind the cab, in front of the bed (like a truck loader crane), on a pedestal deck between the cab and the bed; the operator's seat sits on that deck BEHIND the column
  // (the column at the operator's back), at the bed's front end, facing back over the bed with nothing but the bed and the sky in the way, and a ledge with a ladder on the machine's right side leads up to it. The rear deck behind the bed carries the treasure chest and the hose reel.
  const k = o.k, s = o.crane.s, pTop = o.deck + 0.04 * k, cTop = pTop + 0.45 * k;
  o.ped = { z0: o.bed.z1 - 0.05 * k, z1: o.cab.z0 + 0.12 * k, hw: bw - 0.02 * k, yb: o.deck, yt: pTop }; // the pedestal deck: its rear end tucked 5 cm into the bed's front wall (0.1 k thick), its front into the cab's lower body
  const zs = o.crane.z - cfg.eyeBack; // the seat sits eyeBack behind the column, a little to its right (-x: the boom's path along the middle line passes beside the head; the column is then well behind the sideways views)
  o.seat = { px: o.crane.x + cfg.eyeSide, zs, yt: pTop, cTop, eyeY: cTop + 0.75 * k, u: Math.sqrt(k) };
  o.ledge = { x0: -(bw - 0.1 * k), x1: -(bw + 0.17 * k + o.tracks.w), z0: Math.max(zs - 0.33 * k, wh.z[1]), z1: Math.min(zs + 0.3 * k, wh.z[0] - wh.ext - 0.05 * k), yb: o.deck + 0.035 * k, yt: o.deck + 0.085 * k }; o.ladder = { xT: o.ledge.x1 + 0.05 * k, xF: o.ledge.x1 - 0.3 * k, rw: 0.045 * k }; // (designer change 2026-12-18: the ledge reaches out past the tracks' / wheels' outer edge, the ladder hangs outside them) the ledge outside the body between the wheel arches; the ladder hangs from its outer edge
  // designer change 2026-12-18: no rear deck. Everything hangs on the truck's tail: the hose reel on two brackets bolted to the bed's rear wall (axle across the truck), the treasure chest on a small shelf bolted to the same wall,
  // the water tank (a horizontal cylinder across the tail, behind the rear bumper, under the reel and the shelf; bigger with each water step 1..3).
  const bz0 = o.bed.z0, bumperBack = bz0 - 0.04; // (the bumper's back face)
  o.shelf = { yb: o.deck + 0.02 * k, yt: o.deck + 0.07 * k }; // the chest's shelf: a plate bolted on the bed's rear wall (a rim of 5 cm hangs over the wall's top, the lid and the reel stay under it)
  o.chest = { x: -0.25 * k, d: 0.44 * k, w: 0.7 * k, h: 0.3 * k, yt: o.shelf.yt }; o.chest.z = bz0 - 0.05 - 0.05 * k - o.chest.d / 2; o.chest.top = o.shelf.yt + 0.42 * k; // the treasure chest on the shelf's right / middle (its front face 5 cm + 0.05 k behind the wall: the lid hinges on the rear edge now and opens backwards)
  o.shelf.z1 = bz0 + 0.03; o.shelf.z0 = o.chest.z - o.chest.d / 2 - 0.04 * k; // (the shelf's front end is sunk 3 cm into the bed's rear wall)
  o.reel = { x: 0.5 * k, z: bz0 - 0.22 * k, yc: o.deck + 0.25 * k }; // the hose reel's axle (along x) hung on the rear wall, left of the chest
  o.vac = { x: -(bw + 0.22 * k), z: bz0 + 0.36 * (o.bed.z1 - bz0), yc: o.deck + 0.36 * k }; // the sand vacuum's reel (designer change 2026-12-18): on two pads bolted on the bed's RIGHT wall behind the middle (axle along z), clear of the ledge and the ladder (those are at the front)
  const wsteps = [0, 0.17, 0.23, 0.29], wfr = [0, 0.55, 0.78, 1], hlMax = bw - 0.2 * k;
  o.wtank = { cy: o.deck - 0.36 * k, R: wsteps.map((r) => r * k), hl: wfr.map((f) => f * hlMax), z: wsteps.map((r) => bumperBack - 0.06 * k - r * k), bumperBack }; // the water tank at water step 0..3 (step 0: none): radius, half length (x), middle z; its front stays 6 cm behind the bumper
  o.rear = { z0: Math.min(o.shelf.z0, o.wtank.z[3] - o.wtank.R[3]) - 0.02 * k, hw: bw - 0.1 * k, yt: pTop }; // the tail: the rearmost point of what hangs there (hangar fit, the jaws' body box)
  return o;
}
/** The three looks at the first bed step (the numbers the tests and the game's config are checked against) and every look at every bed step. */
export const LOOKS = BASE.map((_, i) => deriveLook(i, 0));
export const BED_STEPS = 4;
export const LOOKS_STEPS = BASE.map((_, i) => Array.from({ length: BED_STEPS }, (__, st) => (st ? deriveLook(i, st) : LOOKS[i])));

/** How many road wheels a crawler track of belt length `len` (m) and height `h` carries (designer change 2026-12-18: the tracks grow with the bed, one more road wheel once the track is long enough; the wheels sit evenly
 *  from the rear end to the front end). Three at the shortest, the spacing never over 1.5 h. Pure. */
export function roadWheelCount(len, h) { return Math.max(3, Math.ceil((len - h) / (1.5 * h)) + 1); }
/** How strongly the headlamps' light burns: 0 by day (nf = 0), the night factor at night, and 0 while the machine is under its tarp. Pure. */
export function lampLevel(nf, covered = false) { return covered ? 0 : clamp01(Number.isFinite(nf) ? nf : 0); }
/** The beacon's slow pulse 0..1 at time `t` seconds (a full pulse about every 3 s). Pure. */
export function beaconPulse(t) { return 0.5 + 0.5 * Math.sin(t * 2.1); }
export { HEADLAMP } from './headglow.js'; // (the lamps' light is faked with additive meshes, designer change 2026-12-24)
const _lampOn = new THREE.Color(), _beac = new THREE.Color(), _beacDay = new THREE.Color('#9a5a1c'), _beacDim = new THREE.Color('#7a3f0e'), _beacNight = new THREE.Color('#ffb04a');
export function createMachineView(scene, heightfield, tarpRig = null) {
  const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.62, metalness: 0.04 }); // (designer change 2026-12-18: painted metal with a little sheen, not flat card)
  const CHROME = new THREE.MeshStandardMaterial({ color: '#d5dadf', flatShading: true, roughness: 0.28, metalness: 0.55 }); // the exhaust stack, the mirror arms, the grab rails
  const GLASS = new THREE.MeshLambertMaterial({ color: '#9fd3e6', transparent: true, opacity: 0.35, flatShading: true });
  const LAMP = new THREE.MeshBasicMaterial({ color: '#cfc9a0', vertexColors: true, fog: false }); // (vertex coloured: white headlamp lenses, red tail lights) // the headlamps: an unlit (emissive-looking) colour that goes bright at night
  const BEACON = new THREE.MeshBasicMaterial({ color: '#9a5a1c', fog: false }); // the cab roof's orange beacon: unlit, glows and pulses at night
  const mirrorMats = [mirrorMaterial(K.mirror), mirrorMaterial(K.mirror)]; // (render/mirrors.js puts the live picture on them)
  const group = new THREE.Group(); group.visible = false; scene.add(group);
  const headGlow = createHeadGlow(group, heightfield); // the lamps' glow on the ground and their beams (off by day, off under the tarp; no real light)
  let nightNow = 0, beaconT = 0;
  function applyLamps() { // (cheap; every frame: the tarp may come off or go on)
    headGlow.setLevel(lampLevel(nightNow, tarp.shown()));
    BEACON.color.copy(_beacDay).lerp(_beac.copy(_beacDim).lerp(_beacNight, beaconPulse(beaconT)), nightNow); // (by day a dull orange; at night it swells and fades between a dim and a bright glow)
  }
  const heapGeo = new THREE.IcosahedronGeometry(1, 1), heapMat = new THREE.MeshLambertMaterial({ color: K.sand, flatShading: true });
  const radarScreen = createRadarScreen(); // one screen texture shared by the three cabs (only the look in view is ever drawn)
  const radarBody = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const radarRim = new THREE.MeshLambertMaterial({ color: '#1d2428', flatShading: true });
  const sandSwirl = createSwirl(scene, { kind: 'sand' }), oilSwirl = createSwirl(scene, { kind: 'oil' });
  const gaugeMat = new THREE.MeshLambertMaterial({ color: '#4aa8ff', flatShading: true }), gaugeGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); // the water tank's level gauge: a unit box standing on its bottom face, scaled to the fill

  const beam = (w, h, color) => new Batch().box(w, h, 1, color, 0, 0, 0.5).mesh(MAT).geometry; // a unit-long bar from z 0 to 1

  function build(o, i) {
    const root = new THREE.Group(); root.visible = false; group.add(root);
    const k = o.k, B = new Batch(), G = new Batch(), L = new Batch(), BC = new Batch(), CH = new Batch(), mirrors = [null, null]; // L: the headlamps, BC: the beacon, CH: the chrome parts
    const eye = MACHINE.looks[i].eye, c = o.cab, bd = o.bed, cr = o.crane, s = cr.s;
    // chassis frame and bumpers: the frame is narrower than the body (the running gear stands outside it), the bumpers meet its ends edge to edge
    const bw = o.hw - 0.05, tk = 0.1 * k, fl = 0.12 * k, chh = bw - 0.25 * k;
    B.box(2 * chh, o.fh, o.hl + o.hr - 0.1, K.dark, 0, o.deck - o.fh / 2, (o.hl - o.hr) / 2); // (the frame reaches back as far as the bed does)
    // the bumpers (designer change 2026-12-18): heavy steel beams with chamfered edges, the outer face bevelled, a yellow-and-black warning panel across the middle (black stripes slanting over a yellow plate)
    const bumper = (hh, zIn, zOut) => { const dz = Math.sign(zOut - zIn), bv = 0.04 * k, y = o.deck - 0.3 * k;
      B.add(loft([sec(zIn, 0, bw, y - hh, y + hh, 0.03 * k), sec(zOut - dz * bv, 0, bw, y - hh, y + hh, 0.03 * k), sec(zOut, 0, bw - bv, y - hh + bv, y + hh - bv, 0.02 * k)], 'z'), K.grey);
      const X = bw - 0.45 * k, sh = hh - bv - 0.015 * k, sw = 0.09 * k, zf = zOut + dz * 0.004 * k;
      B.box(2 * X, 2 * sh, 0.012 * k, K.stripe, 0, y, zf); // the yellow plate (sunk 2 mm into the face)
      for (let xa = -X + 0.02 * k; xa + sw + 2 * sh <= X - 0.02 * k; xa += 2 * sw) B.add(prism([[xa, y - sh + 0.01 * k], [xa + sw, y - sh + 0.01 * k], [xa + sw + 2 * sh - 0.02 * k, y + sh - 0.01 * k], [xa + 2 * sh - 0.02 * k, y + sh - 0.01 * k]], zf, zf + dz * 0.012 * k, 'z'), K.rubber); // the black stripes, 6 mm proud of the plate
    };
    bumper(0.14 * k, o.hl - 0.05, o.hl + 0.15); // front bumper
    bumper(0.125 * k, -o.hr + 0.05, -o.hr - 0.15); // rear bumper
    for (const sx of [-1, 1]) { B.box(0.16 * k, 0.12 * k, 0.05 * k, K.dark, sx * (bw - 0.2 * k), o.deck - 0.3 * k, -o.hr - 0.15 - 0.01 * k); L.box(0.12 * k, 0.08 * k, 0.02 * k, K.tail, sx * (bw - 0.2 * k), o.deck - 0.3 * k, -o.hr - 0.15 - 0.04 * k); } // the tail lights on the rear bumper's corners (housing sunk 1.5 cm into the face, the red lens proud of it; the lens glows with the headlamps)
    // a coil-over strut standing from y0 up to y1 at (x, z): seats top and bottom, a damper rod through the middle and a stack of tilted rings as the spring (low-poly coil)
    const coil = (b, x, y0, y1, z, R, tube, kk, color) => {
      const n = Math.max(2, Math.round((y1 - y0) / (0.085 * kk))), step = (y1 - y0) / n;
      b.cyl(R + tube * 1.4, R + tube * 1.4, 0.03 * kk, 8, K.grey, x, y0 + 0.01 * kk, z); b.cyl(R + tube * 1.4, R + tube * 1.4, 0.03 * kk, 8, K.grey, x, y1 - 0.01 * kk, z); // the seats (sunk into what they sit on)
      b.cyl(R * 0.3, R * 0.3, (y1 - y0) * 0.55, 6, K.dark, x, y0 + (y1 - y0) * 0.275, z); b.cyl(R * 0.19, R * 0.19, (y1 - y0) * 0.6, 6, K.steel, x, y1 - (y1 - y0) * 0.3, z); // the damper: a dark body below, a steel rod above
      for (let i = 0; i < n; i++) b.add(new THREE.TorusGeometry(R, tube, 4, 8), color, x, y0 + step * (i + 0.5), z, Math.PI / 2 + (i % 2 ? 0.2 : -0.2), 0, 0);
    };
    // running gear: both are built once, in their own group; setLook shows one. Wheels: four tyres + mudguards, tracks: two belts with sprocket wheels.
    const gears = [0, 1].map(() => ({ g: new THREE.Group(), spinners: [] })), GB = [new Batch(), new Batch()]; // 0 = wheels, 1 = tracks
    { const w = o.wheels, wb = new Batch(), sp = gears[0].spinners, r = w.r, ww = w.w; // one wheel, spun about x (designer change 2026-12-18: a real tyre, not a disc):
      // the tyre is a turned profile (rounded shoulders, an opening in the middle), a staggered chevron tread of rubber blocks round it, and set deep inside it the yellow rim with a raised dish, a dark hub and eight wheel nuts
      const ri = 0.64 * r;
      wb.add(revolve([[ri, -0.43 * ww], [0.86 * r, -0.5 * ww], [0.96 * r, -0.47 * ww], [r, -0.36 * ww], [r, 0.36 * ww], [0.96 * r, 0.47 * ww], [0.86 * r, 0.5 * ww], [ri, 0.43 * ww]], 20), K.tyre);
      const NT = 20, ap = r * Math.cos(Math.PI / NT); // (the tread's flat faces are the turned tyre's facets: each block sits on one, 2 % of r sunk into it)
      for (let j = 0; j < NT; j++) { const a = (j + 0.5) / NT * Math.PI * 2, side = j % 2 ? 1 : -1, rr = ap + 0.02 * r;
        wb.box(0.3 * ww, 0.08 * r, 0.173 * r, K.rubber, side * 0.19 * ww, Math.cos(a) * rr, Math.sin(a) * rr, a, side * 0.2, 0); }
      wb.cyl(ri + 0.03 * r, ri + 0.03 * r, 0.62 * ww, 16, K.paint2, 0, 0, 0, 0, 0, Math.PI / 2); // the rim (its edge 3 % of r into the tyre's inside, its faces 12 % of the width deep)
      wb.cyl(0.5 * r, 0.5 * r, 0.68 * ww, 16, K.paint, 0, 0, 0, 0, 0, Math.PI / 2); // the raised dish
      wb.cyl(0.24 * r, 0.24 * r, 0.8 * ww, 10, K.grey, 0, 0, 0, 0, 0, Math.PI / 2); // the hub (still 10 % of the width inside the tyre's face)
      for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4; for (const sx of [-1, 1]) wb.box(0.06 * ww, 0.06 * r, 0.06 * r, K.steel, sx * 0.35 * ww, Math.cos(a) * 0.37 * r, Math.sin(a) * 0.37 * r, a); } // the nuts, 2 % of the width sunk into the dish
      const geo = wb.mesh(MAT).geometry;
      for (const sx of [-1, 1]) for (const z of w.z) { const m = new THREE.Mesh(geo, MAT); m.position.set(sx * w.x, w.r, z); gears[0].g.add(m); sp.push({ m, r: w.r }); }
      // suspension, all on the inside: an axle beam through the hubs of each axle and, under the chassis frame (inboard of the tyres, hidden behind them from the side), a coil-over from the beam up into the frame
      const yF = o.deck - o.fh, ax = w.r, hx = w.w / 2; // yF: the chassis frame's underside; ax: the axle's height (the hubs' centres)
      const coilX = chh - 0.2 * k; // the main springs stand under the chassis frame, inside the frame's width and clear of the saddle tanks' inner edge
      const xin = Math.min(o.rear.hw, c.hw) - 0.04 * k, xout = o.wheels.x + hx + 0.05 * k, fw = xout - xin, fx = (xin + xout) / 2; // the arches: from inside the body's side (the rear deck, the cab, the bed floor all reach past xin) to a flare beyond the tyre
      const dc = w.r + w.gap + w.th / 2, fl2 = 2 * (w.r + w.gap + w.th) * Math.tan(w.step / 2) + 0.02 * k;
      for (const z of w.z) {
        GB[0].box(2 * (w.x + 0.3 * ww), 0.14 * k, 0.14 * k, K.dark, 0, ax, z); // an axle beam between the hubs (its ends inside the hubs)
        for (const sx of [-1, 1]) {
          coil(GB[0], sx * coilX, ax + 0.05 * k, yF + 0.03 * k, z, 0.1 * k, 0.026 * k, k, K.paint2); // the main coil-over from the axle up into the frame
          GB[0].box(0.26 * k, 0.06 * k, 0.26 * k, K.grey, sx * coilX, ax + 0.045 * k, z); // its seat on the axle
          // the mudguard: an arch of angled plates round the tyre's top (their inner faces tangent to a circle 4 cm outside the tyre), its crown sunk into the body's underside at the deck
          for (let j = -w.segs; j <= w.segs; j++) { const ph = j * w.step; GB[0].box(fw, w.th, fl2, K.paint, sx * fx, ax + dc * Math.cos(ph), z + dc * Math.sin(ph), ph, 0, 0); grime(GB[0], K.paint, dirty(K.paint, 0.5), ax + 0.6 * dc, ax + dc); }
          // the mud flap behind the tyre: a bracket plate from the arch's rear end back past the tread, a black rubber flap hanging from it to a hand's width over the ground
          const ze = z - (0.778 * r + 0.054 * k), zf = z - r - 0.08 * k, ye = ax + 0.653 * r + 0.04 * k, fwid = ww + 0.03 * k;
          GB[0].box(fwid, w.th, (ze + 0.03 * k) - (zf - 0.01 * k), K.dark, sx * w.x, ye, ((ze + 0.03 * k) + (zf - 0.01 * k)) / 2);
          GB[0].box(fwid - 0.02 * k, ye + w.th / 2 - 0.55 * r, 0.025 * k, K.rubber, sx * w.x, (ye + w.th / 2 + 0.55 * r) / 2 - 0.005 * k, zf);
        }
      }
    }
    { const t = o.tracks, wr = t.h * 0.42, coilX = chh - 0.2 * k, gb = new Batch(), sp = gears[1].spinners, T = GB[1], m = 0.02 * k; // a bolted sprocket wheel, spun about x, sits at each end and in the middle of a track
      gb.cyl(wr, wr, 0.14 * k, 8, K.grey, 0, 0, 0, 0, 0, Math.PI / 2);
      for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4; gb.box(0.18 * k, wr * 0.22, wr * 0.22, K.steel, 0, Math.cos(a) * wr * 0.72, Math.sin(a) * wr * 0.72, a); }
      for (let j = 0; j < 12; j++) { const a = (j + 0.5) * Math.PI / 6; gb.box(0.1 * k, wr * 0.16, wr * 0.14, K.grey, 0, Math.cos(a) * wr * 0.98, Math.sin(a) * wr * 0.98, a); } // sprocket teeth round the rim (their feet sunk into it)
      const geo = gb.mesh(MAT).geometry;
      for (const sx of [-1, 1]) {
        const x = sx * t.x, L = 2 * t.z, h = t.h, zc = t.zc; // (zc: the tracks' middle: they reach further back than forward)
        T.box(t.w, h * 0.96, L - h, K.tyre, x, h * 0.5, zc); // the belt: a slab with rounded (octagonal) ends, the ends a little wider than the slab
        for (const ez of [-1, 1]) T.cyl(h * 0.5, h * 0.5, t.w + 2 * m, 8, K.tyre, x, h * 0.5, zc + ez * (L - h) / 2, 0, 0, Math.PI / 2);
        for (let z = -(L - h) / 2 + 0.3 * h; z <= (L - h) / 2 - 0.3 * h + 1e-6; z += 0.5 * k) T.box(t.w + 4 * m, h * 0.06, 0.16 * k, K.dark, x, h * 1.01, zc + z); // cleats sitting on the flat top
        // designer change 2026-12-18: the shoes go all round: grousers under the belt (sunk in the ground) and on the four outer facets of each rounded end
        for (let z = -(L - h) / 2 + 0.15 * h; z <= (L - h) / 2 - 0.15 * h + 1e-6; z += 0.35 * k) T.box(t.w + 4 * m, h * 0.06, 0.12 * k, K.dark, x, h * 0.01, zc + z);
        for (const ez of [-1, 1]) for (const ph of [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5]) { const f = ph * Math.PI / 180; if (Math.cos(f) * ez < 0.1) continue;
          const rr = h * 0.5 * Math.cos(Math.PI / 8) + 0.02 * h; T.box(t.w + 4 * m, h * 0.06, Math.min(0.12 * k, 0.3 * h), K.dark, x, h * 0.5 + Math.sin(f) * rr, zc + ez * (L - h) / 2 + Math.cos(f) * rr, Math.PI / 2 - f, 0, 0); }
        const ci = bw, co = Math.abs(x) + t.w / 2 - 0.05; // track cover: from the body's side out over the belt, clear above the rounded ends
        T.box(co - ci, 0.08 * k, L - h * 0.5, K.paint2, sx * (ci + co) / 2, h * 1.04 + 0.05 * k, zc); // the track frame's flange
        const nw = roadWheelCount(L, h), zr = zc - t.z + h * 0.5, zf = zc + t.z - h * 0.5; // the road wheels: evenly spaced from the rear end to the front end, one more once the track is long enough
        for (let q = 0; q < nw; q++) { const z = lerp(zr, zf, q / (nw - 1)); const mm = new THREE.Mesh(geo, MAT); mm.position.set(x + sx * (t.w / 2 + 0.12 * k), h * 0.5, z); gears[1].g.add(mm); sp.push({ m: mm, r: wr }); }
      }
      // the suspension, on the inside: a cross beam through both belts at two points along them, and under the chassis frame (between the belts, hidden from the side) a coil-over from each beam up into the frame
      for (const ez of [-1, 1]) {
        const z = t.zc + ez * (t.z - t.h * 0.5) * 0.6, yb = t.h * 0.5;
        T.box(2 * t.x, 0.14 * k, 0.14 * k, K.dark, 0, yb, z);
        for (const sx of [-1, 1]) {
          coil(T, sx * coilX, yb + 0.05 * k, o.deck - o.fh + 0.03 * k, z, 0.1 * k, 0.026 * k, k, K.paint2);
          T.box(0.26 * k, 0.06 * k, 0.26 * k, K.grey, sx * coilX, yb + 0.045 * k, z);
        }
      }
    }
    gears.forEach((ge, j) => { ge.g.add(GB[j].mesh(MAT)); root.add(ge.g); });
    // the bed: floor, then side walls (full length) and end walls (between them) standing on it, and a rim frame on top
    const bz = (bd.z0 + bd.z1) / 2, bl = bd.z1 - bd.z0, wh = bd.wall - fl, wy = o.deck + fl + wh / 2, ft = 0.07 * k, fy = o.deck + bd.wall + ft / 2;
    B.box(2 * bw, fl, bl, K.floor, 0, o.deck + fl / 2, bz);
    for (const sx of [-1, 1]) grime(B.box(tk, wh, bl, K.paint, sx * (bw - tk / 2), wy, bz), K.paint, dirty(K.paint, 0.4), o.deck + fl, o.deck + bd.wall);
    B.box(2 * (bw - tk), wh, tk, K.paint, 0, wy, bd.z0 + tk / 2);
    B.box(2 * (bw - tk), wh, tk, K.paint2, 0, wy, bd.z1 - tk / 2);
    // the rim: a frame of four strips on the wall tops (flush outside, a lip 5 cm inwards and past the ends; hollow, so the heap shows)
    for (const sx of [-1, 1]) B.box(tk + 0.05, ft, bl + 0.1, K.paint2, sx * (bw - (tk + 0.05) / 2), fy, bz);
    for (const ez of [bd.z0, bd.z1]) B.box(2 * (bw - tk - 0.05), ft, tk + 0.1, K.paint2, 0, fy, ez + (ez === bd.z0 ? 1 : -1) * tk / 2);
    // the bed's outside (designer change 2026-12-18): vertical stakes (4 cm proud, their tops 1 cm into the rim's underside) and a stiffening rib along each side wall (2 cm proud, the stakes stand over it),
    // kept clear of the hose socket (left), the vacuum reel and the ledge (right)
    { const skip = (sx, z, m) => (sx > 0 ? Math.abs(z - o.hose.z) < 0.22 * k + m : (Math.abs(z - o.vac.z) < 0.3 * k + m || (z > o.ledge.z0 - 0.06 * k - m && z < o.ledge.z1 + 0.06 * k + m)));
      const sy0 = o.deck + 0.03 * k, sy1 = fy - ft / 2 + 0.01 * k, ry = o.deck + 0.55 * bd.wall, n = Math.max(2, Math.round((bl - 0.24 * k) / (0.55 * k)));
      for (const sx of [-1, 1]) {
        for (let j = 0; j <= n; j++) { const z = lerp(bd.z0 + 0.12 * k, bd.z1 - 0.12 * k, j / n); if (!skip(sx, z, 0.03 * k)) grime(B.box(0.05 * k, sy1 - sy0, 0.06 * k, K.paint2, sx * (bw + 0.015 * k), (sy0 + sy1) / 2, z), K.paint2, dirty(K.paint2, 0.45), sy0, sy1); }
        let z0 = bd.z0 + 0.04 * k; const zEnd = bd.z1 - 0.04 * k, dz = 0.02 * k;
        for (let z = z0; z <= zEnd + 1e-9; z += dz) { const blocked = skip(sx, z, 0) || z + dz > zEnd; if (blocked) { if (z - z0 > 0.15 * k) B.box(0.03 * k, 0.06 * k, z - z0, K.paint2, sx * (bw + 0.005 * k), ry, (z0 + z) / 2); z0 = z + dz; } }
      }
    }
    // the saddle tank (left) and a tool box (right) under the deck between the wheel arches, tucked against the chassis frame (a clear overlap) and clear of both running gears' springs (designer change 2026-12-18)
    { const w = o.wheels, t = o.tracks, d = (t.z - t.h * 0.5) * 0.6, cg = 0.2 * k;
      const zA = Math.max(w.z[1] + w.r + 0.2 * k, t.zc - d + cg), zB = Math.min(w.z[0] - w.r - 0.2 * k, t.zc + d - cg);
      if (zB - zA > 0.4 * k) {
        const zc = (zA + zB) / 2, len = (zB - zA) * 0.9, R = 0.19 * k, tx = bw - R - 0.03 * k, ty = o.deck - R - 0.03 * k;
        B.cyl(R, R, len, 14, '#a7adb3', tx, ty, zc, Math.PI / 2, 0, 0); // the tank (aluminium)
        for (const e of [-0.3, 0.3]) B.cyl(R + 0.012 * k, R + 0.012 * k, 0.05 * k, 14, K.dark, tx, ty, zc + e * len, Math.PI / 2, 0, 0); // its straps
        B.cyl(0.05 * k, 0.05 * k, 0.06 * k, 8, K.dark, tx, ty + 0.45 * R, zc + len / 2 + 0.02 * k, Math.PI / 2, 0, 0); // the filler cap on its front end
        const bx0 = -(bw - 0.01 * k), bx1 = -(bw - 0.45 * k), by0 = o.deck - 0.42 * k, by1 = o.deck - 0.03 * k;
        B.add(loft([sec(by0, (bx0 + bx1) / 2, (bx1 - bx0) / 2 - 0.03 * k, zc - len / 2 + 0.03 * k, zc + len / 2 - 0.03 * k, 0.03 * k), sec(by0 + 0.03 * k, (bx0 + bx1) / 2, (bx1 - bx0) / 2, zc - len / 2, zc + len / 2, 0.03 * k), sec(by1, (bx0 + bx1) / 2, (bx1 - bx0) / 2, zc - len / 2, zc + len / 2, 0.03 * k)]), K.paint2); // the tool box
        B.box(0.02 * k, 0.018 * k, len - 0.08 * k, K.dark, bx0 - 0.004 * k, by1 - 0.1 * k, zc); // its lid's seam
        for (const e of [-0.25, 0.25]) B.box(0.03 * k, 0.07 * k, 0.07 * k, K.steel, bx0 - 0.01 * k, by1 - 0.15 * k, zc + e * len); // two latches
      }
    }
    // the cab (designer change 2026-12-18: a real cab, not a cube): raised on a riser (giant); a solid lower body up to the sill with chamfered corners and a bevelled foot, door seams, a handle and grab rails; four pillars that lean
    // (the windscreen rakes back by `rake` under the roof, the side windows lean in by `tap`), glass between them following their lean, a roof with chamfered edges whose front overhangs the windscreen as a sun visor,
    // two work lamps on it, mirrors on arms off the front pillars and an exhaust stack behind the cab
    const cy0 = c.riser || o.deck, sill = eye - 0.8 * Math.sqrt(k), cl = c.z1 - c.z0, cz = (c.z0 + c.z1) / 2, p = 0.11 * k, roofT = 0.14 * k;
    const roofTop = c.y1 + 0.03, roofBot = roofTop - roofT, rake = 0.16 * k, tap = 0.05 * k, ph = roofBot - sill, lean = (y) => (y - sill) / ph, bev = 0.05 * k, cc = 0.06 * k;
    if (c.riser) { B.add(loft([sec(o.deck, 0, c.hw - 0.1, c.z0 + 0.1, c.z1 - 0.1, 0.08 * k), sec(c.riser, 0, c.hw - 0.1, c.z0 + 0.1, c.z1 - 0.1, 0.08 * k)]), K.paint2); grime(B, K.paint2, dirty(K.paint2, 0.5), o.deck, c.riser); }
    { const y0 = sill - 0.02 * k, y1 = roofBot + 0.02 * k;
      for (const sx of [-1, 1]) for (const front of [false, true]) {
        const zA = front ? c.z1 - p : c.z0, xa = sx > 0 ? c.hw - p : -c.hw, at = (y) => sec(y, xa + p / 2 - sx * tap * lean(y), p / 2, zA - (front ? rake * lean(y) : 0), zA + p - (front ? rake * lean(y) : 0), 0.02 * k);
        B.add(loft([at(y0), at(y1)]), K.paint); // a pillar (2 cm into the lower body and the roof)
      }
      const gl = (y) => sec(y, 0, c.hw - 0.2 * p - tap * lean(y), c.z0 + 0.6 * p, c.z1 - 0.6 * p - rake * lean(y));
      G.add(loft([gl(y0), gl(y1)]), '#ffffff'); // the glass: its faces inside the pillars' thickness, from the sill to the roof
    }
    { const rw0 = c.hw - tap + 0.07 * k, rzB = c.z0 - 0.08 * k, rzF = c.z1 - rake + 0.2 * k, rc = 0.05 * k; // the roof: 7 cm over the pillars' tops at the sides, 8 cm behind the rear wall, a 20 cm visor in front, its top edges chamfered
      B.add(loft([sec(roofBot, 0, rw0, rzB, rzF, rc), sec(roofTop - 0.04 * k, 0, rw0, rzB, rzF - 0.05 * k, rc), sec(roofTop, 0, rw0 - 0.04 * k, rzB + 0.04 * k, rzF - 0.14 * k, rc)]), K.paint);
      for (const sx of [-1, 1]) { const lx = sx * (c.hw - 0.3 * k), lz = c.z1 - 0.16 * k; B.box(0.16 * k, 0.09 * k, 0.1 * k, K.dark, lx, roofTop + 0.035 * k, lz); L.box(0.12 * k, 0.06 * k, 0.02 * k, '#ffffff', lx, roofTop + 0.035 * k, lz + 0.055 * k); } // the work lamps (1 cm into the roof; lenses 5 mm proud)
    }
    // front: the lower body is solid behind the dashboard; in front of it (under the dashboard, the driver's view of the ground) it is a low solid base, two side walls and a GLASS panel (designer change 2026-12-18)
    const sk = Math.sqrt(k), ex = 0, ez = cz - 0.1; // (the eye: cabWorld)
    const dFront = c.z1 - 0.85 * p, dDepth = 0.4 * sk, dBack = dFront - dDepth, dH = 0.24 * sk, dTop = sill + dH, dHW = c.hw - 0.5 * p;
    const zg0 = Math.max(c.z0 + 0.25 * k, dBack - 0.2 * sk), yg0 = cy0 + 0.4 * (sill - cy0), hb = yg0 - cy0; // the glass floor's rear edge / the base strip's top
    B.add(loft([sec(cy0, 0, c.hw - bev, c.z0 + bev, zg0, cc), sec(cy0 + bev, 0, c.hw, c.z0, zg0, cc), sec(sill, 0, c.hw, c.z0, zg0, cc)]), K.paint); grime(B, K.paint, dirty(K.paint, 0.4), cy0, cy0 + 0.7 * (sill - cy0)); // the solid lower body behind the glass
    B.add(loft([sec(cy0, 0, c.hw - bev, zg0, c.z1 - bev, cc), sec(cy0 + bev, 0, c.hw, zg0, c.z1, cc), sec(yg0, 0, c.hw, zg0, c.z1, cc)]), K.paint); grime(B, K.paint, dirty(K.paint, 0.4), cy0, cy0 + 0.7 * (sill - cy0)); // the base strip under the glass (and the grille's wall)
    for (const sx of [-1, 1]) { B.add(loft([sec(yg0 - 0.02 * k, sx * (c.hw - p / 2), p / 2 + 0.004 * k, zg0 - 0.06 * k, c.z1 - 0.02 * k, 0.03 * k), sec(sill, sx * (c.hw - p / 2), p / 2 + 0.004 * k, zg0 - 0.06 * k, c.z1 - 0.02 * k, 0.03 * k)]), K.paint); grime(B, K.paint, dirty(K.paint, 0.4), cy0, cy0 + 0.7 * (sill - cy0)); } // the side walls of the glass part (sunk 2 cm into the base strip and 6 cm into the lower body, 4 mm proud of their sides)
    G.box(2 * (c.hw - 0.8 * p), sill - yg0 + 0.05 * k, c.z1 - 0.7 * p - zg0 + 0.06 * sk, '#ffffff', 0, (sill + 0.01 * k + yg0 - 0.04 * k) / 2, (zg0 - 0.06 * sk + c.z1 - 0.7 * p) / 2); // the glass panel: between the side walls, from inside the base strip up to the windscreen (rear edge sunk into the solid body)
    B.box(2 * c.hw - 0.3, 0.8 * hb, 0.1, K.dark, 0, cy0 + hb / 2, c.z1 + 0.04); // grille on the base strip (its back 1 cm into the cab's front) ...
    { const gh = 0.8 * hb, g0 = cy0 + hb / 2 - gh / 2; for (let j = 0; j < 4; j++) B.box(2 * c.hw - 0.38, gh / 9, 0.03 * k, K.grey, 0, g0 + gh * (2 * j + 1.5) / 9, c.z1 + 0.09 + 0.005 * k); } // ... with four slats across it (1 cm into its face)
    for (const sx of [-1, 1]) { // the door seams and handle, a grab rail by the rear edge, the mirror on its arm
      const xs = sx * (c.hw + 0.004 * k), dz0 = c.z0 + 0.2 * k, dz1 = c.z1 - 0.25 * k, dy0 = cy0 + bev + 0.06 * k, dy1 = sill - 0.03 * k;
      if (dz1 - dz0 > 0.3 * k) {
        for (const zz of [dz0, dz1]) B.box(0.02 * k, dy1 - dy0, 0.018 * k, K.dark, xs, (dy0 + dy1) / 2, zz);
        B.box(0.022 * k, 0.018 * k, dz1 - dz0, K.dark, sx * (c.hw + 0.005 * k), dy0, (dz0 + dz1) / 2);
        B.box(0.03 * k, 0.04 * k, 0.14 * k, K.steel, sx * (c.hw + 0.01 * k), sill - 0.2 * k, dz1 - 0.14 * k);
      }
      const gz = c.z0 + 0.09 * k, gy0 = cy0 + 0.25 * (sill - cy0), gy1 = sill - 0.06 * k;
      for (const yy of [gy0, gy1]) CH.box(0.07 * k, 0.03 * k, 0.03 * k, '#ffffff', sx * (c.hw + 0.025 * k), yy, gz); // the rail's standoffs (1 cm into the side)
      CH.cyl(0.018 * k, 0.018 * k, gy1 - gy0 + 0.04 * k, 6, '#ffffff', sx * (c.hw + 0.055 * k), (gy0 + gy1) / 2, gz);
      // the mirror (designer change 2026-12-26: moved forward so the driver sees it, and bigger): a strut forward from the front pillar, under the head, a stub up into it; the head has a raised rim round its glass
      const f = 0.55, my = sill + f * ph, mz = c.z1 - p / 2 - rake * f, hz = Math.min(c.z1 + 0.24 * k, o.hl + 0.14), mx = sx * (c.hw - 0.02 * k), ax = sx * (c.hw - 0.01 * k), ay = my - 0.18 * k;
      CH.box(0.035 * k, 0.035 * k, hz + 0.02 * k - mz, '#ffffff', ax, ay, (mz + hz + 0.02 * k) / 2); // the strut (from inside the pillar)
      CH.box(0.03 * k, 0.08 * k, 0.03 * k, '#ffffff', ax, ay + 0.045 * k, hz + 0.005 * k); // the stub up into the head
      B.box(0.2 * k, 0.3 * k, 0.05 * k, K.dark, mx, my, hz); // the mirror's head ...
      for (const e of [-1, 1]) { B.box(0.218 * k, 0.02 * k, 0.022 * k, K.dark, mx, my + e * 0.146 * k, hz - 0.03 * k); B.box(0.024 * k, 0.272 * k, 0.02 * k, K.dark, mx + e * 0.093 * k, my, hz - 0.03 * k); } // ... the rim ...
      const geo = new THREE.PlaneGeometry(0.18 * k, 0.276 * k), uv = geo.attributes.uv;
      for (let j = 0; j < uv.count; j++) uv.setX(j, 1 - uv.getX(j)); // (a mirror image: what is on your left shows on the left)
      const glass = new THREE.Mesh(geo, mirrorMats[sx < 0 ? 0 : 1]); glass.rotation.y = Math.PI; glass.position.set(mx, my, hz - 0.029 * k); root.add(glass); mirrors[sx < 0 ? 0 : 1] = glass; // ... and its glass, facing back, 4 mm proud of the head and inside the rim
    }
    { // the exhaust stack behind the cab's left rear corner, on the pedestal deck: a chrome pipe, a dark heat shield, a tilted rain cap, two brackets to the cab (it stays under the boom's lowest reach)
      const exX = o.rail ? c.hw - 0.1 - 0.065 * k : c.hw - p / 2, exZ = c.z0 - 0.17 * k, y0 = o.ped.yt - 0.02 * k, y1 = Math.min(roofTop + 0.03 * k, cr.py - 0.16 * s - 0.08 * k), er = 0.05 * k;
      CH.cyl(er, er, y1 - y0, 10, '#ffffff', exX, (y0 + y1) / 2, exZ);
      B.cyl(0.085 * k, 0.085 * k, 0.5 * k, 10, K.dark, exX, o.ped.yt + 0.45 * k, exZ);
      B.cyl(er * 1.3, er * 1.3, 0.02 * k, 10, K.dark, exX, y1 + 0.005 * k, exZ - 0.01 * k, 0.5, 0, 0);
      for (const yy of [sill - 0.25 * k, Math.min(roofBot - 0.25 * k, y1 - 0.15 * k)]) B.box(0.04 * k, 0.04 * k, (c.z0 + 0.03 * k) - exZ, K.dark, exX, yy, (c.z0 + 0.03 * k + exZ) / 2);
    }
    { // the radiator apron under the cab's front, between the front wheel arches: a dark panel from the bumper (3 cm into it) up into the cab's base, with vertical slats
      const xin = Math.min(o.rear.hw, c.hw) - 0.04 * k, ahw = xin - 0.03 * k, az0 = Math.max(c.z1 - 0.25 * k, o.wheels.z[0] + 0.16 * k), az1 = o.hl - 0.02, ay0 = o.deck - 0.22 * k, ay1 = o.deck + 0.02 * k;
      if (az1 - az0 > 0.06 * k) {
        B.box(2 * ahw, ay1 - ay0, az1 - az0, K.dark, 0, (ay0 + ay1) / 2, (az0 + az1) / 2);
        for (let x = -ahw + 0.08 * k; x <= ahw - 0.08 * k + 1e-9; x += 0.1 * k) B.box(0.03 * k, 0.16 * k, 0.03 * k, K.grey, x, o.deck - 0.09 * k, az1 + 0.005 * k);
      }
    }
    // the headlamps sit on the front bumper (a solid part), lenses centred on the housings' front faces (2 cm proud, their sides inside the housing)
    for (const sx of [-1, 1]) B.box(0.22 * k, 0.16 * k, 0.06 * k, K.light, sx * (bw - 0.3 * k), o.deck - 0.3 * k, o.hl + 0.15 + 0.02 * k);
    for (const sx of [-1, 1]) L.box(0.15 * k, 0.1 * k, 0.04 * k, '#ffffff', sx * (bw - 0.3 * k), o.deck - 0.3 * k, o.hl + 0.15 + 0.05 * k);
    // the beacon on the cab roof (designer change 2026-12-18): a dark foot and an orange dome that glows (unlit) and slowly pulses at night (setNight / update)
    B.box(0.24 * k, 0.05 * k, 0.24 * k, K.dark, 0, roofTop + 0.015 * k, cz);
    BC.cyl(0.075 * k, 0.1 * k, 0.12 * k, 8, '#ffffff', 0, roofTop + 0.075 * k, cz);
    // a railing round the deck beside the cab and bed of the giant look, on a walkway plate along each side of the riser
    if (o.rail) {
      const rh = 1.0, yb = o.deck, xr = o.hw - 0.12, zs = c.z0 - 0.25, ze = o.hl, rx0 = c.hw - 0.1, pw = 0.11; // posts are wider than the bars so the bars visibly pass through them
      for (const sx of [-1, 1]) {
        B.box(0.07, 0.07, ze - zs, K.light, sx * xr, yb + rh, (zs + ze) / 2).box(0.07, 0.07, ze - zs, K.light, sx * xr, yb + rh * 0.55, (zs + ze) / 2);
        for (let z = zs; z < ze - 0.3; z += 0.9) B.box(pw, rh - 0.05, pw, K.light, sx * xr, yb + 0.05 + (rh - 0.05) / 2, z);
        B.box(pw, rh - 0.05, pw, K.light, sx * xr, yb + 0.05 + (rh - 0.05) / 2, ze);
        B.box(xr + pw / 2 - rx0, 0.16, ze - zs + pw, K.steel, sx * (rx0 + xr + pw / 2) / 2, yb + 0.05, (zs + ze) / 2); // walkway plate (from the riser's side out under the posts; its top is 6 cm k above the deck, over the mudguards' crowns)
      }
      B.box(2 * (xr - 0.035), 0.07, 0.07, K.light, 0, yb + rh, ze);
    }
    // the pedestal deck between the cab and the bed (carries the column and, to its right, the crane seat), the crane seat with its backrest to the cab (the operator faces back over the bed), the ledge outside the body with a ladder down to the ground
    { const t = o.seat, pd = o.ped, ld = o.ledge, pc = (pd.z0 + pd.z1) / 2;
      B.box(2 * pd.hw, pd.yt - pd.yb, pd.z1 - pd.z0, K.paint2, 0, (pd.yt + pd.yb) / 2, pc); // the pedestal deck (its top is 4 cm above the deck level; a 2 cm step in from the bed floor's sides)
      const su = t.u, pb = t.yt - 0.03 * k, pt = t.cTop - 0.1 * su + 0.03 * su; // (the seat itself is human-sized: su = sqrt k)
      B.cyl(0.07 * su, 0.07 * su, pt - pb, 8, K.grey, t.px, (pt + pb) / 2, t.zs); // the seat's post
      B.box(0.5 * su, 0.1 * su, 0.46 * su, K.dark, t.px, t.cTop - 0.05 * su, t.zs); // cushion
      B.box(0.46 * su, 0.6 * su, 0.08 * su, K.red, t.px, t.cTop - 0.05 * su + 0.3 * su, t.zs + 0.17 * su); // backrest (on the column's side of the cushion, sunk into its edge: the operator faces backwards, the column at their back)
      // the ledge: a steel plate hanging out of the pedestal's side over the right water tank (a 5 mm gap above it), a low edge strip along its front and back, and a ladder from its outer edge down to the ground
      const lz = (ld.z0 + ld.z1) / 2, lw = ld.z1 - ld.z0, lx = (ld.x0 + ld.x1) / 2, lL = ld.x0 - ld.x1;
      B.box(lL, ld.yt - ld.yb, lw, K.steel, lx, (ld.yt + ld.yb) / 2, lz);
      for (const ez of [ld.z0, ld.z1]) B.box(lL - 0.06 * k, 0.05 * k, 0.03 * k, K.light, lx - 0.01 * k, ld.yt + 0.015 * k, ez + (ez === ld.z0 ? 0.0 : -0.0)); // edge strips (raised 5 cm on the plate's top, flush at the ends)
      const xT = o.ladder.xT, xF = o.ladder.xF, yT = ld.yt - 0.01 * k, dx = xT - xF, LL = Math.hypot(dx, yT), tilt = -Math.asin(dx / LL), rw = 0.045 * k;
      for (const dz of [-0.17 * k, 0.17 * k]) B.box(rw, LL, rw, K.dark, (xT + xF) / 2, yT / 2, lz + dz, 0, 0, tilt); // the two rails, leaning out towards the ground
      for (let j = 1; j <= 4; j++) { const u = j / 5, rx = lerp(xF, xT, u), ry = yT * u; B.box(rw * 0.8, rw * 0.8, 0.34 * k + 2 * rw, K.steel, rx, ry, lz); } // the rungs, through the rails
    }
    // crane column (stands on the pedestal deck behind the cab, behind the operator's seat; its foot is sunk into the deck, its top into the turret) and the hose socket (on the bed's left wall, above the wheel arches) with its bracket
    const colY0 = o.ped.yt - 0.04 * k, colY1 = cr.py - 0.2 * s + 0.05 * s, colH = colY1 - colY0;
    B.cyl(0.2 * s, 0.22 * s, colH, 8, K.red2, cr.x, colY0 + colH / 2, cr.z);
    const ho = o.hose;
    B.cyl(0.12 * k, 0.12 * k, 0.3 * k, 8, K.grey, bw + 0.15 * k, ho.y, ho.z, 0, 0, Math.PI / 2);
    B.box(0.12 * k, 0.1 * k, 0.3 * k, K.grey, bw + 0.06 * k, ho.y - 0.12 * k - 0.05 * k, ho.z); // hose bracket under the socket
    // the dashboard (designer change 2026-12-17): a low panel across the cab's front under the windscreen (its ends sunk into the front pillars, its foot into the cab's lower body) with a slight lip along the driver's edge, a steering wheel on a column
    // in front of the driver (the eye sits on the middle line), two small round gauges on the left (fuel and water: their needles follow the tanks, setGauges) and, on the driver's right, the treasure radar's screen set into it, turned and tilted to face the
    // eye. Nothing else stands in the radar's place. Sizes follow the cab's human scale (sk = sqrt of the look's scale, as the eye height does); every part overlaps what it sits on by a visible margin (no shared faces).
    B.box(2 * (dHW - 0.04 * sk), 0.07 * sk, dDepth, K.dark, 0, dTop - 0.035 * sk, dFront - dDepth / 2); // the dashboard: now a slim shelf (the panel under it is glass) ...
    for (const sx of [-1, 1]) B.box(0.08 * sk, dH + 0.02 * k - 0.02 * sk, dDepth - 0.04 * sk, K.dark, sx * (dHW - 0.04 * sk), (sill - 0.02 * k + dTop - 0.02 * sk) / 2, dFront - dDepth / 2); // ... held by two cheeks standing on the side walls (sunk 2 cm into them, their tops 2 cm under the shelf's)
    B.box(2 * dHW - 0.1 * sk, 0.05 * sk, 0.07 * sk, K.grey, 0, dTop + 0.01 * sk, dBack + 0.015 * sk); // the lip: a raised, rounded-off strip along the driver's edge, 2 cm proud of the panel's back face
    const needles = [];
    { // the steering wheel: a ring with three spokes and a hub on a column that leans down and forward into the panel; the wheel faces the eye
      const hy = dTop + 0.16 * sk, hz = dBack + 0.22 * sk, t = Math.atan2(eye - hy, hz - ez), r = 0.16 * sk, W = new Batch();
      W.add(new THREE.TorusGeometry(r, 0.022 * sk, 6, 20), '#1d2124', 0, 0, 0);
      W.cyl(0.045 * sk, 0.045 * sk, 0.06 * sk, 10, K.grey, 0, 0, 0, Math.PI / 2, 0, 0);
      for (let j = 0; j < 3; j++) { const a = Math.PI / 2 + j * Math.PI * 2 / 3; W.box(r, 0.026 * sk, 0.02 * sk, K.grey, Math.cos(a) * r / 2, Math.sin(a) * r / 2, 0, 0, 0, a); } // (the spokes end inside the ring)
      const Lc = 0.26 * sk; W.cyl(0.03 * sk, 0.03 * sk, Lc, 8, K.dark, 0, 0, -Lc / 2, Math.PI / 2, 0, 0); // the column, along the wheel's axis away from the driver
      const wg = new THREE.Group(); wg.position.set(0, hy, hz); wg.rotation.x = t - Math.PI; wg.add(W.mesh(MAT)); root.add(wg); // (local +z points at the eye)
    }
    for (const [gx, col, tint] of [[0.3 * sk, K.red, K.paint2], [0.52 * sk, '#2a6fd6', '#4aa8ff']]) { // the gauges: a short drum on the panel's top, a cream face with ticks, a needle that sweeps from empty (left) to full (right)
      const gz = dBack + 0.19 * sk, dx = ex - gx, dz = ez - gz, up = Math.max(0.2, Math.min(1.25, Math.atan2(eye - dTop, Math.hypot(dx, dz)))), g = sk;
      const gg = new THREE.Group(); gg.position.set(gx, dTop, gz); gg.rotation.y = Math.atan2(dx, dz); root.add(gg);
      const gt = new THREE.Group(); gt.rotation.x = -up; gg.add(gt);
      const GB = new Batch();
      GB.cyl(0.085 * g, 0.085 * g, 0.05 * g, 14, K.dark, 0, 0, 0, Math.PI / 2, 0, 0); // the drum (half of it sunk into the panel)
      GB.add(new THREE.TorusGeometry(0.078 * g, 0.012 * g, 5, 20), tint, 0, 0, 0.022 * g); // the coloured rim
      GB.add(new THREE.CircleGeometry(0.07 * g, 20), '#efe8d0', 0, 0, 0.029 * g); // the face (4 mm over the drum's front)
      for (let j = 0; j < 5; j++) { const a = -1.1 + j * 0.55; GB.box(0.01 * g, 0.022 * g, 0.004 * g, K.dark, Math.sin(a) * 0.052 * g, Math.cos(a) * 0.052 * g, 0.031 * g, 0, 0, -a); }
      gt.add(GB.mesh(MAT));
      const needle = new THREE.Group(); needle.position.z = 0.036 * g; gt.add(needle);
      needle.add(new Batch().box(0.012 * g, 0.06 * g, 0.006 * g, col, 0, 0.026 * g, 0).cyl(0.014 * g, 0.014 * g, 0.008 * g, 8, K.dark, 0, 0, 0, Math.PI / 2, 0, 0).mesh(MAT));
      needle.rotation.z = 1.1; needles.push(needle);
    }
    // the treasure radar's unit (hidden unless the radar is owned: setRadar): a square panel standing in the dashboard's top on the driver's right, its lower edge sunk into the panel, leaning back towards the eye (the screen's normal points at it),
    // a hood over the screen and a dark ring round it; nothing passes through it and it stays low (its top is a quarter of a metre under the eye's line), clear of the forward view.
    const radarG = new THREE.Group(); radarG.visible = false; root.add(radarG);
    { const rk = 0.72 * sk, rx = -0.46 * sk, rz = dFront - 0.12 * sk, dx = ex - rx, dz = ez - rz;
      const cg = new THREE.Group(); cg.position.set(rx, dTop, rz); cg.rotation.y = Math.atan2(dx, dz); radarG.add(cg);
      const tilt = new THREE.Group(); cg.add(tilt);
      const up = Math.atan2(eye - dTop, Math.hypot(dx, dz)); // how far above the horizontal the eye lies, seen from the unit
      tilt.rotation.x = -Math.min(1.0, Math.max(0.3, up));
      const pw = 0.5 * rk, ph = 0.5 * rk, pd = 0.14 * rk, sr = 0.185 * rk, sink = 0.05 * rk;
      const PB = new Batch();
      PB.box(pw, ph, pd, '#3b4a52', 0, ph / 2 - sink, 0); // the panel (lower edge sunk into the dashboard)
      PB.box(pw + 0.05 * rk, 0.045 * rk, pd + 0.09 * rk, K.paint2, 0, ph - sink + 0.002 * rk, 0.03 * rk); // hood: wider and deeper than the panel, over its top edge
      tilt.add(PB.mesh(radarBody));
      const cy = ph / 2 - sink - 0.01 * rk, bz = pd / 2;
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(sr + 0.01 * rk, 0.016 * rk, 6, 32), radarRim); // a dark ring, half sunk in the panel's face, round the screen's edge
      bezel.position.set(0, cy, bz); tilt.add(bezel);
      const scr = new THREE.Mesh(new THREE.CircleGeometry(sr, 40), radarScreen.material); scr.position.set(0, cy, bz + 0.012 * rk); tilt.add(scr);
    }
    // the water tank (the hangar's Water tank column; hidden unless owned; designer change 2026-12-18: at the back of the truck, bigger): a horizontal cylinder across the tail behind the rear bumper, on two saddle arms bolted to it, two dark straps
    // round it, a filler flange and cap on its left end cap and a level gauge on the right one (the gauge's blue fill is scaled by the water's share: setWater). One tank is built for each water step 1..3 (each a little bigger; setWater shows the owned one).
    // Over it, hung on the bed's rear wall, hangs the hose reel (shown with the tank): two bolted pads, two arms, an axle along x, two yellow flanges round a coil of dark hose turns, a crank and the hose's tail with its nozzle hanging down
    // (hidden while the hose is taken: setHoseOut). Nothing stands on a deck behind the bed any more.
    const reelG = new THREE.Group(); reelG.visible = false; root.add(reelG);
    const tankGs = [null], gaugeFills = [[]], tankFillHs = [0]; const reel = { x: 0, y: 0, z: 0 }, tailG = new THREE.Group(); reelG.add(tailG);
    { const wt = o.wtank, bk = wt.bumperBack, cy = wt.cy;
      for (let st = 1; st <= 3; st++) {
        const g = new THREE.Group(); g.visible = false; root.add(g); tankGs.push(g);
        const R = wt.R[st], hlh = wt.hl[st], zc = wt.z[st], TB = new Batch();
        TB.cyl(R, R, 2 * hlh, 14, '#7f95a6', 0, cy, zc, 0, 0, Math.PI / 2); // the tank
        for (const sx of [-1, 1]) {
          TB.cyl(R + 0.014 * k, R + 0.014 * k, 0.06 * k, 14, K.dark, sx * hlh * 0.62, cy, zc, 0, 0, Math.PI / 2); // the straps (a hair wider than the tank, well inside its ends)
          TB.box(0.08 * k, 0.08 * k, bk + 0.03 - zc, K.dark, sx * hlh * 0.3, cy, (bk + 0.03 + zc) / 2); // the saddle arms: from 3 cm inside the bumper back into the tank's middle
        }
        const slotH = 1.1 * R, slotY = cy - slotH / 2, fillH = slotH - 0.06 * k;
        TB.cyl(0.06 * k, 0.06 * k, 0.04 * k, 10, K.dark, hlh + 0.005 * k, cy, zc, 0, 0, Math.PI / 2); // the filler's flange on the left end cap ...
        TB.cyl(0.04 * k, 0.04 * k, 0.06 * k, 10, K.steel, hlh + 0.025 * k, cy, zc, 0, 0, Math.PI / 2); // ... and its cap, proud of it
        TB.box(0.04 * k, slotH, 0.07 * k, '#2f3a44', -(hlh + 0.01 * k), cy, zc); // the gauge's slot on the right end cap (a centimetre sunk into it)
        g.add(TB.mesh(MAT));
        const f = new THREE.Mesh(gaugeGeo, gaugeMat); f.position.set(-(hlh + 0.035 * k), slotY + 0.03 * k, zc); f.scale.set(0.03 * k, fillH, 0.04 * k); f.visible = false; g.add(f); gaugeFills.push([f]); tankFillHs.push(fillH);
      }
      const rl = o.reel, rx = rl.x, rz = rl.z, yc = rl.yc, R = 0.17 * k, RB = new Batch(), z0 = bd.z0, tz = (z0 - 0.01 * k + rz - 0.04 * k) / 2;
      for (const sx of [-1, 1]) {
        const ax = rx + sx * 0.17 * k;
        RB.box(0.09 * k, 0.2 * k, 0.05 * k, K.dark, ax, yc, z0); // the pad bolted on the bed's rear wall (half of it sunk into the wall)
        RB.box(0.035 * k, 0.1 * k, (z0 - 0.01 * k) - (rz - 0.04 * k), K.dark, ax, yc, tz); // the arm out to the axle (sunk into the pad, past the axle)
      }
      RB.cyl(0.03 * k, 0.03 * k, 0.44 * k, 8, K.steel, rx, yc, rz, 0, 0, Math.PI / 2); // the axle, its ends proud of the arms
      for (const sx of [-1, 1]) RB.cyl(R, R, 0.03 * k, 12, K.paint2, rx + sx * 0.1 * k, yc, rz, 0, 0, Math.PI / 2); // the flanges
      RB.cyl(0.115 * k, 0.115 * k, 0.17 * k, 12, '#1f2124', rx, yc, rz, 0, 0, Math.PI / 2); // the coil's core (its ends sunk into the flanges)
      for (const d of [-0.04, 0, 0.04]) RB.cyl(0.135 * k, 0.135 * k, 0.022 * k, 12, K.hose, rx + d * k, yc, rz, 0, 0, Math.PI / 2); // the turns of hose
      RB.box(0.03 * k, 0.14 * k, 0.03 * k, K.steel, rx + 0.215 * k, yc + 0.07 * k, rz); // the crank's arm, on the axle's outer end ...
      RB.cyl(0.025 * k, 0.025 * k, 0.07 * k, 6, K.red, rx + 0.235 * k, yc + 0.14 * k, rz, 0, 0, Math.PI / 2); // ... and its knob
      reelG.add(RB.mesh(MAT));
      const TT = new Batch(); // the tail leaves the coil's underside and hangs down to a steel nozzle
      TT.cyl(0.028 * k, 0.028 * k, 0.08 * k, 6, K.hose, rx, yc - 0.14 * k, rz);
      TT.cyl(0.035 * k, 0.035 * k, 0.08 * k, 8, K.steel, rx, yc - 0.21 * k, rz);
      tailG.add(TT.mesh(MAT));
      reel.x = rx; reel.y = yc - 0.12 * k; reel.z = rz; // where the hose leaves the coil when it is taken (model frame)
    }
    // the sand vacuum's reel (designer change 2026-12-18; always shown with the machine): on the bed's right wall, two bolted pads, two arms, an axle along z, two steel flanges round a coil of thick ribbed sand-coloured hose and a wide-mouthed nozzle on the hose's tail (hidden while the vacuum is taken: setVacuumOut)
    const vacG = new THREE.Group(), vacTailG = new THREE.Group(); root.add(vacG); vacG.add(vacTailG); const vac = { x: 0, y: 0, z: 0 };
    { const v = o.vac, ax = v.x, zr = v.z, yc = v.yc, VB = new Batch(), VH = '#c9a45a', VR = '#8a6a32';
      for (const sz of [-1, 1]) {
        VB.box(0.06 * k, 0.2 * k, 0.09 * k, K.dark, -(bw + 0.01 * k), yc, zr + sz * 0.17 * k); // the pad bolted on the wall (2 cm of it sunk into the wall)
        VB.box(0.23 * k, 0.06 * k, 0.035 * k, K.dark, -(bw + 0.145 * k), yc, zr + sz * 0.17 * k); // the arm out to the axle (starts inside the pad)
      }
      VB.cyl(0.03 * k, 0.03 * k, 0.44 * k, 8, K.steel, ax, yc, zr, Math.PI / 2, 0, 0); // the axle along z
      for (const sz of [-1, 1]) VB.cyl(0.19 * k, 0.19 * k, 0.03 * k, 12, K.steel, ax, yc, zr + sz * 0.1 * k, Math.PI / 2, 0, 0); // the flanges
      VB.cyl(0.12 * k, 0.12 * k, 0.17 * k, 12, '#1f2124', ax, yc, zr, Math.PI / 2, 0, 0); // the coil's core
      for (const d of [-0.05, 0, 0.05]) VB.cyl(0.15 * k, 0.15 * k, 0.03 * k, 12, VH, ax, yc, zr + d * k, Math.PI / 2, 0, 0); // the turns of thick hose ...
      for (const d of [-0.025, 0.025]) VB.cyl(0.155 * k, 0.155 * k, 0.012 * k, 12, VR, ax, yc, zr + d * k, Math.PI / 2, 0, 0); // ... with dark ribs between them
      vacG.add(VB.mesh(MAT));
      const VT = new Batch(); // the tail leaves the coil's underside: a short ribbed hose and a wide flared nozzle
      VT.cyl(0.04 * k, 0.04 * k, 0.07 * k, 8, VH, ax, yc - 0.14 * k, zr);
      VT.cyl(0.05 * k, 0.085 * k, 0.06 * k, 8, VR, ax, yc - 0.185 * k, zr); // (the nozzle's mouth flares; its lowest point stays above the mudguards' arch)
      vacTailG.add(VT.mesh(MAT));
      vac.x = ax; vac.y = yc - 0.12 * k; vac.z = zr; // where the vacuum hose leaves the coil (model frame)
    }
    // the treasure chest on its shelf at the back (designer change 2026-12-18; before, on the rear deck): a plate bolted on the bed's rear wall with two wall plates, the hollow wooden chest (floor, four walls) with steel corner posts and two straps, a padlock on its front face
    // (the wall side); the lid hinges on the REAR edge and swings up and back while its prompt is up. A gold-and-gem heap shows inside when it holds finds (hidden when empty).
    const chestLid = new THREE.Group(), chestFinds = new THREE.Group(); chestFinds.visible = false;
    { const ch = o.chest, sh = o.shelf, yt = ch.yt, w = ch.w, d = ch.d, h = ch.h, t = 0.035 * k, W1 = '#9b6a3a', W2 = '#80552c';
      B.box(w + 0.1 * k, sh.yt - sh.yb, sh.z1 - sh.z0, K.paint2, ch.x, (sh.yt + sh.yb) / 2, (sh.z0 + sh.z1) / 2); // the shelf
      for (const sx of [-0.25, 0.25]) B.box(0.06 * k, 0.22 * k, 0.05 * k, K.dark, ch.x + sx * k, o.deck + 0.12 * k, bd.z0); // the wall plates it hangs on (half sunk into the bed's rear wall)
      B.box(w, t + 0.01 * k, d, W2, ch.x, yt + (t - 0.01 * k) / 2, ch.z); // the floor (its foot sunk 1 cm into the shelf)
      for (const ez of [-1, 1]) B.box(w, h, t, W1, ch.x, yt + h / 2, ch.z + ez * (d / 2 - t / 2)); // the front and rear walls
      for (const sx of [-1, 1]) B.box(t, h, d - 2 * t, W1, ch.x + sx * (w / 2 - t / 2), yt + h / 2, ch.z); // the side walls
      for (const sx of [-1, 1]) for (const ez of [-1, 1]) B.box(0.05 * k, h + 0.012 * k, 0.05 * k, K.steel, ch.x + sx * (w / 2 - 0.0125 * k), yt + h / 2, ch.z + ez * (d / 2 - 0.0125 * k)); // the steel corners (proud of the walls on both faces)
      for (const sx of [-0.2, 0.2]) for (const ez of [-1, 1]) B.box(0.06 * k, h - 0.02 * k, 0.012 * k, K.dark, ch.x + sx * k, yt + h / 2, ch.z + ez * (d / 2 + 0.002 * k)); // the two straps on the front and rear faces
      for (const sx of [-0.08, 0.08]) B.box(0.05 * k, 0.1 * k, 0.02 * k, K.steel, ch.x + sx * k, yt + h - 0.04 * k, ch.z - d / 2 - 0.004 * k); // the hinge plates on the rear face under the lid's edge
      const hz = ch.z + d / 2 + 0.001 * k; // (the front face, towards the bed's wall)
      B.box(0.11 * k, 0.12 * k, 0.014 * k, K.steel, ch.x, yt + h - 0.07 * k, hz + 0.003 * k); // the hasp plate (sunk 3 mm into the wall)
      B.box(0.075 * k, 0.07 * k, 0.045 * k, '#d6a83a', ch.x, yt + h - 0.135 * k, hz + 0.025 * k); // the padlock's body ...
      B.add(new THREE.TorusGeometry(0.03 * k, 0.009 * k, 5, 10, Math.PI), K.steel, ch.x, yt + h - 0.1 * k, hz + 0.025 * k, 0, 0, 0); // ... and its shackle (a half ring on top)
      // the lid, built in its own group at the rear hinge (the chest's rear top edge): a box with a lower rim, two straps and the hasp's tongue over the front edge
      chestLid.position.set(ch.x, yt + h, ch.z - d / 2);
      const LB = new Batch(), lw = w + 0.03 * k, ld = d + 0.03 * k;
      LB.box(lw, 0.07 * k, ld, W1, 0, 0.025 * k, d / 2); // the lid slab (its bottom 1 cm under the walls' top)
      LB.box(lw - 0.12 * k, 0.04 * k, ld - 0.1 * k, W2, 0, 0.075 * k, d / 2); // the raised panel on top (sunk into the slab)
      for (const sx of [-0.2, 0.2]) LB.box(0.06 * k, 0.1 * k, ld + 0.012 * k, K.dark, sx * k, 0.03 * k, d / 2); // the straps over the lid (5 mm lower than the slab's underside, 2 cm over its top)
      LB.box(0.07 * k, 0.05 * k, 0.014 * k, K.steel, 0, -0.002 * k, d + 0.004 * k); // the hasp's tongue on the lid's front edge
      chestLid.add(LB.mesh(MAT)); root.add(chestLid);
      const FB = new Batch(), gi = (yt + h - 0.07 * k);
      FB.box(w - 2 * t - 0.02 * k, 0.05 * k, d - 2 * t - 0.02 * k, '#caa24a', ch.x, gi, ch.z); // a gold heap below the rim
      for (const [gx, gz, c] of [[-0.18, -0.05, '#e04a4a'], [0.12, 0.04, '#4aa8e0'], [0.0, -0.02, '#6adb8a'], [0.2, -0.08, '#e0c04a']]) FB.add(new THREE.OctahedronGeometry(0.045 * k, 0), c, ch.x + gx * k, gi + 0.05 * k, ch.z + gz * k);
      chestFinds.add(FB.mesh(MAT)); root.add(chestFinds);
    }
    root.add(B.mesh(MAT)); root.add(CH.mesh(CHROME)); const gm = G.mesh(GLASS); gm.renderOrder = 2; root.add(gm); root.add(L.mesh(LAMP)); root.add(BC.mesh(BEACON));

    // the sand heap on the bed
    const sand = bedSand(lookAtStep(MACHINE.looks[i], o.step)), heap = makeBedSand(sand, o.deck + fl * 0.5); heap.visible = false; root.add(heap); // (the body's bottom sits inside the floor slab, its sides a small margin inside the walls: nothing shows under or through the bed)

    // the crane: turret (yaws) -> boom (pitches, two telescoping bars) -> tip (hangs level) with a cable and two jaws
    const yaw = new THREE.Group(); yaw.position.set(cr.x, cr.py, cr.z); root.add(yaw);
    yaw.add(new Batch().box(0.55 * s, 0.4 * s, 0.6 * s, K.red, 0, 0, 0).cyl(0.2 * s, 0.2 * s, 0.67 * s, 8, K.red2, 0, 0, 0, 0, 0, Math.PI / 2)
      .box(0.14 * s, 0.16 * s, 0.14 * s, K.red2, 0, 0.26 * s, -0.12 * s).mesh(MAT)); // (designer change 2026-12-18: a lug on the turret's top carries the lift ram)
    // the lift ram (designer change 2026-12-18): a dark barrel from the turret's lug and a chrome rod to the outer bar's top face; pose() points it at the boom each frame (hidden with the pour pipe, which runs there)
    const ram = new THREE.Group(); ram.position.set(0, 0.31 * s, -0.12 * s); yaw.add(ram);
    const ramBarrel = new THREE.Mesh(new Batch().cyl(0.065 * s, 0.065 * s, 0.5 * s, 8, K.dark, 0, 0, 0.25 * s - 0.03 * s, Math.PI / 2, 0, 0).mesh(MAT).geometry, MAT);
    const ramRod = new THREE.Mesh(new Batch().cyl(0.035 * s, 0.035 * s, 1, 8, '#ffffff', 0, 0, 0.5, Math.PI / 2, 0, 0).mesh(CHROME).geometry, CHROME); ram.add(ramBarrel, ramRod);
    const boom = new THREE.Group(); yaw.add(boom);
    const outer = new THREE.Mesh(beam(0.32 * s, 0.32 * s, K.red), MAT), inner = new THREE.Mesh(beam(0.2 * s, 0.2 * s, K.paint), MAT); boom.add(outer, inner);
    const tip = new THREE.Group(); boom.add(tip); // hangs level at the boom's end
    const cable = new THREE.Mesh(new Batch().cyl(0.025 * s, 0.025 * s, 1, 5, K.dark, 0, -0.5, 0).mesh(MAT).geometry, MAT); tip.add(cable); // a unit-long cable, scaled to the drop
    const hook = new THREE.Group(); tip.add(hook); // block, jaws and load, hung at the cable's end (y = -the cable's length)
    hook.add(new Batch().box(0.34 * s, 0.1 * s, 0.22 * s, K.grey, 0, 0, 0).mesh(MAT));
    const jawGeo = new Batch().box(0.09 * s, 0.45 * s, 0.26 * s, K.steel, 0, -0.225 * s, 0).box(0.14 * s, 0.1 * s, 0.26 * s, K.grey, -0.02 * s, -0.5 * s, 0).mesh(MAT).geometry;
    const jawGeoR = jawGeo.clone().scale(-1, 1, 1); // the right jaw's tooth points inward too
    const jawL = new THREE.Mesh(jawGeo, MAT), jawR = new THREE.Mesh(jawGeoR, MAT);
    jawL.position.set(-0.15 * s, -0.06 * s, 0); jawR.position.set(0.15 * s, -0.06 * s, 0); hook.add(jawL, jawR);
    const load = new THREE.Mesh(heapGeo, heapMat); load.visible = false; hook.add(load); // the sand held in the jaws: a faceted heap like the bed's, filling the bucket and bulging over the jaws' tops, through the gap and past the plates' ends; scaled by the load

    // the pour pipe (the Machine grab column's top step; shown instead of the cable and the jaws): an intake in the bed's front wall, a corrugated hose up the column's left side into the column under the turret, a rigid pipe
    // along the boom (above it, sunk into the bars) and, hung at the boom's tip on an elbow, a spout whose inner tube telescopes down to the ring (R / F). Everything overlaps what it sits on by a visible margin.
    const hr = 0.075 * s, pr = 0.1 * s, bpr = 0.15 * s, pa = 0.2 * s; // hose radius, boom pipe / spout radius, the pipe's height above the boom's axis
    const hx = cr.x + 0.21 * s, yIn = o.deck + fl + 0.2 * k, zIn = bd.z1 - tk - 0.35 * k, yTop = cr.py - 0.2 * s - 0.12 * s;
    const PS = new Batch();
    PS.cyl(hr, hr, cr.z - (zIn + 0.05 * k), 8, '#6b7781', hx, yIn, (zIn + 0.05 * k + cr.z) / 2, Math.PI / 2, 0, 0); // the intake: through the bed's front wall into the bed (the bed lies behind the column) ...
    PS.cyl(0.13 * s, hr, 0.2 * s, 8, K.grey, hx, yIn, zIn + 0.1 * s, -Math.PI / 2, 0, 0); // ... with a flared mouth
    PS.add(new THREE.SphereGeometry(0.105 * s, 8, 6), K.grey, hx, yIn, cr.z); // elbow behind the wall (half sunk in the column)
    PS.cyl(hr, hr, yTop - yIn, 8, '#6b7781', hx, (yIn + yTop) / 2, cr.z); // the hose up the column
    for (let y = yIn + 0.3 * s; y < yTop - 0.2 * s; y += 0.22 * s) PS.cyl(hr * 1.25, hr * 1.25, 0.04 * s, 8, K.grey, hx, y, cr.z); // corrugation rings
    PS.add(new THREE.SphereGeometry(0.105 * s, 8, 6), K.grey, hx, yTop, cr.z); // and into the column under the turret
    const pipeStatic = PS.mesh(MAT); pipeStatic.visible = false; root.add(pipeStatic);
    const pipeBoom = new THREE.Mesh(new Batch().cyl(bpr, bpr, 1, 8, K.steel, 0, pa, 0.5, Math.PI / 2, 0, 0).mesh(MAT).geometry, MAT); pipeBoom.visible = false; boom.add(pipeBoom); // unit-long, scaled to the boom
    const spoutG = new THREE.Group(); spoutG.visible = false; tip.add(spoutG); // at the elbow (placed from the boom's pitch)
    spoutG.add(new Batch().add(new THREE.SphereGeometry(0.18 * s, 8, 6), K.grey, 0, 0, 0).cyl(pr, pr, 0.5 * s, 8, K.steel, 0, -0.25 * s, 0).mesh(MAT));
    const spoutIn = new THREE.Group(); spoutIn.position.y = -0.3 * s; spoutG.add(spoutIn); // the telescoping tube starts 0.3 s down inside the fixed one
    const spoutTube = new THREE.Mesh(new Batch().cyl(0.065 * s, 0.065 * s, 1, 8, K.steel, 0, -0.5, 0).mesh(MAT).geometry, MAT);
    const spoutCollar = new THREE.Mesh(new Batch().cyl(0.082 * s, 0.082 * s, 0.08 * s, 8, K.paint2, 0, 0, 0).mesh(MAT).geometry, MAT); spoutIn.add(spoutTube, spoutCollar);

    // the side hose: a yaw group on the left side, a pitch group, a unit-long tube scaled to the length and a nozzle at its end
    const hyaw = new THREE.Group(); hyaw.position.set(ho.x, ho.y, ho.z); root.add(hyaw);
    const hpitch = new THREE.Group(); hyaw.add(hpitch);
    const tube = new THREE.Mesh(new Batch().cyl(0.09 * k, 0.09 * k, 1, 8, K.hose, 0, 0, 0.5, Math.PI / 2, 0, 0).mesh(MAT).geometry, MAT);
    const nozzle = new THREE.Mesh(new Batch().cyl(0.17 * k, 0.1 * k, 0.4 * k, 8, K.grey, 0, 0, 0.2 * k, Math.PI / 2, 0, 0).mesh(MAT).geometry, MAT); hpitch.add(tube, nozzle);

    return { o, root, mirrors, radarG, needles, tankGs, reelG, tailG, reel, vacG, vacTailG, vac, gaugeFills, tankFillHs, gears, spinners: gears[0].spinners, heap, sand, bedPt: { x: 0, y: o.deck + 0.9 * k, z: bz }, yaw, boom, outer, inner, tip, cable, hook, jawL, jawR, load, hang: 0.61 * s, s, ram, ramRod, pipeStatic, pipeBoom, spoutG, spoutTube, spoutCollar, pa, spoutDrop: 0.9 * s, pipeOn: false, hyaw, hpitch, tube, nozzle,
      hoseFold: { len: ho.z - bd.z0 - 0.05 * k, yaw: Math.PI, pitch: 0 }, eye, cabZ: cz - 0.1, doorX: -(c.hw + 0.9 * k), doorZ: cz, bump: 0.8 * s, minLen: 0.8 * s, seat: o.seat, spot: o.spot, chestLid, chestFinds, chestPt: { x: o.chest.x, y: o.chest.yt + o.chest.h, z: o.chest.z }, chestTop: o.chest.top };
  }
  // The tarp (curtains rolled down over the covered machine, rolled up once the key is bought) lives in the hangar (render/tarp.js, made by createHangar); without one the calls below do nothing.
  const tarp = tarpRig || { setCovered() {}, tick() {}, shown: () => false, solid: () => false };
  const looks = LOOKS_STEPS.flatMap((steps, i) => steps.map((o) => build(o, i))); // every look at every bed step (index look * BED_STEPS + step); only the one in view is visible
  let look = 0, tracks = false, bedStep = 0; looks[0].root.visible = true;
  const cur = () => looks[look * BED_STEPS + bedStep];

  // persistent animation state (no allocation in update)
  let chestWant = 0, chestNow = 0, swing = 0, open = OPEN_REST, loadNow = 0, floorNow = 0, hoseT = 0, hYaw = Math.PI, hPitch = 0, hLen = 1, spin = 0;
  const tgtLocal = new THREE.Vector3(), hoseLocal = new THREE.Vector3(), hoseWorldUp = new THREE.Vector3();
  let liftNow = MACHINE.craneLift, dropNow = MACHINE.craneDrop;

  // The pour pipe's sand stream (built once, in the world frame): a thin body from the spout's end to the ground point plus a pool of grains falling along it; only shown while `pour` ({ to: world ground point }) is given.
  const STREAM_N = 28, streamG = new THREE.Group(); streamG.visible = false; scene.add(streamG);
  const streamBody = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 1, 6), heapMat), grains = [], grainOff = [];
  streamG.add(streamBody);
  for (let i = 0; i < STREAM_N; i++) { const g = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), heapMat); streamG.add(g); grains.push(g); grainOff.push(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.16)); }
  const _sf = new THREE.Vector3(), _sd = new THREE.Vector3(); let streamT = 0;
  function pourStream(dt, L, pour) {
    streamG.visible = !!pour; if (!pour) return;
    streamT += dt;
    L.spoutG.updateWorldMatrix(true, false); L.spoutG.getWorldPosition(_sf); _sf.addScaledVector(_sd.copy(_sf).normalize(), -L.spoutDrop); // the nozzle's end
    _sd.copy(pour.to).sub(_sf); const len = _sd.length();
    if (len < 0.05) { streamG.visible = false; return; }
    _sd.multiplyScalar(1 / len);
    streamBody.position.copy(_sf).addScaledVector(_sd, len / 2); streamBody.quaternion.setFromUnitVectors(_v.set(0, 1, 0), _sd); streamBody.scale.set(L.s, len, L.s);
    for (let i = 0; i < STREAM_N; i++) {
      const u = (streamT * 1.8 + i / STREAM_N) % 1, g = grains[i], w = 0.4 + 0.6 * u;
      g.position.copy(_sf).addScaledVector(_sd, len * Math.pow(u, 1.5)).addScaledVector(grainOff[i], w * L.s); g.scale.setScalar(L.s * (0.8 + 0.5 * grainOff[i].x * 3));
    }
  }

  function toLocal(w, out) { return out.copy(w).sub(group.position).applyQuaternion(_qInv); }

  function pose(L) {
    // The tip: from over the bed (folded, while the tarp is on) to over the ring (polar coordinates round the post). At the ring it sits `boomRise(ext, lift)` above the turret, straight above the ring,
    // so the boom's pitch comes from the lift and the cable just gets longer or shorter; the jaws hang `drop` above the ground over the ring, but never below what is under them (the sand, the bed's rim, the
    // deck: `floorNow`, metres above the machine's ground). The boom reaches the tip, its two bars telescoping.
    const cr = L.o.crane, py = cr.py, cx = cr.x, cz = cr.z, s = L.s, bp = L.bedPt, arc = Math.sin(Math.PI * swing) * L.bump;
    const bdx = bp.x - cx, bdz = bp.z - cz, tdx = tgtLocal.x - cx, tdz = tgtLocal.z - cz;
    const ba = Math.atan2(bdx, bdz), ta = Math.atan2(tdx, tdz), bd = Math.hypot(bdx, bdz), td = Math.hypot(tdx, tdz);
    const yaw = ba + angDiff(ba, ta) * swing, d = lerp(bd, td, swing);
    const rise = lerp(0.05 * s, boomRise(td, liftNow, s), swing) + arc; // (folded over the bed the boom is nearly level)
    const len = Math.max(L.minLen, Math.hypot(d, rise)), pitch = Math.atan2(rise, Math.max(d, 1e-3));
    L.yaw.rotation.y = yaw; L.boom.rotation.x = -pitch;
    L.outer.scale.z = len * 0.62; L.inner.scale.z = len + 0.05 * s; // (the inner bar reaches past the tip: the cable hangs from inside it)
    L.tip.position.z = len; L.tip.rotation.x = pitch;
    const pipeOn = L.pipeOn;
    L.cable.visible = L.hook.visible = !pipeOn; L.pipeStatic.visible = L.pipeBoom.visible = L.spoutG.visible = pipeOn;
    { const cp = Math.cos(pitch), sp = Math.sin(pitch), by = 0.14 * s * cp + 0.95 * s * sp - 0.31 * s, bz = -0.14 * s * sp + 0.95 * s * cp + 0.12 * s; // the ram's far end (on the boom, 2 cm under its top face) seen from the lug
      L.ram.visible = !pipeOn; L.ram.rotation.x = -Math.atan2(by, bz); L.ramRod.scale.z = Math.hypot(by, bz); }
    if (pipeOn) { // the pour pipe: the rigid pipe follows the boom, the spout hangs at its elbow and its inner tube reaches down to where the nozzle should be (never below the sand / rim under it)
      const cp = Math.cos(pitch), sp = Math.sin(pitch), endY = lerp(bp.y, Math.max(tgtLocal.y + MACHINE.craneRest + dropNow, floorNow), swing) + arc;
      L.pipeBoom.scale.z = len; L.spoutG.position.set(0, L.pa * cp, -L.pa * sp);
      const ls = Math.max(0.9 * s, py + rise + L.pa * cp - endY), li = ls - 0.34 * s; // (from the elbow's centre to the collar's underside; at least 0.9 s so the collar stays clear of the fixed tube's end)
      L.spoutTube.scale.y = li; L.spoutCollar.position.y = -li; L.spoutDrop = ls;
      return;
    }
    const jawsY = lerp(bp.y, Math.max(tgtLocal.y + MACHINE.craneRest + dropNow, floorNow), swing) + arc + L.hang; // where the hook block hangs (model frame)
    const cl = Math.max(MACHINE.craneCableMin * s, py + rise - jawsY); // (the cable never gets shorter than that, so the jaws never touch the tip)
    L.cable.scale.y = cl; L.hook.position.y = -cl;
    const ld = Math.max(0, loadNow); L.load.visible = ld > 0.01;
    const a = OPEN_MAX_RAD * (L.load.visible ? Math.max(open, LOADED_OPEN) : open); L.jawL.rotation.z = -a; L.jawR.rotation.z = a; // (with sand in them the jaws only close part way: the heap shows through the gap)
    if (L.load.visible) { const g = Math.sqrt(Math.min(1, ld)); L.load.scale.set((0.09 + 0.16 * g) * s, (0.05 + 0.25 * g) * s, (0.1 + 0.12 * g) * s); L.load.position.y = (-0.5 + 0.1 * g) * s; L.load.rotation.y = 0.5; }
  }

  const view = {
    group, mirrorMats,
    /** The two mirror glasses of the look in view (left of the driver last). */
    mirrorGlass() { return cur().mirrors; },
    /** Show look `i` (0..2) at bed upgrade step `step` (0..3: the bed is longer with each), on wheels, or on crawler tracks when `t` is true. */
    setLook(i, t = false, step = 0) {
      look = Math.max(0, Math.min(2, i | 0)); tracks = !!t; bedStep = Math.max(0, Math.min(BED_STEPS - 1, step | 0));
      { const o = cur().o; headGlow.setLamps(o.hw - 0.05 - 0.3 * o.k, o.deck - 0.3 * o.k, o.hl + 0.15 + 0.07 * o.k); } // (from the two lenses on the front bumper)
      const shown = look * BED_STEPS + bedStep;
      looks.forEach((L, j) => { L.root.visible = j === shown; L.gears[0].g.visible = !tracks; L.gears[1].g.visible = tracks; L.spinners = L.gears[tracks ? 1 : 0].spinners; });
    },
    /** The cab's two round gauges: the fuel needle (left) and the water needle (right) at `fuel` / `water` 0..1 of their tanks. Safe to call every frame. */
    setGauges(fuel, water) {
      const a = (f) => 1.1 - 2.2 * clamp01(Number.isFinite(f) ? f : 0);
      for (const L of looks) { L.needles[0].rotation.z = a(fuel); L.needles[1].rotation.z = a(water); }
    },
    /** Cover the machine with its tarp (true: the curtains hang), or take it off (false): from covered the curtains roll up into the frame in 1.5 s, or at once with `instant`. Safe to call every frame. */
    setCovered(on, instant = false) { tarp.setCovered(on, instant); },
    /** Advance the roll-up (update() does it too; the menus call it alone, as the game's other parts stand still behind them). */
    tickTarp(dt) { tarp.tick(dt); },
    /** Is the tarp on, or still rolling up? */
    tarpShown() { return tarp.shown(); },
    /** Are the curtains a wall right now (hanging, or just starting to roll up)? main switches the tarp's collision with it. */
    tarpSolid() { return tarp.solid(); },
    /** The hose has been taken off its reel (`out`): the tail and its nozzle on the reel disappear. Safe to call every frame. */
    setHoseOut(out) { for (const L of looks) L.tailG.visible = !out; },
    /** The sand vacuum has been taken off its reel (`out`): the tail and its nozzle on the reel disappear. Safe to call every frame. */
    setVacuumOut(out) { for (const L of looks) L.vacTailG.visible = !out; },
    /** Where the sand vacuum's hose leaves its reel (the truck's right side), in world space (writes to and returns `out`; the look in view). */
    vacReelWorld(out) { const L = cur(); return out.set(L.vac.x, L.vac.y, L.vac.z).applyQuaternion(group.quaternion).add(group.position); },
    /** The treasure chest: how many finds it holds (the heap inside shows when > 0) and whether its prompt is up (`open`: the lid swings open, eased in update()). Safe to call every frame. */
    setChest(count, open) { chestWant = open ? 1 : 0; for (const L of looks) L.chestFinds.visible = count > 0; },
    /** The chest's middle (on the rear deck, at the hinge's height) in world space, for the on-foot range test (writes to and returns `out`; the look in view). */
    chestWorld(out) { const L = cur(); return out.set(L.chestPt.x, L.chestPt.y, L.chestPt.z).applyQuaternion(group.quaternion).add(group.position); },
    /** How far the chest's lid is open right now (0 shut .. 1 wide; for tests). */
    chestOpen() { return chestNow; },
    /** Where the hose leaves the reel's coil, in world space (writes to and returns `out`; the look in view). */
    reelWorld(out) { const L = cur(); return out.set(L.reel.x, L.reel.y, L.reel.z).applyQuaternion(group.quaternion).add(group.position); },
    /** Show the water tank at the back (`owned`; `step` 1..3 picks its size, default the biggest) with its gauge at `frac` 0..1 of its size, and the hose reel over it. Safe to call every frame. */
    setWater(owned, frac = 0, step = 3) {
      const f = clamp01(frac), st = Math.max(1, Math.min(3, step | 0));
      for (const L of looks) {
        L.reelG.visible = !!owned;
        for (let q = 1; q <= 3; q++) {
          L.tankGs[q].visible = !!owned && q === st;
          for (const m of L.gaugeFills[q]) { m.visible = !!owned && q === st && f > 0.01; m.scale.y = Math.max(1e-3, f * L.tankFillHs[q]); }
        }
      }
    },
    /** Show the cab's radar screen (`range` metres; 0 = not owned, hidden). Safe to call every frame. */
    /** Night (nf = 0 day .. 1 night): the headlamps glow. */
    setNight(nf) { nightNow = clamp01(Number.isFinite(nf) ? nf : 0); LAMP.color.set('#cfc9a0').lerp(_lampOn.set('#fff6b8'), nf).multiplyScalar(1 + 0.25 * nf); applyLamps(); },
    /** How strongly the truck's lamps shine right now 0..1 (for tests): 0 by day and under the tarp. */
    lampLevel() { return headGlow.level(); },
    setRadar(range) { radarScreen.setRange(range); for (const L of looks) L.radarG.visible = range > 0; },
    /** Advance the radar's sweep clock (call every frame while you sit in the cab). */
    radarTick(dt) { radarScreen.tick(dt); },
    /** Redraw the radar's screen (about 10 times a second): `blips[0..n)` from `radarBlips`, `top` the most valuable find in range (or null). */
    radarScan(blips, n, top) { radarScreen.redraw(blips, n, top, radarScreen.time); },
    /** Stand the machine at `dir` (unit direction), its front towards `heading` (a unit tangent at dir). */
    setPose(dir, heading) {
      _up.copy(dir).normalize(); _fwd.copy(heading).addScaledVector(_up, -heading.dot(_up));
      if (_fwd.lengthSq() < 1e-8) _fwd.set(0, 1, 0).addScaledVector(_up, -_up.y);
      _fwd.normalize(); _right.crossVectors(_up, _fwd);
      _m.makeBasis(_right, _up, _fwd); group.quaternion.setFromRotationMatrix(_m);
      group.position.copy(_up).multiplyScalar(PLANET_RADIUS + heightfield.groundHeight(_up));
      group.updateMatrixWorld(true);
      headGlow.moved();
      _qInv.copy(group.quaternion).invert();
    },
    update(dt, { bedFill = 0, grab = null, hose = null, driving = 0, crane = null, pipe = false, pour = null } = {}) {
      if (!(dt > 0)) dt = 0;
      const L = cur(); L.pipeOn = !!pipe;
      view.tickTarp(dt); beaconT += dt; applyLamps();
      chestNow += (chestWant - chestNow) * Math.min(1, dt * 7); if (Math.abs(chestWant - chestNow) < 1e-3) chestNow = chestWant; L.chestLid.rotation.x = -1.75 * ease(chestNow); // (the lid swings up and back about its rear hinge)
      // sand heap
      const f = clamp01(bedFill);
      L.heap.visible = f > 0.01;
      if (L.heap.visible && f !== L.heap.userData.fill) setBedSand(L.heap, L.sand, f);
      // wheels / tracks (the shown gear's spinners)
      const v = typeof driving === 'number' ? driving : (driving ? 8 : 0);
      if (v) for (let i = 0; i < L.spinners.length; i++) L.spinners[i].m.rotation.x += v * dt / L.spinners[i].r;
      // crane: the arm hangs over the ring (crane.at, or crane.yaw / ext) unless the tarp is on (then it stays folded over the bed); the jaws are open when empty, shut with sand in them when loaded;
      // a grab {t 0..1, kind 1 pick / -1 drop, frac} plays the jaws' closing / opening and the load growing / going
      const ringed = !!crane && !tarp.shown();
      let loadWant = 0;
      if (ringed) {
        if (Number.isFinite(crane.lift)) liftNow = clamp01(crane.lift);
        if (Number.isFinite(crane.drop)) dropNow = Math.max(0, crane.drop);
        floorNow = Number.isFinite(crane.floor) ? Math.max(0, crane.floor) : 0;
        loadWant = Number.isFinite(crane.load) ? clamp01(crane.load) : 0;
        if (crane.at) toLocal(crane.at, tgtLocal);
        else { const po = L.o.crane; tgtLocal.set(po.x - crane.ext * Math.sin(crane.yaw), 0, po.z - crane.ext * Math.cos(crane.yaw)); }
      }
      if (grab && ringed) {
        const an = jawAnim(grab.kind, grab.t); open = an.open; loadNow = (grab.frac || 0) * an.load;
        swing += Math.max(-dt * 1.4, Math.min(dt * 1.4, 1 - swing));
      } else {
        const want = ringed ? 1 : 0;
        swing += Math.max(-dt * 1.4, Math.min(dt * 1.4, want - swing));
        open += ((loadWant > 0 ? 0 : OPEN_REST) - open) * Math.min(1, dt * 8); loadNow = loadWant;
      }
      pose(L);
      pourStream(dt, L, pipe && pour && ringed && swing > 0.9 ? pour : null);
      // hose
      const want = hose ? 1 : 0;
      hoseT = clamp01(hoseT + (want ? dt : -dt) * 2.2);
      if (hose) {
        toLocal(hose.at, hoseLocal);
        hoseWorldUp.copy(hose.at).normalize(); _tgt.x = hoseLocal.x; _tgt.y = hoseLocal.y; _tgt.z = hoseLocal.z;
        const ho = L.o.hose, dx = _tgt.x - ho.x, dz = _tgt.z - ho.z, d = Math.hypot(dx, dz), dy = _tgt.y + 0.25 - ho.y;
        hYaw = Math.atan2(dx, dz); hPitch = Math.atan2(dy, Math.max(d, 1e-3)); hLen = Math.max(0.5, Math.hypot(d, dy));
        if (hose.kind === 'pour') { /* pouring out into the evaporator: no suction swirl */ } else (hose.kind === 'oil' ? oilSwirl : sandSwirl).setAt(hose.at, hoseWorldUp);
      }
      if (hoseT > 0 || hose) {
        const e = ease(hoseT), fo = L.hoseFold;
        const yw = fo.yaw + angDiff(fo.yaw, hYaw) * e;
        L.hyaw.rotation.y = yw; L.hpitch.rotation.x = -lerp(fo.pitch, hPitch, e);
        const len = lerp(fo.len, hLen, e); L.tube.scale.z = len; L.nozzle.position.z = len;
      } else { L.hyaw.rotation.y = L.hoseFold.yaw; L.hpitch.rotation.x = 0; L.tube.scale.z = L.hoseFold.len; L.nozzle.position.z = L.hoseFold.len; }
      sandSwirl.update(dt, !!hose && hose.kind === 'sand'); oilSwirl.update(dt, !!hose && hose.kind === 'oil');
    },
    /** The cab eye position in world coordinates (for the camera). */
    cabWorld(out) { const L = cur(); return out.set(0, L.eye, L.cabZ).applyQuaternion(group.quaternion).add(group.position); },
    /** Where the jaws' tips are in world coordinates right now (as of the last update): the sand falls from here. */
    jawsWorld(out) { const L = cur(); if (L.pipeOn) { L.spoutG.updateWorldMatrix(true, false); L.spoutG.getWorldPosition(out); return out.addScaledVector(_v.copy(out).normalize(), -L.spoutDrop); } L.hook.updateWorldMatrix(true, false); L.hook.getWorldPosition(out); return out.addScaledVector(_v.copy(out).normalize(), -L.hang); },
    /** The seated eye point of the crane seat in world coordinates (behind and above the crane, looking back along the boom). */
    seatWorld(out) { const L = cur(); return out.set(L.seat.px, L.seat.eyeY, L.seat.zs).applyQuaternion(group.quaternion).add(group.position); },
    /** The ground spot behind the machine where you stand to climb into the crane seat, in world coordinates. */
    seatSpotWorld(out) { const L = cur(); return out.set(L.spot.x, 0, L.spot.z).applyQuaternion(group.quaternion).add(group.position); },
    /** The spot just outside the cab door (left side) at ground level, in world coordinates. */
    doorWorld(out) { const L = cur(); return out.set(L.doorX, 0, L.doorZ).applyQuaternion(group.quaternion).add(group.position); },
    dispose() {
      scene.remove(group); headGlow.dispose(); scene.remove(streamG); streamBody.geometry.dispose(); grains.forEach((g) => g.geometry.dispose()); sandSwirl.dispose(); oilSwirl.dispose(); gaugeMat.dispose(); gaugeGeo.dispose(); heapGeo.dispose(); heapMat.dispose(); bedSandMat.dispose(); MAT.dispose(); CHROME.dispose(); GLASS.dispose(); LAMP.dispose(); BEACON.dispose(); mirrorMats.forEach((m) => m.dispose()); radarBody.dispose(); radarRim.dispose(); radarScreen.dispose();
      group.traverse((o) => { if (o.geometry && o.geometry !== heapGeo) o.geometry.dispose(); });
    },
  };
  view.setLook(0, false, 0);
  return view;
}
