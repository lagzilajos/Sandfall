// The big machine's pure rules (hangar, phase 3): state, save, sucking sand and fuel, fuel burn, the crane grab. No rendering, no input.
import * as THREE from 'three';
import { MACHINE, PLANET_RADIUS as R, lookAtStep } from '../config.js';
import { throwSand, buildBlockAt } from './sand.js';
import { groundDistance } from '../world/landmarks.js';
import { moveBlocked, blocked, machineObstacle, OBSTACLES } from '../world/collision.js';
import { inside, onBand, level as wallLevel, drain } from './wall.js';
import { pourAmount, pourFull } from './evaporator.js';
import { KIND_IDS } from './treasure.js';
import { drainLair } from './drain.js';

const fin = (x) => typeof x === 'number' && Number.isFinite(x);
const vec3 = (a) => Array.isArray(a) && a.length === 3 && a.every(fin);
const EPS = 1e-6;

/** pos: unit direction from the planet's centre; heading: unit tangent; bed: sand on the bed; fuel: in the tank; water: sips of seawater in the water tank under the bed; grabT: seconds left of a grab in progress;
 *  grabLoad: sand held in the grab's jaws (0 = empty); crane: where the arm points (yaw in radians (wraps round, -PI..PI), 0 = straight back, PI = forward over the bed, positive = to the operator's left; ext = metres out from the crane post; lift 0..1 = how steeply the boom is raised; drop = metres the grab's jaws hang above their resting height just over the ground, 0 .. craneDropMax). */
export function newMachine() {
  return { placed: false, pos: new THREE.Vector3(0, 1, 0), heading: new THREE.Vector3(1, 0, 0), bed: 0, fuel: 0, water: 0, chest: [], grabT: 0, grabLoad: 0, crane: { yaw: 0, ext: MACHINE.craneExt, lift: MACHINE.craneLift, drop: MACHINE.craneDrop } };
}

/** Put the machine down (the first purchase also fills the tank). */
export function parkMachine(m, dir, heading, fuelMax) {
  const first = !m.placed;
  m.pos.copy(dir).normalize();
  m.heading.copy(heading).addScaledVector(m.pos, -heading.dot(m.pos));
  if (m.heading.lengthSq() < 1e-9) m.heading.set(0, 0, 1).addScaledVector(m.pos, -m.pos.z);
  m.heading.normalize();
  m.placed = true; m.grabT = 0; // (a load in the jaws stays there)
  if (first) m.fuel = fuelMax;
  return m;
}

/** The machine stands in the hangar once the hangar is open (under its tarp) or once you own the machine key (an older save may own it with the hangar state odd). */
export const machineParkedWhen = (hangarUnlocked, owned) => !!(hangarUnlocked || owned);

/** You can get in only with the machine key (a covered machine has no door to reach) and when it stands somewhere. */
export const canEnterMachine = (m, ms) => !!(m.placed && ms.owned);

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
/** Turn an angle into -PI..PI (the arm swings round without a stop). Pure. */
export const wrapYaw = (y) => { const t = Math.PI * 2; y -= t * Math.round(y / t); return y; };
const clampLift = (l) => Math.max(0, Math.min(1, l));
const lookOf = (ms) => (ms.body && ms.post ? ms : MACHINE.looks[ms.look | 0] || MACHINE.looks[0]); // (machineStats spreads the look in, with its bed grown to the step bought)
export { lookAtStep }; // (the pure bed-growth rule lives in config.js, next to the numbers: machineStats uses it too)
/** The shortest arm at `yaw`: the grab stays a set distance from the operator's eye. The eye sits `eyeBack` behind the post and `eyeSide` to its side (designer change 2026-12-17: on the right, beside the column), and the look's `extMin` is the shortest
 *  reach straight back, so the clearance is D = hypot(eyeSide, extMin - eyeBack); swung round the arm may come closer to the post where that keeps the same distance from the eye, but never below `craneExtMin` x the crane's size (the turret and column). Pure. */
