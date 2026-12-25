// The shop hut: a small low-poly wooden house with a striped awning over its door, a gold coin medallion on the gable and the shop
// counter, wall bench, closet and trophy shelf inside. Until you unlock it (src/game/hut.js) the door is closed and chained across with a brass padlock; unlocking plays
// a short animation (the key goes in, the shackle pops, the chains and the lock fall and fade, the door swings open).
// All the static wood is ONE merged mesh with vertex colours, so the whole hut costs a handful of draw calls.
import * as THREE from 'three';
import { placeOnPlanet } from './place.js';
import { HUT, HUT_DIR, HUT_SPIN, HUT_BENCH_SIDE } from '../world/landmarks.js';
import { keyGeometry, KEY_MAT } from './keyModel.js';
import { Batch, C, shade, jitter } from './batch.js';
import { addWallBench, addCloset, closetDoor } from './hutFurniture.js';

const _q = new THREE.Quaternion(), _e = new THREE.Euler();

const ease = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const clamp01 = (u) => Math.max(0, Math.min(1, u));

export const DOOR_OPEN = 1.9; // radians the door swings (inward)
const CLOSET_OPEN = 1.75; // radians the closet's doors swing (outward)

export function createHut(scene, heightfield) {
  const { hw: W, hd: D, t: T, wallH: H, ridgeH: RH, doorHalf: DH, doorH: DOORH } = HUT;
  const g = new THREE.Group();
  const MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const FADE = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }); // chains and the padlock (they fade out)
  const keyMat = KEY_MAT.clone();
  const hingeSide = -HUT_BENCH_SIDE; // the door's hinge is on the side away from the workbench (+1 = local +x)

  // ---------- the static hut ----------
  const S = new Batch();
  /** Vertical planks (alternating tones) filling [a0,a1] x [y0,y1] of a wall running along x (at z = fixed) or along z (at x = fixed); `holes` cut windows. */
  let tone = 0;
  function planks(axis, fixed, a0, a1, y0, y1, thick, holes = []) {
    const n = Math.max(1, Math.round((a1 - a0) / 0.29)), w = (a1 - a0) / n;
    for (let i = 0; i < n; i++) {
      const col = shade(i % 2 ? C.wood2 : C.wood1, 0.11 * jitter(tone++)); // every plank its own tone
      // cut the plank exactly at the window edges (a plank half in the hole is split, never left sticking into it or leaving a gap round the frame)
      const cuts = [a0 + w * i, a0 + w * (i + 1)];
      for (const h of holes) for (const e of [h.a0, h.a1]) if (e > cuts[0] + 1e-4 && e < cuts[cuts.length - 1] - 1e-4) cuts.push(e);
      cuts.sort((p, q) => p - q);
      for (let k = 0; k + 1 < cuts.length; k++) {
        const c = (cuts[k] + cuts[k + 1]) / 2, ww = cuts[k + 1] - cuts[k];
        let segs = [[y0, y1]];
        for (const h of holes) if (c > h.a0 && c < h.a1) segs = segs.flatMap(([s0, s1]) => { const o = []; if (h.y0 > s0) o.push([s0, Math.min(h.y0, s1)]); if (h.y1 < s1) o.push([Math.max(h.y1, s0), s1]); return o; });
        for (const [s0, s1] of segs) {
          if (axis === 'x') S.bev(ww, s1 - s0, thick, 0.018, col, c, (s0 + s1) / 2, fixed); // chamfered: a groove shows between planks
          else S.bev(thick, s1 - s0, ww, 0.018, col, fixed, (s0 + s1) / 2, c);
        }
      }
    }
  }
  const WIN_Y0 = 1.25, WIN_Y1 = 2.2;
  const winBack = { a0: -0.8, a1: 0.8, y0: WIN_Y0, y1: WIN_Y1 };
  // side windows: the left one at the front (the trophy shelf stands further back), the right one above the wall bench
  const winLeft = { a0: 1.7, a1: 2.5, y0: WIN_Y0, y1: WIN_Y1 }, winRight = { a0: 0.45, a1: 1.35, y0: WIN_Y0, y1: WIN_Y1 };
  // front wall (door gap in the middle), back wall (window), side walls (a window each)
  planks('x', D - T / 2, -W, -DH, -0.5, H, T); planks('x', D - T / 2, DH, W, -0.5, H, T); planks('x', D - T / 2, -DH, DH, DOORH, H, T);
  planks('x', -D + T / 2, -W, W, -0.5, H, T, [winBack]);
  planks('z', -(W - T / 2), -D + T, D - T, -0.5, H, T, [winLeft]); planks('z', W - T / 2, -D + T, D - T, -0.5, H, T, [winRight]);
  // gables (front and back): a triangle from the wall top to the ridge
  // (its slope sits SINK below the roof's top surface, inside the boards, so it is never coplanar with them; its base ends where the corner plates take over)
  const SINK = 0.09, tanA = (RH - H) / W, triX = (RH - H - SINK) / tanA;
  const tri = new THREE.Shape(); tri.moveTo(-triX, 0); tri.lineTo(triX, 0); tri.lineTo(0, RH - H - SINK); tri.closePath();
  const triGeo = new THREE.ExtrudeGeometry(tri, { depth: T, bevelEnabled: false });
  S.add(triGeo, C.wood1, 0, H, D - T); S.add(triGeo, C.wood2, 0, H, -D);
  for (const z of [D + 0.005, -D + T - 0.005]) for (const x of [-1.4, -0.7, 0.7, 1.4]) { // dark battens on the gable ends
    const hgt = (RH - H) * (1 - Math.abs(x) / W) - 0.12; S.bev(0.07, hgt, 0.03, 0.008, C.dark, x, H + hgt / 2 + 0.05, z);
  }
  // corner posts, top plates, base trim
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.bev(0.26, H + 0.55, 0.26, 0.035, C.dark, sx * (W - 0.1), (H - 0.55) / 2 + 0.0, sz * (D - 0.1));
  // (the roof drops away toward the eaves, so a plate must stay under its boards: the front/back plates are full height only in the middle, lower at the corners, and the side plates top out at the wall top)
  { const mid = W - 0.3, endW = 0.3 + 0.02;
    for (const sz of [-1, 1]) {
      S.bev(2 * mid, 0.13, 0.28, 0.02, C.dark, 0, H + 0.03, sz * (D - 0.1));
      for (const sx of [-1, 1]) S.box(endW, 0.13, 0.28, C.dark, sx * (mid + endW / 2), H - 0.075, sz * (D - 0.1));
    }
    for (const sx of [-1, 1]) S.box(0.26, 0.13, 2 * D, C.dark, sx * (W - 0.11), H - 0.075, 0); }
  S.box(2 * W + 0.08, 0.16, 0.05, C.dark, 0, 0.09, D + 0.02); S.box(2 * W + 0.08, 0.16, 0.05, C.dark, 0, 0.09, -D - 0.02);
  // door frame: two posts and a header, a threshold step
  // (the posts reach 1 cm into the doorway and the header 1 cm below the door top, so their faces are never coplanar with the plank ends cut at +-DH and at DOORH)
  for (const sx of [-1, 1]) S.bev(0.15, DOORH + 0.1, T + 0.1, 0.022, C.dark, sx * (DH + 0.065), (DOORH + 0.1) / 2 - 0.05, D - T / 2);
  S.bev(2 * DH + 0.28, 0.17, T + 0.1, 0.022, C.dark, 0, DOORH + 0.075, D - T / 2);
  S.bev(2 * DH + 0.5, 0.06, T + 0.16, 0.018, C.wood2, 0, DOORH + 0.175, D - T / 2); // a drip board over the door
  for (const sx of [-1, 1]) for (const y of [0.3, 1.0, 1.75]) S.add(new THREE.SphereGeometry(0.022, 6, 4), C.iron, sx * (DH + 0.075), y, D + 0.052); // nail heads
  { const B = new Batch(); // (its own mesh: the porch takes the shadows that fall in front of the door)
    B.bev(2 * DH + 0.6, 0.1, 0.62, 0.025, C.stone, 0, -0.02, D + 0.3); // the stone step
    for (let i = 0; i < 6; i++) B.bev((2 * DH + 0.36) / 6, 0.06, 0.44, 0.012, shade(i % 2 ? C.floor1 : C.floor2, 0.08 * jitter(i + 40)), -(DH + 0.18) + ((2 * DH + 0.36) / 6) * (i + 0.5), 0.025, D + 0.23); // porch boards
    const step = B.mesh(MAT); step.userData.shadow = 'receive'; g.add(step); }
  // windows: frame, sill; the back one has open shutters
  const GLASS = new THREE.MeshLambertMaterial({ color: '#bfe6f2', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }), panes = [];
  function windowFrame(axis, fixed, hole, outward) {
    // ONE frame lining the opening: four jambs INSIDE the hole, as deep as the wall (a hair proud of both faces); planks are cut at the hole edges, so nothing overlaps.
    const cx = (hole.a0 + hole.a1) / 2, cy = (hole.y0 + hole.y1) / 2, w = hole.a1 - hole.a0, h = hole.y1 - hole.y0, f = 0.07, d = T + 0.04;
    const at = (a, y, ww, hh, dd, col = C.dark, off = 0) => (axis === 'x' ? S.box(ww, hh, dd, col, a, y, fixed + off) : S.box(dd, hh, ww, col, fixed + off, y, a));
    at(cx, hole.y1 - f / 2, w, f, d); at(cx, hole.y0 + f / 2, w, f, d); // top and bottom jambs
    at(hole.a0 + f / 2, cy, f, h - 2 * f, d); at(hole.a1 - f / 2, cy, f, h - 2 * f, d); // left and right jambs
    // one mullion cross in the glass plane, running into the jambs
    at(cx, cy, w - 2 * f + 0.02, 0.035, 0.035); at(cx, cy, 0.035, h - 2 * f + 0.02, 0.035);
    // the sill: one ledge under the bottom jamb, sticking out on the outside (and a short one inside)
    const sb = 0.05, wall = T / 2 + 0.02;
    for (const [side, out] of [[outward, 0.12], [-outward, 0.05]]) at(cx, hole.y0 - sb / 2, w + 0.16, sb, out + wall, C.wood1, side * (out + wall) / 2);
    at(cx, hole.y1 + 0.045, w + 0.22, 0.09, 0.09, C.wood2, outward * (T / 2 + 0.02)); // a lintel board over the window, outside
    for (const s of [-1, 1]) at(cx + s * (w / 2 - 0.02), hole.y0 - 0.12, 0.06, 0.1, 0.09, C.dark, outward * (T / 2 + 0.03)); // two little brackets under the sill
    // a glass pane in the middle of the wall thickness, inside the jambs
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w - 2 * f, h - 2 * f), GLASS);
    if (axis === 'x') pane.position.set(cx, cy, fixed); else { pane.rotation.y = Math.PI / 2; pane.position.set(fixed, cy, cx); }
    panes.push(pane);
  }
  windowFrame('x', -D + T / 2, winBack, -1);
  windowFrame('z', -(W - T / 2), winLeft, -1); windowFrame('z', W - T / 2, winRight, 1);
  // open shutters on the back, hinged on the outer edge of the frame, swung out away from the wall
  for (const sx of [-1, 1]) {
    const hx = sx * (0.8 + 0.04), hz = -D - 0.06, len = 0.78, ang = 0.4, dx = sx * Math.cos(ang), dz = -Math.sin(ang);
    S.bev(len, 0.95, 0.04, 0.01, C.dark, hx + dx * len / 2, (WIN_Y0 + WIN_Y1) / 2, hz + dz * len / 2, 0, sx * ang, 0);
    for (let i = 0; i < 6; i++) S.box(len - 0.16, 0.085, 0.075, C.wood2, hx + dx * len / 2, WIN_Y0 + 0.1 + 0.15 * i, hz + dz * len / 2, 0, sx * ang, 0); // louvres
    for (const hy of [WIN_Y0 + 0.2, WIN_Y1 - 0.2]) S.box(0.08, 0.1, 0.08, C.dark, hx, hy, hz + 0.02);
  }
  for (const p of panes) g.add(p);
  // floor of planks along z
  { const nx = 12, w = (2 * (W - T)) / nx; for (let i = 0; i < nx; i++) S.box(w, 0.2, 2 * (D - T) + 0.1, i % 2 ? C.floor2 : C.floor1, -(W - T) + w * (i + 0.5), -0.05, 0); }
  // roof: two boarded slopes under rows of wooden shingles, a ridge cap, fascia boards at the eaves and barge boards on the gables
  const a = Math.atan2(RH - H, W), ca = Math.cos(a), sa = Math.sin(a), over = 0.5, roofLen = 2 * D + 0.9, Ls = (W + over) / ca;
  /** A board on a slope: `sc` metres down from the ridge, `n` metres out from the boards' top face, tilted `lift` rad up at its lower end. */
  const onRoof = (side, sc, n, z, len, th, width, col, c = 0.012, lift = 0) =>
    S.bev(len, th, width, c, col, side * (sc * ca + n * sa), RH - sc * sa + n * ca, z, 0, 0, -side * (a - lift));
  const rows = 8, step = (Ls - 0.06) / rows, cols = Math.round(roofLen / 0.46), cw = (roofLen - 0.04) / cols;
  for (const side of [-1, 1]) {
    S.box(Ls, 0.1, roofLen, C.roof2, side * (Ls / 2 * ca - sa * 0.05), RH - Ls / 2 * sa - ca * 0.05, 0, 0, 0, -side * a);
    for (let r = 0; r < rows; r++) {
      const sc = 0.06 + step * (r + 0.5), shift = r % 2 ? cw / 2 : 0;
      for (let i = 0; i <= (r % 2 ? cols - 1 : cols - 1); i++) {
        let z0 = -(roofLen - 0.04) / 2 + cw * i + shift, z1 = z0 + cw;
        if (r % 2 && i === cols - 1) z1 = (roofLen - 0.04) / 2;
        if (r % 2 && i === 0) z0 = -(roofLen - 0.04) / 2;
        const k = r * 31 + i + (side > 0 ? 500 : 0);
        onRoof(side, sc, 0.062, (z0 + z1) / 2, step + 0.07, 0.05, z1 - z0 - 0.018, shade(i % 3 ? C.roof1 : C.roof2, 0.16 * jitter(k)), 0.012, 0.07);
      }
    }
    onRoof(side, Ls, -0.05, 0, 0.07, 0.14, roofLen + 0.02, C.dark);
    for (const sz of [-1, 1]) onRoof(side, Ls / 2 + 0.02, -0.02, sz * (roofLen / 2 + 0.012), Ls + 0.02, 0.15, 0.065, C.dark);
    for (let i = 0; i < 8; i++) onRoof(side, 0.15, 0.13 + 0.008 * (i % 2), -(roofLen / 2) + (roofLen / 8) * (i + 0.5), 0.36, 0.055, roofLen / 8 - 0.012, shade(C.roof2, -0.14 + 0.06 * jitter(i)), 0.014, 0.04); // the ridge cap
  }
  // the inside of the roof: a lining of boards under the roof boards from the ridge to the wall (tucked 2 cm into them), so you see wood from inside, not the dark underside
  for (const side of [-1, 1]) { const off = 0.1055, len = W / ca, sc = len / 2;
    S.box(len, 0.06, 2 * (D - T) + 0.04, C.wood1, side * (sc * ca - sa * off), RH - sc * sa - ca * off, 0, 0, 0, -side * a); }
  S.box(0.2, 0.2, roofLen + 0.09, C.dark, 0, RH + 0.04, 0, 0, 0, Math.PI / 4);
  for (const z of [-2.4, -1.2, 0, 1.2, 2.4]) S.box(2 * (W - T) + 0.1, 0.13, 0.13, C.dark, 0, H - 0.06, z); // tie beams
  // awning over the door: red / cream stripes sloping down away from the wall, a scalloped valance, two brackets
  { const aw = DH + 0.2, nStr = 8, sw = (2 * aw) / nStr, len = 1.1, tilt = Math.atan2(0.3, len);
    for (let i = 0; i < nStr; i++) {
      const col = i % 2 ? C.cream : C.red, x = -aw + sw * (i + 0.5);
      S.box(sw, 0.04, Math.hypot(len, 0.3), col, x, 2.52 - 0.15, D + len / 2, tilt, 0, 0);
      S.box(sw, 0.13, 0.03, col, x, 2.155, D + len + 0.01);
      S.add(new THREE.CylinderGeometry(sw / 2 - 0.006, sw / 2 - 0.006, 0.022, 10, 1, false, -Math.PI / 2, Math.PI), col, x, 2.1, D + len + 0.01, Math.PI / 2, 0, 0); // the scallop
    }
    S.cyl(0.022, 0.022, 2 * aw + 0.1, 6, C.dark, 0, 2.235, D + len + 0.01, 0, 0, Math.PI / 2); // the awning's front rod
    for (const sx of [-1, 1]) S.box(0.05, 0.05, 1.25, C.dark, sx * (aw - 0.06), 2.2, D + 0.6, tilt, 0, 0);
  }
  // the counter: against the back wall, with goods on it; shelves with sacks and jars; tools on the right wall; a lantern
  { const cz = HUT.counterZ - 0.05, ch = HUT.counterHalf;
    S.box(2 * ch, 0.88, 0.7, C.wood1, 0, 0.44, cz);
    S.bev(2 * ch + 0.14, 0.07, 0.85, 0.018, C.dark, 0, 0.915, cz + 0.02);
    for (let i = -2; i <= 2; i++) S.box(0.5, 0.5, 0.02, C.dark, i * 0.58, 0.45, cz + 0.36);
    // goods: a small shovel, a sack of sand, a bucket, a brass bell, a ledger
    S.box(0.5, 0.025, 0.025, C.wood2, -1.0, 0.97, cz + 0.05, 0, 0.4, 0); S.box(0.16, 0.012, 0.13, C.metal, -0.74, 0.97, cz + 0.11, 0, 0.4, 0);
    S.add(new THREE.SphereGeometry(0.2, 8, 6), C.burlap, 0.55, 1.12, cz, 0, 0, 0, new THREE.Vector3(1, 0.95, 0.85)); S.cyl(0.05, 0.08, 0.1, 7, C.burlap, 0.55, 1.33, cz); S.box(0.13, 0.02, 0.13, C.rope, 0.55, 1.29, cz, 0, 0.5, 0);
    S.cyl(0.13, 0.1, 0.24, 9, C.pail, 1.1, 1.06, cz); S.cyl(0.115, 0.115, 0.02, 9, C.sand, 1.1, 1.19, cz); // sand heaped 1.5 cm above the rim (its top was coplanar with the pail top: z-fighting)
    S.add(new THREE.SphereGeometry(0.07, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), C.brass, -0.2, 0.95, cz + 0.2); S.cyl(0.012, 0.012, 0.03, 4, C.brass, -0.2, 1.03, cz + 0.2);
    S.box(0.3, 0.04, 0.22, C.cream, 0.15, 0.97, cz + 0.2, 0, 0.3, 0); S.box(0.3, 0.02, 0.22, C.red, 0.15, 0.955, cz + 0.2, 0, 0.3, 0);
  }
  // back wall: shelves with sacks and jars left of the counter (the closet stands in the right corner)
  for (const sx of [-1]) for (const y of [1.3, 1.95]) {
    S.box(0.95, 0.05, 0.2, C.dark, sx * 2.55, y, -D + T + 0.1);
    if (y === 1.3) { S.add(new THREE.SphereGeometry(0.15, 7, 5), C.burlap, sx * 2.4, y + 0.16, -D + T + 0.12, 0, 0, 0, new THREE.Vector3(1, 0.9, 0.8)); S.cyl(0.09, 0.09, 0.2, 7, C.glass, sx * 2.8, y + 0.13, -D + T + 0.1); }
    else { S.cyl(0.08, 0.08, 0.16, 7, C.pail, sx * 2.35, y + 0.11, -D + T + 0.1); S.cyl(0.07, 0.07, 0.14, 7, C.red, sx * 2.6, y + 0.1, -D + T + 0.1); S.box(0.2, 0.12, 0.14, C.wood2, sx * 2.9, y + 0.09, -D + T + 0.1); }
  }
  // the right wall's tools on pegs hang on the front wall inside, right of the door (a shovel, a broom, a saw)
  { const z = D - T - 0.04, x0 = 1.9;
    S.box(1.5, 0.03, 0.03, C.dark, x0 + 0.75, 1.7, z + 0.01);
    S.box(0.04, 1.3, 0.03, C.wood2, x0 + 0.2, 1.05, z); S.box(0.22, 0.28, 0.02, C.metal, x0 + 0.2, 0.32, z + 0.005);
    S.box(0.035, 1.2, 0.03, C.wood2, x0 + 0.65, 1.1, z); S.box(0.28, 0.2, 0.04, C.rope, x0 + 0.65, 0.46, z + 0.01);
    S.box(0.5, 0.1, 0.015, C.metal, x0 + 1.15, 1.35, z + 0.005); S.box(0.12, 0.08, 0.03, C.dark, x0 + 1.42, 1.35, z + 0.005);
  }
  // the wall bench (right wall) and the closet (back right corner)
  addWallBench(S); addCloset(S);
  // beams hold a lantern over the middle
  S.cyl(0.006, 0.006, 0.25, 4, C.iron, 0, H - 0.2, -0.3);
  S.box(0.05, 0.05, 0.16, C.iron, 0, 3.6, D + 0.08); // the arm the coin hangs from
  const staticMesh = S.mesh(MAT); g.add(staticMesh);
  { const p = staticMesh.geometry.attributes.position, c = staticMesh.geometry.attributes.color; // weathering: the wood is darker toward the ground
    for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.2 * clamp01(p.getY(i) / 1.4); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } }
  const closetL = closetDoor(-1, MAT), closetR = closetDoor(1, MAT); g.add(closetL, closetR); // the closet's doors swing open while its menu is up
  const L = new Batch(); // the lantern's glow
  L.cyl(0.07, 0.06, 0.16, 6, '#ffd27a', 0, 0, 0); L.cyl(0.085, 0.085, 0.02, 6, C.dark, 0, 0.09, 0); L.cyl(0.07, 0.07, 0.02, 6, C.dark, 0, -0.09, 0);
  const lamp = L.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })); lamp.position.set(0, H - 0.43, -0.3); g.add(lamp);

  // ---------- the coin medallion on the gable ----------
  const sign = new THREE.Group(); sign.position.set(0, 3.12, D + 0.1); g.add(sign);
  { const B = new Batch();
    B.cyl(0.4, 0.4, 0.06, 20, C.gold, 0, 0, 0, Math.PI / 2); B.add(new THREE.TorusGeometry(0.4, 0.03, 5, 20), C.goldDark, 0, 0, 0);
    B.add(new THREE.TorusGeometry(0.27, 0.016, 4, 18), C.goldDark, 0, 0, 0.035); B.box(0.08, 0.34, 0.02, C.goldDark, 0, 0, 0.04);
    B.cyl(0.255, 0.255, 0.078, 20, shade(C.gold, 0.18), 0, 0, 0, Math.PI / 2); // a raised centre
    for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2; B.add(new THREE.SphereGeometry(0.024, 6, 4), shade(C.gold, 0.25), Math.cos(t) * 0.335, Math.sin(t) * 0.335, 0.032); }
    B.add(new THREE.TorusGeometry(0.045, 0.012, 5, 10), C.iron, 0, 0.45, 0);
    sign.add(B.mesh(MAT)); }

  // ---------- the door ----------
  const leaf = new THREE.Group(); // pivots at the hinge edge
  const lw = 2 * DH - 0.04, ex = -hingeSide; // the leaf extends from the hinge toward +x (hinge at -x) or -x
  leaf.position.set(hingeSide * (DH - 0.02), 0, D - 0.08);
  { const B = new Batch(), n = 6, w = lw / n, h = DOORH - 0.04;
    for (let i = 0; i < n; i++) B.bev(w, h, 0.08, 0.012, shade(i % 2 ? C.wood2 : C.wood1, 0.1 * jitter(i + 80)), ex * (w * (i + 0.5)), h / 2 + 0.02, 0);
    for (const y of [0.4, 1.65]) B.bev(lw, 0.14, 0.035, 0.01, C.dark, ex * lw / 2, y, 0.055);
    B.box(0.12, Math.hypot(1.25, lw - 0.1), 0.03, C.dark, ex * lw / 2, 1.03, 0.058, 0, 0, ex * Math.atan2(lw - 0.1, 1.25) * -1 + 0);
    for (const y of [0.4, 1.65]) { B.bev(0.55, 0.07, 0.04, 0.01, C.iron, ex * 0.285, y, 0.066); for (const x of [0.08, 0.28, 0.48]) B.add(new THREE.SphereGeometry(0.018, 6, 4), C.metal, ex * x, y, 0.09); } // hinge straps and rivets
    B.add(new THREE.TorusGeometry(0.06, 0.012, 4, 8), C.iron, ex * (lw - 0.16), 1.0, 0.075); B.box(0.07, 0.14, 0.02, C.iron, ex * (lw - 0.16), 1.0, 0.06);
    leaf.add(B.mesh(MAT)); }
  g.add(leaf);

  // ---------- chains and the padlock across the doorway ----------
  const chainRoot = new THREE.Group(); g.add(chainRoot);
  const linkGeo = new THREE.TorusGeometry(0.03, 0.012, 4, 6);
  const CZ = D + 0.085;
  /** A chain from (x0,y0) to (x1,y1) in the doorway plane, sagging by `sag`; built around its middle so the whole chain can tumble about it. */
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
    const m = B.mesh(FADE), grp = new THREE.Group(); grp.add(m); grp.position.set(mx, my, CZ); chainRoot.add(grp);
    return grp;
  }
  const px = DH + 0.1;
  const chains = [chain(-px, 0.45, px, 1.85, 0.02), chain(px, 0.45, -px, 1.85, 0.02), chain(-px, 1.27, px, 1.27, 0.09)];
  { const B = new Batch(); for (const sx of [-1, 1]) for (const y of [0.45, 1.27, 1.85]) B.box(0.1, 0.1, 0.03, C.iron, sx * px, y, CZ - 0.02); // the plates the chains hang from
    g.add(B.mesh(MAT)); }
  // the padlock hangs on the crossing of the chains
  const lock = new THREE.Group(); lock.position.set(0, 1.13, CZ + 0.03); chainRoot.add(lock);
  { const B = new Batch(); B.box(0.17, 0.2, 0.08, C.brass, 0, 0, 0); B.box(0.19, 0.05, 0.09, C.goldDark, 0, -0.09, 0); B.box(0.02, 0.05, 0.012, C.iron, 0, -0.02, 0.043); B.add(new THREE.SphereGeometry(0.014, 6, 4), C.iron, 0, 0.01, 0.043);
    lock.add(B.mesh(FADE)); }
  const shackle = new THREE.Group(); shackle.position.set(-0.052, 0.1, 0); lock.add(shackle); // pivots on its left leg
  { const B = new Batch(); B.add(new THREE.TorusGeometry(0.052, 0.013, 5, 8, Math.PI), C.iron, 0.052, 0, 0); B.cyl(0.013, 0.013, 0.05, 5, C.iron, 0.104, -0.025, 0); B.cyl(0.013, 0.013, 0.05, 5, C.iron, 0, -0.025, 0);
    shackle.add(B.mesh(FADE)); }
  const key = new THREE.Mesh(keyGeometry(), keyMat); key.visible = false; lock.add(key);
  const KEYHOLE = new THREE.Vector3(0, -0.02, 0.043 + 0.1); // where the key's bow ends up, shaft pointing into the lock

  g.updateMatrixWorld(true);
  placeOnPlanet(g, HUT_DIR, heightfield.groundHeight(HUT_DIR), HUT_SPIN);
  scene.add(g);
  g.updateMatrixWorld(true);

  // ---------- state and the unlock animation ----------
  let phase = 'locked', t = 0, doorAngle = 0, clock = 0, closetOpen = false, closetAngle = 0;
  const keyStart = new THREE.Vector3(), keyTilt = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _z = new THREE.Vector3(0, 0, 1);
  const T_KEY = 0.9, T_TURN = 0.5, T_POP = 0.4, T_FALL = T_KEY + T_TURN + T_POP, T_DOOR = T_FALL + 0.55, T_END = T_DOOR + 1.2;
  const fall = chains.map((c, i) => ({ c, y0: c.position.y, x0: c.position.x, tilt: [0.5, 0.35, 0.8][i], spin: [0.4, -0.5, 0.15][i], delay: [0, 0.07, 0.14][i] }));
  const lockY0 = lock.position.y;

  function resetLocked() {
    phase = 'locked'; t = 0; doorAngle = 0; leaf.rotation.y = 0;
    chainRoot.visible = true; key.visible = false; FADE.opacity = 1; FADE.transparent = false; keyMat.opacity = 1; keyMat.transparent = false;
    for (const f of fall) { f.c.position.set(f.x0, f.y0, CZ); f.c.rotation.set(0, 0, 0); }
    lock.position.set(0, lockY0, CZ + 0.03); lock.rotation.set(0, 0, 0); shackle.position.set(-0.052, 0.1, 0); shackle.rotation.set(0, 0, 0); key.parent !== lock && lock.add(key);
  }
  function setOpen() { phase = 'open'; doorAngle = DOOR_OPEN; leaf.rotation.y = -hingeSide * DOOR_OPEN; chainRoot.visible = false; key.visible = false; }
  resetLocked();

  function applyAnim() {
    // 1: the key flies in from your hand and goes into the padlock, 2: it turns, 3: the shackle pops open
    if (t < T_KEY) {
      const u = ease(t / T_KEY); key.visible = true;
      key.position.lerpVectors(keyStart, KEYHOLE, u); key.position.y += 0.05 * Math.sin(u * Math.PI);
      key.quaternion.slerpQuaternions(keyTilt, _qa.identity(), u);
    } else {
      key.position.copy(KEYHOLE); key.quaternion.setFromAxisAngle(_z, ease((t - T_KEY) / T_TURN) * (Math.PI / 2));
    }
    const pop = ease((t - T_KEY - T_TURN) / T_POP);
    shackle.position.y = 0.1 + 0.045 * pop; shackle.rotation.y = -2.0 * pop;
    // 4: the lock and the chains drop and fade
    const tau = t - T_FALL;
    if (tau > 0) {
      FADE.transparent = true; keyMat.transparent = true;
      const op = 1 - clamp01((tau - 0.5) / 0.7); FADE.opacity = op; keyMat.opacity = op;
      const drop = (tt, y0) => Math.min(y0 - 0.1, 0.5 * 9 * tt * tt);
      lock.position.y = lockY0 - drop(tau, lockY0); lock.rotation.x = Math.min(1.1, 1.4 * tau * tau) ; lock.rotation.z = 0.5 * Math.min(tau, 0.6);
      for (const f of fall) {
        const tt = Math.max(0, tau - f.delay);
        f.c.position.y = f.y0 - drop(tt, f.y0); f.c.rotation.x = f.tilt * Math.min(1, tt * 2.2); f.c.rotation.z = f.spin * Math.min(1, tt * 1.5);
      }
      if (op <= 0) { chainRoot.visible = false; key.visible = false; }
    }
    // 5: the door swings open
    if (t > T_DOOR) { doorAngle = ease((t - T_DOOR) / (T_END - T_DOOR)) * DOOR_OPEN; leaf.rotation.y = -hingeSide * doorAngle; }
  }

  return {
    group: g,
    get phase() { return phase; },
    /** Night: the windows glow warm (nf = 0 day .. 1 night). */
    setNight(nf) { GLASS.emissive.set('#ffb45c'); GLASS.emissiveIntensity = 0.95 * nf; GLASS.opacity = 0.22 + 0.55 * nf; },
    /** The collision door blocker stays until the door has swung out of the doorway. */
    doorBlocked() { return phase === 'locked' || (phase === 'anim' && doorAngle < 0.5); },
    /** Show the hut as unlocked (instant: a loaded save) or locked again (a different save loaded). */
    setUnlocked(on) {
      if (on) { if (phase === 'locked') setOpen(); } else if (phase !== 'locked') resetLocked();
    },
    /** Open (or close) the closet's doors: while its menu is up. */
    setClosetOpen(on) { closetOpen = !!on; },
    /** E at the door with the key: `from` is a world point near your hand where the key starts. */
    startUnlock(from) {
      if (phase !== 'locked') return;
      phase = 'anim'; t = 0; g.updateMatrixWorld(true);
      keyStart.copy(lock.worldToLocal(from.clone()));
      keyTilt.setFromEuler(_e.set(0.5, -0.9, 0.4));
      key.visible = true; key.position.copy(keyStart); key.quaternion.copy(keyTilt);
    },
    update(dt) {
      clock += dt; sign.rotation.y = Math.sin(clock * 1.1) * 0.18;
      const ct = closetOpen ? CLOSET_OPEN : 0;
      if (closetAngle !== ct) { closetAngle += Math.sign(ct - closetAngle) * Math.min(Math.abs(ct - closetAngle), dt * 4.5); closetL.rotation.y = -closetAngle; closetR.rotation.y = closetAngle; }
      if (phase !== 'anim') return;
      t += dt;
      if (t >= T_END) { setOpen(); return; }
      applyAnim();
    },
  };
}
