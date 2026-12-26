// Night crabs (spec §7.9): pure logic, no rendering. At night crabs come out of the sea, each walks to the nearest PLAYER-MADE land, washes one small patch of it
// (2 m, once) back to seabed and goes back out to sea. Near you (8 m) a crab stops and shoots slow bubbles (12 health a hit). They never wash natural land, a
// drained wall's inside or a water station's sand. A crab's position is a unit direction on the planet (like everything else); no allocation per frame.
// The sand gun calls `hitCrab`. State: { list, bubbles (a fixed pool), pops (a fixed pool of pop effects for the picture), spawnT, rng, out: { hit } }.
import * as THREE from 'three';
import { CRABS as C, PLANET_RADIUS as R, ISLAND_ANGLE, HEALTH_MAX, MAX_DT, LAIR, BOSS } from '../config.js';
import { dirToCell, cellToDir } from '../world/cubeSphere.js';
import { cellsInDisc } from '../world/heightfield.js';
import { angleFromPole } from '../world/seabed.js';
import { moveBlocked, blocked, OBSTACLES } from '../world/collision.js';
import { insideHut, insideHangar, LAIR_DIR } from '../world/landmarks.js';
import { onBand, inside } from './wall.js';
import { wallHit, damage as damageSegment } from './barricade.js';
import { SPOTS } from './stations.js';
import { isNight, phase } from './daynight.js';

const POLE = new THREE.Vector3(0, 1, 0);
const SHORE = ISLAND_ANGLE * R + 4; // m from the pole: where a crab with no player land roams (just off the home island's beach)
const LAIR_SHORE = LAIR.rimOut + 4; // the same off the lair atoll's beach (step 7), m from its centre
/** The island a crab at unit `dir` belongs to: the lair atoll on the far side of the planet, else the home island (its centre, a unit vector). */
export function homeOf(dir) { return dir.x * LAIR_DIR.x + dir.y * LAIR_DIR.y + dir.z * LAIR_DIR.z > dir.y ? LAIR_DIR : POLE; }
const _t2 = new THREE.Vector3();
const POPS = 8;

export function newCrabs(rng = Math.random) {
  const bubbles = [], pops = [];
  for (let i = 0; i < C.maxBubbles; i++) bubbles.push({ alive: false, dir: new THREE.Vector3(), fwd: new THREE.Vector3(), life: 0, speed: C.bubbleSpeed, dmg: C.bubbleDamage, hitR: C.bubbleHit, big: false, always: false });
  for (let i = 0; i < POPS; i++) pops.push({ t: -1, dir: new THREE.Vector3(), h: 1 });
  return { list: [], bubbles, pops, spawnT: C.firstDelay, rng, nextId: 1, out: { hit: 0, broke: false } };
}
/** Forget every crab and bubble (a load starts with none). */
export function clearCrabs(cs) {
  cs.list.length = 0;
  for (const b of cs.bubbles) b.alive = false;
  for (const p of cs.pops) p.t = -1;
  cs.spawnT = C.firstDelay;
}
export const aliveCount = (cs) => { let n = 0; for (const c of cs.list) if (c.state !== 'dead') n++; return n; };
export const liveBubbles = (cs) => { let n = 0; for (const b of cs.bubbles) if (b.alive) n++; return n; };
/** Crabs out hunting you (the sea monster's, step 7 task 3). */
export const hunterCount = (cs) => { let n = 0; for (const c of cs.list) if (c.hunt && c.state !== 'dead') n++; return n; };
/** The sea monster is beaten: its crabs stop hunting and behave like night crabs again (by day they go home). */
export function releaseHunters(cs) { for (const c of cs.list) c.hunt = false; }

