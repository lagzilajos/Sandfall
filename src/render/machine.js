// The big machine's model: three low-poly looks (0 a small Unimog-like truck, 1 a medium one, 2 a giant with a high cab and a railing), each built with BOTH
// running gears (four wheels, or two crawler tracks - the hangar's Tracks upgrade picks which one shows), each with a cab, a bed that shows a sand heap (scaled by the fill), a crane with a clamshell grab behind the cab and a side hose that swings out
// to the hourglass pile / the fuel cauldron (with the phase-1 swirl at its end). Model frame: +z is the front, +y up, origin on the ground at the circle's centre.
// All the static metal of a look is ONE merged vertex-coloured mesh, the glass is one more, so a look costs about 20 draw calls. Every mesh is built once;
// setLook only toggles the visibility of the look and its gear; update() only turns existing meshes (no allocation per frame).
import * as THREE from 'three';
import { MACHINE, PLANET_RADIUS } from '../config.js';
import { Batch } from './batch.js';
import { createSwirl } from './swirl.js';

const clamp01 = (u) => Math.max(0, Math.min(1, u));
const ease = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

/** The crane grab's timeline for t in 0..1: closes over the bed (0..0.25), swings to the target (0.3..0.75), opens there (0.75..1). Pure. */
export function grabPhase(t) {
  t = clamp01(t);
  const open = t < 0.5 ? 1 - ease(t / 0.25) : ease((t - 0.75) / 0.25);
  return { swing: ease((t - 0.3) / 0.45), open, toTarget: t >= 0.5 };
}

/** The tarp's pull-off timeline for t in 0..1 (it lifts, slides back over the rear and drops out of sight while it fades); writes into `out` (no allocation). Pure. */
export function tarpPose(t, out) {
  t = clamp01(t);
  out.y = 0.9 * ease(t / 0.35) - 2.4 * ease((t - 0.55) / 0.45); out.z = -4.2 * ease(t); out.tilt = -0.22 * ease(t); out.opacity = 1 - ease((t - 0.6) / 0.4);
  return out;
}
export const TARP_SECONDS = 1;

const K = { paint: '#ffc93a', paint2: '#f0a028', dark: '#2a2c30', tyre: '#232427', grey: '#6d727a', steel: '#9aa1a8', red: '#c7352b', red2: '#9f2a22', light: '#fff0b0', sand: '#e3c88a', hose: '#3a3d42', floor: '#4a4d52' };

const _v = new THREE.Vector3(), _up = new THREE.Vector3(), _fwd = new THREE.Vector3(), _right = new THREE.Vector3(), _m = new THREE.Matrix4(), _qInv = new THREE.Quaternion();
const _tgt = { x: 0, y: 0, z: 0 };

// Per look: k = size factor, deck = height of the load deck, bed/cab = z ranges, hw = half width of the body, eye from the config
export const LOOKS = [
  { k: 1, hl: 1.4, hw: 0.95, fh: 0.3, deck: 1.0, wheels: { z: [0.95, -0.95], x: 0.88, r: 0.62, w: 0.4 }, tracks: { x: 1.1, h: 0.95, w: 0.55, z: 1.3 }, cab: { z0: 0.3, z1: 1.35, hw: 0.85, y1: 3.2 }, bed: { z0: -1.35, z1: 0.1, wall: 0.5 },
    crane: { py: 3.55, s: 0.9 }, hose: { x: -1.0, y: 1.25, z: -0.1 }, rail: false },
  { k: 1.47, hl: 2.05, hw: 1.3, fh: 0.4, deck: 1.5, wheels: { z: [1.4, -1.4], x: 1.2, r: 0.9, w: 0.6 }, tracks: { x: 1.15, h: 1.3, w: 0.8, z: 1.65 }, cab: { z0: 0.55, z1: 1.9, hw: 1.15, y1: 4.1 }, bed: { z0: -2.0, z1: 0.35, wall: 0.7 },
    crane: { py: 4.45, s: 1.25 }, hose: { x: -1.4, y: 1.7, z: 0.0 }, rail: false },
  { k: 2.13, hl: 3.0, hw: 2.0, fh: 0.5, deck: 2.2, wheels: { z: [2.0, -2.0], x: 1.72, r: 1.3, w: 0.85 }, tracks: { x: 1.65, h: 2.0, w: 1.1, z: 2.45 }, cab: { z0: 0.9, z1: 2.8, hw: 1.55, y1: 5.5, riser: 3.0 }, bed: { z0: -2.9, z1: 0.5, wall: 0.9 },
    crane: { py: 5.85, s: 1.8 }, hose: { x: -2.1, y: 2.5, z: 0.1 }, rail: true },
];
// Derived placements (no two parts may share a face or sit inside each other): the wheels / tracks stand clear OUTSIDE the body (bw = half width of the bed floor), the side hose's
// socket sits on the bed's left wall above the wheel arches.
LOOKS.forEach((o, i) => {
  o.crane.x = MACHINE.looks[i].post.x; o.crane.z = MACHINE.looks[i].post.z; o.spot = MACHINE.looks[i].spot; // (the crane post and the ground spot below the seat live in config: game/machine.js reads them too)
  const bw = o.hw - 0.05;
  o.wheels.x = bw + 0.08 * o.k + o.wheels.w / 2; o.tracks.x = bw + 0.04 * o.k + o.tracks.w / 2;
  o.hose.x = -(bw + 0.39 * o.k); o.hose.y = 2 * o.wheels.r + 0.22 * o.k;
  // the crane seat: a platform on the rear (its front end tucked into the chassis frame and the bumper), a step below its back end, the seat on a post, facing backwards
  const k = o.k, pEnd = o.spot.z + 0.6 * k, pTop = o.deck - 0.03 * k, cTop = pTop + 0.45 * k;
  o.seat = { px: o.spot.x, pw: 0.7 * k, z0: pEnd, z1: -o.hl + 0.3, yb: o.deck - 0.26 * k, yt: pTop, zs: pEnd + 0.33 * k, cTop, eyeY: cTop + 0.75 * k };
});

