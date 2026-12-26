// Solid things on the island: palm trunks, hourglass pillars, the workbench, the evaporator (and its reserve water tank once bought), the shop hut (wall segments, the counter, the wall bench, the closet, the trophy
// shelf, a door blocker that is switched off once the hut is unlocked) and the cauldron. Obstacles with a finite `top` (kind 'ring')
// can be jumped over; none are in use right now.
import * as THREE from 'three';
import { LAIR_ROCKS, lairPoint, PALM_SPOTS, HOURGLASS_PILLARS, WORKBENCH_DIR, EVAPORATOR_DIR, EVAP_TANK_DIR, CAULDRON_DIR, HUT, HUT_INSIDE, HANGAR, TARPFRAME, CRANEBENCH, GUNSHOP, hutPoint, hangarPoint, gunshopPoint, dirFromPole, groundDistance } from './landmarks.js';
import { PLANET_RADIUS as R } from '../config.js';
import { DOCKS } from '../game/ferry.js';
import { LAIR_BARREL_DIR, LAIR_BARREL_SOLID } from '../game/lair.js';
import { segEnds, SEGMENTS } from '../game/barricade.js';
import { BARRICADE } from '../config.js';

export const PLAYER_RADIUS = 0.35;
export const HUT_DOOR_ID = 'hutDoor';
export const HANGAR_DOOR_ID = 'hangarDoor';
export const TARP_ID = 'tarp';
const POLE = { x: 0, y: 1, z: 0 };
/** The id of barricade segment i's solid line (setObstacleEnabled). */
export const barricadeId = (i) => `barricade${i}`;


export const OBSTACLES = [
  ...PALM_SPOTS.map(([m, phi]) => ({ kind: 'circle', dir: dirFromPole(m, phi), radius: 0.45, top: Infinity })),
  ...HOURGLASS_PILLARS.map(([m, phi]) => ({ kind: 'circle', dir: dirFromPole(m, phi), radius: 0.6, top: Infinity })),
  { kind: 'circle', dir: WORKBENCH_DIR, radius: 0.75, top: Infinity },
  { kind: 'circle', dir: EVAPORATOR_DIR, radius: 0.95, top: Infinity },
  { kind: 'circle', dir: CAULDRON_DIR, radius: 0.75, top: Infinity }, // the fuel cauldron on its fire
  { kind: 'circle', dir: EVAP_TANK_DIR, radius: 0.7, top: -Infinity }, // the reserve water tank beside the furnace (off until bought)
  ...hutObstacles(),
  ...hangarObstacles(),
  ...gunshopObstacles(),
  ...LAIR_ROCKS.map(([m, b, size]) => ({ kind: 'circle', dir: lairPoint(m, b), radius: size * 0.75, top: Infinity })), // the rocks on the lair atoll's beach
  { kind: 'circle', dir: LAIR_BARREL_DIR, radius: LAIR_BARREL_SOLID, top: Infinity }, // the water barrel beside the lair dock
  ...barricadeObstacles(), // the 8 barricade segments round the lair's pit (off until built; off again while broken)
];
function barricadeObstacles() { const out = []; for (let i = 0; i < SEGMENTS; i++) { const [a, b] = segEnds(i), o = segmentObstacle(a, b, BARRICADE.thick, barricadeId(i)); o.top = -Infinity; out.push(o); } return out; }
/** Just the barricade's segments (the sand gun's balls puff on a standing one). */
export const BARRICADE_OBSTACLES = OBSTACLES.filter((o) => typeof o.id === 'string' && o.id.startsWith('barricade'));

export const MACHINE_ID = 'machine';
/** The big machine (off until it is placed): an oriented box round its body (designer change 2026-12-26; a plain circle when no box is given). main keeps it in step with the machine's position and look. */
export const machineObstacle = { kind: 'circle', id: MACHINE_ID, dir: new THREE.Vector3(0, 1, 0), radius: 1.5, top: -Infinity };
OBSTACLES.push(machineObstacle);
export function setMachineObstacle(dir, radius, on, box = null) {
  const o = machineObstacle;
  o.dir.copy(dir); o.radius = radius; o.kind = box ? 'box' : 'circle';
  if (box) { o.fwd = (o.fwd || new THREE.Vector3()).copy(box.heading); (o.right || (o.right = new THREE.Vector3())).crossVectors(o.fwd, o.dir).normalize(); o.side = box.side; o.front = box.front; o.back = box.back; o.radius = Math.hypot(box.side, Math.max(box.front, box.back)); } machineObstacle.top = on ? Infinity : -Infinity;
}

