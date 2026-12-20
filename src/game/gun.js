// The sand gun (spec §7.9): pure rules, no DOM and no drawing. Bought at the shop counter (src/game/shop.js, group 'gun'), held in slot 7.
//   `up.shop.gun = { owned, mag, scope, acc, rate, power }` says what you own (steps of each ladder, GUN in config.js); `gunStats` turns it into numbers.
//   State: { ammo, cd (s until the next shot), balls (a fixed pool of flying sand balls), puffs (a fixed ring of landing spots for the picture), out }.
//   Balls fly in an arc round the planet's centre (gravity points at it), hit a crab (`hitCrab` from crabs.js) or the ground / sea (a puff, no terrain change).
//   No allocation per frame once the pools exist.
import * as THREE from 'three';
import { GUN, PLANET_RADIUS as R, SCOOP_RANGE } from '../config.js';
import { hitCrab } from './crabs.js';
import { distanceToHourglass } from './sand.js';
import { EYES, BODY, hitBoss } from './boss.js';
import { blocked, BARRICADE_OBSTACLES } from '../world/collision.js';
import { LAIR_DIR } from '../world/landmarks.js';

export const GUN_KEYS = ['owned', 'mag', 'scope', 'acc', 'rate', 'power'];
export const GUN_MAX = { owned: 1, mag: GUN.mag.length - 1, scope: GUN.scope.length - 1, acc: GUN.acc.length - 1, rate: GUN.rate.length - 1, power: GUN.powerPrices.length };
export const newGunShop = () => ({ owned: 0, mag: 0, scope: 0, acc: 0, rate: 0, power: 0 });
/** Clamp what a save says (older saves have none: nothing owned; the mods only count on top of the gun). */
export function sanitizeGunShop(d) {
  const g = newGunShop();
  if (!d || typeof d !== 'object' || !(d.owned >= 1)) return g;
  g.owned = 1;
  for (const k of GUN_KEYS) if (k !== 'owned' && Number.isInteger(d[k])) g[k] = Math.max(0, Math.min(GUN_MAX[k], d[k]));
  return g; // (a `burst` field from an older save is dropped here; `burstRefund` pays it back)
}
/** Coins to give back for the removed Burst mod (designer 2026-12-17) from a raw saved `shop.gun`: 0 / 800 / 3300 by its old `burst` step. Only an old save has the field, and the next save does not, so it is paid once. */
export function burstRefund(d) {
  const b = d && typeof d === 'object' && Number.isInteger(d.burst) ? Math.max(0, Math.min(GUN.burstRefund.length - 1, d.burst)) : 0;
  return GUN.burstRefund[b];
}

/** The numbers of the gun you own: magazine, zoom, spread (degrees), seconds between shots, damage per ball and ball speed (m/s). */
export function gunStats(shopGun) {
  const g = sanitizeGunShop(shopGun);
  return {
    owned: g.owned === 1, magMax: GUN.mag[g.mag], zoom: GUN.scope[g.scope], hasScope: g.scope > 0, spread: GUN.acc[g.acc], interval: GUN.rate[g.rate],
    dmg: GUN.powerDmg[g.power], speed: GUN.powerSpeed[g.power], levels: g,
  };
}

export function newGun() {
  const balls = [], puffs = [];
  for (let i = 0; i < GUN.maxBalls; i++) balls.push({ alive: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0 });
  for (let i = 0; i < GUN.maxPuffs; i++) puffs.push({ pos: new THREE.Vector3(), water: false });
  return { ammo: 0, cd: 0, balls, puffs, puffN: 0, kick: 0, out: { hits: 0, kills: 0, puffs: 0, bossHits: 0, eyeHits: 0 } };
}
/** Forget every ball in flight (a load starts with none). The ammo is kept. */
export function clearBalls(gun) { for (const b of gun.balls) b.alive = false; gun.puffN = 0; gun.cd = 0; gun.kick = 0; }
export const liveBalls = (gun) => { let n = 0; for (const b of gun.balls) if (b.alive) n++; return n; };

// ---- save ----
export const gunToSave = (gun) => ({ ammo: Math.max(0, Math.floor(gun.ammo)) });
/** Load the ammo from a save (`d` may be missing: an empty magazine), capped to the magazine you own. */
export function gunFromSave(d, st) {
  const a = d && Number.isFinite(d.ammo) ? Math.floor(d.ammo) : 0;
  return { ammo: st && st.owned ? Math.max(0, Math.min(st.magMax, a)) : 0 };
}
/** Keep the ammo legal after a purchase or a load (a smaller magazine never holds more). */
export function capAmmo(gun, st) { gun.ammo = st.owned ? Math.max(0, Math.min(st.magMax, Math.floor(gun.ammo))) : 0; }

// ---- reloading ----
/** R: fill the magazine one sand a ball from the sand you carry (the pools in `keys`, whole sand only), then from the hourglass pile when you stand within the
 *  scoop range of it. Never above the magazine. Returns { ok, added, reason } with reason 'locked' | 'full' | 'nosand' when nothing went in. */
