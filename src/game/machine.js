// The big machine's pure rules (hangar, phase 3): state, save, sucking sand and fuel, fuel burn, the crane grab. No rendering, no input.
import * as THREE from 'three';
import { MACHINE, PLANET_RADIUS as R } from '../config.js';
import { throwSand, canBuildAt } from './sand.js';
import { groundDistance } from '../world/landmarks.js';
import { moveBlocked, blocked, machineObstacle, OBSTACLES } from '../world/collision.js';

const fin = (x) => typeof x === 'number' && Number.isFinite(x);
const vec3 = (a) => Array.isArray(a) && a.length === 3 && a.every(fin);
const EPS = 1e-6;

/** pos: unit direction from the planet's centre; heading: unit tangent; bed: sand on the bed; fuel: in the tank; grabT: seconds left of a grab in progress;
 *  crane: where the arm points (yaw in radians, 0 = straight back, positive = to the operator's left; ext = metres out from the crane post; lift 0..1 = how steeply the boom is raised; drop = metres the grab's jaws hang above their resting height just over the ground, 0 .. craneDropMax). */
export function newMachine() {
  return { placed: false, pos: new THREE.Vector3(0, 1, 0), heading: new THREE.Vector3(1, 0, 0), bed: 0, fuel: 0, grabT: 0, crane: { yaw: 0, ext: MACHINE.craneExt, lift: MACHINE.craneLift, drop: MACHINE.craneDrop } };
}

/** Put the machine down (the first purchase also fills the tank). */
export function parkMachine(m, dir, heading, fuelMax) {
  const first = !m.placed;
  m.pos.copy(dir).normalize();
  m.heading.copy(heading).addScaledVector(m.pos, -heading.dot(m.pos));
  if (m.heading.lengthSq() < 1e-9) m.heading.set(0, 0, 1).addScaledVector(m.pos, -m.pos.z);
  m.heading.normalize();
  m.placed = true; m.grabT = 0;
  if (first) m.fuel = fuelMax;
  return m;
}

/** The machine stands in the hangar once the hangar is open (under its tarp) or once you own the machine key (an older save may own it with the hangar state odd). */
export const machineParkedWhen = (hangarUnlocked, owned) => !!(hangarUnlocked || owned);

/** You can get in only with the machine key (a covered machine has no door to reach) and when it stands somewhere. */
export const canEnterMachine = (m, ms) => !!(m.placed && ms.owned);

/** The cab's entry reaches this far behind its rear wall (metres). */
const CAB_SLACK = 0.3;
/** How close to the machine's circle edge you can still get in (from any side, not only at the cab door). */
export const ENTER_RANGE = 1.5;
/** Can the player (a position, any length) get in now: the machine is uncovered and parked, the player is within ENTER_RANGE of its circle edge and no wall is between them and its centre. */
export const canEnter = (pos, m, ms, obstacles = OBSTACLES) => canEnterMachine(m, ms) && groundDistance(pos, m.pos) <= ms.radius + ENTER_RANGE && clearWalk(pos, m.pos, obstacles);

/** The machine should stand in the hangar (hangar open, or key owned) but stands nowhere yet: put it down (first park fills the tank). True if it was parked now. */
export function ensureParked(m, ms, dir, heading, hangarUnlocked = false) {
  if (m.placed || !machineParkedWhen(hangarUnlocked, ms.owned)) return false;
  parkMachine(m, dir, heading, ms.fuelMax);
  return true;
}

/** The boom tip's height above the turret's axis for a tip `d` metres out (horizontally) at `lift` 0..1 (0 = fairly low, 1 = steep up) on a crane of size `s`: the boom pitch comes from the lift, but the tip never
 *  rises above `craneRise * s` (a long reach at full lift just flattens the boom) and never sinks below the turret. Pure. */
