// The barricade round the lair's pit (step 7 task 3, designer 2026-12-18): "you can build walls around the vortex and upgrade them".
// 8 straight segments make an octagon on the beach just outside the pit (corners BARRICADE.radius m from the atoll's centre, each segment covering 45°).
// E at a slot builds a sandbag barricade (sand), E at a built one upgrades it (stone, metal: coins) or, when it is damaged, repairs it for half its
// tier's price. The sea monster's claw slams wear segments down; a missing or broken (0 HP) segment is a gap. Pure logic, no rendering.
// `bar = { tier: [8 × 0..3] (0 = not built), hp: [8 × HP] }`.
import * as THREE from 'three';
import { BARRICADE as B } from '../config.js';
import { lairPoint, lairLocal } from '../world/landmarks.js';

export const SEGMENTS = B.segments;
const STEP = (Math.PI * 2) / SEGMENTS;
/** The segments' middles are this many metres from the atoll's centre (the corners are at B.radius). */
export const MID_R = B.radius * Math.cos(STEP / 2);
/** One straight segment's length, corner to corner (m). */
export const SEG_LEN = 2 * B.radius * Math.sin(STEP / 2);

export const newBarricade = () => ({ tier: new Array(SEGMENTS).fill(0), hp: new Array(SEGMENTS).fill(0) });
/** The tier's numbers (1..3), or null for 0. */
export const tierSpec = (t) => (t >= 1 && t <= B.tiers.length ? B.tiers[t - 1] : null);
export const maxHp = (bar, i) => { const s = tierSpec(bar.tier[i]); return s ? s.hp : 0; };
/** Atoll bearing of segment i's middle (corners at multiples of 45°). */
export const segBearing = (i) => (i + 0.5) * STEP;
/** Segment i's two corners (unit directions), from bearing i·45° to (i+1)·45°. */
export function segEnds(i) { return [lairPoint(B.radius, i * STEP), lairPoint(B.radius, (i + 1) * STEP)]; }
/** Segment i's middle (a unit direction) at `r` m from the centre (default: on the wall's line). */
export const segMid = (i, r = MID_R) => lairPoint(r, segBearing(i));

/** Is segment i standing (built and not broken)? */
export const standing = (bar, i) => bar.tier[i] > 0 && bar.hp[i] > 0;
/** The open gaps (missing or broken segments): their indices, written into `out`. */
export function gaps(bar, out = []) { out.length = 0; for (let i = 0; i < SEGMENTS; i++) if (!standing(bar, i)) out.push(i); return out; }
export function gapCount(bar) { let n = 0; for (let i = 0; i < SEGMENTS; i++) if (!standing(bar, i)) n++; return n; }
export const complete = (bar) => gapCount(bar) === 0;
export function builtCount(bar) { let n = 0; for (let i = 0; i < SEGMENTS; i++) if (bar.tier[i] > 0) n++; return n; }
/** 0..1: how much of segment i's HP is left (0 for none built). */
export const health = (bar, i) => { const m = maxHp(bar, i); return m > 0 ? Math.max(0, Math.min(1, bar.hp[i] / m)) : 0; };

const _l = new THREE.Vector3();
/** The sea monster's big bubbles burst this many metres from the centre toward a segment's middle: just short of the wall's inner face. */
export const BURST_R = MID_R - B.thick - 0.45;
/** The standing segment a bubble runs into as it moves from `from` to `to` (unit or any-length positions), flying outward; -1 when none (a gap lets it through). */
export function wallHit(bar, from, to) {
  lairLocal(from, _l); const r0 = Math.hypot(_l.x, _l.z);
  lairLocal(to, _l); const r1 = Math.hypot(_l.x, _l.z);
  if (r1 <= r0 || r1 < BURST_R || r0 > B.radius) return -1;
  let a = Math.atan2(_l.x, _l.z); if (a < 0) a += Math.PI * 2;
  const i = Math.floor(a / STEP) % SEGMENTS, line = BURST_R / Math.cos(a - segBearing(i)); // (the straight wall: farther out toward its corners)
  return r0 < line && r1 >= line && standing(bar, i) ? i : -1;
}
/** The slot whose wall line is nearest `pos` (any length), within `range` m of it; -1 when none. */
export function slotAt(pos, range = B.range) {
  lairLocal(pos, _l);
  let best = -1, bd = range;
  for (let i = 0; i < SEGMENTS; i++) {
    const a0 = i * STEP, a1 = (i + 1) * STEP;
    const ax = Math.sin(a0) * B.radius, az = Math.cos(a0) * B.radius, bx = Math.sin(a1) * B.radius, bz = Math.cos(a1) * B.radius;
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((_l.x - ax) * dx + (_l.z - az) * dz) / (dx * dx + dz * dz)));
    const d = Math.hypot(_l.x - ax - dx * t, _l.z - az - dz * t);
    if (d <= bd) { bd = d; best = i; }
  }
  return best;
}