export function reload(gun, st, sand, playerPos, keys = ['sack', 'carried']) {
  if (!st.owned) return { ok: false, added: 0, reason: 'locked' };
  let need = st.magMax - gun.ammo;
  if (need <= 0) return { ok: false, added: 0, reason: 'full' };
  let added = 0;
  for (const k of keys) {
    const take = Math.min(need, Math.floor((sand[k] || 0) + 1e-6));
    if (take > 0) { sand[k] = Math.max(0, (sand[k] || 0) - take); if (sand[k] < 1e-4) sand[k] = 0; need -= take; added += take; }
  }
  if (need > 0 && playerPos && distanceToHourglass(playerPos) <= SCOOP_RANGE) {
    const take = Math.min(need, Math.floor(sand.pile + 1e-6));
    if (take > 0) { sand.pile -= take; need -= take; added += take; }
  }
  gun.ammo += added;
  return added > 0 ? { ok: true, added, reason: null } : { ok: false, added: 0, reason: 'nosand' };
}

// ---- shooting ----
const _r = new THREE.Vector3(), _u = new THREE.Vector3(), _d = new THREE.Vector3();
/** Can the gun fire now? null, or why not: 'locked' | 'cab' | 'swim' | 'empty' | 'rate'. */
export function fireBlock(gun, st, ctx = {}) {
  if (!st.owned) return 'locked';
  if (ctx.inCab) return 'cab';
  if (ctx.swimming) return 'swim';
  if (gun.ammo < 1) return 'empty';
  if (gun.cd > 1e-9) return 'rate';
  return null;
}
/** The directions of one shot (unit vectors written into `out[0..n-1]`, which must hold `n` Vector3s): `view` turned by a random spot inside the spread cone.
 *  `up` is the local up (to turn about). */
export function shotDirs(out, n, view, up, st, rng = Math.random) {
  _r.crossVectors(view, up).normalize(); _u.crossVectors(_r, view).normalize();
  const cone = st.spread * Math.PI / 180;
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, m = Math.sqrt(rng()) * cone;
    // tan of the angle off the view: a flat disc round the view (small angles), then renormalised
    _d.copy(view).addScaledVector(_r, Math.cos(a) * Math.tan(m)).addScaledVector(_u, Math.sin(a) * Math.tan(m));
    out[i].copy(_d).normalize();
  }
  return out;
}
const _dirs = [new THREE.Vector3()];
/** Pull the trigger: spends one ammo, starts the wait and launches the ball from `muzzle` along `view` (with `up` the local up).
 *  Returns { ok, reason, shots }. Does nothing but report when fireBlock says no. */
export function fire(gun, st, ctx, muzzle, view, up, rng = Math.random) {
  const why = fireBlock(gun, st, ctx);
  if (why) return { ok: false, reason: why, shots: 0 };
  const n = 1; // one ball a shot (the Burst mod is gone)
  gun.ammo -= 1; gun.cd = st.interval; gun.kick = 1;
  shotDirs(_dirs, n, view, up, st, rng);
  for (let i = 0; i < n; i++) {
    const b = gun.balls.find((x) => !x.alive) || gun.balls[0];
    b.alive = true; b.life = GUN.life; b.pos.copy(muzzle); b.vel.copy(_dirs[i]).multiplyScalar(st.speed);
  }
  return { ok: true, reason: null, shots: n };
}

// ---- balls in flight ----
const _p0 = new THREE.Vector3(), _c = new THREE.Vector3(), _seg = new THREE.Vector3(), _g = new THREE.Vector3(), _w = new THREE.Vector3();
const STEP = 0.4; // m: the longest piece of a flight tested at once (a crab is about a metre wide)
/** The world point a crab's hit sphere is centred on, and its radius. */
export function crabSphere(hf, crab, out) {
  const foot = Math.max(-1.0, hf.groundHeight(crab.dir)); // (the same foot the picture uses: a crab wades up to a metre deep; the hit sphere stays near the surface so it can still be shot)
  out.copy(crab.dir).multiplyScalar(R + Math.max(foot + GUN.hitHeight * crab.scale, GUN.minCentre * crab.scale));
  return GUN.reach * crab.scale + GUN.ballRadius;
}
/** Does the segment p0 -> p1 pass within `r` of `c`? */
function segHits(p0, p1, c, r) {
  _seg.copy(p1).sub(p0);
  const l2 = _seg.lengthSq();
  const t = l2 < 1e-12 ? 0 : Math.max(0, Math.min(1, _w.copy(c).sub(p0).dot(_seg) / l2));
  return _w.copy(p0).addScaledVector(_seg, t).distanceToSquared(c) <= r * r;
}
function addPuff(gun, pos, water) {
  const p = gun.puffs[gun.puffN % gun.puffs.length]; gun.puffN++;
  p.pos.copy(pos); p.water = water; gun.out.puffs++;
}
/** A ball hit this crab: damage, push (away from `from`, a unit direction: the player's spot) Returns kills. */
function strike(cs, crab, from, st, out) {
  let kills = 0;
  out.hits++;
  if (hitCrab(cs, crab, st.dmg, GUN.push, from)) kills++;
  out.kills += kills;
  return kills;
}
const _hp = new THREE.Vector3();
/** The point of the segment p0 -> p1 nearest `c` (into `out`). */
function nearestOnSeg(p0, p1, c, out) {
  _seg.copy(p1).sub(p0);
  const l2 = _seg.lengthSq(), t = l2 < 1e-12 ? 0 : Math.max(0, Math.min(1, _hp.copy(c).sub(p0).dot(_seg) / l2));
  return out.copy(p0).addScaledVector(_seg, t);
}
const COS_LAIR = Math.cos(30 / R); // balls within 30 m of the atoll's centre test the barricade
/** The sea monster's spheres (eyes first, then the body; only while it is above the sea at all): a ball stops on them, hitBoss takes the damage
 *  (nothing while it is diving / rising). Returns true when this piece of flight hit it. */
