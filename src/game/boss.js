// The sea monster in the lair's pit (step 7 task 3, designer 2026-12-18). Pure logic, no rendering (render/boss.js draws it from this state).
// It wakes when the vortex is full (lair stage 'boss'), stays under until the barricade ring (game/barricade.js) is complete or BOSS.surfaceAfter s
// have passed, rises and fights from the pit: HP BOSS.hp in 3 phases of BOSS.phaseHp; between phases it dives for BOSS.diveTime s (untouchable).
// Its glowing eyes take ×BOSS.eyeMult. Attacks per phase (BOSS.phases): bubble rings / a spiral stream (crabs.js launchBubble), big crabs that hunt
// you, claw slams on the barricade segment it faces, a ground slam (phase 3). While any barricade segment is missing or broken it heals and swipes
// a claw out through the gap. HP 0: it sinks ('dying'), then 'dead' (the lair goes to its 'drain' stage).
// State: { hp, phase, state: 'wait' | 'rise' | 'fight' | 'dive' | 'dying' | 'dead', t, waitT, rise 0..1, yaw (atoll bearing it faces), time, flash,
//          attack timers, the claw animations (slamAnim / swipeAnim, -1 = none), eyeW / bodyW (world points of its hit spheres), ev (this tick's events) }.
import * as THREE from 'three';
import { BOSS, PLANET_RADIUS as R, HEALTH_MAX, CRABS } from '../config.js';
import { LAIR_DIR, LAIR_QUAT, lairLocal } from '../world/landmarks.js';
import { standing, gapCount, segBearing, SEGMENTS, complete } from './barricade.js';

export const BOSS_STATES = ['wait', 'rise', 'fight', 'dive', 'dying', 'dead'];
/** Its eyes in its own frame (x right, y up above the sea, z forward = where it faces) when it is up; r: radius (m); the big pair sit on stalks. */
export const EYES = [
  { x: -1.75, y: 7.7, z: 3.1, r: 0.75, stalk: [-1.15, 4.6, 2.6], shift: 1 },
  { x: 1.75, y: 7.7, z: 3.1, r: 0.75, stalk: [1.15, 4.6, 2.6], shift: 1 },
  { x: -0.8, y: 4.25, z: 4.95, r: 0.45, stalk: null, shift: 0.22 },
  { x: 0.8, y: 4.25, z: 4.95, r: 0.45, stalk: null, shift: 0.22 },
];
/** Its body's hit spheres in its frame: the carapace and the head (balls stop on them). */
export const BODY = [{ x: 0, y: 2.2, z: 0, r: 5.0 }, { x: 0, y: 3.6, z: 3.4, r: 2.45 }];
/** Metres it sinks when it is fully under. */
export const SUNK = 13;
/** Metres it stands higher than its frame when it is fully up (towering over the barricade). */
export const UP_Y = 3.2;
export const SLAM_HIT = 0.6, SLAM_TIME = 1.0, SWIPE_HIT = 0.55, SWIPE_TIME = 1.0; // s into a claw slam / swipe when it lands; s the whole move takes
/** The ground slam's reach: from the atoll's centre out to the pit's edge plus BOSS.groundRange. */
export const GROUND_R = 14 + BOSS.groundRange;

export const phaseTop = (p) => BOSS.hp - p * BOSS.phaseHp;
/** The phase (0..2) for `hp` (900..601: 0, 600..301: 1, 300..0: 2). */
export const phaseOf = (hp) => (hp > phaseTop(1) ? 0 : hp > phaseTop(2) ? 1 : 2);
/** Can it be hurt now (up and fighting; not under, diving, rising or dying)? */
export const targetable = (b) => b.state === 'fight';
/** Has the fight begun (it has surfaced at least once since it woke / the game loaded)? */
export const fighting = (b) => b.state === 'rise' || b.state === 'fight' || b.state === 'dive';

function newEvents() {
  return { bubbles: [], crabs: [], slamStart: -1, slam: -1, swipeStart: -1, swipeHit: -1, groundTele: false, groundHit: false, heal: 0, surfaced: false, dive: false, dying: false, died: false };
}
function clearEvents(ev) {
  ev.bubbles.length = 0; ev.crabs.length = 0; ev.slamStart = ev.slam = ev.swipeStart = ev.swipeHit = -1;
  ev.groundTele = ev.groundHit = ev.surfaced = ev.dive = ev.dying = ev.died = false; ev.heal = 0;
}

