// Water stations (spec §7.8): glowing outlines at fixed spots in every open ring. You build one with sand from the bank, upgrade it with coins,
// and it refills your mug (the pond's job, out at sea). Pure rules: no rendering. `st.built[id] = { lvl, water }` (lvl 1..3, water in sips).
import { WATER_STATIONS as WS, BEACH_HEIGHT } from '../config.js';
import { dirFromPole, groundDistance } from '../world/landmarks.js';
import { ringOf, angleFromPole } from '../world/seabed.js';
import { cellsInDisc } from '../world/heightfield.js';

/** Every spot: { id, tier, ring, metres, phi, dir }. The id is the save key ('r0_3' = list 0, fourth spot); `tier` (the list) sets the build cost,
 *  `ring` is the planet ring it stands in. */
export const SPOTS = WS.spots.flatMap((list, tier) => list.map(([metres, phi], k) => { const dir = dirFromPole(metres, phi); return { id: `r${tier}_${k}`, tier, ring: ringOf(angleFromPole(dir)), metres, phi, dir }; }));
const BY_ID = new Map(SPOTS.map((s) => [s.id, s]));
export const spotById = (id) => BY_ID.get(id) || null;

export function newStations() { return { built: {} }; }

/** The spots whose ring is open (`open` = planet.open: ring r is open when r < open). */
export function visibleSpots(open) { return SPOTS.filter((s) => s.ring < open); }

export const levelOf = (st, spot) => st.built[spot.id]?.lvl || 0;
export const isBuilt = (st, spot) => !!st.built[spot.id];
export const spec = (lvl) => WS.levels[Math.max(1, Math.min(WS.levels.length, lvl)) - 1];
export const holds = (st, spot) => (isBuilt(st, spot) ? spec(st.built[spot.id].lvl).hold : 0);
export const buildCost = (spot) => WS.buildSand[spot.tier];

/** The open-ring spot within `range` metres of `pos` (the closest one), or null. */
export function nearestSpot(planet, pos, range = WS.range, st = null) {
  let best = null, bd = range;
  for (const s of SPOTS) {
    if (s.ring >= planet.open && !(st && isBuilt(st, s))) continue; // (a station built before keeps working)
    const d = groundDistance(pos, s.dir);
    if (d <= bd) { best = s; bd = d; }
  }
  return best;
}

/** null when `spot` can be built now, else why not: 'locked' (its ring is closed) | 'built' | 'poor' (not enough sand in the bank). */
export function buildBlock(st, planet, upgrades, spot) {
  if (spot.ring >= planet.open) return 'locked';
  if (isBuilt(st, spot)) return 'built';
  if ((upgrades.bank || 0) + 1e-9 < buildCost(spot)) return 'poor';
  return null;
}

/** Turn the disc round `spot` into land at beach height (only cells that were sea: natural land is left alone). Every change is emitted, so the
 *  terrain mesh and the planet meter follow. Returns the number of cells raised. */
export function raiseDisc(hf, spot, radius = WS.radius) {
  const touched = [];
  for (const c of cellsInDisc(spot.dir, radius).keys()) {
    if (hf.seabed(c) >= 0 || hf.height(c) >= BEACH_HEIGHT) continue;
    hf.setHeight(c, BEACH_HEIGHT, true); touched.push(c);
  }
  if (touched.length) hf.emit(touched);
  return touched.length;
}

/** Build a water barrel on `spot`: pays the sand from the bank, raises the disc, starts full. Returns { ok, reason }. */
export function buildStation(st, planet, upgrades, hf, spot) {
  const reason = buildBlock(st, planet, upgrades, spot);
  if (reason) return { ok: false, reason };
  upgrades.bank = Math.max(0, upgrades.bank - buildCost(spot));
  raiseDisc(hf, spot);
  st.built[spot.id] = { lvl: 1, water: spec(1).hold };
  return { ok: true };
}

