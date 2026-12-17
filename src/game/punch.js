// Punching crabs (designer 2026-12-17): slot 1 out, nothing in your hands, click with a crab within PUNCH.range of you (to its edge) and within PUNCH.cone degrees of where you
// look: `hitCrab` for PUNCH.dmg with a push of PUNCH.push m, at most once every PUNCH.cooldown s. Pure logic, no rendering; main.js plays the jab and the hit flash.
import * as THREE from 'three';
import { PUNCH, CRABS as C, PLANET_RADIUS as R } from '../config.js';
import { hitCrab } from './crabs.js';

export const newPunch = () => ({ cd: 0 });
/** Count the cooldown down. */
export function tickPunch(p, dt) { if (p.cd > 0) p.cd = Math.max(0, p.cd - dt); }

const _p = new THREE.Vector3(), _l = new THREE.Vector3(), _c = new THREE.Vector3(), _from = new THREE.Vector3();
/** The crab (alive) you would hit standing at `pos` (any length) looking along `look` (any vector): the nearest edge within `range` m and inside the cone, or null. */
export function punchTarget(cs, pos, look, range = PUNCH.range, coneDeg = PUNCH.cone) {
  _p.copy(pos).normalize();
  _l.copy(look).addScaledVector(_p, -look.dot(_p));
  const haveLook = _l.lengthSq() > 1e-12; if (haveLook) _l.normalize();
  const cosCone = Math.cos(coneDeg * Math.PI / 180);
  let best = null, bd = Infinity;
  for (const c of cs.list) {
    if (c.state === 'dead') continue;
    const d = Math.acos(Math.max(-1, Math.min(1, _p.dot(c.dir)))) * R, gap = d - C.bodyRadius * c.scale;
    if (gap > range) continue;
    if (gap > 0 && d > 1e-6) { // (a crab right on top of you is in front by definition)
      _c.copy(c.dir).addScaledVector(_p, -c.dir.dot(_p)).normalize();
      if (!haveLook || _l.dot(_c) < cosCone) continue;
    }
    if (gap < bd) { bd = gap; best = c; }
  }
  return best;
}
/** Why a click cannot punch right now (null: it can). */
export const punchBlock = (p, ctx) => (ctx.swimming ? 'swimming' : ctx.inCab ? 'cab' : p.cd > 0 ? 'cooldown' : null);
/** A click with empty hands. `ctx` = { pos, look, swimming, inCab }. Returns { ok, reason, crab (the one hit, or null), killed }: ok is true whenever a punch was thrown (a miss too: the jab still plays). */
export function punch(p, cs, ctx) {
  const why = punchBlock(p, ctx);
  if (why) return { ok: false, reason: why, crab: null, killed: false };
  p.cd = PUNCH.cooldown;
  const crab = punchTarget(cs, ctx.pos, ctx.look);
  if (!crab) return { ok: true, reason: null, crab: null, killed: false };
  const killed = hitCrab(cs, crab, PUNCH.dmg, PUNCH.push, _from.copy(ctx.pos).normalize());
  return { ok: true, reason: null, crab, killed };
}
