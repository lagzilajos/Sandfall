// The ferry (step 7, designer 2026-12-18): a jetty with a moored boat and a truck pad on a small rock islet out at sea (designer 2026-12-20: hidden, you have to find it) and on the lair atoll on the far side of
// the planet. Once The Abyss ring is open, E at a jetty's boarding spot rides you to the other one (the truck goes along if it stands on the pad).
// Pure logic, no rendering: the docks' places, the walkable deck, the ride's timeline.
import * as THREE from 'three';
import { FERRY, PLANET, PLANET_RADIUS as R } from '../config.js';
import { isletPoint, lairPoint, LAIR_DIR, ISLET_DIR, groundDistance } from '../world/landmarks.js';

/** planet.open once The Abyss (the last ring) is open. */
export const ABYSS_OPEN = PLANET.names.indexOf('The Abyss') + 1;

/** One dock: `centre` its island's centre, `point(metres, bearing)` places things on that island. All directions are unit THREE.Vector3s.
 *  a / b: the deck's land and sea ends, mid: its middle, axis: the unit tangent at mid along the deck toward the sea, side: the tangent across it,
 *  len: the deck's length, pad: the truck pad's centre, board: the boarding spot near the sea end, boat: where the moored boat floats (beside the sea end). */
function makeDock(id, centre, point, bearing) {
  const [d0, d1] = FERRY.deck[id];
  const at = (m) => point(m, bearing);
  const a = at(d0), b = at(d1), mid = at((d0 + d1) / 2);
  const axis = b.clone().sub(a); axis.addScaledVector(mid, -axis.dot(mid)).normalize();
  const side = new THREE.Vector3().crossVectors(axis, mid).normalize();
  const local = (along, across) => mid.clone().addScaledVector(axis, along / R).addScaledVector(side, across / R).normalize();
  const len = d1 - d0;
  return { id, centre, bearing, a, b, mid, axis, side, len, local, pad: at(FERRY.pad[id]), board: local(len / 2 - FERRY.board, 0), boat: local(len / 2 - 3.2, FERRY.deck.half + 1.45) };
}
export const DOCKS = {
  islet: makeDock('islet', ISLET_DIR, isletPoint, FERRY.islet.bearing),
  lair: makeDock('lair', LAIR_DIR, lairPoint, FERRY.lair.bearing),
};
const LIST = [DOCKS.islet, DOCKS.lair];
const COS_NEAR = LIST.map((d) => Math.cos((d.len / 2 + FERRY.deck.half + 1) / R));

/** Where `dir` (any length) lies in the dock's deck frame, in metres: { along (toward the sea, 0 = the deck's middle), across }. */
export function deckLocal(dock, dir, out = { along: 0, across: 0 }) {
  const l = Math.hypot(dir.x, dir.y, dir.z);
  out.along = ((dir.x * dock.axis.x + dir.y * dock.axis.y + dir.z * dock.axis.z) / l) * R;
  out.across = ((dir.x * dock.side.x + dir.y * dock.side.y + dir.z * dock.side.z) / l) * R;
  return out;
}
const _loc = { along: 0, across: 0 };
/** The jetty's walkable deck: its top height (FERRY.deck.top above the sea) where `dir` is on a deck, else -Infinity. Cheap away from the docks (one dot product each). */
export function deckHeight(dir) {
  const l = Math.hypot(dir.x, dir.y, dir.z);
  for (let k = 0; k < LIST.length; k++) {
    const d = LIST[k];
    if ((dir.x * d.mid.x + dir.y * d.mid.y + dir.z * d.mid.z) / l < COS_NEAR[k]) continue;
    deckLocal(d, dir, _loc);
    if (Math.abs(_loc.along) <= d.len / 2 && Math.abs(_loc.across) <= FERRY.deck.half) return FERRY.deck.top;
  }
  return -Infinity;
}

/** null when the ferry runs, else why not: 'locked' (The Abyss is not open yet). `planetOpen` = planet.open. */
export function ferryBlock(planetOpen) { return planetOpen >= ABYSS_OPEN ? null : 'locked'; }
/** The dock whose boarding spot is within FERRY.range of `pos`, or null. */
export function dockAt(pos) {
  for (const d of LIST) if (groundDistance(pos, d.board) <= FERRY.range) return d;
  return null;
}
/** Is the truck at `machinePos` on the pad at `padDir` (within FERRY.truckRange of its centre)? */
export function truckOnPad(machinePos, padDir) { return groundDistance(machinePos, padDir) <= FERRY.truckRange; }
/** The hint at a dock: why it doesn't run, or what E does. */
export function ferryHint(dock, planetOpen) {
  if (ferryBlock(planetOpen)) return 'Opens with The Abyss';
  return dock.id === 'islet' ? 'E \u2014 take the ferry' : 'E \u2014 ferry home';
}