/** A solid wall: the line from local point (x1, z1) to (x2, z2) of the hut, `radius` metres thick each side. `dir` (its middle) and `radius`
 *  (a circle around the whole thing) let it be treated like any obstacle for distance checks; `id` lets setObstacleEnabled find it. */
export function segmentObstacle(a, b, radius, id = null) {
  const A = new THREE.Vector3(a.x, a.y, a.z).normalize(), B = new THREE.Vector3(b.x, b.y, b.z).normalize();
  const ab = B.clone().sub(A);
  const dir = A.clone().add(B).normalize();
  return { kind: 'segment', a: A, b: B, ab, abLen2: ab.lengthSq(), dir, radius: A.distanceTo(B) * R / 2 + radius, thick: radius, id, top: Infinity };
}
/** The hut's walls (centre lines of the 0.2 m planks), the front wall with the door gap, the counter, the closet, the wall bench, the shelf and the door blocker. */
function hutObstacles() {
  const cx = HUT.hw - HUT.t / 2, cz = HUT.hd - HUT.t / 2, dh = HUT.doorHalf, W = 0.06, cl = HUT_INSIDE.closet, wb = HUT_INSIDE.wallBench, sh = HUT_INSIDE.shelf;
  const seg = (x1, z1, x2, z2, r = W, id = null) => segmentObstacle(hutPoint(x1, z1), hutPoint(x2, z2), r, id);
  return [
    seg(-cx, cz, -dh, cz), seg(dh, cz, cx, cz), // the front wall either side of the door
    seg(-cx, cz, -cx, -cz), seg(cx, cz, cx, -cz), seg(-cx, -cz, cx, -cz), // sides and back
    seg(-HUT.counterHalf, HUT.counterZ, HUT.counterHalf, HUT.counterZ, 0.5), // the counter
    seg(cl.x - cl.w / 2 + 0.3, cl.z, cl.x + cl.w / 2 - 0.3, cl.z, 0.3), // the closet (back right corner)
    seg(wb.x, wb.z - wb.len / 2 + 0.4, wb.x, wb.z + wb.len / 2 - 0.4, 0.4), // the wall bench (right wall)
    seg(sh.x, sh.z - 1.0, sh.x, sh.z + 1.0, 0.28), // the trophy shelf (left wall)
    seg(-dh, cz, dh, cz, W, HUT_DOOR_ID), // the closed (chained) door
  ];
}

/** The hangar's walls (centre lines of the 0.25 m panels): sides and back, the front wall either side of the wide door gap, the work counter at the back, and the door blocker
 *  (the shut roller door), which is switched off once the hangar is unlocked and the door has rolled up. */
function hangarObstacles() {
  const cx = HANGAR.hw - HANGAR.t / 2, cz = HANGAR.hd - HANGAR.t / 2, dh = HANGAR.doorHalf, W = 0.08;
  const seg = (x1, z1, x2, z2, r = W, id = null) => segmentObstacle(hangarPoint(x1, z1), hangarPoint(x2, z2), r, id);
  return [
    seg(-cx, cz, -dh, cz), seg(dh, cz, cx, cz), // the front wall either side of the door
    seg(-cx, cz, -cx, -cz), seg(cx, cz, cx, -cz), seg(-cx, -cz, cx, -cz), // sides and back
    seg(-1.6, -cz + 0.5, 1.6, -cz + 0.5, 0.3), // the work counter against the back wall
    seg(CRANEBENCH.x, CRANEBENCH.z - CRANEBENCH.len / 2 + 0.3, CRANEBENCH.x, CRANEBENCH.z + CRANEBENCH.len / 2 - 0.3, 0.55), // the crane bench against the left wall (0.55 each side of its centre line: its depth and a little more)
    seg(-dh, cz, dh, cz, W, HANGAR_DOOR_ID), // the shut roller door
    ...tarpObstacles(),
  ];
}

