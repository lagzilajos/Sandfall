// Fixed places on the home island. The hourglass stands on the north pole (+Y).
import * as THREE from 'three';
import { PLANET_RADIUS as R, POND_OFFSET, SPAWN_OFFSET, LAIR, FERRY } from '../config.js';

/** Direction `metres` away from the north pole, toward compass angle phi. */
export function dirFromPole(metres, phi = 0) {
  const a = metres / R;
  return new THREE.Vector3(Math.sin(a) * Math.sin(phi), Math.cos(a), Math.sin(a) * Math.cos(phi));
}

export const HOURGLASS_DIR = new THREE.Vector3(0, 1, 0);
export const POND_DIR = dirFromPole(POND_OFFSET, Math.PI * 0.75);
/** The work yard: the shop hut, the evaporator and the workbench (which stands against the hut's front wall beside its
 *  door) in the area left of the straight way out from where you wake up (spawn is 11 m from the pole, facing outward),
 *  7 to 15 m from the spawn spot. The way ahead stays open, so is the way back to the hourglass. Use circles never
 *  overlap; every station is 4 m or more from palms, pond and pillars. */
export const HUT_SPOT = [21.15, 0.5547];
export const HUT_DIR = dirFromPole(...HUT_SPOT);
/** The shop hut (a small wooden house, the door on the front = local +z). Local frame: origin at the hut's centre on the
 *  ground, +x to the right of the front, +z the front, +y up. Walls are `t` thick, outer faces at x = ±hw and z = ±hd. */
export const HUT = { hw: 3.7, hd: 3.3, t: 0.2, wallH: 2.7, ridgeH: 4.0, doorHalf: 0.9, doorH: 2.05, counterZ: -2.65, counterHalf: 1.5 };
const _Y = new THREE.Vector3(0, 1, 0);
/** Orientation of an object standing on the planet at `dir`, turned by `spin` about its own up axis (same as render/place.js). */
function frameQuat(dir, spin) {
  const up = new THREE.Vector3(dir.x, dir.y, dir.z).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(_Y, up);
  if (spin) q.multiply(new THREE.Quaternion().setFromAxisAngle(_Y, spin));
  return q;
}
// the hut's front (door) faces the spot where you wake up
const _q0 = frameQuat(HUT_DIR, 0), _toSpawn = dirFromPole(SPAWN_OFFSET, 0);
const _tz = new THREE.Vector3(0, 0, 1).applyQuaternion(_q0), _tx = new THREE.Vector3(1, 0, 0).applyQuaternion(_q0);
const _tt = _toSpawn.clone().addScaledVector(HUT_DIR, -_toSpawn.dot(HUT_DIR)).normalize();
export const HUT_SPIN = Math.atan2(_tt.dot(_tx), _tt.dot(_tz));
const HUT_QUAT = frameQuat(HUT_DIR, HUT_SPIN), HUT_QUAT_INV = HUT_QUAT.clone().invert();
const _v = new THREE.Vector3();
/** Direction on the planet for the point (x, z) metres from the hut's centre in the hut's frame. */
export function hutPoint(x, z) {
  _v.set(x, 0, z).applyQuaternion(HUT_QUAT).addScaledVector(HUT_DIR, R);
  return _v.clone().normalize();
}
/** A position/direction in the hut's frame {x, z} (metres; +z toward the front). */
export function hutLocal(p, out = { x: 0, z: 0 }) {
  _v.set(p.x, p.y, p.z).normalize().multiplyScalar(R).addScaledVector(HUT_DIR, -R).applyQuaternion(HUT_QUAT_INV);
  out.x = _v.x; out.z = _v.z; return out;
}
/** Is a player here inside the hut (behind the front wall, between the side walls)? Only then the counter works. */
export function insideHut(p) {
  const l = hutLocal(p);
  return Math.abs(l.x) < HUT.hw - HUT.t && l.z > -(HUT.hd - HUT.t) && l.z < HUT.hd - HUT.t / 2;
}
/** The side of the front (+1 = local +x, -1 = -x) where the workbench stands: the side away from the evaporator, so the two use circles stay apart. The door's hinge is on the other side. */
const _evap = dirFromPole(24.95, 0.3181);
export const HUT_BENCH_SIDE = hutPoint(2.1, HUT.hd + 0.4).distanceTo(_evap) >= hutPoint(-2.1, HUT.hd + 0.4).distanceTo(_evap) ? 1 : -1;
/** The workbench: against the hut's front wall, beside the door, facing out like the hut. */
export const WORKBENCH_SPIN = HUT_SPIN;
export const WORKBENCH_LOCAL = [HUT_BENCH_SIDE * 2.05, HUT.hd + 0.4];
export const WORKBENCH_DIR = hutPoint(...WORKBENCH_LOCAL);
/** The inside of the hut (§7.22), hut-local {x, z}: the counter against the back wall, the closet in the back right corner, the wall bench on the right wall, the trophy
 *  shelf on the left wall. `stand` is the spot in front of each where E works (its range circle is centred there; the circles never overlap); `x`/`z` is the middle of the piece. */
