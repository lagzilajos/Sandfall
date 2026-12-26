import { test, expect } from 'vitest';
import { Heightfield } from '../src/world/heightfield.js';
import { newPlanet, trackLand } from '../src/game/planet.js';
import { newSurvival } from '../src/game/survival.js';
import { newUpgrades } from '../src/game/upgrades.js';
import { serialize, deserialize } from '../src/game/save.js';
import { spawnState } from '../src/player/controller.js';
import { dirFromPole, groundDistance } from '../src/world/landmarks.js';
import { WATER_STATIONS as WS, BEACH_HEIGHT, RING_ANGLES, PLANET_RADIUS } from '../src/config.js';
import { angleFromPole, ringOf } from '../src/world/seabed.js';
import {
  SPOTS, spotById, newStations, visibleSpots, nearestSpot, buildBlock, buildStation, buildCost, upgradePrice, upgradeBlock, upgradeStation,
  tickStations, catchUp, fillBlock, fillMug, stationHint, stationsToSave, stationsFromSave, holds,
} from '../src/game/stations.js';

const setup = (open = 7) => { const hf = new Heightfield(), planet = newPlanet(); trackLand(planet, hf); planet.open = open; return { hf, planet, st: newStations(), up: { bank: 5000 }, wallet: { money: 0 } }; };
const ring = (r) => SPOTS.filter((s) => s.tier === r); // (the spot lists: by build cost)