/** The gun shop kiosk (designer 2026-12-17): the back and two side walls and the counter across the open front (you cannot walk in). */
function gunshopObstacles() {
  const cx = GUNSHOP.hw - GUNSHOP.t / 2, cz = GUNSHOP.hd - GUNSHOP.t / 2, W = 0.08;
  const seg = (x1, z1, x2, z2, r = W) => segmentObstacle(gunshopPoint(x1, z1), gunshopPoint(x2, z2), r);
  return [
    seg(-cx, -cz, cx, -cz), seg(-cx, -cz, -cx, cz), seg(cx, -cz, cx, cz), // back and sides
    seg(-GUNSHOP.counterHalf, GUNSHOP.counterZ, GUNSHOP.counterHalf, GUNSHOP.counterZ, 0.45), // the counter and the open front behind it
  ];
}

/** The hanging tarp curtains: the four sides of the box under the frame (a wall each, 0.1 m thick each side: the pleats). All share TARP_ID: main switches them off once the tarp is rolled up. */
function tarpObstacles() {
  const { x, z0, z1 } = TARPFRAME, seg = (x1, za, x2, zb) => segmentObstacle(hangarPoint(x1, za), hangarPoint(x2, zb), 0.1, TARP_ID);
  const walls = [seg(-x, z0, x, z0), seg(x, z0, x, z1), seg(x, z1, -x, z1), seg(-x, z1, -x, z0)];
  for (const w of walls) w.top = -Infinity; // off until main sees the curtains hanging (setObstacleEnabled)
  return walls;
}

/** Change the radius of the solid circle at a landmark (the fuel cauldron grows with its Pot size upgrade). */
export function setObstacleRadius(dir, radius) { for (const o of OBSTACLES) if (o.dir === dir) o.radius = radius; }

/** Switch a solid thing on or off, found by its landmark direction or its id (the fuel cauldron only stands once you own the motor pump; the hut's door blocker goes
 *  when it is unlocked): an off obstacle is never hit. */
export function setObstacleEnabled(key, on) { for (const o of OBSTACLES) if (o.dir === key || o.id === key) o.top = on ? Infinity : -Infinity; }

const _c = new THREE.Vector3(), _pp = new THREE.Vector3();
/** Metres from dir to the segment (straight line between the two ends; plenty accurate over a few metres). Leaves the nearest point in _c. */
function segmentDistance(dir, o) {
  _pp.set(dir.x, dir.y, dir.z).normalize();
  const t = Math.max(0, Math.min(1, (_pp.dot(o.ab) - o.a.dot(o.ab)) / o.abLen2));
  _c.copy(o.a).addScaledVector(o.ab, t);
  return _pp.distanceTo(_c) * R;
}

/** Metres from dir to the outline of an oriented box obstacle: positive outside, negative inside (the depth to the nearest face). Leaves the outward direction's local parts in _box. */
const _box = { x: 0, z: 0 };
function boxDistance(dir, o) {
  _pp.set(dir.x, dir.y, dir.z).normalize();
  const up = _pp.dot(o.dir);
  if (up <= 0) return Infinity;
  const x = Math.atan2(_pp.dot(o.right), up) * R, z = Math.atan2(_pp.dot(o.fwd), up) * R;
  const ox = Math.abs(x) - o.side, oz = Math.max(z - o.front, -o.back - z);
  const sx = Math.sign(x) || 1, sz = z - o.front > -o.back - z ? 1 : -1;
  if (ox > 0 || oz > 0) { _box.x = sx * Math.max(0, ox); _box.z = sz * Math.max(0, oz); return Math.hypot(_box.x, _box.z); }
  if (ox > oz) { _box.x = sx; _box.z = 0; } else { _box.x = 0; _box.z = sz; }
  return Math.max(ox, oz);
}

/** Is a player standing at dir (feet this high above the ground) inside an obstacle? */
export function blocked(dir, feetAboveGround, obstacles = OBSTACLES, radius = PLAYER_RADIUS) {
  for (const o of obstacles) {
    if (feetAboveGround >= o.top) continue;
    if (o.kind === 'circle') {
      if (groundDistance(dir, o.dir) < o.radius + radius) return true;
    } else if (o.kind === 'box') {
      if (boxDistance(dir, o) < radius) return true;
    } else if (o.kind === 'segment') {
      if (segmentDistance(dir, o) < o.thick + radius) return true;
    } else {
      const d = groundDistance(dir, POLE);
      if (d > o.inner - radius && d < o.outer + radius) return true;
    }
  }
  return false;
}