export const HUT_INSIDE = {
  counter: { stand: [0, HUT.counterZ + 0.9] },
  closet: { x: 2.6, z: -2.8, w: 1.4, d: 0.6, stand: [2.5, -1.8] }, // a tall wardrobe against the back wall, doors facing the front
  wallBench: { x: 3.1, z: 0.9, len: 2.0, d: 0.8, stand: [2.15, 0.9] }, // a long table against the right wall, you stand to its left
  shelf: { x: -3.22, z: 0.1, rot: Math.PI / 2, scale: 0.9, stand: [-2.15, 0.1] }, // the trophy shelf against the left wall, its front facing +x
};
/** The shop counter inside the hut, against the back wall: E in front of it opens the shop. */
export const SHOP_DIR = hutPoint(...HUT_INSIDE.counter.stand);
/** The wall bench (the later walls, for sand) and the closet (boots and the suit, for sand) inside the hut: E at the spot in front of them opens their menus. */
export const WALLBENCH_DIR = hutPoint(...HUT_INSIDE.wallBench.stand);
export const CLOSET_DIR = hutPoint(...HUT_INSIDE.closet.stand);
/** The trophy shelf (§7.19), inside the hut against the left wall (the spot in front of it). */
export const SHELF_DIR = hutPoint(...HUT_INSIDE.shelf.stand);
// ---- the hangar: a big metal building on the far side of the island from the shop hut, on land near the shore ----
/** The hangar stands opposite the hut (the other side of the pole) and its wide roller door faces away from the pole, toward the sea. */
export const HANGAR_SPOT = [27, HUT_SPOT[1] + Math.PI];
export const HANGAR_DIR = dirFromPole(...HANGAR_SPOT);
/** The hangar, in its own frame like the hut (origin at its centre on the ground, +z the front with the door, outer faces at x = ±hw, z = ±hd).
 *  The door is `doorHalf * 2` wide (8.4 m wide and 6.8 m high: room for the giant machine, whose top is 6.3 m). */