export function newBoss() {
  const b = {
    hp: BOSS.hp, phase: 0, state: 'wait', prev: 'wait', t: 0, waitT: 0, rise: 0, yaw: 0, time: 0, flash: 0,
    ringT: 0, ring2T: -1, ringA: 0, spiralT: 0, spiralLeft: 0, spiralNext: 0, spiralA: 0, crabT: 0, slamT: 0, swipeT: 0, groundT: 0, groundTele: -1,
    slamAnim: -1, slamSeg: -1, swipeAnim: -1, swipeSeg: -1,
    eyeW: EYES.map(() => new THREE.Vector3()), bodyW: BODY.map(() => new THREE.Vector3()), ev: newEvents(),
  };
  resetTimers(b); updatePoints(b);
  return b;
}
function resetTimers(b) {
  const P = BOSS.phases[b.phase];
  b.ringT = P.ring / 2; b.ring2T = -1; b.spiralT = P.spiral / 2; b.spiralLeft = 0; b.crabT = P.crabEvery / 2; b.slamT = P.slam / 2;
  b.swipeT = BOSS.swipeEvery / 2; b.groundT = P.ground / 2; b.groundTele = -1; b.slamAnim = -1; b.slamSeg = -1; b.swipeAnim = -1; b.swipeSeg = -1;
}

// ---- where its eyes and body are ----
/** How high its frame sits (m above the sea) for its rise and its idle bob: UP_Y when up, -SUNK when under. */
export const bodyLift = (b) => UP_Y * b.rise + (b.rise - 1) * SUNK + Math.sin(b.time * 0.9) * 0.25 * b.rise;
/** Eye i in its frame (shifting about in phases 2 and 3: harder to hit). */
export function eyeLocal(b, i, out) {
  const e = EYES[i], moving = BOSS.phases[b.phase].eyesMove && b.state !== 'dying' && b.state !== 'dead';
  out.set(e.x, e.y, e.z);
  if (moving) { const k = e.shift; out.x += Math.sin(b.time * 1.6 + i * 2.1) * 0.9 * k; out.y += Math.sin(b.time * 1.1 + i) * 0.7 * k; out.z += Math.cos(b.time * 1.3 + i) * 0.4 * k; }
  return out;
}
const _q = new THREE.Quaternion(), _qy = new THREE.Quaternion(), _Y = new THREE.Vector3(0, 1, 0), _o = new THREE.Vector3(), _v = new THREE.Vector3();
/** Its frame as a quaternion (the atoll's frame turned by its yaw); its origin is LAIR_DIR·R. */
export function bossQuat(b, out = _q) { return out.copy(LAIR_QUAT).multiply(_qy.setFromAxisAngle(_Y, b.yaw)); }
/** A point of its frame (x, y, z; y already lifted by bodyLift) in the world. */
export function toWorld(b, local, out) { bossQuat(b); _o.copy(LAIR_DIR).multiplyScalar(R); return out.copy(local).applyQuaternion(_q).add(_o); }
/** Work out eyeW / bodyW for this moment. */
export function updatePoints(b) {
  const lift = bodyLift(b);
  for (let i = 0; i < EYES.length; i++) { eyeLocal(b, i, _v); _v.y += lift; toWorld(b, _v, b.eyeW[i]); }
  for (let i = 0; i < BODY.length; i++) { const s = BODY[i]; _v.set(s.x, s.y + lift, s.z); toWorld(b, _v, b.bodyW[i]); }
}

// ---- being hit ----
/** Is the world point `p` on one of its eyes (within the eye's radius plus a little)? */
export function eyeAt(b, p) { for (let i = 0; i < EYES.length; i++) if (b.eyeW[i].distanceTo(p) <= EYES[i].r + 0.25) return true; return false; }
/** `dmg` off its HP where the world point `point` hit it (null: no particular spot, e.g. a punch); on an eye ×BOSS.eyeMult. Nothing while it is
 *  not targetable. A phase's last HP sends it diving (the HP stops at the phase line); the last HP of all starts its death. Returns true when an eye was hit. */
export function hitBoss(b, point, dmg) {
  if (!targetable(b) || !(dmg > 0)) return false;
  const eye = !!point && eyeAt(b, point);
  const floor = b.phase < 2 ? phaseTop(b.phase + 1) : 0;
  b.hp = Math.max(floor, b.hp - dmg * (eye ? BOSS.eyeMult : 1)); b.flash = BOSS.flash;
  if (b.hp <= floor) {
    if (b.phase < 2) { b.phase++; b.state = 'dive'; } else b.state = 'dying';
    b.t = 0; b.slamAnim = -1; b.swipeAnim = -1; b.groundTele = -1; b.spiralLeft = 0; b.ring2T = -1;
  }
  return eye;
}
/** The world point `eye` (your eye) punching: within `range` m of its body or an eye, 1 damage (BOSS.punchDmg). Returns true when it landed. */
export function punchBoss(b, eye, range) {
  if (!targetable(b)) return false;
  for (let i = 0; i < BODY.length; i++) if (b.bodyW[i].distanceTo(eye) - BODY[i].r <= range) { hitBoss(b, null, BOSS.punchDmg); return true; }
  return false;
}