export function createMachineView(scene, heightfield) {
  const MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const GLASS = new THREE.MeshLambertMaterial({ color: '#9fd3e6', transparent: true, opacity: 0.35, flatShading: true });
  const group = new THREE.Group(); group.visible = false; scene.add(group);
  const heapGeo = new THREE.IcosahedronGeometry(1, 1), heapMat = new THREE.MeshLambertMaterial({ color: K.sand, flatShading: true });
  const sandSwirl = createSwirl(scene, { kind: 'sand' }), oilSwirl = createSwirl(scene, { kind: 'oil' });

  const beam = (w, h, color) => new Batch().box(w, h, 1, color, 0, 0, 0.5).mesh(MAT).geometry; // a unit-long bar from z 0 to 1

  function build(o, i) {
    const root = new THREE.Group(); root.visible = false; group.add(root);
    const k = o.k, B = new Batch(), G = new Batch();
    const eye = MACHINE.looks[i].eye, c = o.cab, bd = o.bed, cr = o.crane, s = cr.s;
    // chassis frame and bumpers: the frame is narrower than the body (the running gear stands outside it), the bumpers meet its ends edge to edge
    const bw = o.hw - 0.05, tk = 0.1 * k, fl = 0.12 * k, chh = bw - 0.25 * k;
    B.box(2 * chh, o.fh, 2 * (o.hl - 0.05), K.dark, 0, o.deck - o.fh / 2, 0);
    B.box(2 * bw, 0.28 * k, 0.2, K.grey, 0, o.deck - 0.3 * k, o.hl + 0.05); // front bumper
    B.box(2 * bw, 0.25 * k, 0.2, K.grey, 0, o.deck - 0.3 * k, -o.hl - 0.05); // rear bumper
    // running gear: both are built once, in their own group; setLook shows one. Wheels: four tyres + mudguards, tracks: two belts with sprocket wheels.
    const gears = [0, 1].map(() => ({ g: new THREE.Group(), spinners: [] })), GB = [new Batch(), new Batch()]; // 0 = wheels, 1 = tracks
    { const w = o.wheels, wb = new Batch(), sp = gears[0].spinners; // one wheel: a chunky dark tyre with a yellow hub (proud of the tyre's faces), spun about x
      wb.cyl(w.r, w.r, w.w, 10, K.tyre, 0, 0, 0, 0, 0, Math.PI / 2).cyl(w.r * 0.58, w.r * 0.58, w.w + 0.06 * k, 10, K.paint2, 0, 0, 0, 0, 0, Math.PI / 2);
      for (let j = 0; j < 5; j++) { const a = j * Math.PI * 2 / 5; wb.box(w.w + 0.12 * k, w.r * 0.18, w.r * 0.18, K.dark, 0, Math.cos(a) * w.r * 0.45, Math.sin(a) * w.r * 0.45, a); }
      const geo = wb.mesh(MAT).geometry;
      for (const sx of [-1, 1]) for (const z of w.z) { const m = new THREE.Mesh(geo, MAT); m.position.set(sx * w.x, w.r, z); gears[0].g.add(m); sp.push({ m, r: w.r }); }
      for (const sx of [-1, 1]) for (const z of w.z) GB[0].box(w.w + 0.1 * k, 0.06 * k, 2 * w.r + 0.1 * k, K.paint2, sx * w.x, 2 * w.r + 0.04 * k, z); // a mudguard over each wheel (clear of the tyre)
    }
    { const t = o.tracks, wr = t.h * 0.42, gb = new Batch(), sp = gears[1].spinners, T = GB[1], m = 0.02 * k; // a bolted sprocket wheel, spun about x, sits at each end and in the middle of a track
      gb.cyl(wr, wr, 0.14 * k, 8, K.grey, 0, 0, 0, 0, 0, Math.PI / 2);
      for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4; gb.box(0.18 * k, wr * 0.22, wr * 0.22, K.steel, 0, Math.cos(a) * wr * 0.72, Math.sin(a) * wr * 0.72, a); }
      const geo = gb.mesh(MAT).geometry;
      for (const sx of [-1, 1]) {
        const x = sx * t.x, L = 2 * t.z, h = t.h;
        T.box(t.w, h * 0.96, L - h, K.tyre, x, h * 0.5, 0); // the belt: a slab with rounded (octagonal) ends, the ends a little wider than the slab
        for (const ez of [-1, 1]) T.cyl(h * 0.5, h * 0.5, t.w + 2 * m, 8, K.tyre, x, h * 0.5, ez * (L - h) / 2, 0, 0, Math.PI / 2);
        for (let z = -(L - h) / 2 + 0.3 * h; z <= (L - h) / 2 - 0.3 * h + 1e-6; z += 0.5 * k) T.box(t.w + 4 * m, h * 0.06, 0.16 * k, K.dark, x, h * 1.01, z); // cleats sitting on the flat top
        const ci = bw, co = Math.abs(x) + t.w / 2 - 0.05; // track cover: from the body's side out over the belt, clear above the rounded ends
        T.box(co - ci, 0.18 * k, L - h * 0.5, K.paint2, sx * (ci + co) / 2, h * 1.04 + 0.1 * k, 0);
        for (const z of [-t.z + h * 0.5, 0, t.z - h * 0.5]) { const mm = new THREE.Mesh(geo, MAT); mm.position.set(x + sx * (t.w / 2 + 0.12 * k), h * 0.5, z); gears[1].g.add(mm); sp.push({ m: mm, r: wr }); }
      }
    }
    gears.forEach((ge, j) => { ge.g.add(GB[j].mesh(MAT)); root.add(ge.g); });
    // the bed: floor, then side walls (full length) and end walls (between them) standing on it, and a rim frame on top
    const bz = (bd.z0 + bd.z1) / 2, bl = bd.z1 - bd.z0, wh = bd.wall - fl, wy = o.deck + fl + wh / 2, ft = 0.07 * k, fy = o.deck + bd.wall + ft / 2;
    B.box(2 * bw, fl, bl, K.floor, 0, o.deck + fl / 2, bz);
    for (const sx of [-1, 1]) B.box(tk, wh, bl, K.paint, sx * (bw - tk / 2), wy, bz);
    B.box(2 * (bw - tk), wh, tk, K.paint, 0, wy, bd.z0 + tk / 2);
    B.box(2 * (bw - tk), wh, tk, K.paint2, 0, wy, bd.z1 - tk / 2);
    // the rim: a frame of four strips on the wall tops (flush outside, a lip 5 cm inwards and past the ends; hollow, so the heap shows)
    for (const sx of [-1, 1]) B.box(tk + 0.05, ft, bl + 0.1, K.paint2, sx * (bw - (tk + 0.05) / 2), fy, bz);
    for (const ez of [bd.z0, bd.z1]) B.box(2 * (bw - tk - 0.05), ft, tk + 0.1, K.paint2, 0, fy, ez + (ez === bd.z0 ? 1 : -1) * tk / 2);
    // the cab: raised on a riser (giant), a solid lower body up to the sill, pillars, roof, dark dash, glass between the pillars
    const cy0 = c.riser || o.deck, sill = eye - 0.8 * Math.sqrt(k), cl = c.z1 - c.z0, cz = (c.z0 + c.z1) / 2, p = 0.11 * k, roofT = 0.14 * k;
    const roofTop = c.y1 + 0.03, roofBot = roofTop - roofT;
    if (c.riser) { B.box(2 * c.hw - 0.2, c.riser - o.deck, cl - 0.2, K.paint2, 0, (c.riser + o.deck) / 2, cz); }
    B.box(2 * c.hw, sill - cy0, cl, K.paint, 0, (sill + cy0) / 2, cz);
    for (const sx of [-1, 1]) for (const ez of [c.z0, c.z1]) B.box(p, roofBot - sill, p, K.paint, sx * (c.hw - p / 2), (sill + roofBot) / 2, ez + (ez === c.z0 ? p / 2 : -p / 2));
    B.box(2 * c.hw + 0.12 * k, roofT, cl + 0.16 * k, K.paint2, 0, roofTop - roofT / 2, cz); // roof
    B.box(2 * (c.hw - p), 0.2 * k, 0.25 * k, K.dark, 0, sill + 0.1 * k, c.z1 - 0.2 * k); // dash (between the pillars)
    const sk = Math.sqrt(k); B.box(0.36 * sk, 0.04 * sk, 0.36 * sk, K.grey, -0.2 * sk, sill + 0.28 * sk, c.z1 - 0.56 * sk, 0.5); // steering wheel
    G.box(2 * (c.hw - 0.2 * p), roofBot - sill + 0.04 * k, cl - p * 1.2, '#ffffff', 0, (sill + roofBot) / 2, cz); // glass box: inside the pillar frame (its faces sit inside the pillars' thickness), from the sill to the roof
    // front: grille, headlights, a beacon on the roof
    B.box(2 * c.hw - 0.3, 0.5 * k, 0.1, K.dark, 0, cy0 + 0.35 * k, c.z1 + 0.05); // grille (its back on the cab's front)
    for (const sx of [-1, 1]) B.box(0.22 * k, 0.16 * k, 0.06 * k, K.light, sx * (c.hw - 0.3 * k), cy0 + 0.5 * k, c.z1 + 0.1 + 0.03 * k); // headlights on the grille
    B.box(0.2 * k, 0.12 * k, 0.2 * k, '#f08a1c', 0, roofTop + 0.06 * k, cz);
    // a railing round the deck beside the cab and bed of the giant look, on a walkway plate along each side of the riser
    if (o.rail) {
      const rh = 1.0, yb = o.deck, xr = o.hw - 0.12, zs = c.z0 - 0.25, ze = o.hl, rx0 = c.hw - 0.1, pw = 0.11; // posts are wider than the bars so the bars visibly pass through them
      for (const sx of [-1, 1]) {
        B.box(0.07, 0.07, ze - zs, K.light, sx * xr, yb + rh, (zs + ze) / 2).box(0.07, 0.07, ze - zs, K.light, sx * xr, yb + rh * 0.55, (zs + ze) / 2);
        for (let z = zs; z < ze - 0.3; z += 0.9) B.box(pw, rh - 0.05, pw, K.light, sx * xr, yb + 0.05 + (rh - 0.05) / 2, z);
        B.box(pw, rh - 0.05, pw, K.light, sx * xr, yb + 0.05 + (rh - 0.05) / 2, ze);
        B.box(xr + pw / 2 - rx0, 0.05, ze - zs + pw, K.steel, sx * (rx0 + xr + pw / 2) / 2, yb + 0.025, (zs + ze) / 2); // walkway plate (from the riser's side out under the posts)
      }
      B.box(2 * (xr - 0.035), 0.07, 0.07, K.light, 0, yb + rh, ze);
    }
    // the crane seat on the rear: a platform slab (front end inside the frame and bumper), a step under its back end on two posts, a seat on a post with a backrest (the operator faces backwards)
    { const t = o.seat, pc = (t.z0 + t.z1) / 2, st = o.deck * 0.45;
      B.box(t.pw, t.yt - t.yb, t.z1 - t.z0, K.paint2, t.px, (t.yt + t.yb) / 2, pc);
      B.box(0.5 * k, 0.06 * k, 0.45 * k, K.steel, t.px, st - 0.03 * k, t.z0 + 0.15 * k - 0.225 * k); // the step: plate from 0.3 k behind the platform's end to 0.15 k under it
      for (const sx of [-1, 1]) B.box(0.06 * k, t.yb + 0.08 * k - (st - 0.045 * k), 0.06 * k, K.dark, t.px + sx * 0.2 * k, ((t.yb + 0.08 * k) + (st - 0.045 * k)) / 2, t.z0 + 0.08 * k);
      B.cyl(0.07 * k, 0.07 * k, t.cTop - 0.1 * k - (t.yt - 0.03 * k) + 0.03 * k, 8, K.grey, t.px, ((t.cTop - 0.1 * k + 0.03 * k) + (t.yt - 0.03 * k)) / 2, t.zs);
      B.box(0.5 * k, 0.1 * k, 0.46 * k, K.dark, t.px, t.cTop - 0.05 * k, t.zs); // cushion
      B.box(0.46 * k, 0.6 * k, 0.08 * k, K.red, t.px, t.cTop - 0.05 * k + 0.3 * k, t.zs + 0.17 * k); // backrest (behind the cushion's back edge, sunk into it)
    }
    // crane column (stands on the bed floor, ends under the turret) and the hose socket (on the bed's left wall, above the wheel arches) with its bracket
    const colY0 = o.deck + fl, colH = cr.py - 0.25 * s - colY0;
    B.cyl(0.2 * s, 0.26 * s, colH, 8, K.red2, cr.x, colY0 + colH / 2, cr.z);
    const ho = o.hose;
    B.cyl(0.12 * k, 0.12 * k, 0.3 * k, 8, K.grey, -(bw + 0.15 * k), ho.y, ho.z, 0, 0, Math.PI / 2);
    B.box(0.12 * k, 0.1 * k, 0.3 * k, K.grey, -(bw + 0.06 * k), ho.y - 0.12 * k - 0.05 * k, ho.z); // hose bracket under the socket
    root.add(B.mesh(MAT)); const gm = G.mesh(GLASS); gm.renderOrder = 2; root.add(gm);

    // the sand heap on the bed
    const heap = new THREE.Mesh(heapGeo, heapMat); heap.visible = false; heap.position.set(0, o.deck + 0.1 * k, bz); root.add(heap);
    const heapW = bw - tk - 0.05, heapL = bl / 2 - tk - 0.02, heapH = bd.wall + 0.65 * k;

    // the crane: turret (yaws) -> boom (pitches, two telescoping bars) -> tip (hangs level) with a cable and two jaws
    const yaw = new THREE.Group(); yaw.position.set(cr.x, cr.py, cr.z); root.add(yaw);
    yaw.add(new Batch().box(0.55 * s, 0.5 * s, 0.6 * s, K.red, 0, 0, 0).cyl(0.2 * s, 0.2 * s, 0.67 * s, 8, K.red2, 0, 0, 0, 0, 0, Math.PI / 2).mesh(MAT));
    const boom = new THREE.Group(); yaw.add(boom);
    const outer = new THREE.Mesh(beam(0.32 * s, 0.32 * s, K.red), MAT), inner = new THREE.Mesh(beam(0.2 * s, 0.2 * s, K.paint), MAT); boom.add(outer, inner);
    const tip = new THREE.Group(); boom.add(tip);
    const drop = 0.9 * s;
    tip.add(new Batch().cyl(0.025 * s, 0.025 * s, drop * 0.55 - 0.05 * s, 5, K.dark, 0, -(drop * 0.55 - 0.05 * s) / 2, 0).box(0.34 * s, 0.1 * s, 0.22 * s, K.grey, 0, -drop * 0.55, 0).mesh(MAT));
    const jawGeo = new Batch().box(0.09 * s, 0.45 * s, 0.26 * s, K.steel, 0, -0.225 * s, 0).box(0.14 * s, 0.1 * s, 0.26 * s, K.grey, -0.02 * s, -0.5 * s, 0).mesh(MAT).geometry;
    const jawGeoR = jawGeo.clone().scale(-1, 1, 1); // the right jaw's tooth points inward too
    const jawL = new THREE.Mesh(jawGeo, MAT), jawR = new THREE.Mesh(jawGeoR, MAT);
    jawL.position.set(-0.15 * s, -drop * 0.55 - 0.06 * s, 0); jawR.position.set(0.15 * s, -drop * 0.55 - 0.06 * s, 0); tip.add(jawL, jawR);
    const load = new THREE.Mesh(heapGeo, heapMat); load.scale.set(0.22 * s, 0.2 * s, 0.14 * s); load.position.y = -drop * 0.55 - 0.28 * s; load.visible = false; tip.add(load);

    // the side hose: a yaw group on the left side, a pitch group, a unit-long tube scaled to the length and a nozzle at its end
    const hyaw = new THREE.Group(); hyaw.position.set(ho.x, ho.y, ho.z); root.add(hyaw);
    const hpitch = new THREE.Group(); hyaw.add(hpitch);
    const tube = new THREE.Mesh(new Batch().cyl(0.09 * k, 0.09 * k, 1, 8, K.hose, 0, 0, 0.5, Math.PI / 2, 0, 0).mesh(MAT).geometry, MAT);
    const nozzle = new THREE.Mesh(new Batch().cyl(0.17 * k, 0.1 * k, 0.4 * k, 8, K.grey, 0, 0, 0.2 * k, Math.PI / 2, 0, 0).mesh(MAT).geometry, MAT); hpitch.add(tube, nozzle);

    return { root, gears, spinners: gears[0].spinners, heap, heapW, heapL, heapH, bedPt: { x: 0, y: o.deck + 0.9 * k, z: bz }, yaw, boom, outer, inner, tip, jawL, jawR, load, drop, s, hyaw, hpitch, tube, nozzle,
      hoseFold: { len: bl * 0.85, yaw: Math.PI, pitch: 0 }, eye, cabZ: cz - 0.1, doorX: -(c.hw + 0.9 * k), doorZ: cz, lift: 1.3 * s, minLen: 0.8 * s, seat: o.seat, spot: o.spot };
  }
  // The tarp: ONE draped canvas mesh over the small look's body (a grid sheet: flat over the bed, up over the cab, a bump over the crane, falling to a wavy hem
  // near the ground on every side). Built once; it is the covered machine (the look is always the small one then, the ladders being locked).
  const tarp = (() => {
    const NX = 14, NZ = 18, X = 1.42, Z = 2.0, pos = [], col = [], idx = [], c = new THREE.Color();
    const ss = (a, b, x) => ease((x - a) / (b - a));
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const z = (j / NZ * 2 - 1) * Z, x0 = (i / NX * 2 - 1) * X, ax = Math.abs(x0), az = Math.abs(z);
      const top = lerp(2.5, 3.58, ss(-0.55, 0.25, z)), bump = 4.5 * Math.exp(-(((x0 - 0.35) / 1.0) ** 2 + ((z + 0.1) / 1.2) ** 2)); // (the folded crane's grab hangs over the bed: the bed part rides high)
      const fall = (1 - ss(1.0, X, ax + 0.04 * Math.sin(z * 5))) * (1 - ss(1.45, Z, az + 0.05 * Math.sin(x0 * 6 + 1)));
      const h = 0.14 + (Math.max(top, bump) - 0.14) * fall + 0.04 * Math.sin(x0 * 5 + z * 2.2) * fall - 0.1 * Math.sin(Math.PI * Math.min(1, az / Z)) * fall * (ax < 0.9 ? 1 : 0); // wrinkles and a little sag between the high points
      const wob = 1 + 0.05 * Math.sin(z * 4.5 + x0 * 2) * (1 - fall); // the hem swells in and out
      pos.push(x0 * wob, h, z * wob);
      const shade = 0.9 + 0.14 * Math.sin(i * 12.9898 + j * 78.233) * Math.sin(i * 3.1 + j * 1.7) + 0.08 * (h / 4) - 0.06 * (1 - fall);
      c.set('#938f68').multiplyScalar(shade); col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, d = a + NX + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
    const flat = geo.toNonIndexed(); geo.dispose(); flat.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(flat, mat); mesh.scale.x = 1.25; mesh.visible = false; group.add(mesh); return mesh; // (a little wider than before: the running gear now stands clear of the body)
  })();
  let tarpState = 0, tarpT = 0; // 0 off, 1 on, 2 sliding off
  const _tp = { y: 0, z: 0, tilt: 0, opacity: 1 };
  function tarpShow(on) { tarp.visible = on; tarp.position.set(0, 0, 0); tarp.rotation.set(0, 0, 0); tarp.material.opacity = 1; tarp.material.transparent = false; }
  const looks = LOOKS.map(build);
  let look = 0, tracks = false; looks[0].root.visible = true;

  // persistent animation state (no allocation in update)
  let swing = 0, open = 0.15, hoseT = 0, hYaw = Math.PI, hPitch = 0, hLen = 1, spin = 0;
  const tgtLocal = new THREE.Vector3(), hoseLocal = new THREE.Vector3(), hoseWorldUp = new THREE.Vector3();
  const sw = { x: 0, y: 0, z: 0 };

  function toLocal(w, out) { return out.copy(w).sub(group.position).applyQuaternion(_qInv); }

  function pose(L) {
    const cr = LOOKS[look].crane, py = cr.py, cx = cr.x, cz = cr.z;
    // the tip's position: from over the bed to over the target
    const bp = L.bedPt;
    sw.x = lerp(bp.x, tgtLocal.x, swing); sw.z = lerp(bp.z, tgtLocal.z, swing);
    sw.y = lerp(bp.y, tgtLocal.y, swing) + L.drop + Math.sin(Math.PI * swing) * L.lift;
    const dx = sw.x - cx, dz = sw.z - cz, d = Math.hypot(dx, dz), dy = sw.y - py;
    const yaw = d < 1e-3 ? L.yaw.rotation.y : Math.atan2(dx, dz);
    const len = Math.max(L.minLen, Math.hypot(d, dy)), pitch = Math.atan2(dy, Math.max(d, 1e-3));
    L.yaw.rotation.y = yaw; L.boom.rotation.x = -pitch;
    L.outer.scale.z = len * 0.62; L.inner.scale.z = len * 0.98;
    L.tip.position.z = len; L.tip.rotation.x = pitch;
    const a = 0.95 * open; L.jawL.rotation.z = -a; L.jawR.rotation.z = a;
  }

  const view = {
    group,
    /** Show look `i` (0..2) on wheels, or on crawler tracks when `t` is true. */
    setLook(i, t = false) {
      look = Math.max(0, Math.min(2, i | 0)); tracks = !!t;
      looks.forEach((L, j) => { L.root.visible = j === look; L.gears[0].g.visible = !tracks; L.gears[1].g.visible = tracks; L.spinners = L.gears[tracks ? 1 : 0].spinners; });
    },
    /** Cover the machine with its tarp (true), or take it off (false): from covered the tarp slides off in a second, or at once with `instant`. Safe to call every frame. */
    setCovered(on, instant = false) {
      if (on) { if (tarpState !== 1) { tarpState = 1; tarpShow(true); } return; }
      if (tarpState !== 1 && !(instant && tarpState === 2)) return;
      if (instant) { tarpState = 0; tarpShow(false); } else { tarpState = 2; tarpT = 0; tarp.material.transparent = true; }
    },
    /** Advance the tarp's pull-off (update() does it too; the menus call it alone, as the game's other parts stand still behind them). It lifts, slides back and drops out of sight. */
    tickTarp(dt) {
      if (tarpState !== 2) return;
      tarpT += dt / TARP_SECONDS;
      if (tarpT >= 1) { tarpState = 0; tarpShow(false); } else { tarpPose(tarpT, _tp); tarp.position.set(0, _tp.y, _tp.z); tarp.rotation.x = _tp.tilt; tarp.material.opacity = _tp.opacity; }
    },
    /** Is the tarp on, or still sliding off? */
    tarpShown() { return tarpState !== 0; },
    /** Stand the machine at `dir` (unit direction), its front towards `heading` (a unit tangent at dir). */
    setPose(dir, heading) {
      _up.copy(dir).normalize(); _fwd.copy(heading).addScaledVector(_up, -heading.dot(_up));
      if (_fwd.lengthSq() < 1e-8) _fwd.set(0, 1, 0).addScaledVector(_up, -_up.y);
      _fwd.normalize(); _right.crossVectors(_up, _fwd);
      _m.makeBasis(_right, _up, _fwd); group.quaternion.setFromRotationMatrix(_m);
      group.position.copy(_up).multiplyScalar(PLANET_RADIUS + heightfield.groundHeight(_up));
      group.updateMatrixWorld(true);
      _qInv.copy(group.quaternion).invert();
    },
    update(dt, { bedFill = 0, grab = null, hose = null, driving = 0, crane = null } = {}) {
      if (!(dt > 0)) dt = 0;
      const L = looks[look];
      view.tickTarp(dt);
      // sand heap
      const f = clamp01(bedFill);
      L.heap.visible = f > 0.01;
      if (L.heap.visible) { const r = 0.45 + 0.55 * Math.sqrt(f); L.heap.scale.set(L.heapW * r, L.heapH * f, L.heapL * r); }
      // wheels / tracks (the shown gear's spinners)
      const v = typeof driving === 'number' ? driving : (driving ? 8 : 0);
      if (v) for (let i = 0; i < L.spinners.length; i++) L.spinners[i].m.rotation.x += v * dt / L.spinners[i].r;
      // crane: idle, the arm hangs over the ring (crane.at, or crane.yaw / ext) unless the tarp is on (then it stays folded over the bed); a grab dips to the bed, swings back over the target and opens
      const ringed = !!crane && tarpState === 0;
      if (ringed) {
        if (crane.at) toLocal(crane.at, tgtLocal);
        else { const po = LOOKS[look].crane; tgtLocal.set(po.x - crane.ext * Math.sin(crane.yaw), 0, po.z - crane.ext * Math.cos(crane.yaw)); }
      }
      if (grab) {
        const ph = grabPhase(grab.t); open = ph.open;
        toLocal(grab.to, tgtLocal);
        swing = ph.swing + (ringed ? (1 - ph.swing) * (1 - ease(grab.t / 0.3)) * (grab.t < 0.3 ? 1 : 0) : 0); // from hanging over the ring down to the bed (grabPhase starts over the bed)
        L.load.visible = f > 0 && open < 0.6;
      } else {
        const want = ringed ? 1 : 0;
        swing += Math.max(-dt * 1.4, Math.min(dt * 1.4, want - swing)); open += (0.15 - open) * Math.min(1, dt * 6); L.load.visible = false;
      }
      pose(L);
      // hose
      const want = hose ? 1 : 0;
      hoseT = clamp01(hoseT + (want ? dt : -dt) * 2.2);
      if (hose) {
        toLocal(hose.at, hoseLocal);
        hoseWorldUp.copy(hose.at).normalize(); _tgt.x = hoseLocal.x; _tgt.y = hoseLocal.y; _tgt.z = hoseLocal.z;
        const ho = LOOKS[look].hose, dx = _tgt.x - ho.x, dz = _tgt.z - ho.z, d = Math.hypot(dx, dz), dy = _tgt.y + 0.25 - ho.y;
        hYaw = Math.atan2(dx, dz); hPitch = Math.atan2(dy, Math.max(d, 1e-3)); hLen = Math.max(0.5, Math.hypot(d, dy));
        (hose.kind === 'oil' ? oilSwirl : sandSwirl).setAt(hose.at, hoseWorldUp);
      }
      if (hoseT > 0 || hose) {
        const e = ease(hoseT), fo = L.hoseFold;
        const yw = fo.yaw + angDiff(fo.yaw, hYaw) * e;
        L.hyaw.rotation.y = yw; L.hpitch.rotation.x = -lerp(fo.pitch, hPitch, e);
        const len = lerp(fo.len, hLen, e); L.tube.scale.z = len; L.nozzle.position.z = len;
      } else { L.hyaw.rotation.y = L.hoseFold.yaw; L.hpitch.rotation.x = 0; L.tube.scale.z = L.hoseFold.len; L.nozzle.position.z = L.hoseFold.len; }
      sandSwirl.update(dt, !!hose && hose.kind !== 'oil'); oilSwirl.update(dt, !!hose && hose.kind === 'oil');
    },
    /** The cab eye position in world coordinates (for the camera). */
    cabWorld(out) { const L = looks[look]; return out.set(0, L.eye, L.cabZ).applyQuaternion(group.quaternion).add(group.position); },
    /** The seated eye point of the crane seat in world coordinates (behind and above the crane, looking back along the boom). */
    seatWorld(out) { const L = looks[look]; return out.set(L.seat.px, L.seat.eyeY, L.seat.zs).applyQuaternion(group.quaternion).add(group.position); },
    /** The ground spot behind the machine where you stand to climb into the crane seat, in world coordinates. */
    seatSpotWorld(out) { const L = looks[look]; return out.set(L.spot.x, 0, L.spot.z).applyQuaternion(group.quaternion).add(group.position); },
    /** The spot just outside the cab door (left side) at ground level, in world coordinates. */
    doorWorld(out) { const L = looks[look]; return out.set(L.doorX, 0, L.doorZ).applyQuaternion(group.quaternion).add(group.position); },
    dispose() {
      scene.remove(group); sandSwirl.dispose(); oilSwirl.dispose(); heapGeo.dispose(); heapMat.dispose(); MAT.dispose(); GLASS.dispose(); tarp.material.dispose();
      group.traverse((o) => { if (o.geometry && o.geometry !== heapGeo) o.geometry.dispose(); });
    },
  };
  view.setLook(0, false);
  return view;
}
