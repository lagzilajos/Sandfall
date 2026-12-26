// Sand: the hourglass pile (the only sand source), carrying, and throwing into the sea.
import * as THREE from 'three';
import { PILE_RATE, PILE_MAX, CARRY_MAX, SCOOP_RANGE, THROW_AMOUNT, THROW_RADIUS, THROW_RANGE, LAIR, PLANET_RADIUS as R } from '../config.js';
import { inside, onBand, level, distanceToOutline, insideCells } from './wall.js';
import { ringOf, angleFromPole } from '../world/seabed.js';
import { LAIR_DIR, groundDistance } from '../world/landmarks.js';

export const PILE_START = 0;
const POLE = new THREE.Vector3(0, 1, 0);
const _tv = new THREE.Vector3(); // throwTarget's view-direction temp (the `out` form allocates nothing)

export function newSandState() { return { pile: PILE_START, carried: 0, sack: 0 }; } // sack: the sand in the sack (only with the sand sack, see upgrades.hasSack); carried: hands / tool

export function tickPile(sand, dt, rate = PILE_RATE, max = PILE_MAX) {
  if (sand.pile < max) sand.pile = Math.min(max, sand.pile + rate * dt); // it only grows up to the cap (`max`: the machine's bed size once you own it, see upgrades.pileMax) (sand put back can lie above it)
  return sand;
}

/** Ground distance (metres) from the hourglass at the north pole. */
export function distanceToHourglass(pos) {
  return POLE.angleTo(pos) * R;
}

export function scoop(sand, playerPos, carryMax = CARRY_MAX, key = 'carried') {
  if (distanceToHourglass(playerPos) > SCOOP_RANGE) return sand;
  const take = Math.min(sand.pile, carryMax - (sand[key] || 0));
  if (take > 0) { sand.pile -= take; sand[key] = (sand[key] || 0) + take; }
  return sand;
}

/** The visible pile's cone at the hourglass for this much sand (metres): render/hourglass.js draws it, the sand vacuum aims at it. */
export function pileShape(amount) {
  const f = Math.max(0, Math.min(1, amount / PILE_MAX));
  return { r: 0.35 + 3.65 * Math.sqrt(f), h: 0.08 + 2.5 * f + 0.25 * Math.min(1, amount / 4) };
}
/** Put sand from `key` back onto the pile (all of it: the PILE_MAX cap only stops the pile growing by itself). Only within SCOOP_RANGE of the hourglass.
 *  Returns how much went back. */
export function putBack(sand, playerPos, key = 'carried') {
  if (distanceToHourglass(playerPos) > SCOOP_RANGE) return 0;
  const put = sand[key] || 0;
  if (put <= 0) return 0;
  sand.pile += put; sand[key] = Math.max(0, sand[key] - put);
  if (sand[key] < 1e-4) sand[key] = 0;
  return put;
}

const _p = new THREE.Vector3(), _up = new THREE.Vector3(), _h = new THREE.Vector3();

/** Where thrown sand lands: first point where the view ray meets ground/sea within range, else max range ahead. */
export function throwTarget(eyePos, viewDir, heightfield, out = null, range = THROW_RANGE) {
  const v = (out ? _tv.copy(viewDir) : viewDir.clone()).normalize();
  const ret = (p) => (out ? out.copy(p) : p.clone());
  for (let t = 0.25; t <= range; t += 0.25) {
    _p.copy(eyePos).addScaledVector(v, t);
    const surface = R + Math.max(0, heightfield.groundHeight(_p));
    if (_p.length() <= surface) {
      // refine inside the last 0.25 m step: the coarse march alone makes the ring hop in 0.25 m jumps while you walk
      let lo = t - 0.25, hi = t;
      for (let i = 0; i < 6; i++) {
        const mid = (lo + hi) / 2;
        _p.copy(eyePos).addScaledVector(v, mid);
        if (_p.length() <= R + Math.max(0, heightfield.groundHeight(_p))) hi = mid; else lo = mid;
      }
      return ret(_p.copy(eyePos).addScaledVector(v, hi).normalize());
    }
  }
  _up.copy(eyePos).normalize();
  _h.copy(v).addScaledVector(_up, -v.dot(_up));
  if (_h.lengthSq() < 1e-6) return ret(_up);
  _h.normalize();
  return ret(_p.copy(eyePos).addScaledVector(_h, range).normalize());
}

/** Throw up to `amount` at targetDir, spread over `radius`. Sand that can't land stays in hand.
 *  `sink` (optional, see game/lair.js lairSink): where `sink.at(targetDir)` is true the sand goes into it (`sink.take(amount, dir)`) instead of the heightfield. */
export function throwSand(sand, targetDir, heightfield, amount = THROW_AMOUNT, radius = THROW_RADIUS, wall = null, key = 'carried', sink = null) {
  amount = Math.min(sand[key] || 0, amount);
  if (amount <= 0) return { sand, used: 0 };
  const used = Math.min(amount, sink && sink.at(targetDir) ? sink.take(amount, targetDir) : wallThrow(heightfield, targetDir, wall)
    ? heightfield.addSandCells(insideCells(heightfield, wall), amount)
    : heightfield.addSand(targetDir, amount, radius));
  sand[key] = Math.max(0, sand[key] - used);
  if (sand[key] < 1e-4) sand[key] = 0; // float leftovers from Float32 heights

  return { sand, used };
}


const ATOLL_REACH = 90; // m: the lair atoll is never ring-locked (the ferry brings you there before its ring opens)

/** Why thrown sand can't build at `dir` (null = it can; designer change 2026-12-26: any depth of water, inside the open rings). 'wall': while your
 *  placed wall still has seawater in it, no sand goes in it or on it: not inside, not on the wall top, and not so close outside that the throw's
 *  spread (`radius`) would reach over the wall: pump it dry first. Once it is drained you can build anywhere inside. 'ring': a ring that is not open
 *  yet (hf.openRings, kept by main; unset = all open). 'pit': the whirlpool's pit in the middle of the lair. */
export function buildBlockAt(hf, dir, wall = null, radius = 0) {
  if (wall && wall.water > 1e-6) {
    if (inside(wall, dir.x, dir.y, dir.z) || onBand(wall, dir.x, dir.y, dir.z)) return 'wall';
    if (radius > 0 && distanceToOutline(wall, dir) < radius + 0.4) return 'wall';
  }
  if (wall && inside(wall, dir.x, dir.y, dir.z)) return null; // drained
  const lair = groundDistance(dir, LAIR_DIR);
  if (lair < (hf.pitBlock ?? LAIR.vortexR)) return 'pit';
  if (lair > ATOLL_REACH && ringOf(angleFromPole(dir)) >= (hf.openRings ?? Infinity)) return 'ring';
  return null;
}
export const canBuildAt = (hf, dir, wall = null, radius = 0) => !buildBlockAt(hf, dir, wall, radius);

/** Is this throw a "fill the wall" throw? The wall is drained and the target is inside it or on its top: the sand then goes
 *  only into the cells inside (lowest first), never outside or on the wall top, and the marker is the wall's octagon. */
export function wallThrow(hf, dir, wall) {
  return !!wall && wall.water <= 1e-6 && (inside(wall, dir.x, dir.y, dir.z) || onBand(wall, dir.x, dir.y, dir.z));
}