// ---- small sphere helpers (a "dir" is a unit vector, a "heading" a unit tangent there) ----
const _t = new THREE.Vector3(), _h = new THREE.Vector3(), _n = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _pn = new THREE.Vector3(), _cd = new THREE.Vector3(), _p = new THREE.Vector3(), _try = new THREE.Vector3(), _w = new THREE.Vector3();
const dist = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.dot(b)))) * R; // metres between two unit directions
/** Move `dir` along `heading` by `metres` (both updated in place; the heading is carried along). */
function advance(dir, heading, metres) {
  const a = metres / R, s = Math.sin(a), c = Math.cos(a);
  _a.copy(dir).multiplyScalar(c).addScaledVector(heading, s);
  _b.copy(heading).multiplyScalar(c).addScaledVector(dir, -s);
  dir.copy(_a).normalize(); heading.copy(_b).addScaledVector(dir, -_b.dot(dir)).normalize();
}
/** `out` = the tangent at `from` that points toward `to` (false when they are the same spot). */
function headingTo(from, to, out) {
  out.copy(to).addScaledVector(from, -to.dot(from));
  const l = out.length();
  if (l < 1e-9) return false;
  out.divideScalar(l); return true;
}
/** `out` = the tangent at `from` pointing straight away from `anchor`. */
function headingFrom(from, anchor, out) {
  out.copy(from).addScaledVector(anchor, -from.dot(anchor));
  const l = out.length();
  if (l < 1e-9) return false;
  out.divideScalar(l); return true;
}
/** Turn tangent `h` about the up axis `dir` by `phi` radians (into `out`). */
function turned(dir, h, phi, out) { _n.crossVectors(dir, h); return out.copy(h).multiplyScalar(Math.cos(phi)).addScaledVector(_n, Math.sin(phi)); }

// ---- where crabs may not go / wash ----
/** Is the spot `p` under a drained wall's roof: inside the wall enclosure (the sand in there is protected). */
export const insideWall = (hf, p) => !!hf.wall && inside(hf.wall, p.x, p.y, p.z);
const onWall = (hf, p) => !!hf.wall && (onBand(hf.wall, p.x, p.y, p.z) || inside(hf.wall, p.x, p.y, p.z));
/** Never washed: inside a placed wall, or within `stationSafe` metres of a built water station. */
export function protectedSpot(hf, p, stations) {
  if (insideWall(hf, p)) return true;
  if (stations) for (const s of SPOTS) if (stations.built[s.id] && dist(p, s.dir) < C.stationSafe) return true;
  return false;
}
/** Turn the player-made land within `radius` m of `centre` back to its natural seabed (only player sand, not protected ones). Emits the change. Returns the cells washed. */
export function washPatch(hf, centre, stations, radius = C.washRadius) {
  const touched = [];
  for (const c of cellsInDisc(centre, radius).keys()) {
    if (!hf.isPlayerSand(c)) continue;
    cellToDir(c, _cd); _p.set(_cd.x, _cd.y, _cd.z);
    if (protectedSpot(hf, _p, stations)) continue;
    hf.setHeight(c, hf.seabed(c), true); touched.push(c);
  }
  if (touched.length) hf.emit(touched);
  return touched.length;
}

/** The nearest player-made land (not protected) within `range` m of `from`, searched in rings outward (cheap when it is near). Writes its direction into `out`; false when none. */
export function findTarget(hf, from, stations, out, range = C.targetRange) {
  _n.set(0, 1, 0); if (Math.abs(from.y) > 0.9) _n.set(1, 0, 0);
  const t1 = _t.crossVectors(from, _n).normalize(), t2 = _h.crossVectors(from, t1);
  const lands = (p) => { const c = dirToCell(p); if (!hf.isPlayerSand(c)) return false; cellToDir(c, out); _cd.set(out.x, out.y, out.z); if (protectedSpot(hf, _cd, stations)) return false; out.copy(_cd); return true; };
  if (lands(from)) return true;
  for (let r = C.scanStep; r <= range; r += C.scanStep) {
    const n = Math.max(8, Math.ceil((Math.PI * 2 * r) / C.scanStep)), k = r / R;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      _p.copy(from).addScaledVector(t1, Math.cos(a) * k).addScaledVector(t2, Math.sin(a) * k).normalize();
      if (lands(_p)) return true;
    }
  }
  return false;
}

