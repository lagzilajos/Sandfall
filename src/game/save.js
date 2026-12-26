// Save format v2: only cells that differ from the natural seabed are stored (height in cm), plus the grid size.
// v1 saves (640-cell faces) are converted: each old cell becomes its k×k smaller cells.
import * as THREE from 'three';
import { SAVE_KEY, GRID_N, HEALTH_MAX, PLANET_RADIUS } from '../config.js';
import { spawnState } from '../player/controller.js';
import { sanitizeUpgrades, machineStats } from './upgrades.js';
import { wallToSave, wallFromSave } from './wall.js';
import { evapToSave, evapFromSave } from './evaporator.js';
import { pumpToSave, pumpFromSave } from './pump.js';
import { cauldronToSave, cauldronFromSave, cauldronStats } from './cauldron.js';
import { pailToSave, pailFromSave } from './pail.js';
import { treasureToSave, treasureFromSave } from './treasure.js';
import { hutToSave, hutFromSave } from './hut.js';
import { hangarToSave, hangarFromSave } from './hangar.js';
import { gunLockToSave, gunLockFromSave } from './gunlock.js';
import { machineToSave, machineFromSave } from './machine.js';
import { planetToSave, planetFromSave } from './planet.js';
import { stationsToSave, stationsFromSave } from './stations.js';
import { clockToSave, clockFromSave } from './daynight.js';
import { gunToSave, gunFromSave, gunStats, burstRefund } from './gun.js';
import { lairToSave, lairFromSave } from './lair.js';
import { syncLairPit } from './drain.js';
import { statsToSave, statsFromSave } from './stats.js';

const fin = (x) => typeof x === 'number' && Number.isFinite(x);
const vec3 = (a) => Array.isArray(a) && a.length === 3 && a.every(fin);

export function serialize({ heightfield, player, sand, surv, upgrades, evap, wallet, pump, pail, treasure, cauldron, hut, hangar, gunLock, machine, planet, stations, clock, gun, lair, tally }) {
  const cells = [];
  for (const i of heightfield.changedCells()) {
    const h = heightfield.height(i);
    // Never round sea up to land: anything below 0 is stored as at most -1 cm.
    cells.push([i, h < 0 ? Math.min(-1, Math.round(h * 100)) : Math.round(h * 100)]);
  }
  return JSON.stringify({
    v: 2,
    grid: GRID_N,
    cells,
    player: { pos: player.pos.toArray(), forward: player.forward.toArray(), pitch: player.pitch, lastSafe: (player.lastSafe || player.pos).toArray() },
    sand: { pile: sand.pile, carried: sand.carried, sack: sand.sack || 0 },
    surv: { water: surv.water, mugSips: surv.mugSips, health: surv.health },
    wall: heightfield.wall ? wallToSave(heightfield.wall) : null,
    money: Math.max(0, Math.floor(wallet?.money || 0)),
    evap: evap ? evapToSave(evap) : null,
    pump: pump ? pumpToSave(pump) : null,
    pail: pail ? pailToSave(pail) : null,
    cauldron: cauldron ? cauldronToSave(cauldron) : null,
    treasure: treasure ? treasureToSave(treasure) : null,
    hut: hut ? hutToSave(hut) : null,
    hangar: hangar ? hangarToSave(hangar) : null,
    gunshop: gunLock ? gunLockToSave(gunLock) : null,
    machine: machine ? machineToSave(machine) : null,
    planet: planet ? planetToSave(planet) : null,
    stations: stations ? stationsToSave(stations) : null,
    clock: clock ? clockToSave(clock) : null,
    gun: gun ? gunToSave(gun) : null,
    lair: lair ? lairToSave(lair) : null,
    stats: tally ? statsToSave(tally) : null, // the ending's counters (game/stats.js)
    upgrades: upgrades ? { bank: upgrades.bank, levels: { ...upgrades.levels }, shop: { ...upgrades.shop } } : undefined,
  });
}