export function boomRise(d, lift, s) {
  const [p0, p1] = MACHINE.craneLiftPitch, l = Math.max(0, Math.min(1, lift));
  return Math.max(0, Math.min(d * Math.tan(p0 + (p1 - p0) * l), MACHINE.craneRise * s));
}
/** How far the grab can be pulled up: the jaws' tips may rise until the cable is down to its shortest (`craneCableMin` x the crane's size), measured from the model's ground under the ring
 *  (metres above their resting height; never negative). It follows the boom's tip, so a lower boom (lift / ext) means a lower limit. `ms.look` picks the crane (default: the first). */
export function craneDropMax(m, ms) {
  const lk = MACHINE.looks[ms.look | 0] || MACHINE.looks[0], s = lk.craneS;
  const tip = lk.cranePy + boomRise(m.crane.ext, m.crane.lift, s);
  return Math.max(0, tip - 0.61 * s - MACHINE.craneCableMin * s - MACHINE.craneRest);
}
/** Pull the grab's drop back into 0 .. craneDropMax (call after anything that moves the boom's tip). Returns true if it changed. */
export function clampCraneDrop(m, ms) {
  const c = m.crane, d = c.drop, k = fin(d) ? d : MACHINE.craneDrop;
  c.drop = Math.max(0, Math.min(craneDropMax(m, ms), k));
  return c.drop !== d;
}
const clampYaw = (y) => Math.max(-MACHINE.craneYawMax, Math.min(MACHINE.craneYawMax, y));
const clampLift = (l) => Math.max(0, Math.min(1, l));
const clampExt = (e, ms) => { const lo = Math.max(MACHINE.craneExtMin, ms.extMin ?? 0); return Math.max(lo, Math.min(Math.max(lo, ms.reach ?? 6), e)); }; // (extMin: the look's shortest reach, the seat sits behind the post)
export function machineToSave(m) {
  return { placed: !!m.placed, pos: m.pos.toArray(), heading: m.heading.toArray(), bed: m.bed, fuel: m.fuel, crane: { yaw: m.crane.yaw, ext: m.crane.ext, lift: m.crane.lift, drop: m.crane.drop } };
}

/** Anything missing or invalid gives an unplaced machine; bed and fuel are clamped to the stats you own. */
export function machineFromSave(d, ms) {
  const m = newMachine();
  if (!d || d.placed !== true || !vec3(d.pos) || !vec3(d.heading)) return m;
  const pos = new THREE.Vector3().fromArray(d.pos), heading = new THREE.Vector3().fromArray(d.heading);
  if (pos.lengthSq() < EPS || heading.lengthSq() < EPS) return m;
  pos.normalize();
  heading.addScaledVector(pos, -heading.dot(pos));
  if (heading.lengthSq() < EPS) return m;
  m.pos.copy(pos); m.heading.copy(heading.normalize()); m.placed = true;
  m.bed = fin(d.bed) ? Math.max(0, Math.min(ms.bedMax, d.bed)) : 0;
  m.fuel = fin(d.fuel) ? Math.max(0, Math.min(ms.fuelMax, d.fuel)) : 0;
  const c = d.crane; // older saves: the default arm (straight back, 3 m)
  if (c && fin(c.yaw)) m.crane.yaw = clampYaw(c.yaw);
  if (c && fin(c.ext)) m.crane.ext = clampExt(c.ext, ms);
  if (c && fin(c.lift)) m.crane.lift = clampLift(c.lift); // (older saves: the default lift)
  if (c && fin(c.drop)) m.crane.drop = c.drop; // (older saves: the default hang)
  clampCraneDrop(m, ms);
  return m;
}

/** Burn fuel for `seconds` of driving or sucking. */
export function burn(m, seconds) { m.fuel = Math.max(0, m.fuel - MACHINE.burn * seconds); }