// ---- spawning ----
const bandOf = (dir) => { const a = angleFromPole(dir); let r = 0; while (r < C.bands.length && a >= C.bands[r]) r++; return r; };
export function tierAt(dir) { return Math.min(C.tiers.length - 1, bandOf(dir)); }
/** How many crabs may be out at once: by the ring the PLAYER is in. */
export function maxAlive(playerPos) { return C.maxAlive[Math.min(C.maxAlive.length - 1, bandOf(playerPos))]; }

/** Put a crab at `dir` (any length) of tier `tier` (default: by the ring of the spot). Returns the crab. `opts.hunt`: it goes for the player, day or night,
 *  and never goes home at dawn (the sea monster's crabs, step 7 task 3). */
export function spawnCrab(cs, dir, tier = tierAt(dir), opts = null) {
  const spec = C.tiers[tier], d = new THREE.Vector3().copy(dir).normalize();
  const fwd = new THREE.Vector3(); headingTo(d, homeOf(d), fwd) || fwd.set(1, 0, 0);
  const c = {
    id: cs.nextId++, tier, hp: spec.hp, hpMax: spec.hp, speed: spec.speed, scale: spec.scale,
    dir: d, fwd, state: 'walk', target: new THREE.Vector3(), anchor: new THREE.Vector3().copy(homeOf(d)), hasTarget: false,
    washT: 0, washed: false, retreat: false, bubbleT: C.bubbleEvery * 0.5, flash: 0, deadT: 0, walk: 0, retargetT: 0, stuckT: 0, bestD: Infinity,
    leaveT: 0, leaveCheckT: 0, roamSign: cs.rng() < 0.5 ? -1 : 1, roamT: 0, shooting: false, hurtT: 0, hunt: !!(opts && opts.hunt),
  };
  cs.list.push(c);
  return c;
}
/** A random sea spot 60..110 m from `playerPos`: on a seabed cell that is water, not on land and not in / on a placed wall. Writes it into `out`; false after a few misses. */
function pickSpawn(cs, hf, playerPos, out) {
  _pn.copy(playerPos).normalize();
  _n.set(0, 1, 0); if (Math.abs(_pn.y) > 0.9) _n.set(1, 0, 0);
  const t1 = new THREE.Vector3().crossVectors(_pn, _n).normalize(), t2 = new THREE.Vector3().crossVectors(_pn, t1);
  for (let k = 0; k < 10; k++) {
    const a = cs.rng() * Math.PI * 2, m = C.spawnMin + cs.rng() * (C.spawnMax - C.spawnMin);
    out.copy(_pn).addScaledVector(t1, Math.cos(a) * m / R).addScaledVector(t2, Math.sin(a) * m / R).normalize();
    if (hf.height(hf.cellAt(out)) >= 0 || hf.groundHeight(out) >= 0 || onWall(hf, out)) continue;
    return true;
  }
  return false;
}

// ---- bubbles ----
function fireBubble(cs, c, toDir) {
  const b = cs.bubbles.find((x) => !x.alive);
  if (!b) return;
  b.alive = true; b.life = C.bubbleLife; b.dir.copy(c.dir);
  b.speed = C.bubbleSpeed; b.dmg = C.bubbleDamage; b.hitR = C.bubbleHit; b.big = false; b.always = !!c.hunt; // (a hunter's bubbles hurt by day too)
  if (!headingTo(b.dir, toDir, b.fwd)) b.fwd.copy(c.fwd);
  advance(b.dir, b.fwd, 0.5 * c.scale); // (leaves the crab's mouth, not its middle)
}
/** Launch a bubble from `dir` (unit) along the tangent `fwd` with `o` = { speed, dmg, life, hitR, big } (the sea monster's: big ones that drift over
 *  walls and hurt day or night). Returns false when the pool is full. */
