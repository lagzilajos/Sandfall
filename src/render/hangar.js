// The hangar: a large low-poly metal building on the far side of the island from the shop hut, with a barrel-vault roof, light grey-blue corrugated walls
// with darker ribs, a wide roller door (8.4 m, room for the later giant machine) and a work counter at the back where its menu opens. Until you unlock it
// (src/game/hangar.js) the door is down and chained across with a big brass padlock; unlocking plays the same short animation as the hut (the key goes in,
// the shackle pops, the chains and the lock fall and fade) and then the roller door rolls up.
// All the static metal is ONE merged vertex-coloured mesh (the roof and the glass are one more each), so the whole hangar costs a handful of draw calls.
import * as THREE from 'three';
import { placeOnPlanet } from './place.js';
import { HANGAR, TARPFRAME, CRANEBENCH, HANGAR_DIR, HANGAR_SPIN } from '../world/landmarks.js';
import { keyGeometry, KEY_MAT } from './keyModel.js';
import { Batch, C, shade, jitter, chamferGeometry } from './batch.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createTarp, CANVAS } from './tarp.js';

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _zAxis = new THREE.Vector3(0, 0, 1), _xAxis = new THREE.Vector3(1, 0, 0);
const ease = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const clamp01 = (u) => Math.max(0, Math.min(1, u));

const K = {
  wall1: '#b4c6d4', wall2: '#a6bacb', rib: '#6b7f92', base: '#5d6b78', slab: '#8f9498', roof1: '#7f93a6', roof2: '#74899d', roofRib: '#566878',
  bench: '#8d7050', benchTop: '#b88a58', crane: '#d9a638', steel: '#4b5560', engine: '#6d7a86', engineHi: '#c8402f', door1: '#b9c4ce', door2: '#a8b5c1', trim: '#d9a638', stripe: '#2f3a44', counter: '#a07848', counterTop: '#c99660', board: '#2b4a63', paper: '#e9eef2', lamp: '#f2d48a',
};