const _sr = { ok: false, taken: 0, reason: undefined }; // one result object per function, reused (nothing allocated per frame in the cab); read it before the next call
const res = (o, ok, taken, reason) => { o.ok = ok; o.taken = taken; o.reason = reason; return o; };
/** Suck sand from the pile onto the bed (burns fuel). */
export function suckSand(m, sand, dt, ms) {
  if (m.fuel <= EPS) return res(_sr, false, 0, 'nofuel');
  if (m.bed >= ms.bedMax - EPS) return res(_sr, false, 0, 'full');
  if (sand.pile <= EPS) return res(_sr, false, 0, 'empty');
  const taken = Math.min((ms.suckRate ?? MACHINE.suckRate) * dt, sand.pile, ms.bedMax - m.bed);
  sand.pile -= taken; m.bed += taken;
  burn(m, dt);
  return res(_sr, taken > 0, taken, undefined);
}

/** Suck finished fuel out of the cauldron's pot into the tank (burns nothing). */
const _fr = { ok: false, taken: 0, reason: undefined };
export function suckFuel(m, cauldron, dt, ms) {
  if (m.fuel >= ms.fuelMax - EPS) return res(_fr, false, 0, 'full');
  if (cauldron.fuel <= EPS) return res(_fr, false, 0, 'empty');
  const taken = Math.min((ms.fuelRate ?? MACHINE.fuelRate) * dt, cauldron.fuel, ms.fuelMax - m.fuel);
  cauldron.fuel = Math.max(0, cauldron.fuel - taken); m.fuel += taken;
  return res(_fr, taken > 0, taken, undefined);
}

/** Pour the jerrycan into the tank, up to the tank size; the rest stays in the can. */
export function pourCan(m, cauldron, ms) {
  const added = Math.max(0, Math.min(cauldron.can, ms.fuelMax - m.fuel));
  if (added <= EPS) return { ok: false, added: 0 };
  cauldron.can = Math.max(0, cauldron.can - added); m.fuel += added;
  return { ok: true, added };
}

/** Why a grab can't start now (null = it can). */
export function grabBlock(m, hf, targetDir, ms, wall = null) {
  if (m.grabT > 0) return 'busy';
  if (m.bed <= EPS) return 'empty';
  if (m.fuel < MACHINE.grabFuel - EPS) return 'nofuel';
  if (groundDistance(ms.post ? postDir(m, ms, _pd) : m.pos, targetDir) > ms.reach + EPS) return 'reach'; // the arm's reach is measured from the crane post
  if (!canBuildAt(hf, targetDir, wall, ms.dropRadius)) return 'build';
  return null;
}

export function startGrab(m, ms) { m.grabT = ms.grabTime ?? MACHINE.grabTime; m.fuel = Math.max(0, m.fuel - MACHINE.grabFuel); }

/** The grab lets go: drop up to ms.grab from the bed at targetDir (all or nothing like hand throwing is decided by grabBlock). */
export function finishGrab(m, hf, targetDir, ms, wall = null) {
  const { used } = throwSand(m, targetDir, hf, ms.grab, ms.dropRadius, wall, 'bed');
  return { used };
}

const _d = new THREE.Vector3(), _h = new THREE.Vector3(), _e = new THREE.Vector3(), _th = new THREE.Vector3();
const _lp = new THREE.Vector3(), _lt = new THREE.Vector3(), _lo = new THREE.Vector3();
const _dr = { moved: false, reason: undefined }; // the result of driveMachine, reused
const dres = (moved, reason) => { _dr.moved = moved; _dr.reason = reason; return _dr; };
/** Great-circle step of `ang` radians from unit `pos` along unit tangent `h`: writes the new position to outP and the carried heading to outH. */
function arc(pos, h, ang, outP, outH) {
  const c = Math.cos(ang), s = Math.sin(ang);
  outP.copy(pos).multiplyScalar(c).addScaledVector(h, s).normalize();
  outH.copy(h).multiplyScalar(c).addScaledVector(pos, -s);
}
const RIM_POINTS = 8;
/** How many of the machine circle's points (the centre and 8 round the rim at `radius`) are under water, for a machine at unit `pos` with unit tangent `heading`. */
export function wetPoints(pos, heading, radius, hf) {
  let n = hf.groundHeight(pos) < -MACHINE.maxDepth ? 1 : 0;
  for (let k = 0; k < RIM_POINTS; k++) {
    _lt.copy(heading).applyAxisAngle(pos, k * Math.PI * 2 / RIM_POINTS);
    arc(pos, _lt, radius / R, _lp, _lo);
    if (hf.groundHeight(_lp) < -MACHINE.maxDepth) n++;
  }
  return n;
}
/** One driving step: input.moveX turns on the spot (A = left = negative), input.moveZ drives (W forward). Never into water (the whole circle must stay on land,
 *  unless the move gets it out of the water), never into a solid thing; burns fuel while turning or driving; nothing at all with an empty tank.
 *  The returned object is reused: read it before the next call. */