export function launchBubble(cs, dir, fwd, o) {
  const b = cs.bubbles.find((x) => !x.alive);
  if (!b) return false;
  b.alive = true; b.dir.copy(dir).normalize(); b.fwd.copy(fwd).addScaledVector(b.dir, -fwd.dot(b.dir)).normalize();
  b.life = o.life ?? C.bubbleLife; b.speed = o.speed ?? C.bubbleSpeed; b.dmg = o.dmg ?? C.bubbleDamage; b.hitR = o.hitR ?? C.bubbleHit; b.big = !!o.big; b.always = true;
  return true;
}
function pop(cs, b) {
  b.alive = false;
  const p = cs.pops.find((x) => x.t < 0) || cs.pops[0];
  p.t = 0; p.dir.copy(b.dir); p.big = b.big;
}
/** The player is exposed to bubbles unless in the machine's cab / crane seat or inside the hut or hangar. */
export const exposed = (playerPos, inCab) => !inCab && !insideHut(playerPos) && !insideHangar(playerPos);

function hurt(cs, surv, dmg = C.bubbleDamage, cause = 'crab') {
  if (surv.passedOut) return;
  surv.health = Math.max(0, (Number.isFinite(surv.health) ? surv.health : HEALTH_MAX) - dmg);
  surv.regenPause = C.regenPause;
  if (surv.health <= 0) { surv.passedOut = true; surv.faintCause = cause; }
  cs.out.hit++;
}
const _was = new THREE.Vector3();
function tickBubbles(cs, ctx, canHit, canHitAlways, dt) {
  for (const b of cs.bubbles) {
    if (!b.alive) continue;
    b.life -= dt;
    let left = b.speed * dt, popped = false;
    while (left > 1e-6 && !popped) {
      const step = Math.min(0.3, left); left -= step;
      _was.copy(b.dir);
      advance(b.dir, b.fwd, step);
      const seg = b.big && ctx.bar ? wallHit(ctx.bar, _was, b.dir) : -1; // (the monster's bubbles burst on the barricade and wear it down: they never pass a standing segment)
      if (seg >= 0) { if (damageSegment(ctx.bar, seg, BOSS.bubbleWallDmg)) cs.out.broke = true; popped = true; }
      else if (dist(b.dir, _pn) <= b.hitR) { if (b.always ? canHitAlways : canHit) hurt(cs, ctx.surv, b.dmg, b.big ? 'boss' : 'crab'); popped = true; }
      else if (!b.big && blocked(b.dir, 1.0, OBSTACLES, 0.15)) popped = true; // (the sea monster's big bubbles drift over placed walls; the barricade is handled above)
    }
    if (popped || b.life <= 0) pop(cs, b);
  }
  for (const p of cs.pops) if (p.t >= 0) { p.t += dt; if (p.t > 0.4) p.t = -1; }
}

// ---- walking ----
/** Try to take a step of `metres` along `heading` (tried again turned aside when something is in the way). Returns true when it moved; the crab's heading follows. */
function walkStep(hf, c, heading, metres) {
  _w.copy(heading);
  for (let k = 0; k < 5; k++) {
    const phi = k === 0 ? 0 : (k & 1 ? 1 : -1) * (k < 3 ? 0.8 : 1.6);
    turned(c.dir, _w, phi, _h).normalize();
    _try.copy(c.dir).addScaledVector(_h, metres / R).normalize();
    if (onWall(hf, _try) && !onWall(hf, c.dir)) continue; // (a placed wall is a wall to crabs too)
    if (moveBlocked(c.dir, _try, 0, OBSTACLES, C.bodyRadius)) continue;
    c.dir.copy(_try); c.fwd.copy(_h).addScaledVector(c.dir, -_h.dot(c.dir)).normalize(); c.walk += metres;
    return true;
  }
  return false;
}
function leave(c, anchor) { c.state = 'leave'; c.anchor.copy(anchor); c.leaveT = 0; c.leaveCheckT = 0; }