export const HANGAR = { hw: 7, hd: 6, t: 0.25, wallH: 7.8, doorHalf: 4.2, doorH: 6.8 };
const _qh0 = frameQuat(HANGAR_DIR, 0);
const _htz = new THREE.Vector3(0, 0, 1).applyQuaternion(_qh0), _htx = new THREE.Vector3(1, 0, 0).applyQuaternion(_qh0);
const _hawayRaw = new THREE.Vector3(0, 1, 0); // away from the pole = minus the direction toward it
const _haway = _hawayRaw.clone().addScaledVector(HANGAR_DIR, -_hawayRaw.dot(HANGAR_DIR)).normalize().negate();
export const HANGAR_SPIN = Math.atan2(_haway.dot(_htx), _haway.dot(_htz));
const HANGAR_QUAT = frameQuat(HANGAR_DIR, HANGAR_SPIN), HANGAR_QUAT_INV = HANGAR_QUAT.clone().invert();
/** Direction on the planet for the point (x, z) metres from the hangar's centre in its frame. */
export function hangarPoint(x, z) {
  _v.set(x, 0, z).applyQuaternion(HANGAR_QUAT).addScaledVector(HANGAR_DIR, R);
  return _v.clone().normalize();
}
/** A position/direction in the hangar's frame {x, z} (metres; +z toward the front). */
export function hangarLocal(p, out = { x: 0, z: 0 }) {
  _v.set(p.x, p.y, p.z).normalize().multiplyScalar(R).addScaledVector(HANGAR_DIR, -R).applyQuaternion(HANGAR_QUAT_INV);
  out.x = _v.x; out.z = _v.z; return out;
}
/** Is a player here inside the hangar (behind the front wall line, between the side walls)? */
export function insideHangar(p) {
  const l = hangarLocal(p);
  return Math.abs(l.x) < HANGAR.hw - HANGAR.t && l.z > -(HANGAR.hd - HANGAR.t) && l.z < HANGAR.hd - HANGAR.t / 2;
}
/** The spot just outside the padlocked door where "Locked" / "E — unlock" shows. */
/** The tarp's steel frame hanging from the hangar roof, hangar-local: the beams' centre lines run x = +-x, z = z0 .. z1 (around the machine standing at the origin facing +z: its small look spans x +-1.7, z -2.85 .. 1.62 (designer change 2026-12-17: the rear is 0.44 m longer with the seat between the column and the bed), so at least 0.3 m
 *  clear all round), `bottom` is the beams' underside (above the giant look's 6.3 m top, below the vault) and `beam` their square size. The curtains hang from it and the player cannot walk through them while they hang. */
export const TARPFRAME = { x: 2.0, z0: -3.15, z1: 2.15, bottom: 7.0, beam: 0.26 };
export const HANGAR_DOOR_LOCAL = [0, HANGAR.hd + 0.8];
export const HANGAR_DOOR_DIR = hangarPoint(...HANGAR_DOOR_LOCAL);
/** The work counter inside at the back wall: E in front of it opens the hangar menu. */
export const HANGAR_MENU_LOCAL = [0, -HANGAR.hd + 1.7];
export const HANGAR_MENU_DIR = hangarPoint(...HANGAR_MENU_LOCAL);
/** The crane bench inside the hangar, hangar-local {x, z} (metres; +z toward the door): a long bench against the left side wall, `len` along z and `d` deep from the wall, with the crane arm and an engine on top.
 *  `x`/`z` is its middle; `stand` is the spot in front of it (toward the middle of the hall, well clear of the parked machine's 3.2 m circle) where E opens its menu. */
export const CRANEBENCH = { x: -5.8, z: -2.2, len: 2.6, d: 1.0, stand: [-4.8, -2.2] };
export const CRANEBENCH_DIR = hangarPoint(...CRANEBENCH.stand);
/** The spot just outside the closed door where "Locked" / "E — unlock" shows. */
export const HUT_DOOR_LOCAL = [0, HUT.hd + 0.5];
export const HUT_DOOR_DIR = hutPoint(...HUT_DOOR_LOCAL);
export const EVAPORATOR_SPOT = [24.95, 0.3181];
export const EVAPORATOR_DIR = dirFromPole(...EVAPORATOR_SPOT);
/** Where the reserve water tank stands: (x, z) metres in the evaporator's own frame (+z its front, toward the hourglass; the hopper is on +x), behind and beside the hopper (the hut and the workbench are on the other side). */
export const EVAP_TANK_LOCAL = [2.5, -1.1];
const _eq = frameQuat(EVAPORATOR_DIR, Math.PI + EVAPORATOR_SPOT[1]); // (the same turn as render/evaporator.js)
export const EVAP_TANK_DIR = new THREE.Vector3(EVAP_TANK_LOCAL[0], 0, EVAP_TANK_LOCAL[1]).applyQuaternion(_eq).addScaledVector(EVAPORATOR_DIR, R).normalize();
/** The fuel cauldron (§7.21): at the back of the yard, behind the gap between the workbench and the trophy shelf: 5 m or more from every station's circle and 12 m from any palm. */
export const CAULDRON_SPOT = [23, 0.1];
export const CAULDRON_DIR = dirFromPole(...CAULDRON_SPOT);

