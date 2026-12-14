// The big machine's pure rules (hangar, phase 3): state, save, sucking sand and fuel, fuel burn, the crane grab. No rendering, no input.
import * as THREE from 'three';
import { MACHINE } from '../config.js';
import { throwSand, canBuildAt } from './sand.js';
import { groundDistance } from '../world/landmarks.js';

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
