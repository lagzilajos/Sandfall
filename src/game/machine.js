// The big machine's pure rules (hangar, phase 3): state, save, sucking sand and fuel, fuel burn, the crane grab. No rendering, no input.
import * as THREE from 'three';
import { MACHINE, PLANET_RADIUS as R } from '../config.js';
import { throwSand, canBuildAt } from './sand.js';
import { groundDistance } from '../world/landmarks.js';
import { moveBlocked, blocked, machineObstacle, OBSTACLES } from '../world/collision.js';

const fin = (x) => typeof x === 'number' && Number.isFinite(x);
const vec3 = (a) => Array.isArray(a) && a.length === 3 && a.every(fin);
const EPS = 1e-6;

/** pos: unit direction from the planet's centre; heading: unit tangent; bed: sand on the bed; fuel: in the tank; grabT: seconds left of a grab in progress. */
export function newMachine() {
  return { placed: false, pos: new THREE.Vector3(0, 1, 0), heading: new THREE.Vector3(1, 0, 0), bed: 0, fuel: 0, grabT: 0 };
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

/** The machine is owned (bought, or bought in an older save) but not standing anywhere yet: put it down (first park fills the tank). True if it was parked now. */
export function ensureParked(m, ms, dir, heading) {
  if (!ms.owned || m.placed) return false;
  parkMachine(m, dir, heading, ms.fuelMax);
  return true;
}

export function machineToSave(m) {
  return { placed: !!m.placed, pos: m.pos.toArray(), heading: m.heading.toArray(), bed: m.bed, fuel: m.fuel };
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
  return m;
}

/** Burn fuel for `seconds` of driving or sucking. */
export function burn(m, seconds) { m.fuel = Math.max(0, m.fuel - MACHINE.burn * seconds); }

/** Suck sand from the pile onto the bed (burns fuel). */
export function suckSand(m, sand, dt, ms) {
  if (m.fuel <= EPS) return { ok: false, taken: 0, reason: 'nofuel' };
  if (m.bed >= ms.bedMax - EPS) return { ok: false, taken: 0, reason: 'full' };
  if (sand.pile <= EPS) return { ok: false, taken: 0, reason: 'empty' };
  const taken = Math.min(MACHINE.suckRate * dt, sand.pile, ms.bedMax - m.bed);
  sand.pile -= taken; m.bed += taken;
  burn(m, dt);
  return { ok: taken > 0, taken };
}

/** Suck finished fuel out of the cauldron's pot into the tank (burns nothing). */
export function suckFuel(m, cauldron, dt, ms) {
  if (m.fuel >= ms.fuelMax - EPS) return { ok: false, taken: 0, reason: 'full' };
  if (cauldron.fuel <= EPS) return { ok: false, taken: 0, reason: 'empty' };
  const taken = Math.min(MACHINE.fuelRate * dt, cauldron.fuel, ms.fuelMax - m.fuel);
  cauldron.fuel = Math.max(0, cauldron.fuel - taken); m.fuel += taken;
  return { ok: taken > 0, taken };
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
  if (groundDistance(m.pos, targetDir) > ms.reach) return 'reach';
  if (!canBuildAt(hf, targetDir, wall, ms.dropRadius)) return 'build';
  return null;
}

export function startGrab(m, ms) { m.grabT = MACHINE.grabTime; m.fuel = Math.max(0, m.fuel - MACHINE.grabFuel); }

/** The grab lets go: drop up to ms.grab from the bed at targetDir (all or nothing like hand throwing is decided by grabBlock). */
export function finishGrab(m, hf, targetDir, ms, wall = null) {
  const { used } = throwSand(m, targetDir, hf, ms.grab, ms.dropRadius, wall, 'bed');
  return { used };
}

const _d = new THREE.Vector3(), _h = new THREE.Vector3(), _e = new THREE.Vector3();
/** Great-circle step of `ang` radians from unit `pos` along unit tangent `h`: writes the new position to outP and the carried heading to outH. */
function arc(pos, h, ang, outP, outH) {
  const c = Math.cos(ang), s = Math.sin(ang);
  outP.copy(pos).multiplyScalar(c).addScaledVector(h, s).normalize();
  outH.copy(h).multiplyScalar(c).addScaledVector(pos, -s);
}
/** One driving step: input.moveX turns on the spot (A = left = negative), input.moveZ drives (W forward). Never into water, never into a solid thing;
 *  burns fuel while turning or driving; nothing at all with an empty tank. */
export function driveMachine(m, input, dt, hf, ms, obstacles = OBSTACLES) {
  if (m.fuel <= 0) return { moved: false, reason: 'nofuel' };
  const mx = Math.max(-1, Math.min(1, input.moveX || 0)), mz = Math.max(-1, Math.min(1, input.moveZ || 0));
  let used = false;
  if (mx) { // turn about the local up (right = clockwise from above)
    m.heading.applyAxisAngle(m.pos, -mx * (ms.turn || MACHINE.turn) * dt);
    m.heading.addScaledVector(m.pos, -m.heading.dot(m.pos)).normalize();
    used = true;
  }
  let result = { moved: false };
  if (mz) {
    const dist = Math.abs(mz) * (mz > 0 ? MACHINE.speed : MACHINE.reverse) * dt, sgn = mz > 0 ? 1 : -1;
    _h.copy(m.heading).multiplyScalar(sgn);
    arc(m.pos, _h, dist / R, _d, _e); // _d: target centre
    let reason = null;
    if (hf.groundHeight(_d) < -MACHINE.maxDepth) reason = 'deep';
    else {
      arc(m.pos, _h, (dist + ms.radius) / R, _e, _h); // _e: front edge (_h is free to reuse now)
      if (hf.groundHeight(_e) < -MACHINE.maxDepth) reason = 'deep';
    }
    if (!reason) { // the machine's own entry never blocks itself
      const top = machineObstacle.top; machineObstacle.top = -Infinity;
      const hit = moveBlocked(m.pos, _d, 0, obstacles, ms.radius);
      machineObstacle.top = top;
      if (hit) reason = 'blocked';
    }
    if (reason) result = { moved: false, reason };
    else {
      _h.copy(m.heading).multiplyScalar(sgn);
      arc(m.pos, _h, dist / R, _d, _e);
      m.pos.copy(_d);
      m.heading.copy(sgn > 0 ? _e : _e.negate());
      m.heading.addScaledVector(m.pos, -m.heading.dot(m.pos)).normalize();
      result = { moved: true }; used = true;
    }
  }
  if (used) burn(m, dt);
  return result;
}

const _x = new THREE.Vector3(), _cand = new THREE.Vector3(), _dirs = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
/** Where the player stands after getting out: the first of the door side (the machine's right), the other side, behind - each `ms.radius + 1` m from the centre -
 *  that is walkable and not inside a solid thing; the door side if none is. Returns a unit direction (written to `out`). */
export function exitSpot(m, hf, ms, obstacles = OBSTACLES, out = new THREE.Vector3()) {
  _x.crossVectors(m.heading, m.pos).normalize(); // forward x up = the right-hand side
  const a = (ms.radius + 1) / R, c = Math.cos(a), s = Math.sin(a);
  _dirs[0].copy(_x); _dirs[1].copy(_x).negate(); _dirs[2].copy(m.heading).negate();
  for (let i = 0; i < 3; i++) {
    _cand.copy(m.pos).multiplyScalar(c).addScaledVector(_dirs[i], s).normalize();
    if (hf.walkable(_cand) && !blocked(_cand, 0, obstacles)) return out.copy(_cand);
  }
  return out.copy(m.pos).multiplyScalar(c).addScaledVector(_dirs[0], s).normalize();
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