/** Passing out mid-fight (you wake at the lair dock): it keeps its phase but heals back to the start of it; its attacks start over. */
export function faintReset(b) {
  if (b.state === 'dying' || b.state === 'dead') return;
  b.hp = phaseTop(b.phase);
  resetTimers(b);
}

/** You hurt by the monster (a swipe, a ground slam): `dmg` health, the regen waits; at 0 you pass out ('boss'). */
export function hurtPlayer(surv, dmg) {
  if (surv.passedOut || !(dmg > 0)) return false;
  surv.health = Math.max(0, (Number.isFinite(surv.health) ? surv.health : HEALTH_MAX) - dmg);
  surv.regenPause = CRABS.regenPause;
  if (surv.health <= 0) { surv.passedOut = true; surv.faintCause = 'boss'; }
  return true;
}

// ---- its turn ----
const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
const _l = new THREE.Vector3();
/** The atoll bearing of the world position `pos`. */
export function bearingOf(pos) { lairLocal(pos, _l); return Math.atan2(_l.x, _l.z); }
/** The standing barricade segment whose middle is nearest the bearing `a` (-1 when none stands); with `gapsOnly` the nearest gap instead. */
export function segmentToward(bar, a, gapsOnly = false) {
  let best = -1, bd = Infinity;
  for (let i = 0; i < SEGMENTS; i++) {
    if (standing(bar, i) === gapsOnly) continue;
    const d = Math.abs(wrap(segBearing(i) - a));
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

/** One step. ctx = { bar (the barricade), playerPos (world, any length), near (you are at the atoll: the wait counts), rng }.
 *  Returns b.ev: bubbles (atoll bearings to launch from the pit now), crabs (bearings where hunting crabs climb out), slamStart / slam (segment a claw
 *  slam starts on / lands on now: take BOSS.slamDmg off it), swipeStart / swipeHit (a gap the claw reaches through / hits through now), groundTele
 *  (the ground slam's glow starts) / groundHit (it lands now), heal (HP healed), surfaced, dive, dying, died. */
export function tickBoss(b, dt, ctx) {
  const ev = b.ev; clearEvents(ev);
  const rng = ctx.rng || Math.random, bar = ctx.bar;
  b.time += dt; b.flash = Math.max(0, b.flash - dt);
  if (b.state !== b.prev) { if (b.state === 'dive') ev.dive = true; if (b.state === 'dying') ev.dying = true; b.prev = b.state; }
  b.t += dt;
  if (b.state === 'wait') {
    b.rise = 0;
    if (ctx.near) b.waitT += dt;
    if (ctx.near && (complete(bar) || b.waitT >= BOSS.surfaceAfter)) { b.state = b.prev = 'rise'; b.t = 0; ev.surfaced = true; if (ctx.playerPos) b.yaw = bearingOf(ctx.playerPos); }
  } else if (b.state === 'rise') {
    b.rise = smooth(b.t / BOSS.riseTime);
    if (b.t >= BOSS.riseTime) { b.state = b.prev = 'fight'; b.t = 0; b.rise = 1; resetTimers(b); }
  } else if (b.state === 'dive') {
    const T = BOSS.diveTime;
    b.rise = b.t < 0.6 ? 1 - smooth(b.t / 0.6) : b.t > T - 0.8 ? smooth((b.t - (T - 0.8)) / 0.8) : 0;
    if (b.t >= T) { b.state = b.prev = 'fight'; b.t = 0; b.rise = 1; resetTimers(b); }
  } else if (b.state === 'dying') {
    b.rise = 1 - smooth(b.t / BOSS.dieTime);
    if (b.t >= BOSS.dieTime) { b.state = b.prev = 'dead'; b.t = 0; b.rise = 0; ev.died = true; }
  } else if (b.state === 'fight') fightStep(b, dt, ctx, bar, rng, ev);
  updatePoints(b);
  return ev;
}

function fightStep(b, dt, ctx, bar, rng, ev) {
  const P = BOSS.phases[b.phase];
  // face you (slowly)
  const target = ctx.playerPos ? bearingOf(ctx.playerPos) : b.yaw;
  const d = wrap(target - b.yaw), turn = BOSS.turn * dt;
  b.yaw = wrap(b.yaw + Math.max(-turn, Math.min(turn, d)));
  // a gap in the ring: it heals and reaches through
  const gaps = gapCount(bar);
  if (gaps > 0) {
    const before = b.hp; b.hp = Math.min(phaseTop(b.phase), b.hp + BOSS.heal * dt); ev.heal = b.hp - before;
    if (b.swipeAnim < 0) {
      b.swipeT -= dt;
      if (b.swipeT <= 0) { b.swipeT += BOSS.swipeEvery; b.swipeSeg = segmentToward(bar, b.yaw, true); b.swipeAnim = 0; ev.swipeStart = b.swipeSeg; }
    }
  } else if (b.swipeAnim < 0) b.swipeT = BOSS.swipeEvery / 2;
  if (b.swipeAnim >= 0) {
    const was = b.swipeAnim; b.swipeAnim += dt;
    if (was < SWIPE_HIT && b.swipeAnim >= SWIPE_HIT) ev.swipeHit = b.swipeSeg;
    if (b.swipeAnim >= SWIPE_TIME) { b.swipeAnim = -1; b.swipeSeg = -1; }
  }
  // claw slams on the barricade segment it faces
  b.slamT -= dt;
  if (b.slamT <= 0) {
    b.slamT += P.slam;
    if (b.slamAnim < 0) { const s = segmentToward(bar, b.yaw); if (s >= 0) { b.slamSeg = s; b.slamAnim = 0; ev.slamStart = s; } }
  }
  if (b.slamAnim >= 0) {
    const was = b.slamAnim; b.slamAnim += dt;
    if (was < SLAM_HIT && b.slamAnim >= SLAM_HIT && standing(bar, b.slamSeg)) ev.slam = b.slamSeg;
    if (b.slamAnim >= SLAM_TIME) { b.slamAnim = -1; b.slamSeg = -1; }
  }
  // bubble rings (phase 2: two, the second a moment later and turned half a gap)
  if (P.ring > 0) {
    b.ringT -= dt;
    if (b.ringT <= 0) { b.ringT += P.ring; b.ringA = rng() * (Math.PI * 2) / BOSS.ringN; ring(ev, b.ringA); if (P.rings > 1) b.ring2T = 0.7; }
    if (b.ring2T >= 0) { b.ring2T -= dt; if (b.ring2T < 0) { b.ring2T = -1; ring(ev, b.ringA + Math.PI / BOSS.ringN); } }
  }
  // the spiral stream (phase 3)
  if (P.spiral > 0) {
    b.spiralT -= dt;
    if (b.spiralT <= 0) { b.spiralT += P.spiral; b.spiralLeft = BOSS.spiralN; b.spiralNext = 0; b.spiralA = rng() * Math.PI * 2; }
  }
  if (b.spiralLeft > 0) {
    b.spiralNext -= dt;
    while (b.spiralNext <= 0 && b.spiralLeft > 0) { ev.bubbles.push(b.spiralA); b.spiralA += BOSS.spiralTurn; b.spiralLeft--; b.spiralNext += BOSS.spiralGap; }
  }
  // its crabs climb out over the barricade, on your side
  b.crabT -= dt;
  if (b.crabT <= 0) { b.crabT += P.crabEvery; for (let k = 0; k < P.crabs; k++) ev.crabs.push(target + (rng() - 0.5) * 1.6); }
  // the ground slam (phase 3): a glow first, then the hit
  if (P.ground > 0) {
    b.groundT -= dt;
    if (b.groundT <= 0 && b.groundTele < 0) { b.groundT += P.ground; b.groundTele = BOSS.groundTele; ev.groundTele = true; }
    else if (b.groundTele >= 0) { b.groundTele -= dt; if (b.groundTele < 0) { b.groundTele = -1; ev.groundHit = true; } }
  }
}
function ring(ev, a0) { for (let k = 0; k < BOSS.ringN; k++) ev.bubbles.push(a0 + (k * Math.PI * 2) / BOSS.ringN); }

// ---- save ----
export const bossToSave = (b) => ({ hp: Math.round(b.hp * 100) / 100, phase: b.phase });
/** Older saves have none (full HP). A loaded monster is under ('wait') until the ring is complete or BOSS.surfaceAfter s pass. */
export function bossFromSave(d) {
  const b = newBoss();
  if (!d || typeof d !== 'object') return b;
  let phase = Number.isInteger(d.phase) ? Math.max(0, Math.min(2, d.phase)) : 0;
  let hp = Number.isFinite(d.hp) ? Math.max(1, Math.min(phaseTop(phase), d.hp)) : phaseTop(phase);
  while (phase < 2 && hp <= phaseTop(phase + 1)) phase++; // (saved on a phase line: the next phase, at its start)
  b.phase = phase; b.hp = Math.min(hp, phaseTop(phase)); resetTimers(b); updatePoints(b);
  return b;
}