/** What E would do at segment i: { kind: 'build' | 'repair' | 'upgrade' | 'max', tier (the tier it would have), sand, coins }. */
export function action(bar, i) {
  const t = bar.tier[i];
  if (t === 0) { const s = tierSpec(1); return { kind: 'build', tier: 1, sand: s.sand, coins: s.coins }; }
  const s = tierSpec(t);
  if (bar.hp[i] < s.hp - 1e-6) return { kind: 'repair', tier: t, sand: Math.ceil(s.sand / 2), coins: Math.ceil(s.coins / 2) };
  if (t < B.tiers.length) { const n = tierSpec(t + 1); return { kind: 'upgrade', tier: t + 1, sand: n.sand, coins: n.coins }; }
  return { kind: 'max', tier: t, sand: 0, coins: 0 };
}
/** The hint for standing at segment i. */
export function hint(bar, i) {
  const a = action(bar, i), s = tierSpec(a.tier);
  const price = a.sand > 0 ? `${a.sand} sand` : `${a.coins} coins`;
  if (a.kind === 'build') return `E \u2014 build sandbags (${price}, carried or from the truck)`;
  if (a.kind === 'repair') return `E \u2014 repair ${s.name.toLowerCase()} (${price})`;
  if (a.kind === 'upgrade') return `E \u2014 upgrade to ${s.name.toLowerCase()} (${price})`;
  return `${s.name} \u00b7 ${Math.ceil(bar.hp[i])} HP`;
}

/** Sand you can pay with: the pools in `keys` of `sand` (what you carry), then `machine.bed` when `machine` is given (the truck parked close by). */
export function sandAvailable(src) {
  let n = 0;
  for (const k of src.keys || []) n += Math.max(0, src.sand[k] || 0);
  if (src.machine) n += Math.max(0, src.machine.bed || 0);
  return n;
}
function takeSand(src, amount) {
  let need = amount;
  for (const k of src.keys || []) {
    const t = Math.min(need, Math.max(0, src.sand[k] || 0));
    if (t > 0) { src.sand[k] -= t; if (src.sand[k] < 1e-6) src.sand[k] = 0; need -= t; }
  }
  if (need > 1e-9 && src.machine) { const t = Math.min(need, src.machine.bed); src.machine.bed -= t; if (src.machine.bed < 1e-6) src.machine.bed = 0; need -= t; }
}
/** E at segment i: build / repair / upgrade it, paying from `src` = { wallet, sand, keys, machine (or null) }.
 *  Returns { ok, kind, tier, reason ('max' | 'poor') }. */
export function useSlot(bar, i, src) {
  const a = action(bar, i);
  if (a.kind === 'max') return { ok: false, kind: a.kind, tier: a.tier, reason: 'max' };
  if (a.sand > 0 && sandAvailable(src) < a.sand - 1e-6) return { ok: false, kind: a.kind, tier: a.tier, reason: 'poor' };
  if (a.coins > 0 && !(src.wallet && src.wallet.money >= a.coins)) return { ok: false, kind: a.kind, tier: a.tier, reason: 'poor' };
  if (a.sand > 0) takeSand(src, a.sand);
  if (a.coins > 0) src.wallet.money -= a.coins;
  bar.tier[i] = a.tier; bar.hp[i] = tierSpec(a.tier).hp;
  return { ok: true, kind: a.kind, tier: a.tier, reason: null };
}
/** `dmg` HP off segment i (a claw slam). Returns true when this broke it. */
export function damage(bar, i, dmg) {
  if (!standing(bar, i) || !(dmg > 0)) return false;
  bar.hp[i] = Math.max(0, bar.hp[i] - dmg);
  return bar.hp[i] <= 0;
}
/** Admin: every empty slot gets a sandbag barricade, every broken one is mended. */
export function buildAll(bar) { for (let i = 0; i < SEGMENTS; i++) { if (bar.tier[i] === 0) bar.tier[i] = 1; bar.hp[i] = maxHp(bar, i); } }

export const barricadeToSave = (bar) => ({ tier: bar.tier.slice(), hp: bar.hp.map((h) => Math.round(h * 100) / 100) });
/** Older saves have none (no segments). Bad values are repaired. */
export function barricadeFromSave(d) {
  const bar = newBarricade();
  if (!d || typeof d !== 'object' || !Array.isArray(d.tier)) return bar;
  for (let i = 0; i < SEGMENTS; i++) {
    const t = d.tier[i];
    if (!Number.isInteger(t) || t < 0 || t > B.tiers.length) continue;
    bar.tier[i] = t;
    const h = Array.isArray(d.hp) ? d.hp[i] : NaN;
    bar.hp[i] = t > 0 ? (Number.isFinite(h) ? Math.max(0, Math.min(tierSpec(t).hp, h)) : tierSpec(t).hp) : 0;
  }
  return bar;
}