export function driveMachine(m, input, dt, hf, ms, obstacles = OBSTACLES) {
  if (m.fuel <= 0) return dres(false, 'nofuel');
  const mx = Math.max(-1, Math.min(1, input.moveX || 0)), mz = Math.max(-1, Math.min(1, input.moveZ || 0));
  let used = false, reason = null;
  // tracks turn on the spot; wheels steer like a car: only while rolling, and backing up swings the nose the other way
  const steer = ms.tracks ? mx : mx * mz;
  _th.copy(m.heading);
  if (steer) { // turn about the local up (right = clockwise from above); a turn that would swing the circle over the sea is undone
    const before = wetPoints(m.pos, m.heading, ms.radius, hf);
    m.heading.applyAxisAngle(m.pos, -steer * (ms.turn || MACHINE.turn) * dt);
    m.heading.addScaledVector(m.pos, -m.heading.dot(m.pos)).normalize();
    const after = wetPoints(m.pos, m.heading, ms.radius, hf);
    if (after > 0 && after > before) { m.heading.copy(_th); reason = 'deep'; } else used = true;
  }
  let moved = false;
  if (mz) {
    const dist = Math.abs(mz) * (mz > 0 ? (ms.speed ?? MACHINE.speed) : (ms.reverse ?? MACHINE.reverse)) * dt, sgn = mz > 0 ? 1 : -1;
    _h.copy(m.heading).multiplyScalar(sgn);
    arc(m.pos, _h, dist / R, _d, _e); // _d: target centre
    let why = null;
    const wet = wetPoints(_d, _e, ms.radius, hf);
    if (wet > 0 && (wet > wetPoints(m.pos, m.heading, ms.radius, hf) || hf.groundHeight(_d) < -MACHINE.maxDepth)) why = 'deep'; // (stuck with a wet rim: any move that wets nothing more is fine, but never the centre into the sea)
    if (!why) { // the machine's own entry never blocks itself
      const top = machineObstacle.top; machineObstacle.top = -Infinity;
      const hit = moveBlocked(m.pos, _d, 0, obstacles, ms.radius);
      machineObstacle.top = top;
      if (hit) why = 'blocked';
    }
    if (why) { reason = why; if (!ms.tracks) m.heading.copy(_th); } // a car that can't roll doesn't turn either
    else {
      _h.copy(m.heading).multiplyScalar(sgn);
      arc(m.pos, _h, dist / R, _d, _e);
      m.pos.copy(_d);
      m.heading.copy(sgn > 0 ? _e : _e.negate());
      m.heading.addScaledVector(m.pos, -m.heading.dot(m.pos)).normalize();
      moved = true; used = true;
    }
  }
  if (used) burn(m, dt);
  return dres(moved, moved ? undefined : reason);
}

/** Is the straight walk from `from` to `to` (player-sized, on foot) free of walls and solid things? The machine's own circle never counts. */
export function clearWalk(from, to, obstacles = OBSTACLES) {
  const top = machineObstacle.top; machineObstacle.top = -Infinity;
  const hit = moveBlocked(from, to, 0, obstacles);
  machineObstacle.top = top;
  return !hit;
}