function bossStrike(boss, p0, p1, st, out) {
  if (!boss || boss.rise < 0.25 || boss.state === 'dead') return false;
  for (let i = 0; i < EYES.length + BODY.length; i++) {
    const c = i < EYES.length ? boss.eyeW[i] : boss.bodyW[i - EYES.length], r = (i < EYES.length ? EYES[i].r : BODY[i - EYES.length].r) + GUN.ballRadius;
    if (!segHits(p0, p1, c, r)) continue;
    nearestOnSeg(p0, p1, c, _hp);
    const hp0 = boss.hp, eye = hitBoss(boss, _hp, st.dmg);
    if (boss.hp < hp0 || eye) { out.bossHits++; if (eye) out.eyeHits++; }
    return true;
  }
  return false;
}
/** Advance every ball: gravity toward the planet's centre, a hit test against the crabs (`cs`), the sea monster and the barricade (`lair` = { boss,
 *  near } or null), the ground and the sea. `from` = the player's unit direction (for the push).
 *  Returns gun.out = { hits, kills, puffs, bossHits, eyeHits } for this call (the puffs are in gun.puffs, the newest `puffs` of them). */
export function tickBalls(gun, st, hf, cs, from, dt, lair = null) {
  const out = gun.out; out.hits = 0; out.kills = 0; out.puffs = 0; out.bossHits = 0; out.eyeHits = 0;
  gun.cd = Math.max(0, gun.cd - dt); gun.kick = Math.max(0, gun.kick - dt / GUN.kick);
  for (const b of gun.balls) {
    if (!b.alive) continue;
    b.life -= dt;
    if (b.life <= 0) { b.alive = false; continue; }
    _g.copy(b.pos).normalize().multiplyScalar(-GUN.gravity * dt); b.vel.add(_g); // (gravity first: a tiny arc even over a short step)
    const dist = b.vel.length() * dt, steps = Math.max(1, Math.ceil(dist / STEP));
    for (let s = 0; s < steps && b.alive; s++) {
      _p0.copy(b.pos);
      b.pos.addScaledVector(b.vel, dt / steps);
      if (cs) {
        for (const c of cs.list) {
          if (c.state === 'dead') continue;
          const r = crabSphere(hf, c, _c);
          if (segHits(_p0, b.pos, _c, r)) { strike(cs, c, from, st, out); b.alive = false; break; }
        }
        if (!b.alive) break;
      }
      if (lair && lair.boss && bossStrike(lair.boss, _p0, b.pos, st, out)) { addPuff(gun, b.pos, false); b.alive = false; break; } // (balls stop on its body)
      const len = b.pos.length(), dir = _w.copy(b.pos).divideScalar(len), ground = hf.groundHeight(dir);
      if (lair && dir.dot(LAIR_DIR) > COS_LAIR && len - R - Math.max(0, ground) < 1.6 && blocked(dir, 0, BARRICADE_OBSTACLES, GUN.ballRadius)) { addPuff(gun, b.pos, false); b.alive = false; break; } // a standing barricade segment: a puff
      if (len <= R + Math.max(0, ground)) { // into the sand or the sea: a puff there, nothing built
        const onLand = ground > 0;
        b.pos.setLength(R + Math.max(0, ground) + 0.02);
        addPuff(gun, b.pos, !onLand); b.alive = false;
      }
    }
  }
  return out;
}

/** The zoom the camera should have this frame: the scope's zoom while the right button is held (and the gun is out), else 1. */
export const zoomFor = (st, aiming) => (st.hasScope && aiming ? st.zoom : 1);
/** The crosshair circle's radius in pixels: the spread cone seen at the camera's field of view (zoom narrows the view, so the circle grows). */
export function crossRadius(st, fovDeg, zoom, screenH) {
  const half = Math.atan(Math.tan(fovDeg * Math.PI / 360) / zoom);
  return Math.max(4, Math.tan(st.spread * Math.PI / 180) / Math.tan(half) * screenH / 2);
}