export function createHangar(scene, heightfield) {
  const { hw: W, hd: D, t: T, wallH: H, doorHalf: DH, doorH: DOORH } = HANGAR;
  const g = new THREE.Group();
  const MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const ROOF = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  const GLASS = new THREE.MeshLambertMaterial({ color: '#9fd3e6', transparent: true, opacity: 0.45, flatShading: true });
  const FADE = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }); // chains and the padlock (they fade out)
  const keyMat = KEY_MAT.clone();
  const Y0 = -0.5; // walls reach this far below the floor line so they never float on uneven ground

  // ---------- the static hangar ----------
  const S = new Batch();
  S.box(2 * W - 0.1, 0.5, 2 * D - 0.1, K.slab, 0, -0.13, 0); // the concrete floor slab (top at y = 0.12, just above the uneven ground)
  /** Corrugated panels (alternating tones) filling [a0,a1] x [y0,y1] of a wall running along x (at z = fixed) or along z (at x = fixed). */
  function panels(axis, fixed, a0, a1, y0, y1) {
    const n = Math.max(1, Math.round((a1 - a0) / 0.5)), w = (a1 - a0) / n;
    for (let i = 0; i < n; i++) {
      const c = a0 + w * (i + 0.5), col = i % 2 ? K.wall2 : K.wall1;
      if (axis === 'x') S.box(w, y1 - y0, T, col, c, (y0 + y1) / 2, fixed); else S.box(T, y1 - y0, w, col, fixed, (y0 + y1) / 2, c);
      // corrugation: two chamfered ridges per panel on the outside, 2.5 cm proud, ending just inside the panel's top and bottom
      const o = fixed + Math.sign(fixed) * (T / 2), mid = (y0 + y1) / 2, hh = y1 - y0 - 0.08;
      for (const d of [-w / 4, w / 4]) {
        if (axis === 'x') S.bev(w * 0.3, hh, 0.05, 0.022, shade(col, 0.07), c + d, mid, o); else S.bev(0.05, hh, w * 0.3, 0.022, shade(col, 0.07), o, mid, c + d);
      }
    }
  }
  /** Darker ribs standing proud of a wall face every ~1.8 m (outside and inside). */
  function ribs(axis, fixed, a0, a1, y0, y1) {
    const n = Math.max(1, Math.round((a1 - a0) / 1.8));
    for (let i = 0; i <= n; i++) {
      const c = a0 + (a1 - a0) * i / n;
      for (const side of [-1, 1]) {
        const o = side * (T / 2 + 0.005), top = y1 - 0.04, bot = y0 + 0.04; // sunk 0.03 into the panel face, proud by 0.04, and starting/ending 0.04 inside the panel's own top and bottom (no coplanar top or bottom face)
        if (axis === 'x') S.box(0.14, top - bot, 0.07, K.rib, c, (bot + top) / 2, fixed + o); else S.box(0.07, top - bot, 0.14, K.rib, fixed + o, (bot + top) / 2, c);
      }
    }
  }
  const cx = W - T / 2, cz = D - T / 2;
  const DZ = cz - T / 2 - 0.22; // the roller door runs just inside the wall: clear of the wall, the jambs and the inner ribs
  // front/back walls run between the side walls (x = +-(W - T)); the side walls own the corners, so no two panels share a corner face.
  // front wall: either side of the door (their inner ends sunk 0.15 into the yellow jambs), and the part above the door (its foot sunk 0.15 into the header beam)
  const WI = W - T, JE = DH + 0.15;
  for (const [a0, a1] of [[-WI, -JE], [JE, WI]]) { panels('x', cz, a0, a1, Y0, H); ribs('x', cz, a0 + 0.55, a1 - 0.55, 0.5, H); }
  panels('x', cz, -JE, JE, DOORH + 0.15, H); ribs('x', cz, -DH + 0.6, DH - 0.6, DOORH + 0.35, H); // above the header beam, not through it
  // back wall
  panels('x', -cz, -WI, WI, Y0, H); ribs('x', -cz, -WI + 0.4, WI - 0.4, 0.5, H);
  // side walls: a band of windows between two pillars-and-panels courses (two windows each)
  const WY0 = 3.4, WY1 = 4.7;
  const glassRuns = [[-4.3, -1.5], [1.5, 4.3]];
  for (const sx of [-1, 1]) {
    const x = sx * cx;
    panels('z', x, -D, D, Y0, WY0); panels('z', x, -D, D, WY1, H);
    let a = -D;
    for (const [g0, g1] of [...glassRuns, [D, D]]) { if (g0 > a + 1e-3) panels('z', x, a, g0, WY0, WY1); a = g1; }
    ribs('z', x, -D + 0.4, D - 0.4, 0.5, WY0); ribs('z', x, -D + 0.4, D - 0.4, WY1, H);
    for (const [g0, g1] of glassRuns) {
      const gc = (g0 + g1) / 2, gl = g1 - g0;
      S.box(0.12, 0.1, gl + 0.2, K.base, x, WY0 - 0.02, gc); S.box(0.12, 0.1, gl + 0.2, K.base, x, WY1 + 0.02, gc); // sill and head
      S.box(0.1, WY1 - WY0, 0.08, K.base, x, (WY0 + WY1) / 2, gc); // the mullion between the panes (slimmer than the sill and head, so their side faces are not coplanar)
    }
  }
  // plinth strip round the foot of the walls, door jambs and the yellow trim round the doorway
  // (the front/back strips are 0.5 tall with their tops at 0.48, the side strips top at 0.46 and bottom at -0.04: no coplanar faces where they cross at the corners)
  S.box(2 * W + 0.1, 0.5, 0.1, K.base, 0, 0.23, -D - 0.02); S.box(0.1, 0.5, 2 * D + 0.1, K.base, -W - 0.02, 0.21, 0); S.box(0.1, 0.5, 2 * D + 0.1, K.base, W + 0.02, 0.21, 0);
  for (const [a0, a1] of [[-W - 0.02, -JE], [JE, W + 0.02]]) S.box(a1 - a0, 0.5, 0.09, K.base, (a0 + a1) / 2, 0.23, D - 0.005); // front strips: sunk 0.05 into the wall, proud 0.04, ending inside the jambs
  // the yellow door frame: two jambs standing on the floor up to the header beam, which sits on top of them (face to face, same outline front and back)
  for (const sx of [-1, 1]) S.box(0.3, DOORH + 0.15, T + 0.12, K.trim, sx * (DH + 0.15), (DOORH - 0.15) / 2, cz); // jambs: y -0.15 .. DOORH
  S.box(2 * DH + 0.6, 0.3, T + 0.12, K.trim, 0, DOORH + 0.15, cz); // the header beam: y DOORH .. DOORH + 0.3
  S.cyl(0.19, 0.19, 2 * DH + 0.3, 10, K.base, 0, DOORH + 0.34, DZ - 0.1, 0, 0, Math.PI / 2); // the roll drum the door winds up into
  for (const sx of [-1, 1]) S.box(0.12, 0.35, 0.2, K.base, sx * (DH + 0.05), DOORH + 0.425, DZ + 0.04 + 0.0 + 0.1); // brackets holding the drum ends to the wall (on top of the header)
  // the black and yellow hazard bands wrap the jambs, 0.03 proud of the inner/outer faces and the front/back faces
  for (let i = 0; i < 7; i++) for (const sx of [-1, 1]) S.box(0.36, 0.18, T + 0.18, i % 2 ? K.trim : K.stripe, sx * (DH + 0.15), 0.15 + i * 0.36, cz);
  // roof: a barrel vault (arc across the width, along the length), with alternating tones and darker purlins
  const hwR = W + 0.25, vault = 2.4, R = (hwR * hwR + vault * vault) / (2 * vault), alpha = Math.asin(hwR / R), cy = H + vault - R, LZ = D + 0.35;
  const RB = new Batch();
  /** A strip of the vault from angle a0 to a1, from z0 to z1, at radius r. */
  function strip(a0, a1, z0, z1, r) {
    const p = (a, z) => [r * Math.sin(a), cy + r * Math.cos(a), z];
    const v = [...p(a0, z0), ...p(a1, z0), ...p(a1, z1), ...p(a0, z0), ...p(a1, z1), ...p(a0, z1)];
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.computeVertexNormals();
    return geo;
  }
  const NS = 18;
  for (let i = 0; i < NS; i++) RB.add(strip(-alpha + 2 * alpha * i / NS, -alpha + 2 * alpha * (i + 1) / NS, -LZ, LZ, R), i % 2 ? K.roof2 : K.roof1);
  for (let k = 0; k <= 6; k++) { const z = -D + (2 * D) * k / 6; for (let i = 0; i < NS; i += 1) RB.add(strip(-alpha + 2 * alpha * i / NS, -alpha + 2 * alpha * (i + 1) / NS, z - 0.07, z + 0.07, R + 0.05), K.roofRib); }
  // the gable ends: the circle segment between the wall top and the roof, front and back
  const rr = R - 0.07, beta = Math.asin(W / rr), segPts = [new THREE.Vector2(-W, H)];
  for (let i = 0; i <= 12; i++) { const a = -beta + 2 * beta * i / 12; segPts.push(new THREE.Vector2(rr * Math.sin(a), cy + rr * Math.cos(a))); }
  segPts.push(new THREE.Vector2(W, H));
  const segGeo = new THREE.ExtrudeGeometry(new THREE.Shape(segPts), { depth: T, bevelEnabled: false });
  for (const [z, col] of [[D - T, K.wall1], [-D, K.wall2]]) S.add(segGeo, col, 0, 0, z);
  // the eaves: the vault sits 0.18-0.37 m above the side wall tops, which left a visible slit under it - a wedge on top of each side wall (the wall's own thickness wide) fills it,
  // its top 0.04 below the roof sheet, its ends meeting the gable segments edge to edge (it runs between them, z = +-(D - T))
  { const roofY = (x) => cy + Math.sqrt(R * R - x * x), xi = W - T;
    for (const [sx, col] of [[-1, K.wall2], [1, K.wall1]]) {
      const pts = [new THREE.Vector2(sx * xi, H), new THREE.Vector2(sx * W, H), new THREE.Vector2(sx * W, roofY(W) - 0.04), new THREE.Vector2(sx * xi, roofY(xi) - 0.04)];
      S.add(new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 2 * (D - T), bevelEnabled: false }), col, 0, 0, -(D - T));
    } }
  // the crane bench against the left wall: a cabinet with a wooden top and drawer fronts, a crane arm (post, boom, brace, chain and hook) standing on it at the back end, and an engine block under the hook
  { const bx = CRANEBENCH.x, bz = CRANEBENCH.z, L = CRANEBENCH.len, d = CRANEBENCH.d, fx = bx + d / 2 - 0.05, cxp = bx - 0.2, pz = bz - 0.9, ez = bz + 0.6;
    S.box(d - 0.1, 0.92, L - 0.2, K.bench, bx, 0.46, bz); // the cabinet (its top 0.02 into the top board)
    S.box(d, 0.08, L, K.benchTop, bx, 0.94, bz); // the top board, overhanging the cabinet all round (y 0.90 .. 0.98)
    for (const dz of [-0.9, 0, 0.9]) S.box(0.05, 0.3, 0.7, K.base, fx + 0.015, 0.5, bz + dz); // drawer fronts: sunk 0.01, proud 0.04
    S.box(0.5, 0.06, 0.5, K.steel, cxp, 0.98, pz); // the crane's base plate (y 0.95 .. 1.01: its foot 0.03 into the top board)
    S.cyl(0.07, 0.09, 1.28, 8, K.crane, cxp, 1.62, pz); // the post (up to 2.26, into the boom)
    S.box(0.1, 0.14, 1.8, K.crane, cxp, 2.25, pz + 0.8); // the boom (y 2.18 .. 2.32, z pz - 0.1 .. pz + 1.7)
    S.box(0.06, 0.06, 0.92, K.crane, cxp, 1.925, pz + 0.325, -Math.PI / 4, 0, 0); // the brace from the post up to the boom
    S.cyl(0.012, 0.012, 0.62, 5, K.steel, cxp, 1.89, ez); // the chain (its top 0.02 into the boom)
    S.box(0.1, 0.08, 0.1, K.stripe, cxp, 1.56, ez); // the hook block
    S.box(0.5, 0.36, 0.7, K.engine, cxp, 1.14, ez); // the engine block (y 0.96 .. 1.32: its foot 0.02 into the top board)
    for (const dz of [-0.22, 0, 0.22]) S.cyl(0.055, 0.055, 0.16, 8, K.engineHi, cxp - 0.12, 1.38, ez + dz); // three cylinder heads (to y 1.46)
    S.cyl(0.15, 0.15, 0.08, 10, K.steel, cxp, 1.14, ez + 0.35 + 0.02, Math.PI / 2, 0, 0); // the flywheel on the end of the block
    S.cyl(0.04, 0.04, 0.4, 6, K.steel, cxp + 0.17, 1.5, ez - 0.2); // the exhaust stack (its foot 0.02 into the block)
  }
  // the work counter against the back wall, a notice board and a hanging lamp above it
  S.box(3.2, 1.0, 0.6, K.counter, 0, 0.5, -cz + 0.5); S.box(3.4, 0.08, 0.8, K.counterTop, 0, 1.04, -cz + 0.45);
  for (const x of [-1, 0, 1]) S.box(0.9, 0.5, 0.05, K.base, x, 0.55, -cz + 0.815); // drawer fronts (sunk 0.01, proud 0.04)
  // the notice board stands 0.08 proud of the wall face (its front clears the inner ribs, which are proud by 0.04), the papers 0.025 proud of the board
  S.box(2.6, 1.3, 0.1, K.board, 0, 2.5, -cz + 0.155); S.box(0.7, 0.9, 0.06, K.paper, -0.75, 2.5, -cz + 0.2); S.box(1.2, 0.5, 0.06, K.paper, 0.5, 2.7, -cz + 0.2);
  S.box(1.0, 0.05, 0.06, K.trim, 0.5, 2.3, -cz + 0.2);
  S.cyl(0.02, 0.02, 5.75, 4, K.base, 0, 7.275, -cz + 1.7); S.cyl(0.1, 0.4, 0.3, 8, K.lamp, 0, 4.3, -cz + 1.7); // the lamp's cord now reaches the roof (it used to hang from nothing)
  // the tarp's steel frame (a fixed part of the hangar): four square beams hanging from the roof on four thin rods, over the spot where the covered machine stands (TARPFRAME), with a corner block on each corner,
  // and the tarp's top panel (canvas) across it at the beams' middle, its edges inside the beams. The pleated side curtains hang from it (render/tarp.js).
  { const F = TARPFRAME, b = F.beam, yc = F.bottom + b / 2, roofY = (x) => cy + Math.sqrt(R * R - x * x), xl = 2 * F.x, zl = F.z1 - F.z0, zm = (F.z0 + F.z1) / 2;
    for (const z of [F.z0, F.z1]) S.box(xl - b, b, b, K.base, 0, yc, z); // front and back beams, between the side beams (they own the corners: no shared faces)
    for (const x of [-F.x, F.x]) S.box(b, b, zl + b, K.base, x, yc, zm); // side beams, the full length
    for (const x of [-F.x, F.x]) for (const z of [F.z0, F.z1]) {
      S.box(b + 0.1, b + 0.08, b + 0.1, K.steel, x, yc, z); // the corner block: proud of the beams by 0.05 / 0.04 all round
      const top = roofY(Math.abs(x)), y0 = yc + b / 2 + 0.03; S.cyl(0.025, 0.025, top - y0, 6, K.steel, x, (top + y0) / 2, z); // the rod: from inside the block up into the roof sheet
    }
    S.box(xl - 0.16, 0.03, zl - 0.16, CANVAS, 0, yc, zm); } // the canopy, its edges sunk 0.05 into the beams
  // weathering: a few rust streaks running up from the plinth and down from the eaves (1.5 cm proud of the ridges)
  { const RUST = ['#7d665a', '#8a7263', '#6f625c'];
    for (let i = 0; i < 26; i++) {
      const up = i % 3 !== 0, h = 0.35 + 0.55 * Math.abs(jitter(i)), y = up ? 0.46 + h / 2 : H - 0.05 - h / 2, w = 0.06 + 0.07 * Math.abs(jitter(i + 9)), col = RUST[i % 3];
      if (i < 18) { const sx = i % 2 ? 1 : -1; S.box(0.012, h, w, col, sx * (W + 0.034), y, jitter(i * 3 + 1) * (D - 0.6)); }
      else if (i < 22) S.box(w, h, 0.012, col, jitter(i * 5) * (W - 0.8), y, -(D + 0.034));
      else S.box(w, h, 0.012, col, (i % 2 ? 1 : -1) * (DH + 0.9 + 1.4 * Math.abs(jitter(i))), y, D + 0.034);
    } }
  // rails beside and above the doorway, the roll-door guides
  for (const sx of [-1, 1]) {
    S.bev(0.12, DOORH + 0.45, 0.14, 0.02, K.steel, sx * (DH + 0.34), (DOORH + 0.45) / 2 - 0.05, D + 0.04);
    for (const y of [1.2, 3.4, 5.6]) S.bev(0.2, 0.09, 0.19, 0.015, K.base, sx * (DH + 0.36), y, D + 0.045);
  }
  S.bev(2 * DH + 0.98, 0.14, 0.17, 0.025, K.steel, 0, DOORH + 0.35, D + 0.045);
  // a lamp over the door: wall plate, arm, shade (its bulb is in the glass mesh, so it glows at night)
  const LY = DOORH + 0.78, LZL = D + 0.55;
  S.bev(0.3, 0.3, 0.08, 0.02, K.base, 0, LY + 0.08, D + 0.04);
  S.cyl(0.035, 0.035, 0.55, 6, K.steel, 0, LY + 0.12, D + 0.3, Math.PI / 2, 0, 0);
  S.cyl(0.09, 0.28, 0.2, 12, '#2f5f52', 0, LY + 0.06, LZL);
  // roof edge trim: a band round the two arched ends, a ridge cap and a gutter along each eave
  for (let i = 0; i < NS; i++) {
    const am = -alpha + 2 * alpha * (i + 0.5) / NS, chord = 2 * (R + 0.06) * Math.sin(alpha / NS) + 0.03;
    for (const z of [-LZ, LZ]) RB.add(chamferGeometry(chord, 0.2 + 0.006 * (i % 2), 0.11, 0.02), K.roofRib, (R + 0.02) * Math.sin(am), cy + (R + 0.02) * Math.cos(am), z, 0, 0, -am);
  }
  S.cyl(0.14, 0.14, 2 * LZ + 0.2, 8, K.roofRib, 0, cy + R + 0.06, 0, Math.PI / 2, 0, 0);
  for (const sx of [-1, 1]) {
    const x = sx * (R * Math.sin(alpha) + 0.05), y = cy + R * Math.cos(alpha) - 0.04;
    S.cyl(0.11, 0.11, 2 * LZ, 8, K.steel, x, y, 0, Math.PI / 2, 0, 0);
    S.cyl(0.06, 0.06, y - 0.4, 8, K.base, sx * (W + 0.1), (y - 0.4) / 2 + 0.4, -D + 0.25); // a down pipe
    S.cyl(0.06, 0.06, Math.abs(x) - W - 0.04, 8, K.base, sx * (W + 0.1 + (Math.abs(x) - W - 0.1) / 2), y - 0.07, -D + 0.25, 0, 0, Math.PI / 2);
  }
  g.add(S.mesh(MAT)); g.add(RB.mesh(ROOF));
  const tarp = createTarp(g);
  { const panes = [];
    for (const sx of [-1, 1]) for (const [g0, g1] of glassRuns) panes.push(new THREE.BoxGeometry(0.05, WY1 - WY0, g1 - g0).translate(sx * cx, (WY0 + WY1) / 2, (g0 + g1) / 2));
    panes.push(new THREE.BoxGeometry(0.2, 0.16, 0.2).translate(0, LY - 0.07, LZL)); // the door lamp's bulb
    g.add(new THREE.Mesh(mergeGeometries(panes), GLASS)); }

  // ---------- the roller door: slats hanging from the top of the doorway, rolling up into the header ----------
  const leaf = new THREE.Group(); leaf.position.set(0, DOORH, DZ); g.add(leaf);
  { const B = new Batch(), n = Math.round(DOORH / 0.25), h = DOORH / n;
    for (let i = 0; i < n; i++) B.box(2 * DH + 0.1, h - 0.03, 0.08, i % 2 ? K.door1 : K.door2, 0, -h * (i + 0.5), 0);
    B.box(2 * DH, 0.12, 0.14, K.base, 0, -DOORH + 0.08, 0.02); // the bottom bar (its top 0.02 above the slab, not level with it)
    for (const x of [-1.2, 1.2]) B.box(0.16, 0.3, 0.14, K.base, x, -DOORH + 0.4, 0.04); // lift handles
    leaf.add(B.mesh(MAT)); }

  // ---------- chains and the padlock across the doorway ----------
  const chainRoot = new THREE.Group(); g.add(chainRoot);
  const linkGeo = new THREE.TorusGeometry(0.065, 0.026, 4, 6);
  const CZ = D + 0.1, px = DH + 0.1;
  function chain(x0, y0, x1, y1, sag) {
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.round(len / 0.14), B = new Batch(), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const at = (u) => [x0 + (x1 - x0) * u - mx, y0 + (y1 - y0) * u - sag * (1 - (2 * u - 1) ** 2) - my];
    for (let i = 0; i <= n; i++) {
      const u = i / n, [x, y] = at(u), [xa, ya] = at(Math.max(0, u - 0.02)), [xb, yb] = at(Math.min(1, u + 0.02)), th = Math.atan2(yb - ya, xb - xa);
      _q.setFromAxisAngle(_zAxis, th);
      if (i % 2) _q.multiply(new THREE.Quaternion().setFromAxisAngle(_xAxis, Math.PI / 2));
      _e.setFromQuaternion(_q);
      B.add(linkGeo, C.iron, x, y, 0, _e.x, _e.y, _e.z, new THREE.Vector3(1.5, 1, 1));
    }
    const m = B.mesh(FADE), grp = new THREE.Group(); grp.add(m); grp.position.set(mx, my, CZ); chainRoot.add(grp);
    return grp;
  }
  const CK = DOORH / 5; // the chains and the padlock were drawn for a 5 m door: they spread over the taller doorway
  const chains = [chain(-px, 0.9 * CK, px, 3.9 * CK, 0.06), chain(px, 0.9 * CK, -px, 3.9 * CK, 0.06), chain(-px, 2.4 * CK, px, 2.4 * CK, 0.3)];
  // the chain anchor plates are bolted on the jambs' front faces for the chains only: they go away with the chains (otherwise they poke out past the jamb when seen from inside)
  const anchors = (() => { const B = new Batch(); for (const sx of [-1, 1]) for (const y of [0.9 * CK, 2.4 * CK, 3.9 * CK]) B.box(0.2, 0.22, 0.12, C.iron, sx * (DH + 0.15), y, CZ - 0.04);
    const m = B.mesh(MAT); g.add(m); return m; })();
  const LS = 2.6; // the padlock is the hut's padlock, scaled up
  const lock = new THREE.Group(); lock.position.set(0, 2.15 * CK, CZ + 0.1); lock.scale.setScalar(LS); chainRoot.add(lock);
  { const B = new Batch(); B.box(0.17, 0.2, 0.08, C.brass, 0, 0, 0); B.box(0.19, 0.05, 0.09, C.goldDark, 0, -0.09, 0); B.box(0.02, 0.05, 0.012, C.iron, 0, -0.02, 0.043); B.add(new THREE.SphereGeometry(0.014, 6, 4), C.iron, 0, 0.01, 0.043);
    lock.add(B.mesh(FADE)); }
  const shackle = new THREE.Group(); shackle.position.set(-0.052, 0.1, 0); lock.add(shackle);
  { const B = new Batch(); B.add(new THREE.TorusGeometry(0.052, 0.013, 5, 8, Math.PI), C.iron, 0.052, 0, 0); B.cyl(0.013, 0.013, 0.05, 5, C.iron, 0.104, -0.025, 0); B.cyl(0.013, 0.013, 0.05, 5, C.iron, 0, -0.025, 0);
    shackle.add(B.mesh(FADE)); }
  const key = new THREE.Mesh(keyGeometry(), keyMat); key.visible = false; lock.add(key);
  const KEYHOLE = new THREE.Vector3(0, -0.02, 0.043 + 0.1);

  g.updateMatrixWorld(true);
  placeOnPlanet(g, HANGAR_DIR, heightfield.groundHeight(HANGAR_DIR), HANGAR_SPIN);
  scene.add(g);
  g.updateMatrixWorld(true);

  // ---------- state and the unlock animation ----------
  let phase = 'locked', t = 0, rise = 0;
  const keyStart = new THREE.Vector3(), keyTilt = new THREE.Quaternion(), _qa = new THREE.Quaternion();
  const T_KEY = 0.9, T_TURN = 0.5, T_POP = 0.4, T_FALL = T_KEY + T_TURN + T_POP, T_DOOR = T_FALL + 0.55, T_END = T_DOOR + 2.2;
  const fall = chains.map((c, i) => ({ c, y0: c.position.y, x0: c.position.x, tilt: [0.5, 0.35, 0.8][i], spin: [0.3, -0.4, 0.12][i], delay: [0, 0.07, 0.14][i] }));
  const lockY0 = lock.position.y;

  const setRise = (r) => { rise = r; leaf.scale.y = Math.max(0.02, 1 - r); leaf.visible = r < 0.985; };
  function resetLocked() {
    phase = 'locked'; t = 0; setRise(0);
    chainRoot.visible = true; anchors.visible = true; key.visible = false; FADE.opacity = 1; FADE.transparent = false; keyMat.opacity = 1; keyMat.transparent = false;
    for (const f of fall) { f.c.position.set(f.x0, f.y0, CZ); f.c.rotation.set(0, 0, 0); }
    lock.position.set(0, lockY0, CZ + 0.1); lock.rotation.set(0, 0, 0); shackle.position.set(-0.052, 0.1, 0); shackle.rotation.set(0, 0, 0); key.scale.setScalar(1); key.parent !== lock && lock.add(key);
  }
  function setOpen() { phase = 'open'; setRise(1); chainRoot.visible = false; anchors.visible = false; key.visible = false; }
  resetLocked();

  function applyAnim() {
    if (t < T_KEY) {
      const u = ease(t / T_KEY); key.visible = true;
      key.position.lerpVectors(keyStart, KEYHOLE, u); key.position.y += 0.05 * Math.sin(u * Math.PI);
      key.quaternion.slerpQuaternions(keyTilt, _qa.identity(), u);
      key.scale.setScalar(1 / LS + (1 - 1 / LS) * u); // from hand size to the padlock's size
    } else {
      key.position.copy(KEYHOLE); key.quaternion.setFromAxisAngle(_zAxis, ease((t - T_KEY) / T_TURN) * (Math.PI / 2)); key.scale.setScalar(1);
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
    group: g, tarp,
    get phase() { return phase; },
    /** Night: the side windows glow warm (nf = 0 day .. 1 night). */
    setNight(nf) { GLASS.emissive.set('#ffb45c'); GLASS.emissiveIntensity = 0.95 * nf; GLASS.opacity = 0.45 + 0.4 * nf; },
    /** The collision door blocker stays until the roller door has rolled up high enough to walk under. */
    doorBlocked() { return phase === 'locked' || (phase === 'anim' && rise < 0.6); },
    /** Show the hangar as unlocked (instant: a loaded save) or locked again (a different save loaded). */
    setUnlocked(on) { if (on) { if (phase === 'locked') setOpen(); } else if (phase !== 'locked') resetLocked(); },
    /** E at the door with the key: `from` is a world point near your hand where the key starts. */
    startUnlock(from) {
      if (phase !== 'locked') return;
      phase = 'anim'; t = 0; g.updateMatrixWorld(true);
      keyStart.copy(lock.worldToLocal(from.clone()));
      keyTilt.setFromEuler(_e.set(0.5, -0.9, 0.4));
      key.visible = true; key.position.copy(keyStart); key.quaternion.copy(keyTilt); key.scale.setScalar(1 / LS);
    },
    update(dt) {
      if (phase !== 'anim') return;
      t += dt;
      if (t >= T_END) { setOpen(); return; }
      applyAnim();
    },
  };
}