/** Parse and apply a save. Returns {player, sand, surv, upgrades, wall, money, evap, evapAt, pump, pail, cauldron, treasure, hut, hangar, machine} or null (heightfield untouched) if invalid. */
export function deserialize(str, heightfield) {
  let d;
  try { d = JSON.parse(str); } catch { return null; }
  if (!d || (d.v !== 1 && d.v !== 2) || !Array.isArray(d.cells)) return null;
  const grid = d.v === 1 ? 640 : d.grid;
  const k = GRID_N / grid;
  if (!Number.isInteger(grid) || !Number.isInteger(k) || k < 1) return null;
  const oldCount = 6 * grid * grid;
  for (const c of d.cells) {
    if (!Array.isArray(c) || c.length !== 2 || !Number.isInteger(c[0]) || c[0] < 0 || c[0] >= oldCount || !fin(c[1])) return null;
  }
  const p = d.player, s = d.sand, w = d.surv;
  if (!p || !vec3(p.pos) || !vec3(p.forward) || !fin(p.pitch)) return null;
  if (!s || !fin(s.pile) || !fin(s.carried) || !w || !fin(w.water) || !fin(w.mugSips) || w.mugSips < 0) return null;
  const pos = new THREE.Vector3().fromArray(p.pos), forward = new THREE.Vector3().fromArray(p.forward);
  if (pos.lengthSq() === 0 || forward.lengthSq() === 0) return null;

  const touched = [];
  const NN = grid * grid;
  for (const [idx, cm] of d.cells) {
    const f = Math.floor(idx / NN), r = idx - f * NN, j = Math.floor(r / grid), i = r - j * grid;
    for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) {
      const n = f * GRID_N * GRID_N + (j * k + b) * GRID_N + (i * k + a);
      heightfield.setHeight(n, cm / 100, true); touched.push(n);
    }
  }
  if (touched.length) heightfield.emit(touched);
  // the wall (older saves have none): put it in the world before the player's spot is checked, so the wall top and the drained inside count as ground
  const wall = wallFromSave(d.wall);
  heightfield.setWall(wall);
  // the pumped-out lair is ground below the sea: likewise before the player's spot is checked
  const lair = lairFromSave(d.lair);
  syncLairPit(heightfield, lair);
  // Never load into the water: if the saved spot isn't walkable (saved mid-swim), go back to where you last stood, or home.
  let lastSafe = vec3(p.lastSafe) ? new THREE.Vector3().fromArray(p.lastSafe) : pos.clone();
  if (lastSafe.lengthSq() === 0 || !heightfield.walkable(lastSafe)) lastSafe = null;
  if (!heightfield.walkable(pos)) {
    if (lastSafe) pos.copy(lastSafe);
    else { const home = spawnState(heightfield); pos.copy(home.pos); forward.copy(home.forward); lastSafe = home.pos.clone(); }
  }
  if (!lastSafe) lastSafe = pos.clone();
  pos.setLength(PLANET_RADIUS + heightfield.groundHeight(pos));
  // health: old saves have none (full); a saved 0 can't happen (you'd have passed out), treat as full
  const health = fin(w.health) && w.health > 0 ? Math.min(HEALTH_MAX, w.health) : HEALTH_MAX;
  const up = sanitizeUpgrades(d.upgrades); // older saves have none: start without upgrades
  const pumpL = pumpFromSave(d.pump, up.shop.pump); // the sack and fuel are capped to the pump step you own
  if (!wall) pumpL.placed = null; // a pump stands on the wall: no wall, no placed pump
  const treasure = treasureFromSave(d.treasure); // older saves: none (the seabed's treasure is generated; `collected` remembers what you took)
  const hutL = hutFromSave(d.hut, up); // older saves: open if anything was bought in the shop, else locked (also marks the bench's key as owned then)
  const ev = evapFromSave(d.evap, up.shop.furnace); // older saves: empty tank, no money
  const stationsL = stationsFromSave(d.stations); // older saves: none built
  return {
    player: { pos, forward: forward.normalize(), pitch: p.pitch, lastSafe },
    sand: { pile: s.pile, carried: s.carried, sack: fin(s.sack) && s.sack > 0 ? s.sack : 0 }, // older saves: no sack pool
    // the mug only holds fresh water now: a mug that held seawater in an older save loads empty
    surv: { water: w.water, mugSips: w.mugSalt === true ? 0 : w.mugSips, health, passedOut: false, faintCause: null },
    upgrades: up,
    money: (fin(d.money) && d.money > 0 ? Math.floor(d.money) : 0) + burstRefund(d.upgrades?.shop?.gun), // (+ the old Burst mod's price back, once: the next save has no `burst`)
    evap: ev.evap, evapAt: ev.at, // evapAt: when it was saved, to boil for the time you were away
    pump: pumpL, // older saves: { tank } becomes the sack's contents, not placed; none: empty
    pail: pailFromSave(d.pail), // older saves: empty pail
    cauldron: cauldronFromSave(d.cauldron, cauldronStats(up.shop.cauldron)), // older saves: an empty cauldron and can (a motor's sand fuel simply counts as fuel, 1:1)
    treasure,
    hut: hutL,
    hangar: hangarFromSave(d.hangar), // older saves: locked, no key
    gunLock: gunLockFromSave(d.gunshop, up), // older saves: locked, no key (open when the save already owns the sand gun)
    machine: machineFromSave(d.machine, machineStats(up)), // older saves: no machine (unplaced)
    planet: planetFromSave(d.planet), // older saves: 1 ring open; main.js then works it out from the land (updatePlanet)
    clock: clockFromSave(d.clock), // older saves: morning
    gun: gunFromSave(d.gun, gunStats(up.shop.gun)), // older saves: an empty magazine (and no gun)
    lair, // older saves: a fresh vortex (nothing in it); the old hole step: the lair to pump out
    tally: statsFromSave(d.stats), // older saves: every counter at 0
    stations: stationsL.st, stationsAt: stationsL.at, // stationsAt: when it was saved, to refill for the time you were away
    wall, // also already set on the heightfield; null when none was saved
  };
}

const store = (s) => (s === undefined ? globalThis.localStorage : s);

export function saveGame(game, storage = store()) {
  try { storage.setItem(SAVE_KEY, serialize(game)); return true; } catch { return false; }
}
export function hasSave(storage = store()) {
  try { return !!storage.getItem(SAVE_KEY); } catch { return false; }
}
export function loadGame(heightfield, storage = store()) {
  try { const s = storage.getItem(SAVE_KEY); return s ? deserialize(s, heightfield) : null; } catch { return null; }
}
export function clearSave(storage = store()) {
  try { storage.removeItem(SAVE_KEY); } catch { /* storage unavailable */ }
}