function tickCrab(cs, c, ctx, canShoot, dt) {
  const { hf, stations } = ctx;
  if (c.flash > 0) c.flash = Math.max(0, c.flash - dt);
  if (c.state === 'dead') { c.deadT += dt; return; }
  if (c.hunt) { // the sea monster's crab: straight for you, spitting bubbles once in range (day or night)
    c.state = 'walk';
    c.shooting = ctx.huntShoot && dist(c.dir, _pn) <= C.bubbleRange;
    if (headingTo(c.dir, _pn, _h)) c.fwd.copy(_h);
    if (c.shooting) { c.bubbleT -= dt; if (c.bubbleT <= 0) { c.bubbleT = C.bubbleEvery; fireBubble(cs, c, _pn); } return; }
    if (dist(c.dir, _pn) > 1.2) walkStep(hf, c, _h.copy(c.fwd), c.speed * dt);
    return;
  }
  // the player is close: stop and spit bubbles
  c.shooting = canShoot && !c.retreat && dist(c.dir, _pn) <= C.bubbleRange;
  if (c.shooting) {
    if (headingTo(c.dir, _pn, _h)) c.fwd.copy(_h);
    c.bubbleT -= dt;
    if (c.bubbleT <= 0) { c.bubbleT = C.bubbleEvery; fireBubble(cs, c, _pn); }
    return;
  }
  const metres = c.speed * dt;
  if (c.state === 'leave') {
    c.leaveT += dt; c.leaveCheckT -= dt;
    if (!headingFrom(c.dir, c.anchor, _h)) _h.copy(c.fwd);
    walkStep(hf, c, _h, metres);
    if (c.leaveCheckT <= 0) { c.leaveCheckT = 0.5; if (hf.groundHeight(c.dir) < 0 && !hf.nearLand(c.dir, C.leaveDist)) c.state = 'gone'; }
    if (c.leaveT > C.leaveMax) c.state = 'gone';
    return;
  }
  if (c.state === 'wash') {
    c.washT += dt;
    if (headingTo(c.dir, c.target, _h)) c.fwd.copy(_h);
    if (c.washT >= C.washTime) { washPatch(hf, c.target, stations); c.washed = true; leave(c, c.target); }
    return;
  }
  // walk / roam: look for player land now and then (always when there is a target that may have gone)
  c.retargetT -= dt;
  if (c.hasTarget && !hf.isPlayerSand(dirToCell(c.target))) c.hasTarget = false; // (somebody built / washed it away)
  if (!c.hasTarget && c.retargetT <= 0) {
    c.retargetT = C.retarget;
    c.hasTarget = findTarget(hf, c.dir, stations, c.target);
    if (c.hasTarget) { c.state = 'walk'; c.anchor.copy(c.target); c.stuckT = 0; c.bestD = Infinity; }
  }
  if (c.hasTarget) {
    const d = dist(c.dir, c.target);
    if (d <= C.reach) { c.state = 'wash'; c.washT = 0; return; }
    if (d < c.bestD - 0.3) { c.bestD = d; c.stuckT = 0; } else if ((c.stuckT += dt) > 8) { leave(c, c.target); return; } // (cannot get there: go home)
    headingTo(c.dir, c.target, _h);
    walkStep(hf, c, _h, metres);
    return;
  }
  // no player land in reach: roam the home island's shore (never washing it)
  const home = homeOf(c.dir), shore = home === POLE ? SHORE : LAIR_SHORE;
  c.state = 'roam'; c.anchor.copy(home);
  c.roamT -= dt; if (c.roamT <= 0) { c.roamT = C.roamStep * (0.6 + cs.rng() * 0.8); c.roamSign = -c.roamSign; }
  const a = shore / R;
  _t2.copy(c.dir).addScaledVector(home, -c.dir.dot(home)); if (_t2.lengthSq() < 1e-14) _t2.copy(c.fwd); _t2.normalize();
  _a.copy(home).multiplyScalar(Math.cos(a)).addScaledVector(_t2, Math.sin(a)); // the shore point on this crab's bearing from its island's centre
  if (dist(c.dir, _a) > 2.5) headingTo(c.dir, _a, _h);
  else { _h.crossVectors(home, c.dir).multiplyScalar(c.roamSign); if (_h.lengthSq() < 1e-12) _h.copy(c.fwd); _h.normalize(); }
  walkStep(hf, c, _h, metres);
}