/** How far inside obstacle `o` the position is, in metres (<= 0: outside it). */
function penetration(dir, o, radius = PLAYER_RADIUS) {
  if (o.kind === 'circle') return o.radius + radius - groundDistance(dir, o.dir);
  if (o.kind === 'segment') return o.thick + radius - segmentDistance(dir, o);
  if (o.kind === 'box') return radius - boxDistance(dir, o);
  const d = groundDistance(dir, POLE);
  return Math.min(d - (o.inner - radius), o.outer + radius - d);
}
const SWEEP_STEP = 0.2; // metres: shorter than half the thinnest solid zone (a wall: 2 * (0.06 + 0.35) = 0.82 m), so no step can hop over one
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _s0 = new THREE.Vector3(), _s1 = new THREE.Vector3();
/** Is the move from dir `from` to dir `to` stopped by a solid thing? The move is swept in small pieces (a long step at sprint speed or a low frame rate
 *  would otherwise jump clean over a thin wall), and each obstacle is judged on its own: you may never go deeper into one, but if you are already inside
 *  one (old save, landing on a ring, standing in the overlap of two) you can still walk out of it — without that freeing you from every other wall. */
export function moveBlocked(from, to, feetAboveGround, obstacles = OBSTACLES, radius = PLAYER_RADIUS) {
  _a.copy(from).normalize(); _b.copy(to).normalize(); // (callers pass positions of any length)
  const n = Math.max(1, Math.ceil(_a.angleTo(_b) * R / SWEEP_STEP));
  _s0.copy(_a);
  for (let i = 1; i <= n; i++) {
    _s1.copy(_a).lerp(_b, i / n).normalize();
    for (const o of obstacles) {
      if (feetAboveGround >= o.top) continue;
      const d1 = penetration(_s1, o, radius);
      if (d1 > 0 && d1 > penetration(_s0, o, radius) + 1e-6) return true;
    }
    _s0.copy(_s1);
  }
  return false;
}

const _n = new THREE.Vector3(), _up = new THREE.Vector3();
/** Outward direction (tangent to the ground at dir) away from the obstacle within `margin` metres of blocking dir, or null. */
export function obstacleNormal(dir, feetAboveGround, obstacles = OBSTACLES, margin = 0) {
  _up.set(dir.x, dir.y, dir.z).normalize();
  for (const o of obstacles) {
    if (feetAboveGround >= o.top) continue;
    if (o.kind === 'circle') {
      if (groundDistance(dir, o.dir) >= o.radius + PLAYER_RADIUS + margin) continue;
      _n.copy(_up).sub(o.dir);
    } else if (o.kind === 'box') {
      if (boxDistance(dir, o) >= PLAYER_RADIUS + margin) continue;
      _n.set(0, 0, 0).addScaledVector(o.right, _box.x).addScaledVector(o.fwd, _box.z);
    } else if (o.kind === 'segment') {
      if (segmentDistance(dir, o) >= o.thick + PLAYER_RADIUS + margin) continue;
      _n.copy(_up).sub(_c);
    } else {
      const d = groundDistance(dir, POLE);
      if (!(d > o.inner - PLAYER_RADIUS - margin && d < o.outer + PLAYER_RADIUS + margin)) continue;
      _n.set(-_up.x, 1 - _up.y, -_up.z); // toward the pole
      if (d > (o.inner + o.outer) / 2) _n.negate();
    }
    _n.addScaledVector(_up, -_n.dot(_up));
    if (_n.lengthSq() < 1e-14) return null;
    return _n.normalize().clone();
  }
  return null;
}

/** The ferry jetties, solid for the truck only (main passes them to driveMachine with OBSTACLES): it cannot drive out onto a deck. */
export const JETTY_OBSTACLES = Object.values(DOCKS).map((d) => segmentObstacle(d.local(-d.len / 2, 0), d.local(d.len / 2, 0), 1.1));