// ---- the gun shop (designer 2026-12-17): a small wooden kiosk in the work yard, beside the hut; the sand gun and its mods are sold here ----
/** 23 m from the pole, beside the hut on the side away from the evaporator and the cauldron: about 3.5 m clear of the hut walls, more than 6 m from every other station, off the hangar lane, 8+ m from the pond and palms. */
export const GUNSHOP_SPOT = [23, 1.08];
export const GUNSHOP_DIR = dirFromPole(...GUNSHOP_SPOT);
/** The kiosk, in its own frame like the hut (origin at its centre on the ground, +z the open front with the counter, outer faces at x = ±hw, z = ±hd; the roof slopes down toward the back). */
export const GUNSHOP = { hw: 2.0, hd: 1.5, t: 0.15, frontH: 2.7, backH: 2.0, counterZ: 1.1, counterHalf: 1.75 };
const _qg0 = frameQuat(GUNSHOP_DIR, 0);
const _gtz = new THREE.Vector3(0, 0, 1).applyQuaternion(_qg0), _gtx = new THREE.Vector3(1, 0, 0).applyQuaternion(_qg0);
const _gtoPole = new THREE.Vector3(0, 1, 0); _gtoPole.addScaledVector(GUNSHOP_DIR, -_gtoPole.dot(GUNSHOP_DIR)).normalize(); // the front faces the hourglass
export const GUNSHOP_SPIN = Math.atan2(_gtoPole.dot(_gtx), _gtoPole.dot(_gtz));
const GUNSHOP_QUAT = frameQuat(GUNSHOP_DIR, GUNSHOP_SPIN), GUNSHOP_QUAT_INV = GUNSHOP_QUAT.clone().invert();
/** Direction on the planet for the point (x, z) metres from the gun shop's centre in its frame. */
export function gunshopPoint(x, z) {
  _v.set(x, 0, z).applyQuaternion(GUNSHOP_QUAT).addScaledVector(GUNSHOP_DIR, R);
  return _v.clone().normalize();
}
/** A position/direction in the gun shop's frame {x, z} (metres; +z toward the front). */
export function gunshopLocal(p, out = { x: 0, z: 0 }) {
  _v.set(p.x, p.y, p.z).normalize().multiplyScalar(R).addScaledVector(GUNSHOP_DIR, -R).applyQuaternion(GUNSHOP_QUAT_INV);
  out.x = _v.x; out.z = _v.z; return out;
}
/** The spot in front of the counter where E opens the gun shop's menu. */
export const GUNSHOP_STAND = [0, GUNSHOP.hd + 0.8];
export const GUNSHOP_STAND_DIR = gunshopPoint(...GUNSHOP_STAND);

/** Ground distance in metres between two positions/directions on the planet. */
export function groundDistance(a, b) {
  return new THREE.Vector3(a.x, a.y, a.z).angleTo(new THREE.Vector3(b.x, b.y, b.z)) * R;
}

/** Palm trees: [metres from pole, compass angle]. Used by both drawing and collision. */
export const PALM_SPOTS = [[14, 1.2], [20, 2.0], [24, 2.9], [17, 3.7], [27, 4.4], [12, 5.1], [22, 5.8], [30, 0.6], [32, 3.2], [9, 2.5]];

/** Hourglass pillars: drawn at (cos a·6, sin a·6) in the hourglass frame, a = k·π/2 + π/4. */
export const HOURGLASS_PILLARS = [0, 1, 2, 3].map((k) => {
  const a = (k * Math.PI) / 2 + Math.PI / 4;
  return [6, Math.atan2(Math.cos(a) * 6, Math.sin(a) * 6)];
});