export function extMinAt(yaw, ms) {
  const lk = lookOf(ms), abs = MACHINE.craneExtMin * lk.craneS, eb = lk.eyeBack || 0, es = lk.eyeSide || 0;
  if (!(ms.extMin > 0) || !(eb > 0 || es !== 0)) return Math.max(abs, ms.extMin ?? 0);
  const D = Math.hypot(es, Math.max(eb, ms.extMin - eb)), q = eb * Math.cos(yaw) - es * Math.sin(yaw); // q: the eye's distance along the arm's direction
  return Math.max(abs, q + Math.sqrt(Math.max(0, q * q - (es * es + eb * eb) + D * D)));
}
/** Is the ring (arm at `yaw`, `ext` m out) ahead of the cab's rear wall (less 0.1 k)? The turret stands right behind the cab, and the boom would have to pass over the cab's roof and its beacon (the giant's roof is higher than its turret's underside), so
 *  the arm only swings over the back half of the machine's surroundings: behind that line and to both sides level with the column. A swing or a push that would put the ring ahead of it is refused (designer change 2026-12-17). Pure. */
export function craneBlocked(ms, yaw, ext) {
  const lk = lookOf(ms), z = lk.post.z - ext * Math.cos(yaw);
  return z > lk.cabRear - 0.1 * lk.body.k;
}
const clampExt = (e, ms, yaw = 0) => { const lo = extMinAt(yaw, ms); return Math.max(lo, Math.min(Math.max(lo, ms.reach ?? 6), e)); };
export function machineToSave(m) {
  return { placed: !!m.placed, pos: m.pos.toArray(), heading: m.heading.toArray(), bed: m.bed, fuel: m.fuel, water: m.water, chest: [...(m.chest || [])], grabLoad: m.grabLoad, crane: { yaw: m.crane.yaw, ext: m.crane.ext, lift: m.crane.lift, drop: m.crane.drop } };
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
  m.water = fin(d.water) ? Math.max(0, Math.min(ms.waterMax || 0, d.water)) : 0; // (older saves: empty; no tank = nothing)
  m.chest = Array.isArray(d.chest) ? d.chest.filter((k) => typeof k === 'string' && KIND_IDS.includes(k)).slice(0, MACHINE.chest.size) : []; // (older saves: an empty chest; unknown kinds drop out; at most the chest's size)
  const c = d.crane; // older saves: the default arm (straight back, 3 m)
  m.grabLoad = fin(d.grabLoad) ? Math.max(0, Math.min(ms.pipe ? Infinity : (ms.grab ?? Infinity), d.grabLoad)) : 0; // (older saves: empty jaws; with the pour pipe the load goes back into the bed below)
  if (c && fin(c.yaw)) m.crane.yaw = wrapYaw(c.yaw);
  if (c && fin(c.ext)) m.crane.ext = clampExt(c.ext, ms, m.crane.yaw);
  if (c && fin(c.lift)) m.crane.lift = clampLift(c.lift); // (older saves: the default lift)
  if (c && fin(c.drop)) m.crane.drop = c.drop; // (older saves: the default hang)
  if (craneBlocked(ms, m.crane.yaw, m.crane.ext)) { m.crane.yaw = 0; m.crane.ext = clampExt(MACHINE.craneExt, ms, 0); } // (a saved arm over the cab: back to straight behind)
  returnLoad(m, ms);
  clampCraneDrop(m, ms);
  return m;
}

/** With the pour pipe fitted there are no jaws: any sand still held in them (a save from before the pipe, or one bought while holding a load) goes back into the bed (up to what fits), the grab's animation stops. Returns true if something changed. */
export function returnLoad(m, ms) {
  if (!ms.pipe || (m.grabLoad <= 0 && m.grabT <= 0)) return false;
  m.bed = Math.min(ms.bedMax, m.bed + m.grabLoad); m.grabLoad = 0; m.grabT = 0;
  return true;
}