const _x = new THREE.Vector3(), _cand = new THREE.Vector3(), _dirs = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
/** Where the player stands after getting out: the first of the door side (the machine's right), the other side, behind, in front - each `ms.radius + 1` m from the centre -
 *  that is walkable (not in the sea), not inside a solid thing and reached from the cab without crossing a wall. Returns a unit direction (written to `out`),
 *  or null when there is no such spot (the caller says "Can't get out here"). */
export function exitSpot(m, hf, ms, obstacles = OBSTACLES, out = new THREE.Vector3(), behindFirst = false) {
  _x.crossVectors(m.heading, m.pos).normalize(); // forward x up = the right-hand side
  const a = (ms.radius + 1) / R, c = Math.cos(a), s = Math.sin(a);
  if (behindFirst) { _dirs[0].copy(m.heading).negate(); _dirs[1].copy(_x); _dirs[2].copy(_x).negate(); _dirs[3].copy(m.heading); } // (from the crane seat: the back first)
  else { _dirs[0].copy(_x); _dirs[1].copy(_x).negate(); _dirs[2].copy(m.heading).negate(); _dirs[3].copy(m.heading); }
  for (let i = 0; i < 4; i++) {
    _cand.copy(m.pos).multiplyScalar(c).addScaledVector(_dirs[i], s).normalize();
    if (hf.walkable(_cand) && !blocked(_cand, 0, obstacles) && clearWalk(m.pos, _cand, obstacles)) return out.copy(_cand);
  }
  return null;
}

/** Is a point (the hourglass, the cauldron) within hold-E suck range of the machine? Measured from the machine's edge. */
export function inSuckRange(m, ms, dir) { return groundDistance(m.pos, dir) - ms.radius <= MACHINE.range; }

const _cap = new THREE.Vector3();
/** Pull a target direction back to at most `reach` metres from the machine's centre (along the ground); writes to `out`. */
export function capReach(m, target, reach, out = new THREE.Vector3()) {
  const d = groundDistance(m.pos, target);
  if (d <= reach || d < 1e-6) return out.copy(target);
  const a = d / R, c = reach / R, sa = Math.sin(a);
  _cap.copy(target).addScaledVector(m.pos, -Math.cos(a)).divideScalar(sa); // unit tangent at pos towards the target
  return out.copy(m.pos).multiplyScalar(Math.cos(c)).addScaledVector(_cap, Math.sin(c)).normalize();
}

/** E in a suck range: a hold of `hold` seconds sucks, a shorter press that ends is a tap (get out). `st` = { t, wait }; `wait` swallows the press that got you in.
 *  Returns 'hold' (suck now), 'tap' (released early) or null. */
export function tapHold(st, held, dt, hold = 0.25) {
  if (!held) { const was = st.t; st.t = 0; st.wait = false; return was > 0 && was < hold ? 'tap' : null; }
  if (st.wait) return null;
  st.t += dt;
  return st.t >= hold ? 'hold' : null;
}