const _t = new THREE.Vector3();
/** The unit tangent at `at` pointing toward `to` (both unit vectors), written into `out`. */
function toward(at, to, out) {
  out.copy(to).addScaledVector(at, -to.dot(at));
  if (out.lengthSq() < 1e-14) out.set(1, 0, 0).addScaledVector(at, -at.x);
  return out.normalize();
}
/** Where a ride from `fromDock` (a DOCKS entry) ends: { dock, stand (the boarding spot), facing (unit tangent toward its island's centre), pad, truckHeading (the same, at the pad) }. */
export function rideTarget(fromDock) {
  const dock = fromDock.id === 'islet' ? DOCKS.lair : DOCKS.islet;
  return { dock, stand: dock.board.clone(), facing: toward(dock.board, dock.centre, new THREE.Vector3()), pad: dock.pad.clone(), truckHeading: toward(dock.pad, dock.centre, new THREE.Vector3()) };
}
/** Is the camera (unit or any-length position) close enough to the islet's dock, boat, sign and rocks that they are drawn (FERRY.hideDist m)? Nothing else marks the islet. */
export function isletShown(camPos) { return groundDistance(camPos, ISLET_DIR) <= FERRY.hideDist; }
/** Admin key 6 (F3): cycles islet dock → lair dock → home (the spawn). From `pos`: near the islet → 'lair'; on the lair's side of the planet → 'home'; else → 'islet'. */
export function adminFerryStop(pos) {
  if (groundDistance(pos, ISLET_DIR) < 120) return 'lair';
  const l = Math.hypot(pos.x, pos.y, pos.z);
  return (pos.x * LAIR_DIR.x + pos.y * LAIR_DIR.y + pos.z * LAIR_DIR.z) / l > pos.y / l ? 'home' : 'islet';
}

// ---- the ride: FERRY.ride seconds; fade out at the dock, the boat on the open sea, fade out again, you stand at the other dock, fade in ----
export const RIDE_T = { out: 0.8, seaIn: 1.6, seaOut: 5.6, arrive: 6.4, hold: 7.2 };
/** The ride's state at `t` seconds: { view: 'from' | 'sea' | 'to', fade (0 clear .. 1 black), sea (0..1 progress of the sea view), done }. */
export function ridePhase(t, truck = false) { // truck: with the truck on the barge, FERRY.roll s are added: it rolls off at the other dock ('roll', 0..1 in `roll`)
  const T = RIDE_T, end = FERRY.ride;
  if (truck && t >= T.arrive) {
    const u = (t - T.arrive) / FERRY.roll;
    if (u < 1) { const s = t - T.arrive, left = FERRY.roll - s; return { view: 'roll', fade: s < 0.5 ? 1 - s / 0.5 : left < 0.4 ? 1 - left / 0.4 : 0, sea: 1, roll: u, done: false }; }
    t -= FERRY.roll;
  }
  if (t >= end) return { view: 'to', fade: 0, sea: 1, done: true };
  if (t < T.out) return { view: 'from', fade: t / T.out, sea: 0, done: false };
  if (t < T.arrive) {
    const fade = t < T.seaIn ? 1 - (t - T.out) / (T.seaIn - T.out) : t > T.seaOut ? (t - T.seaOut) / (T.arrive - T.seaOut) : 0;
    return { view: 'sea', fade, sea: (t - T.out) / (T.arrive - T.out), done: false };
  }
  return { view: 'to', fade: t < T.hold ? 1 : 1 - (t - T.hold) / (end - T.hold), sea: 1, done: false };
}
// ---- the barge the ferry tows, with the truck on it (designer change 2026-12-26) ----
/** The barge for a truck of `body` (game/upgrades.js machineStats().body): its width and length (m), and `originAt`: how far the truck's origin stands
 *  from the barge's middle toward its front (shore) end so that the whole truck is centred on the deck. */
export function bargeSize(body, tracks = false) {
  const side = body.side[tracks ? 1 : 0];
  return { side, w: side * 2 + 0.8, len: body.front - body.tail + 1.4, originAt: -(body.front + body.tail) / 2 };
}
/** Where the barge lands at `dock` and the truck drives off, straight inland beside the jetty (on the side away from the moored boat, clear of the sign):
 *  `across` its line (dock deck frame), `shore` the barge's land end, `centre` its middle, `from` / `to` the truck's origin along it (on the deck / level
 *  with the pad). `heightAt(dir)` is the ground's height. */
export function rollPlan(dock, size, heightAt) {
  const across = -(3.2 + size.side), pad = deckLocal(dock, dock.pad).along;
  let shore = pad + 3;
  while (shore < dock.len && heightAt(dock.local(shore, across)) > -0.3) shore += 0.25;
  const centre = shore + size.len / 2;
  return { across, shore, centre, from: centre - size.originAt, to: pad };
}
/** The truck during the roll off (`u` 0..1): its distance `along` the plan's line and the height `h` of its origin (the deck, the ramp, then the ground). */
export function rollPose(dock, plan, u, heightAt) {
  const k = Math.max(0, Math.min(1, (u - 0.1) / 0.85)), s = k * k * (3 - 2 * k), along = plan.from + (plan.to - plan.from) * s;
  const on = Math.max(0, Math.min(1, (along - (plan.shore - 2)) / 2.5)), ground = Math.max(0, heightAt(dock.local(along, plan.across)));
  return { along, h: ground + (FERRY.barge.deck - ground) * on };
}

/** The boat on the open sea during the ride: a third of the way along the great circle between the two docks, moving 30 m over the sea view.
 *  Writes the boat's unit direction into `pos` and its unit heading (toward the destination) into `heading`. */
export function seaPoint(fromDock, toDock, u, pos, heading) {
  const a = fromDock.board, b = toDock.board, ang = a.angleTo(b), s = 0.33 + (30 / R / ang) * u;
  _t.crossVectors(a, b).normalize(); // the great circle's axis
  pos.copy(a).applyAxisAngle(_t, ang * s);
  heading.crossVectors(_t, pos).normalize();
  return pos;
}
