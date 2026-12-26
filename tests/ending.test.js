// The ending (designer change 2026-12-26): the storybook on a new game, draining the walled lair, the spaceship, the lift-off and the end screen's counters.
import { test, expect } from 'vitest';
import * as THREE from 'three';
import { LAIR, LAIR_DRAIN, ENDING, PLANET_RADIUS as R } from '../src/config.js';
import { newLair, addLairSand, bossBeaten, lairSink, lairToSave, lairFromSave } from '../src/game/lair.js';
import { drainLair, drainFraction, isDry, shipThere, nearShip, waterLevel, lairAim, syncLairPit, pitFloor, pitShown, PIT_BOTTOM, WATER_TOP } from '../src/game/drain.js';
import { LAIR_DIR, lairPoint, groundDistance } from '../src/world/landmarks.js';
import { atollHeight } from '../src/world/seabed.js';
import { Heightfield } from '../src/world/heightfield.js';
import { serialize, deserialize } from '../src/game/save.js';
import { newSurvival } from '../src/game/survival.js';
import { spawnState } from '../src/player/controller.js';
import { canBuildAt } from '../src/game/sand.js';
import { newMachine, suckWater } from '../src/game/machine.js';
import { newStats, bump, countDay, countCoins, countSand, statsToSave, statsFromSave, formatPlayTime, endingRows } from '../src/game/stats.js';
import { storyOnStart, bookStep, PAGES } from '../src/ui/storybook.js';
import { liftPose, liftHeight, hatchShut, thrust, SHIP_Y } from '../src/render/liftoff.js';

const wonLair = (fill = 0) => { const l = newLair(); addLairSand(l, LAIR.wakeFill); l.boss.hp = 0; expect(bossBeaten(l)).toBe(true); l.fill = fill; return l; };
const player = (h) => { const sp = spawnState(h); return { pos: sp.pos.clone(), forward: sp.forward.clone(), pitch: 0, lastSafe: sp.pos.clone() }; };
const save = (h, extra) => serialize({ heightfield: h, player: player(h), sand: { pile: 0, carried: 0, sack: 0 }, surv: newSurvival(), ...extra });