/** One step of the crabs. ctx: { hf, clock, playerPos, surv, stations, inCab }. Returns cs.out ({ hit }: bubble hits on the player this step). */
export function tickCrabs(cs, ctx, dt) {
  dt = Math.min(dt, MAX_DT);
  cs.out.hit = 0; cs.out.broke = false;
  const { hf, clock, playerPos, surv } = ctx;
  const ph = phase(clock), night = isNight(clock), spawning = night && ph !== 'dawn';
  _pn.copy(playerPos).normalize();
  // the night's visitors
  if (spawning) {
    cs.spawnT -= dt;
    if (cs.spawnT <= 0) {
      if (aliveCount(cs) >= maxAlive(playerPos)) cs.spawnT = C.every;
      else if (pickSpawn(cs, hf, playerPos, _try)) { spawnCrab(cs, _try); cs.spawnT = C.every; }
      else cs.spawnT = 0.3;
    }
  } else cs.spawnT = C.firstDelay;
  const canShootAny = exposed(playerPos, ctx.inCab) && !surv.passedOut, canShoot = night && canShootAny;
  ctx.huntShoot = canShootAny;
  for (let i = cs.list.length - 1; i >= 0; i--) {
    const c = cs.list[i];
    if ((!night || ph === 'dawn') && c.state !== 'dead' && !c.retreat && !c.hunt) { c.retreat = true; leave(c, c.hasTarget ? c.target : homeOf(c.dir)); } // dawn: everybody goes home
    tickCrab(cs, c, ctx, canShoot, dt);
    if (c.state === 'gone' || (c.state === 'dead' && c.deadT > C.deadTime) || (c.state !== 'dead' && dist(c.dir, _pn) > C.farAway)) { cs.list[i] = cs.list[cs.list.length - 1]; cs.list.pop(); }
  }
  tickBubbles(cs, ctx, canShoot, canShootAny, dt);
  return cs.out;
}

/** The sand gun's hit: `dmg` hit points off `crab`; a push of `push` m away from `from` (a direction) when both are given. Returns true when this killed it. */
export function hitCrab(cs, crab, dmg, push = 0, from = null) {
  if (!crab || crab.state === 'dead') return false;
  crab.hp -= dmg; crab.flash = C.hurtFlash;
  if (push > 0 && from && headingFrom(crab.dir, from, _t)) { _try.copy(crab.dir).addScaledVector(_t, push / R).normalize(); if (!moveBlocked(crab.dir, _try, 0, OBSTACLES, C.bodyRadius)) crab.dir.copy(_try); }
  if (crab.hp <= 0) { crab.hp = 0; crab.state = 'dead'; crab.deadT = 0; crab.shooting = false; return true; }
  return false;
}
/** The crab (alive) nearest to `dir` within `range` m, or null (for aiming the sand gun). */
export function nearestCrab(cs, dir, range) {
  let best = null, bd = range;
  for (const c of cs.list) { if (c.state === 'dead') continue; const d = dist(c.dir, dir); if (d <= bd) { best = c; bd = d; } }
  return best;
}