test('spot lists: 6 / 4 / 3 / 2, each in the ring it says, in the sea and off the hut / hangar line', () => {
  expect([0, 1, 2, 3].map((r) => ring(r).length)).toEqual([6, 4, 3, 2]);
  expect(ring(0).map((s) => s.metres)).toEqual([70, 95, 130, 170, 230, 300]);
  expect(ring(1).map((s) => s.metres)).toEqual([760, 900, 1100, 1350]);
  expect(ring(2).map((s) => s.metres)).toEqual([1650, 1900, 2200]);
  expect(ring(3).map((s) => s.metres)).toEqual([2500, 2800]);
  const hf = new Heightfield();
  for (const s of SPOTS) {
    expect(ringOf(angleFromPole(s.dir))).toBe(s.ring);
    expect(hf.groundHeight(s.dir)).toBeLessThan(0); // all in the sea
    expect(new Set(SPOTS.map((x) => x.id)).size).toBe(SPOTS.length);
  }
  for (const s of ring(0)) for (const line of [0.5547, 0.5547 + Math.PI]) {
    const d = Math.abs(((s.phi - line + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    expect(d).toBeGreaterThan(0.5);
  }
});

test('spots only show while their ring is open (a built one keeps working)', () => {
  const rings = SPOTS.map((s) => s.ring);
  for (let open = 1; open <= 7; open++) expect(visibleSpots(open).length).toBe(rings.filter((r) => r < open).length);
  expect(visibleSpots(1).length).toBeGreaterThan(0);
  const { hf, planet, st, up } = setup(1);
  const far = ring(1)[0];
  expect(nearestSpot(planet, far.dir)).toBeNull();
  expect(buildBlock(st, planet, up, far)).toBe('locked');
  planet.open = 7;
  expect(nearestSpot(planet, far.dir)).toBe(far);
  buildStation(st, planet, up, hf, far); planet.open = 1;
  expect(nearestSpot(planet, far.dir, 4, st)).toBe(far);
});

test('nearestSpot: within 4 m of the centre only', () => {
  const { planet } = setup(1);
  const s = ring(0)[0];
  const at = (m) => dirFromPole(s.metres + m, s.phi);
  expect(nearestSpot(planet, at(3.9))).toBe(s);
  expect(nearestSpot(planet, at(4.5))).toBeNull();
});

test('build: costs 60 / 150 / 300 / 600 sand by ring, takes it from the bank, starts full', () => {
  expect([0, 1, 2, 3].map((r) => buildCost(ring(r)[0]))).toEqual([60, 150, 300, 600]);
  const { hf, planet, st, up } = setup();
  for (const r of [0, 1, 2, 3]) {
    const before = up.bank, s = ring(r)[0];
    expect(buildStation(st, planet, up, hf, s)).toEqual({ ok: true });
    expect(up.bank).toBe(before - WS.buildSand[r]);
    expect(st.built[s.id]).toEqual({ lvl: 1, water: 6 });
  }
  expect(buildBlock(st, planet, up, ring(0)[0])).toBe('built');
});

test('build is refused without enough sand (nothing is paid or raised)', () => {
  const { hf, planet, st } = setup();
  const up = { bank: 59 }, s = ring(0)[0], cellsBefore = [...hf.changedCells()].length;
  expect(buildStation(st, planet, up, hf, s)).toEqual({ ok: false, reason: 'poor' });
  expect(up.bank).toBe(59);
  expect(st.built[s.id]).toBeUndefined();
  expect([...hf.changedCells()].length).toBe(cellsBefore);
});

test('the built disc is land at beach height and counts as land made', () => {
  const { hf, planet, st, up } = setup();
  const s = ring(0)[2];
  expect(planet.cells).toBe(0);
  buildStation(st, planet, up, hf, s);
  expect(hf.groundHeight(s.dir)).toBeCloseTo(BEACH_HEIGHT, 5);
  expect(hf.standable(s.dir)).toBe(true);
  for (const m of [0, 1.2, 2.0]) expect(hf.standable(dirFromPole(s.metres + m, s.phi))).toBe(true);
  expect(hf.standable(dirFromPole(s.metres + 5, s.phi))).toBe(false);
  expect(planet.cells).toBeGreaterThan(10);
  let n = 0; for (const i of hf.changedCells()) if (hf.isPlayerSand(i)) n++;
  expect(planet.cells).toBe(n);
});

test('levels and upgrade prices: 300 coins then 1200, paid from the wallet', () => {
  const { hf, planet, st, up, wallet } = setup();
  const s = ring(0)[0];
  expect(upgradeBlock(st, s, wallet)).toBe('none');
  buildStation(st, planet, up, hf, s);
  expect(upgradePrice(st, s)).toBe(300);
  expect(upgradeBlock(st, s, wallet)).toBe('poor');
  expect(upgradeStation(st, s, wallet)).toEqual({ ok: false, reason: 'poor' });
  wallet.money = 1600;
  expect(upgradeStation(st, s, wallet)).toEqual({ ok: true, lvl: 2 });
  expect(wallet.money).toBe(1300);
  expect(holds(st, s)).toBe(20);
  expect(upgradePrice(st, s)).toBe(1200);
  expect(upgradeStation(st, s, wallet)).toEqual({ ok: true, lvl: 3 });
  expect(wallet.money).toBe(100);
  expect(holds(st, s)).toBe(60);
  expect(upgradePrice(st, s)).toBeNull();
  expect(upgradeBlock(st, s, wallet)).toBe('max');
});

test('refill over time: 1 sip per 20 / 8 / 3 s, capped at what it holds', () => {
  const { hf, planet, st, up, wallet } = setup();
  const s = ring(0)[0];
  buildStation(st, planet, up, hf, s);
  st.built[s.id].water = 0;
  tickStations(st, 40);
  expect(st.built[s.id].water).toBeCloseTo(2, 6);
  tickStations(st, 10000);
  expect(st.built[s.id].water).toBe(6);
  wallet.money = 5000; upgradeStation(st, s, wallet); // keeps its water (6 of 20), refills 1 / 8 s
  expect(st.built[s.id].water).toBe(6);
  tickStations(st, 16);
  expect(st.built[s.id].water).toBeCloseTo(8, 6);
  upgradeStation(st, s, wallet);
  st.built[s.id].water = 0;
  tickStations(st, 9);
  expect(st.built[s.id].water).toBeCloseTo(3, 6);
  tickStations(st, 1e6);
  expect(st.built[s.id].water).toBe(60);
});

test('offline refill: by the time since the save, capped at 12 hours and at full', () => {
  const { hf, planet, st, up, wallet } = setup();
  const s = ring(0)[0];
  buildStation(st, planet, up, hf, s);
  wallet.money = 5000; upgradeStation(st, s, wallet); upgradeStation(st, s, wallet);
  st.built[s.id].water = 0;
  catchUp(st, 1000, 1000 + 30 * 1000); // 30 s at 1 sip / 3 s
  expect(st.built[s.id].water).toBeCloseTo(10, 6);
  st.built[s.id].water = 0;
  catchUp(st, 0, 1000 * 3600 * 24 * 7); // a week: still full, not more
  expect(st.built[s.id].water).toBe(60);
  st.built[s.id].water = 5;
  catchUp(st, null, 99999); catchUp(st, 5000, 1000); // no stamp / a clock gone backwards: nothing
  expect(st.built[s.id].water).toBe(5);
});

test('fill mug: moves sips up to the mug space and the station water', () => {
  const { hf, planet, st, up, wallet } = setup();
  const s = ring(0)[0], surv = newSurvival();
  expect(fillBlock(st, s, surv, 3)).toBe('none');
  buildStation(st, planet, up, hf, s); // 6 sips
  surv.mugSips = 0;
  expect(fillMug(st, s, surv, 3)).toEqual({ ok: true, moved: 3 });
  expect(surv.mugSips).toBe(3); expect(st.built[s.id].water).toBe(3);
  expect(fillMug(st, s, surv, 3)).toEqual({ ok: false, reason: 'full', moved: 0 });
  surv.mugSips = 1; // room for 2 of a mug of 3
  expect(fillMug(st, s, surv, 3).moved).toBe(2);
  expect(surv.mugSips).toBe(3); expect(st.built[s.id].water).toBe(1);
  surv.mugSips = 0; // a big mug, but the station has only 1 left
  expect(fillMug(st, s, surv, 8)).toEqual({ ok: true, moved: 1 });
  expect(surv.mugSips).toBe(1); expect(st.built[s.id].water).toBe(0);
  expect(fillMug(st, s, surv, 8)).toEqual({ ok: false, reason: 'empty', moved: 0 });
});

test('prompts', () => {
  const { hf, planet, st, up, wallet } = setup();
  const s = ring(1)[0];
  expect(stationHint(st, s)).toBe('E \u2014 build water barrel \u00b7 150 sand');
  buildStation(st, planet, up, hf, s);
  expect(stationHint(st, s)).toBe('E \u2014 fill mug (6 left) \u00b7 F \u2014 upgrade \u00b7 300 coins');
  st.built[s.id].water = 0;
  expect(stationHint(st, s)).toBe('Station empty \u00b7 F \u2014 upgrade \u00b7 300 coins');
  wallet.money = 99999; upgradeStation(st, s, wallet); upgradeStation(st, s, wallet);
  expect(stationHint(st, s)).toMatch(/^Station empty$|^E \u2014 fill mug \(\d+ left\)$/);
});

test('save round trip, old saves and sanitising', () => {
  const { hf, planet, st, up, wallet } = setup();
  const a = ring(0)[1], b = ring(2)[0];
  buildStation(st, planet, up, hf, a); buildStation(st, planet, up, hf, b);
  wallet.money = 400; upgradeStation(st, b, wallet);
  st.built[b.id].water = 7.25;
  const d = stationsFromSave(JSON.parse(JSON.stringify(stationsToSave(st, 12345))));
  expect(d.at).toBe(12345);
  expect(d.st.built).toEqual({ [a.id]: { lvl: 1, water: 6 }, [b.id]: { lvl: 2, water: 7.25 } });
  expect(stationsFromSave(undefined)).toEqual({ st: newStations(), at: null });
  expect(stationsFromSave('x').st.built).toEqual({});
  const bad = stationsFromSave({ at: 'now', built: { nope: { lvl: 1, water: 1 }, [a.id]: { lvl: 9, water: 1e9 }, [b.id]: { lvl: 0, water: 1 }, r3_0: { lvl: 2, water: -4 }, r3_1: { lvl: 1.5, water: 1 }, r0_0: { lvl: 1, water: NaN }, r0_2: null } });
  expect(bad.at).toBeNull();
  expect(bad.st.built).toEqual({ [a.id]: { lvl: 3, water: 60 }, r3_0: { lvl: 2, water: 0 }, r0_0: { lvl: 1, water: 6 } });
});

test('the game save carries the stations (and an old save has none built)', () => {
  const { hf, planet, st, up, wallet } = setup();
  buildStation(st, planet, up, hf, ring(0)[0]);
  const player = spawnState(hf), surv = newSurvival();
  const base = { heightfield: hf, player, sand: { pile: 1, carried: 0, sack: 0 }, surv, upgrades: newUpgrades(), wallet, planet };
  const json = serialize({ ...base, stations: st });
  const hf2 = new Heightfield();
  const l = deserialize(json, hf2);
  expect(l.stations.built).toEqual(st.built);
  expect(Number.isFinite(l.stationsAt)).toBe(true);
  const old = JSON.parse(json); delete old.stations;
  expect(deserialize(JSON.stringify(old), new Heightfield()).stations.built).toEqual({});
  expect(spotById(ring(0)[0].id)).toBe(ring(0)[0]);
});