/** Move from unit direction `pos` by the tangent vector `t` (metres, in the ground plane at pos): the exact great-circle step. Writes to `out`. */
function stepBy(pos, t, out) {
  const len = t.length();
  if (len < 1e-9) return out.copy(pos);
  const a = len / R;
  return out.copy(pos).multiplyScalar(Math.cos(a)).addScaledVector(t, Math.sin(a) / len).normalize();
}
const _pl = new THREE.Vector3(), _pt = new THREE.Vector3(), _pd = new THREE.Vector3();
/** A point given in the machine's model frame (x to the left, z forward, metres on the ground) as a unit direction, written to `out`. */
export function modelGround(m, x, z, out = new THREE.Vector3()) {
  _pl.crossVectors(m.pos, m.heading); // up x forward = the model's +x (left)
  _pt.copy(_pl).multiplyScalar(x).addScaledVector(m.heading, z);
  return stepBy(m.pos, _pt, out);
}
/** The crane post's spot on the ground under it (unit direction). */
export function postDir(m, ms, out = new THREE.Vector3()) { return modelGround(m, ms.post.x, ms.post.z, out); }
/** The ground point under the grab: from the crane post, `crane.ext` metres along the machine's back direction turned by `crane.yaw`. Writes a unit direction to `out`. */
export function craneTarget(m, ms, out = new THREE.Vector3()) {
  const { yaw, ext } = m.crane;
  return modelGround(m, ms.post.x - ext * Math.sin(yaw), ms.post.z - ext * Math.cos(yaw), out);
}
/** W / S push the arm out / in (moveZ), A / D swing it left / right (moveX, A = negative), Space raises the boom and Shift lowers it (input.jump / input.sprint): 4 m/s, 1.2 rad/s and 0.5 lift/s,
 *  all scaled by the crane speed (1 / grabTime); R / F (input.cableUp / cableDown) raise / lower the grab at 2 m/s the same way, and `input.wheel` notches (positive = up) move it 0.4 m each. Ignored while a grab runs. Clamps yaw to +-craneYawMax, the extension to [1.5, reach] the lift to 0..1 and the drop to 0..craneDropMax (also after the boom moved). Returns true if anything moved. */
export function steerCrane(m, input, dt, ms) {
  const c = m.crane, f = 1 / (ms.grabTime || MACHINE.grabTime);
  const mx = Math.max(-1, Math.min(1, input.moveX || 0)), mz = Math.max(-1, Math.min(1, input.moveZ || 0)), ml = (input.jump ? 1 : 0) - (input.sprint ? 1 : 0);
  const y = c.yaw, e = c.ext, l = c.lift, dr = c.drop, md = (input.cableUp ? 1 : 0) - (input.cableDown ? 1 : 0);
  if (m.grabT <= 0) { c.yaw = clampYaw(y - mx * MACHINE.craneYawSpeed * f * dt); c.ext = clampExt(e + mz * MACHINE.craneExtSpeed * f * dt, ms); c.lift = clampLift(l + ml * MACHINE.craneLiftSpeed * f * dt); c.drop = dr + md * MACHINE.craneDropSpeed * f * dt + (input.wheel || 0) * MACHINE.craneDropStep; }
  clampCraneDrop(m, ms);
  return c.yaw !== y || c.ext !== e || c.lift !== l || c.drop !== dr;
}

/** How far ahead of the machine's centre (metres along its heading) a position stands: negative behind it. Pure; any length of `pos`. */
export function forwardOf(pos, m) { return R * Math.atan2(pos.dot(m.heading), pos.dot(m.pos)); }

/** Where to get in: 'crane' when you stand within `seatRange` of the seat's spot (and no wall is between), 'cab' within ENTER_RANGE of the machine's circle, null otherwise.
 *  The cab only from the front and the sides alongside the cab: you must stand ahead of the cab's rear wall (`ms.cabRear`, minus a 0.3 m slack); behind that line (the bed, the back)
 *  only the crane seat works. Where both apply the closer one wins (the distance to the seat spot against the distance to the circle's edge). */
export function entryKind(pos, m, ms, spotDir, obstacles = OBSTACLES) {
  if (!canEnterMachine(m, ms)) return null;
  const dSeat = groundDistance(pos, spotDir), dCab = groundDistance(pos, m.pos) - ms.radius;
  const seat = dSeat <= MACHINE.seatRange && clearWalk(pos, spotDir, obstacles);
  const cab = dCab <= ENTER_RANGE && forwardOf(pos, m) >= (ms.cabRear ?? 0) - CAB_SLACK && clearWalk(pos, m.pos, obstacles);
  if (seat && (!cab || dSeat <= dCab)) return 'crane';
  return cab ? 'cab' : null;
}