/** The coin price of the next level, or null at the top (or when nothing is built there). */
export function upgradePrice(st, spot) {
  const l = levelOf(st, spot);
  return l >= 1 && l < WS.levels.length ? WS.levels[l].price : null;
}
/** null when F can upgrade, else 'none' (nothing built) | 'max' | 'poor' (not enough coins). */
export function upgradeBlock(st, spot, wallet) {
  const p = upgradePrice(st, spot);
  if (!isBuilt(st, spot)) return 'none';
  if (p === null) return 'max';
  return (wallet.money || 0) + 1e-9 < p ? 'poor' : null;
}
/** Pay the coins and go up one level (the water already inside stays; the new tank refills from there). */
export function upgradeStation(st, spot, wallet) {
  const reason = upgradeBlock(st, spot, wallet);
  if (reason) return { ok: false, reason };
  wallet.money -= upgradePrice(st, spot);
  st.built[spot.id].lvl++;
  return { ok: true, lvl: st.built[spot.id].lvl };
}

/** Refill every built station by `dt` seconds (1 sip per `every` seconds, up to what it holds). */
export function tickStations(st, dt) {
  for (const id in st.built) {
    const b = st.built[id], sp = spec(b.lvl);
    if (b.water < sp.hold) b.water = Math.min(sp.hold, b.water + dt / sp.every);
  }
}
/** Refilling that went on while the game was closed: the seconds since the save (capped). */
export function catchUp(st, savedAtMs, nowMs = Date.now()) {
  if (!Number.isFinite(savedAtMs)) return;
  tickStations(st, Math.min(WS.offlineMax, Math.max(0, (nowMs - savedAtMs) / 1000)));
}

/** null when the mug can be filled here, else why not: 'none' (nothing built) | 'empty' (the station is dry) | 'full' (the mug has no room). */
export function fillBlock(st, spot, surv, mugMax) {
  const b = st.built[spot.id];
  if (!b) return 'none';
  if (b.water <= 1e-6) return 'empty';
  if (surv.mugSips >= mugMax - 1e-6) return 'full';
  return null;
}
/** Move sips from the station into the mug, up to the mug's space. Returns { ok, reason, moved }. */
export function fillMug(st, spot, surv, mugMax) {
  const reason = fillBlock(st, spot, surv, mugMax);
  if (reason) return { ok: false, reason, moved: 0 };
  const b = st.built[spot.id], moved = Math.min(b.water, mugMax - surv.mugSips);
  b.water = b.water - moved < 1e-6 ? 0 : b.water - moved;
  surv.mugSips = mugMax - surv.mugSips - moved < 1e-6 ? mugMax : surv.mugSips + moved;
  return { ok: true, moved };
}

/** The prompt at a spot (what E / F do there). */
export function stationHint(st, spot) {
  if (!isBuilt(st, spot)) return `E \u2014 build water barrel \u00b7 ${buildCost(spot)} sand`;
  const left = Math.floor(st.built[spot.id].water + 1e-6), p = upgradePrice(st, spot);
  return [left > 0 ? `E \u2014 fill mug (${left} left)` : 'Station empty', p === null ? '' : `F \u2014 upgrade \u00b7 ${p} coins`].filter(Boolean).join(' \u00b7 ');
}

const fin = (x) => typeof x === 'number' && Number.isFinite(x);
export function stationsToSave(st, nowMs = Date.now()) {
  const built = {};
  for (const id in st.built) built[id] = { lvl: st.built[id].lvl, water: Math.round(st.built[id].water * 1000) / 1000 };
  return { built, at: nowMs };
}
/** Older saves have none (nothing built). Unknown spots, odd levels and bad water values are dropped or repaired. Returns { st, at }. */
export function stationsFromSave(d) {
  const st = newStations();
  if (!d || typeof d !== 'object' || !d.built || typeof d.built !== 'object') return { st, at: null };
  for (const id of Object.keys(d.built)) {
    const spot = BY_ID.get(id), b = d.built[id];
    if (!spot || !b || typeof b !== 'object' || !Number.isInteger(b.lvl) || b.lvl < 1) continue;
    const lvl = Math.min(WS.levels.length, b.lvl);
    st.built[id] = { lvl, water: fin(b.water) ? Math.max(0, Math.min(spec(lvl).hold, b.water)) : spec(lvl).hold };
  }
  return { st, at: fin(d.at) ? d.at : null };
}