/** Burn fuel for `seconds` of driving or sucking. */
export function burn(m, seconds) { m.fuel = Math.max(0, m.fuel - MACHINE.burn * seconds); }

const _sr = { ok: false, taken: 0, reason: undefined }; // one result object per function, reused (nothing allocated per frame in the cab); read it before the next call
const res = (o, ok, taken, reason) => { o.ok = ok; o.taken = taken; o.reason = reason; return o; };
/** Suck sand from the pile onto the bed (burns fuel). */
export function suckSand(m, sand, dt, ms, stream = 0) { // stream: sand/s falling into the nozzle (held in the hourglass's stream): at least that much, straight onto the bed
  if (m.fuel <= EPS) return res(_sr, false, 0, 'nofuel');
  if (m.bed >= ms.bedMax - EPS) return res(_sr, false, 0, 'full');
  const there = Math.max(sand.pile, stream * dt);
  if (there <= EPS) return res(_sr, false, 0, 'empty');
  const taken = Math.min(Math.max(ms.suckRate ?? MACHINE.suckRate, stream) * dt, there, ms.bedMax - m.bed);
  sand.pile = Math.max(0, sand.pile - taken); m.bed += taken;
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

const _wr = { ok: false, taken: 0, reason: undefined }, _ur = { ok: false, taken: 0, reason: undefined };
/** Suck seawater into the water tank under the bed through the hose (the engine runs the pump: burns fuel like sand). `source` is what waterAt says about the hose's end: 'sea' (endless) or 'wall' (the enclosure's water: `wall.water` goes down);
 *  null = nothing in range. Refuses with 'notank' (none bought) | 'nofuel' | 'full' | 'notwall' (the hose is at the open sea: only a wall's water works) | 'dry' (no water at the hose end, or the enclosure ran dry); the rate is the crane bench's water suction (`ms.waterRate`). Read the result before the next call. */
export function suckWater(m, dt, ms, source, wall = null) {
  if (!(ms.waterMax > 0)) return res(_wr, false, 0, 'notank');
  if (m.fuel <= EPS) return res(_wr, false, 0, 'nofuel');
  if (source === 'lair') { // the walled lair (designer change 2026-12-26): it goes back over the ring into the sea, the tank is not used; `wall` is the lair
    const r = drainLair(wall, (ms.waterRate ?? MACHINE.waterRate) * dt);
    if (r.taken > 0) burn(m, dt);
    _wr.finished = r.finished;
    return res(_wr, r.taken > 0, r.taken, r.taken > 0 ? undefined : 'dry');
  }
  if (m.water >= ms.waterMax - EPS) return res(_wr, false, 0, 'full');
  if (source === 'sea') return res(_wr, false, 0, 'notwall'); // designer change 2026-12-17: the hose only sucks the water inside a placed wall, never the open sea
  if (!source || !(wall && wall.water > EPS)) return res(_wr, false, 0, 'dry');
  const want = Math.min((ms.waterRate ?? MACHINE.waterRate) * dt, ms.waterMax - m.water);
  const taken = source === 'wall' ? drain(wall, want) : want;
  m.water = Math.min(ms.waterMax, m.water + taken);
  burn(m, dt);
  return res(_wr, taken > 0, taken, undefined);
}
/** Pour the water tank into the evaporator (the pot first, the overflow into the reserve tank: `pourAmount`, the same rule as the pump's sack); burns nothing.
 *  Refuses with 'empty' (nothing in the tank) | 'full' (no room left in the evaporator). Read the result before the next call. */
export function unloadWater(m, evap, dt, ms) {
  if (m.water <= EPS) return res(_ur, false, 0, 'empty');
  if (pourFull(evap)) return res(_ur, false, 0, 'full');
  const poured = pourAmount(evap, Math.min((ms.unloadRate ?? MACHINE.unloadRate) * dt, m.water));
  m.water = Math.max(0, m.water - poured); if (m.water < EPS) m.water = 0;
  return res(_ur, poured > 0, poured, undefined);
}

/** What a hold-E in the cab works on (designer change 2026-12-18: the hourglass's sand is the vacuum hose's job on foot, and the truck's water is poured with the water hose): only the cauldron's fuel.
 *  `glass` / `evap` / `carrying` are ignored (the old arguments, kept so callers keep their shape); `pot`: metres from the machine to the cauldron (Infinity = out of range). Returns 'fuel' | null. */
export function suckTarget(glass, pot, evap = false, carrying = false) { return pot < Infinity ? 'fuel' : null; }

/** May the aiming ring on the ground be drawn? On foot (the throw ring) and in crane mode (where the grab hangs); never while driving. */
export const aimRingAllowed = (inCab, craneMode) => !inCab || !!craneMode;

/** Pour the truck's water tank into the cauldron's seawater (the pot's `sea` ingredient, whole recipe `cs.recipe.sea`; the water hose, aimed at the cauldron; burns nothing). `cs` = cauldronStats.
 *  Refuses with 'empty' (nothing in the tank) | 'full' (the pot needs no more seawater, or fuel is waiting in it). Read the result before the next call. */
const _pr = { ok: false, taken: 0, reason: undefined };
export function pourIntoCauldron(m, cauldron, dt, ms, cs) {
  if (m.water <= EPS) return res(_pr, false, 0, 'empty');
  const room = cs.recipe.sea - cauldron.sea;
  if (cauldron.fuel > EPS || room <= EPS) return res(_pr, false, 0, 'full');
  const poured = Math.min((ms.unloadRate ?? MACHINE.unloadRate) * dt, m.water, room);
  cauldron.sea = Math.min(cs.recipe.sea, cauldron.sea + poured); if (cs.recipe.sea - cauldron.sea < EPS) cauldron.sea = cs.recipe.sea;
  m.water = Math.max(0, m.water - poured); if (m.water < EPS) m.water = 0;
  return res(_pr, poured > 0, poured, undefined);
}

/** Is there seawater the hose may take at this unit direction: the open sea (the ground is below the sea; not under the wall's bags, the pond is a prop and does not count), or the water still held inside a placed wall. Returns 'sea' | 'wall' | null. */
export function waterAt(hf, dir) {
  const w = hf.wall, g = hf.groundHeight(dir);
  if (w && inside(w, dir.x, dir.y, dir.z)) return w.water > EPS && g < wallLevel(w) - 0.02 ? 'wall' : null;
  if (w && onBand(w, dir.x, dir.y, dir.z)) return null;
  return g < -0.02 ? 'sea' : null;
}

/** Pour the jerrycan into the tank, up to the tank size; the rest stays in the can. */
export function pourCan(m, cauldron, ms) {
  const added = Math.max(0, Math.min(cauldron.can, ms.fuelMax - m.fuel));
  if (added <= EPS) return { ok: false, added: 0 };
  cauldron.can = Math.max(0, cauldron.can - added); m.fuel += added;
  return { ok: true, added };
}

/** Where the grab's ring is, in the machine's model frame (x to the left, z forward): from the crane post, `crane.ext` metres along the back direction turned by `crane.yaw`. Writes to and returns `out`. */
export function craneLocal(m, ms, out = { x: 0, z: 0 }) {
  const { post } = lookOf(ms), { yaw, ext } = m.crane;
  out.x = post.x - ext * Math.sin(yaw); out.z = post.z - ext * Math.cos(yaw);
  return out;
}
const _cl = { x: 0, z: 0 };
const bedBox = (lk) => { const b = lk.body, bw = b.hw - 0.05; return { x: bw - b.tk, z0: b.bed[0] + b.tk, z1: b.bed[1] - b.tk, bw, bz: (b.bed[0] + b.bed[1]) / 2 }; }; // the bed's inside (half width, z range)
/** The sand in the bed (render/machine.js draws exactly this): a body filling the bed's inside wall to wall (a small margin in), its flat top rising from the bed floor (empty) to just under the rim (full) with a gentle mound in the middle only near full. Pure. */
export function bedSand(lk) {
  const b = lk.body, k = b.k, bw = b.hw - 0.05, m = 0.02 * k, fl = 0.12 * k;
  return { hw: bw - b.tk - m, z0: b.bed[0] + b.tk + m, z1: b.bed[1] - b.tk - m, floor: b.deck + fl, full: b.deck + b.bed[2] - 0.03 * k, mound: 0.09 * k, k };
}
/** The flat level of the sand's top at fill f (0..1) and the mound's height on top of it (0 until the bed is nearly full). */
export function bedSandLevel(sd, f) { f = Math.max(0, Math.min(1, f)); return sd.floor + (sd.full - sd.floor) * f; }
export function bedSandMound(sd, f) { f = Math.max(0, Math.min(1, f)); const t = Math.max(0, Math.min(1, (f - 0.75) / 0.25)); return sd.mound * t * t * (3 - 2 * t); }
/** The mound's shape, 1 in the bed's middle and 0 at its edges: u, v are the position across and along the bed, each in -1..1. */
export function bedSandBump(u, v) { return Math.max(0, 1 - u * u) * Math.max(0, 1 - v * v); }
/** The sand's top over the bed at model position (x, z), metres above the machine's ground (the bed floor when empty). Pure. */
export function bedSurface(lk, fill, x, z) {
  const sd = bedSand(lk), f = Math.max(0, Math.min(1, fill));
  if (f <= 0.01) return sd.floor;
  const zc = (sd.z0 + sd.z1) / 2, u = x / sd.hw, v = (z - zc) / ((sd.z1 - sd.z0) / 2);
  return bedSandLevel(sd, f) + bedSandMound(sd, f) * bedSandBump(u, v);
}
/** Is model position (x, z) inside the bed where the open grab clears the walls (the bed's inside, pulled in by the jaws' reach)? */
function inBed(lk, x, z) { const bb = bedBox(lk), s = lk.craneS, mx = 0.45 * s, mz = 0.2 * s; return Math.abs(x) <= bb.x - mx && z >= bb.z0 + mz && z <= bb.z1 - mz; }
/** The lowest height the jaws' tips can hang at over model position (x, z): the sand over the bed's inside, the rim over its walls, the deck / cab roof / wheels over the rest of the machine, 0 beside it. Pure. */
export function jawFloorAt(lk, fill, x, z) {
  const b = lk.body, k = b.k, ax = Math.abs(x), s = lk.craneS;
  let h = 0;
  if (ax <= b.hw && z >= b.tail && z <= b.hl) h = b.deck + 0.06 * k; // the body, the rear deck and the bumpers
  if (ax <= b.hw + 0.2 * s && z >= b.bed[0] - 0.2 * s && z <= b.bed[1] + 0.2 * s) h = Math.max(h, inBed(lk, x, z) ? bedSurface(lk, fill, x, z) : b.deck + b.bed[2] + 0.1 * k); // the bed: sand inside, the wall tops round it
  if (ax <= b.cab[2] + 0.2 * s && z >= b.cab[0] - 0.2 * s && z <= b.cab[1] + 0.2 * s) h = Math.max(h, b.cab[3] + 0.2 * k); // the cab (roof, beacon)
  for (const [cx, cz, hx, hz, top] of b.boxes || []) if (Math.abs(x - cx) <= hx + 0.2 * s && Math.abs(z - cz) <= hz + 0.2 * s) h = Math.max(h, top + 0.1 * k); // the chest and the hose reel on the rear deck
  if (ax <= b.gear[0] + 0.2 * s && ax >= b.hw - 0.05 && Math.abs(z) <= b.gear[1]) h = Math.max(h, b.gear[2]); // the wheels / tracks and their guards
  return h;
}
/** The jaws' lowest height at the ring now (0 beside the machine). */
export function jawFloor(m, ms) { const lk = lookOf(ms), p = craneLocal(m, ms, _cl); return jawFloorAt(lk, m.bed / Math.max(1, ms.bedMax), p.x, p.z); }
/** Is the ring over the bed's inside (where the grab can pick sand and put it back)? */
export function overBed(m, ms) { const p = craneLocal(m, ms, _cl); return inBed(lookOf(ms), p.x, p.z); }
/** The jaws' tips' height above the machine's ground right now: where the cable lets them hang, but never below what is under them. */
export function jawTip(m, ms) { return Math.max(MACHINE.craneRest + m.crane.drop, jawFloor(m, ms)); }

/** Why a pick can't start now (null = it can): the ring must be over the bed's inside, the bed must hold sand, the tank some fuel and the jaws must hang down at the sand (within `pickTol`). */
export function pickBlock(m, ms) {
  if (m.grabT > 0) return 'busy';
  if (m.grabLoad > EPS) return 'loaded';
  if (!overBed(m, ms)) return 'away';
  if (m.bed <= EPS) return 'empty';
  if (m.fuel < MACHINE.grabFuel - EPS) return 'nofuel';
  if (jawTip(m, ms) > jawFloor(m, ms) + MACHINE.pickTol) return 'high';
  return null;
}
/** Pick: the jaws close (grabT counts the animation down), up to ms.grab leaves the bed into the jaws, a little fuel burns. Returns the amount. */
export function pickSand(m, ms) {
  const n = Math.min(ms.grab, m.bed);
  m.bed = Math.max(0, m.bed - n); if (m.bed < 1e-4) m.bed = 0;
  m.grabLoad = n; m.fuel = Math.max(0, m.fuel - MACHINE.grabFuel);
  startGrab(m, ms);
  return n;
}
/** Why the jaws can't let go now (null = they can): not while busy, with sand in them, over the bed's inside only when it has room, not over the rest of the machine, in reach and where sand can lie. */
export function grabBlock(m, hf, targetDir, ms, wall = null, sink = null) {
  if (m.grabT > 0) return 'busy';
  if (m.grabLoad <= EPS) return 'empty';
  if (overBed(m, ms)) return m.bed >= ms.bedMax - EPS ? 'full' : null;
  if (jawFloor(m, ms) > 0) return 'machine';
  if (groundDistance(ms.post ? postDir(m, ms, _pd) : m.pos, targetDir) > ms.reach + EPS) return 'reach'; // the arm's reach is measured from the crane post
  return sink && sink.at(targetDir) ? null : buildBlockAt(hf, targetDir, wall, ms.dropRadius); // (the lair's vortex swallows sand even where nothing can be built)
}

/** Why the pour pipe can't pour now (null = it can): the bed holds sand, the ring is not over the machine's own body (the bed, deck, cab), it is in the arm's reach and sand can lie there (the jaws' drop rules). */
export function pourBlock(m, hf, targetDir, ms, wall = null, sink = null) {
  if (m.bed <= EPS) return 'empty';
  if (jawFloor(m, ms) > 0) return 'machine';
  if (groundDistance(ms.post ? postDir(m, ms, _pd) : m.pos, targetDir) > ms.reach + EPS) return 'reach';
  return sink && sink.at(targetDir) ? null : buildBlockAt(hf, targetDir, wall, ms.dropRadius);
}
/** The pipe pours for `dt` seconds: `pourRate` x dt leaves the bed (at most what it holds) and falls at targetDir with the landing rules of a throw (what can't land stays in the bed). Returns the amount that left the bed. */
export function pourSand(m, hf, targetDir, ms, dt, wall = null, sink = null) {
  const amount = Math.min((ms.pourRate ?? MACHINE.pourRate) * Math.max(0, dt), m.bed);
  if (amount <= 0) return 0;
  return throwSand(m, targetDir, hf, amount, ms.dropRadius, wall, 'bed', sink).used;
}

/** The grab's open / close animation starts (it takes the crane's grab time). */
export function startGrab(m, ms) { m.grabT = ms.grabTime ?? MACHINE.grabTime; }

/** The jaws let go: over the bed the sand goes back into it (up to what fits, the rest stays in the jaws), elsewhere it falls at targetDir (what can't land stays in the jaws). Returns `used`: the amount that left the jaws. */
export function finishGrab(m, hf, targetDir, ms, wall = null, sink = null) {
  if (overBed(m, ms)) {
    const used = Math.max(0, Math.min(m.grabLoad, ms.bedMax - m.bed));
    m.bed += used; m.grabLoad = Math.max(0, m.grabLoad - used); if (m.grabLoad < 1e-4) m.grabLoad = 0;
    return { used, toBed: true };
  }
  const { used } = throwSand(m, targetDir, hf, m.grabLoad, ms.dropRadius, wall, 'grabLoad', sink);
  return { used, toBed: false };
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

/** The parked truck's solid footprint (an oriented box round m.pos: to the front bumper, its widest running gear, its tail, longer with the bed) for world/collision.js; null without the model's numbers. */
export function machineBox(m, ms) {
  const b = ms.body;
  return b && b.side ? { heading: m.heading, front: b.front, back: -b.tail, side: b.side[ms.tracks ? 1 : 0] } : null;
}

const _x = new THREE.Vector3(), _cand = new THREE.Vector3(), _dirs = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
/** Where the player stands after getting out: the first of the door side (the machine's right), the other side, behind, in front - each `ms.radius + 1` m from the centre -
 *  that is walkable (not in the sea), not inside a solid thing and reached from the cab without crossing a wall. Returns a unit direction (written to `out`),
 *  or null when there is no such spot (the caller says "Can't get out here"). */
export function exitSpot(m, hf, ms, obstacles = OBSTACLES, out = new THREE.Vector3()) {
  _x.crossVectors(m.heading, m.pos).normalize(); // forward x up = the right-hand side
  const box = machineBox(m, ms);
  { _dirs[0].copy(_x); _dirs[1].copy(_x).negate(); _dirs[2].copy(m.heading).negate(); _dirs[3].copy(m.heading); }
  for (let i = 0; i < 4; i++) {
    const d = _dirs[i], along = d.dot(m.heading), edge = !box ? 0 : Math.abs(along) < 0.5 ? box.side : along > 0 ? box.front : box.back; // clear of the truck's footprint on that side
    const a = Math.max(ms.radius + 1, edge + 0.7) / R;
    _cand.copy(m.pos).multiplyScalar(Math.cos(a)).addScaledVector(d, Math.sin(a)).normalize();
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
/** W / S push the arm out / in (moveZ), A / D swing it left / right (moveX, A = negative), Space raises the boom and Shift lowers it (input.jump / input.sprint): 2.4 m/s, 0.7 rad/s and 0.3 lift/s (designer change 2026-12-18, was 4 / 1.2 / 0.5),
 *  scaled gently by the crane speed ((1 / grabTime)^0.35, at most craneMoveCap); R / F (input.cableUp / cableDown) raise / lower the grab at 1.2 m/s the same way, and `input.wheel` notches (positive = up) move it 0.4 m each. Ignored while a grab runs. Wraps yaw round -PI..PI (no stop), clamps the extension to [extMinAt(yaw), reach] the lift to 0..1 and the drop to 0..craneDropMax (also after the boom moved). Returns true if anything moved. */
export function steerCrane(m, input, dt, ms) {
  const c = m.crane, f = Math.min(MACHINE.craneMoveCap, Math.pow(1 / (ms.grabTime || MACHINE.grabTime), 0.35)); // designer change 2026-12-18: the Crane speed ladder only gently speeds the moves (x1 / 1.13 / 1.27 / 1.44), capped
  const mx = Math.max(-1, Math.min(1, input.moveX || 0)), mz = Math.max(-1, Math.min(1, input.moveZ || 0)), ml = (input.jump ? 1 : 0) - (input.sprint ? 1 : 0);
  const y = c.yaw, e = c.ext, l = c.lift, dr = c.drop, md = (input.cableUp ? 1 : 0) - (input.cableDown ? 1 : 0);
  if (m.grabT <= 0) {
    const ny = wrapYaw(y - mx * MACHINE.craneYawSpeed * f * dt), ne = clampExt(e + mz * MACHINE.craneExtSpeed * f * dt, ms, ny);
    if (!craneBlocked(ms, ny, ne)) { c.yaw = ny; c.ext = ne; } // the ring never goes over the cab: a swing or a push that would end there is refused (the other one still works)
    else { const e2 = clampExt(e + mz * MACHINE.craneExtSpeed * f * dt, ms, y); c.ext = craneBlocked(ms, y, e2) ? e : e2; }
    c.lift = clampLift(l + ml * MACHINE.craneLiftSpeed * f * dt); c.drop = dr + md * MACHINE.craneDropSpeed * f * dt + (input.wheel || 0) * MACHINE.craneDropStep;
  }
  clampCraneDrop(m, ms);
  return c.yaw !== y || c.ext !== e || c.lift !== l || c.drop !== dr;
}

const HOME_RATE = 5, HOME_EPS = 0.02;
/** Driving off, the arm eases home (designer change 2026-12-26): swing, reach, boom and grab back to the parked pose in about a second. Waits while a grab runs. Returns true while it still has to move. */
export function parkCrane(m, dt, ms) {
  const c = m.crane;
  if (m.grabT > 0) return true;
  const home = { placed: true, crane: { yaw: 0, ext: clampExt(MACHINE.craneExt, ms, 0), lift: MACHINE.craneLift, drop: MACHINE.craneDrop } };
  clampCraneDrop(home, ms);
  const t = home.crane, k = 1 - Math.exp(-dt * HOME_RATE);
  c.yaw += (t.yaw - c.yaw) * k; c.lift += (t.lift - c.lift) * k; c.drop += (t.drop - c.drop) * k;
  c.ext = clampExt(c.ext + (t.ext - c.ext) * k, ms, c.yaw);
  if (Math.abs(c.yaw - t.yaw) < HOME_EPS && Math.abs(c.ext - t.ext) < HOME_EPS && Math.abs(c.lift - t.lift) < HOME_EPS && Math.abs(c.drop - t.drop) < HOME_EPS) {
    Object.assign(c, t); return false;
  }
  clampCraneDrop(m, ms);
  return true;
}

/** How far ahead of the machine's centre (metres along its heading) a position stands: negative behind it. Pure; any length of `pos`. */
export function forwardOf(pos, m) { return R * Math.atan2(pos.dot(m.heading), pos.dot(m.pos)); }

/** Where to get in: 'cab' within ENTER_RANGE of the machine's circle but only from the cab's rear wall forwards (the front and the sides alongside the cab: the door), null otherwise. No wall may be between you and the
 *  machine's centre. (The separate crane seat spot is gone, designer change 2026-12-26: the crane is worked from the driver's seat with Q.) */
export function entryKind(pos, m, ms, obstacles = OBSTACLES) {
  if (!canEnterMachine(m, ms) || forwardOf(pos, m) < (ms.cabRear ?? 0)) return null;
  return groundDistance(pos, m.pos) - ms.radius <= ENTER_RANGE && clearWalk(pos, m.pos, obstacles) ? 'cab' : null;
}