// ---- the boss's lair (step 7): a natural atoll on the far side of the planet, with the whirlpool pit in its middle ----
/** The atoll's centre (the same point as world/seabed.js LAIR_CENTRE). */
export const LAIR_DIR = dirFromPole(LAIR.angle * R, LAIR.phi);
export const LAIR_QUAT = frameQuat(LAIR_DIR, 0); // (2.95 rad from the pole: well clear of the antipode, where a frame turned from +Y is singular)
/** Direction `metres` from the atoll's centre toward the atoll's own compass angle `bearing` (its frame: +Y turned onto LAIR_DIR by the shortest arc). */
export function lairPoint(metres, bearing = 0) {
  _v.set(Math.sin(bearing) * metres, 0, Math.cos(bearing) * metres).applyQuaternion(LAIR_QUAT).addScaledVector(LAIR_DIR, R);
  return _v.clone().normalize();
}
const LAIR_QUAT_INV = LAIR_QUAT.clone().invert(), _lv = new THREE.Vector3();
/** The atoll frame's local coordinates of `pos` (any length): `out.x` / `out.z` metres on the tangent plane (bearing = atan2(x, z), as lairPoint),
 *  `out.y` unused (0). Accurate to centimetres within the atoll (step 7 task 3: the barricade slots, the monster's aim). */
export function lairLocal(pos, out) {
  const l = Math.hypot(pos.x, pos.y, pos.z) || 1;
  _lv.set(pos.x / l, pos.y / l, pos.z / l);
  const c = _lv.dot(LAIR_DIR), a = Math.acos(Math.max(-1, Math.min(1, c)));
  _lv.addScaledVector(LAIR_DIR, -c).applyQuaternion(LAIR_QUAT_INV); // (the tangent part, turned into the frame)
  const t = Math.hypot(_lv.x, _lv.z), k = t > 1e-12 ? (a * R) / t : 0; // (scaled to the true ground distance from the centre)
  return out.set(_lv.x * k, 0, _lv.z * k);
}
/** A few rocks on the atoll's beach ring: [metres from its centre, bearing, size (m)]. Kept off the ferry dock's side (bearing 0.6). Solid (world/collision.js). */
export const LAIR_ROCKS = [[24, 1.9, 1.1], [33, 2.6, 0.8], [27, 3.4, 1.4], [38, 4.1, 0.9], [22, 4.9, 1.0], [31, 5.6, 1.2], [40, 2.2, 0.7], [36, 3.9, 0.6]];

// ---- the ferry's hidden rock islet (designer 2026-12-20): out at sea in ring 0, nothing marks it; the home-side dock stands on it ----
/** The islet's centre (the same point as world/seabed.js ISLET_CENTRE). */
export const ISLET_DIR = dirFromPole(FERRY.islet.dist, FERRY.islet.phi);
export const ISLET_QUAT = frameQuat(ISLET_DIR, 0); // (its frame: +Y turned onto ISLET_DIR by the shortest arc, so bearing FERRY.islet.phi points straight away from the pole)
const _iv = new THREE.Vector3();
/** Direction `metres` from the islet's centre toward the islet's own compass angle `bearing`. */
export function isletPoint(metres, bearing = 0) {
  _iv.set(Math.sin(bearing) * metres, 0, Math.cos(bearing) * metres).applyQuaternion(ISLET_QUAT).addScaledVector(ISLET_DIR, R);
  return _iv.clone().normalize();
}
/** A few boulders on the islet: [metres from its centre, bearing, size (m)]. Scenery (not solid); kept off the pad and the deck's line (bearing 3.0). */
export const ISLET_ROCKS = [[7.5, 6.1, 1.4], [8.6, 5.3, 1.0], [6.5, 0.6, 1.2], [9, 1.5, 0.9], [8.5, 4.6, 0.8], [5.5, 5.0, 0.7], [4.5, 0.4, 0.6]];