test('the storybook shows for a new game only; its keys turn the pages and leave it', () => {
  expect(storyOnStart(false)).toBe(true); expect(storyOnStart(true)).toBe(false);
  expect(PAGES.length).toBeGreaterThanOrEqual(4); expect(PAGES.length).toBeLessThanOrEqual(5);
  expect(bookStep(0, 'Space')).toBe(1); expect(bookStep(1, 'ArrowRight')).toBe(2); expect(bookStep(2, 'ArrowLeft')).toBe(1); expect(bookStep(0, 'ArrowLeft')).toBe(0);
  expect(bookStep(PAGES.length - 1, 'Space')).toBe(-1); expect(bookStep(2, 'Escape')).toBe(-1); expect(bookStep(1, 'KeyW')).toBe(null);
});
test('the beaten monster leaves its lair to drain: progress, the water level, finished once', () => {
  const l = wonLair();
  expect(l.stage).toBe('drain'); expect(drainFraction(l)).toBe(0); expect(waterLevel(0)).toBe(WATER_TOP); expect(isDry(l)).toBe(false);
  expect(drainLair(l, LAIR_DRAIN.total / 2)).toEqual({ taken: LAIR_DRAIN.total / 2, finished: false });
  expect(drainFraction(l)).toBeCloseTo(0.5); expect(waterLevel(0.5)).toBeLessThan(WATER_TOP - 2);
  let prev = waterLevel(0);
  for (let f = 0.05; f <= 1; f += 0.05) { expect(waterLevel(f)).toBeLessThan(prev); prev = waterLevel(f); }
  expect(waterLevel(1)).toBeLessThan(PIT_BOTTOM);
  expect(drainLair(l, 0).taken).toBe(0); expect(drainLair(l, -5).taken).toBe(0);
  expect(drainLair(l, 1e9)).toEqual({ taken: LAIR_DRAIN.total / 2, finished: true });
  expect(drainLair(l, 10)).toEqual({ taken: 0, finished: false }); expect(l.stage).toBe('drain');
  expect(drainLair(newLair(), 100).taken).toBe(0);
});
test('the ship appears only at 100 %, and is gone once you have flown', () => {
  const l = wonLair(LAIR_DRAIN.total - 1);
  expect(shipThere(l)).toBe(false); expect(nearShip(l, LAIR_DIR)).toBe(false);
  drainLair(l, 1); expect(shipThere(l)).toBe(true);
  expect(nearShip(l, LAIR_DIR)).toBe(true); expect(nearShip(l, lairPoint(LAIR_DRAIN.shipRange + 1, 0))).toBe(false);
  l.stage = 'done'; expect(shipThere(l)).toBe(false); expect(drainFraction(l)).toBe(1);
});
test('the hose aims at the inner water over the ring, and drains with fuel, never filling the tank', () => {
  const l = wonLair(), eye = lairPoint(19.5, 0).multiplyScalar(R + 2), out = new THREE.Vector3();
  const look = (m, y) => lairPoint(m, 0).multiplyScalar(R + y).sub(eye).normalize();
  expect(lairAim(l, eye, look(8, 0.1), out)).toBe(true); expect(groundDistance(out, LAIR_DIR)).toBeLessThan(17);
  expect(lairAim(l, eye, look(30, 0.3), out)).toBe(false); // (the beach behind you)
  expect(lairAim(newLair(), eye, look(8, 0.1), out)).toBe(false);
  const m = newMachine(), ms = { waterMax: 100, waterRate: 10 };
  m.fuel = 0; expect(suckWater(m, 1, ms, 'lair', l).reason).toBe('nofuel');
  m.fuel = 50; m.water = 100;
  expect(suckWater(m, 1, ms, 'lair', l)).toMatchObject({ ok: true, taken: 10 }); expect(m.water).toBe(100); expect(l.fill).toBe(10); expect(m.fuel).toBeLessThan(50);
  l.fill = LAIR_DRAIN.total - 3; expect(suckWater(m, 1, ms, 'lair', l).finished).toBe(true);
});
test('the dry pit is ground you can walk down into; before that it is sea; no sand goes inside the ring', () => {
  const h = new Heightfield(), l = wonLair(), d = lairPoint(6, 1);
  syncLairPit(h, l);
  expect(h.walkable(d)).toBe(false); expect(h.groundHeight(lairPoint(18, 1))).toBeGreaterThanOrEqual(atollHeight(18, -40));
  expect(canBuildAt(h, lairPoint(16, 1))).toBe(false);
  l.fill = LAIR_DRAIN.total; syncLairPit(h, l);
  expect(h.walkable(d)).toBe(true); expect(h.groundHeight(d)).toBeCloseTo(pitFloor(6), 3); expect(h.groundHeight(LAIR_DIR)).toBeCloseTo(PIT_BOTTOM, 3);
  for (let r = 0; r < 17; r += 0.1) expect(pitFloor(r)).toBeGreaterThanOrEqual(atollHeight(r, -40) + 0.2);
  syncLairPit(h, newLair()); expect(h.pit).toBe(null); expect(h.walkable(d)).toBe(false);
});
test('saves: the old hole step becomes the drain step at 0 %; progress and done survive; an old filled pit stays land', () => {
  expect(lairFromSave({ stage: 'hole', fill: 4000 })).toMatchObject({ stage: 'drain', fill: 0 });
  expect(lairFromSave({ stage: 'drain', fill: 1e9 }).fill).toBe(LAIR_DRAIN.total);
  expect(lairFromSave({ stage: 'done', fill: 12 })).toMatchObject({ stage: 'done', fill: LAIR_DRAIN.total });
  expect(lairToSave(wonLair(77))).toMatchObject({ stage: 'drain', fill: 77 });
  // saved standing at the bottom of the dry pit: you load there
  const h = new Heightfield(), l = wonLair(LAIR_DRAIN.total), p = player(h); syncLairPit(h, l);
  p.pos.copy(lairPoint(5, 2)).multiplyScalar(R + h.groundHeight(lairPoint(5, 2))); p.lastSafe.copy(p.pos);
  const str = serialize({ heightfield: h, player: p, sand: { pile: 0, carried: 0, sack: 0 }, surv: newSurvival(), lair: l });
  const d = deserialize(str, new Heightfield());
  expect(groundDistance(d.player.pos, LAIR_DIR)).toBeCloseTo(5, 1); expect(d.player.pos.length() - R).toBeLessThan(-5);
  // an old finished game: the pit was turned into land, nothing is dug out of it
  const filled = new Heightfield(), done = newLair(); done.stage = 'done';
  const cell = filled.cellAt(LAIR_DIR); filled.setHeight(cell, 0.3, true);
  for (const [m, a] of [[0, 0], [1.5, 0], [1.5, 2], [1.5, 4]]) filled.setHeight(filled.cellAt(lairPoint(m, a)), 0.3, true);
  expect(pitShown(done, filled)).toBe(false); syncLairPit(filled, done); expect(filled.pit).toBe(null);
  expect(lairSink(done).at(LAIR_DIR)).toBe(false);
});

test('the counters: days, coins (only rises), crabs, faints, sand placed, play time, and the end screen rows', () => {
  const s = newStats();
  expect(s).toEqual({ days: 0, coins: 0, treasures: 0, crabs: 0, faints: 0, sand: 0, time: 0 });
  countDay(s, 100, 120); countDay(s, 595, 2); expect(s.days).toBe(1);
  let seen = 0; seen = countCoins(s, seen, 50); seen = countCoins(s, seen, 20); seen = countCoins(s, seen, 45);
  expect(s.coins).toBe(75); expect(seen).toBe(45);
  bump(s, 'crabs'); bump(s, 'crabs', 2); bump(s, 'faints'); bump(s, 'nope', 5);
  expect(s.crabs).toBe(3); expect(s.faints).toBe(1); expect(s.nope).toBeUndefined();
  const h = new Heightfield(); let placed = 0;
  const used = h.addSand(lairPoint(5, 0), 20, 2); placed = countSand(s, placed, h.placed);
  expect(used).toBeGreaterThan(0); expect(s.sand).toBeCloseTo(used, 6);
  h.addSandCells([h.cellAt(lairPoint(7, 0))], 0.5); countSand(s, placed, h.placed); expect(s.sand).toBeGreaterThan(used);
  s.sand = 1234.5; s.time += 3725.4;
  expect(formatPlayTime(s.time)).toBe('1:02:05');
  expect(endingRows(s, 12345.6)).toEqual([['Crabs defeated', '3'], ['Times you fainted', '1'], ['Sand placed', '1,234 sand'], ['Land built', '12,345 m\u00b2'], ['Play time', '1:02:05'], ['Coins earned', '75']]);
});
test('the counters go through the whole-game save (key `stats`); old saves start at 0; bad values are mended', () => {
  const tally = { days: 3, coins: 4567.8, treasures: 12, crabs: 9, faints: 2, sand: 88.9, time: 1234.56 };
  const str = save(new Heightfield(), { tally }), want = { days: 3, coins: 4567, treasures: 12, crabs: 9, faints: 2, sand: 88, time: 1235 };
  expect(JSON.parse(str).stats).toEqual(want);
  expect(deserialize(str, new Heightfield()).tally).toEqual(want);
  const old = JSON.parse(str); delete old.stats;
  expect(deserialize(JSON.stringify(old), new Heightfield()).tally).toEqual(newStats());
  expect(statsFromSave({ days: -1, coins: 'x', crabs: 2.7, faints: NaN, sand: -2, time: Infinity })).toEqual({ ...newStats(), crabs: 2 });
  expect(statsToSave(statsFromSave(null))).toEqual(newStats());
});

test('the lift-off: hatch shuts, engines glow, then the ship climbs out of the planet with the camera after it', () => {
  expect(hatchShut(0)).toBe(0); expect(hatchShut(ENDING.hatch)).toBe(1); expect(thrust(ENDING.hatch)).toBe(0); expect(thrust(ENDING.ignite)).toBe(1);
  expect(liftHeight(ENDING.ignite)).toBe(0); expect(liftHeight(ENDING.time)).toBeCloseTo(ENDING.top, 6);
  expect(ENDING.time).toBeGreaterThanOrEqual(6); expect(ENDING.time).toBeLessThanOrEqual(8); expect(SHIP_Y).toBeGreaterThan(PIT_BOTTOM);
  let prev = -1;
  for (let t = 0; t <= ENDING.time + 1e-9; t += 1 / 30) {
    const p = liftPose(t);
    expect(liftHeight(t)).toBeGreaterThanOrEqual(prev); prev = liftHeight(t);
    expect(p.pos.length()).toBeGreaterThan(R + 2); expect(p.pos.distanceTo(p.look)).toBeGreaterThan(5);
  }
});
