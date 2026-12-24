// Step 7 task 4: the beaten monster's hole, the finish (once), the ending's counters and the fly-around's path.
import { test, expect } from 'vitest';
import * as THREE from 'three';
import { LAIR, ENDING, BEACH_HEIGHT, PLANET_RADIUS as R } from '../src/config.js';
import { newLair, addLairSand, addHoleSand, bossBeaten, holeFraction, lairSink, vortexTakes, fillPit, pitCells, PIT_LAND_R, HOLE_R, lairToSave, lairFromSave } from '../src/game/lair.js';
import { LAIR_DIR, lairPoint, HOURGLASS_DIR, groundDistance, ISLET_DIR } from '../src/world/landmarks.js';
import { atollHeight } from '../src/world/seabed.js';
import { Heightfield } from '../src/world/heightfield.js';
import { serialize, deserialize } from '../src/game/save.js';
import { newSurvival } from '../src/game/survival.js';
import { spawnState } from '../src/player/controller.js';
import { newPlanet, recount, landArea } from '../src/game/planet.js';
import { newStats, bump, countDay, countCoins, statsToSave, statsFromSave, formatPlayTime, endingRows } from '../src/game/stats.js';
import { slerpDir, flyPose, flyAheadDir, ORBIT_START, RISE_TOP } from '../src/render/flyaround.js';
import { holeBase, floorHeight, HOLE_BOTTOM, HOLE_FULL } from '../src/render/hole.js';

const holeLair = (fill = 0) => { const l = newLair(); addLairSand(l, LAIR.wakeFill); l.boss.hp = 0; expect(bossBeaten(l)).toBe(true); l.fill = fill; return l; };

test('the hole fills toward holeFill (clamped) and finishes exactly once (stage done)', () => {
  const l = holeLair();
  expect(l.stage).toBe('hole'); expect(l.fill).toBe(0); expect(holeFraction(l)).toBe(0);
  expect(addHoleSand(l, 2400)).toEqual({ taken: 2400, woke: false, finished: false }); expect(holeFraction(l)).toBeCloseTo(0.4);
  expect(addHoleSand(l, 0).taken).toBe(0); expect(addHoleSand(l, -3).taken).toBe(0);
  expect(addLairSand(l, 500).taken).toBe(0); // (the vortex rule doesn't fill the hole)
  const r = addHoleSand(l, 5000); // only 3600 fit
  expect(r).toEqual({ taken: 3600, woke: false, finished: true }); expect(l.fill).toBe(LAIR.holeFill); expect(l.stage).toBe('done'); expect(holeFraction(l)).toBe(1);
  expect(addHoleSand(l, 100)).toEqual({ taken: 0, woke: false, finished: false }); // never again
  expect(addHoleSand(newLair(), 100).taken).toBe(0); // (not before the win)
});
test('sand lands in the hole the same way as in the vortex (anywhere in the crater, within HOLE_R), and the sink reports the finish once', () => {
  const l = holeLair(LAIR.holeFill - 50), calls = [];
  const sink = lairSink(l, (taken, woke, dir, finished) => calls.push({ taken, finished }));
  expect(HOLE_R).toBe(LAIR.rimIn - 0.5);
  expect(vortexTakes(l, lairPoint(LAIR.vortexR + 2, 1))).toBe(true); // (wider than the vortex: from the beach a throw reaches it)
  expect(vortexTakes(l, lairPoint(HOLE_R - 0.2, 1))).toBe(true);
  expect(vortexTakes(l, lairPoint(HOLE_R + 0.3, 1))).toBe(false);
  expect(vortexTakes(newLair(), lairPoint(LAIR.vortexR + 2, 1))).toBe(false); // (the vortex stays vortexR)
  expect(sink.at(lairPoint(3, 2))).toBe(true);
  expect(sink.take(30, lairPoint(3, 2))).toBe(30); expect(calls.at(-1)).toEqual({ taken: 30, finished: false });
  expect(sink.take(80, lairPoint(3, 2))).toBe(20); expect(calls.at(-1)).toEqual({ taken: 20, finished: true });
  expect(sink.at(lairPoint(3, 2))).toBe(false); // done: nothing goes in any more
  expect(sink.take(80, lairPoint(3, 2))).toBe(0); expect(calls).toHaveLength(2);
});
test('a saved hole that is already full finishes with the next sand (repair), and the counter starts at 0 when the monster is beaten', () => {
  const l = lairFromSave({ stage: 'hole', fill: LAIR.holeFill });
  expect(l.stage).toBe('hole');
  expect(addHoleSand(l, 5)).toEqual({ taken: 0, woke: false, finished: true }); expect(l.stage).toBe('done');
  const b = newLair(); addLairSand(b, LAIR.wakeFill); expect(b.fill).toBe(LAIR.wakeFill); bossBeaten(b); expect(b.fill).toBe(0);
});
test('the full hole becomes walkable land in one change event; it counts on the planet meter; again it changes nothing', () => {
  const h = new Heightfield(), events = [];
  h.onChange((list) => events.push(list.length));
  const p = newPlanet(); recount(p, h); const before = landArea(p);
  expect(h.walkable(LAIR_DIR)).toBe(false);
  const n = fillPit(h);
  expect(n).toBeGreaterThan(500); expect(events).toEqual([n]);
  for (const c of pitCells(h)) expect(h.height(c)).toBeGreaterThanOrEqual(BEACH_HEIGHT);
  for (const [m, a] of [[0, 0], [5, 1], [10, 2], [13.5, 3], [16, 4], [17.8, 5]]) { const d = lairPoint(m, a); expect(h.groundHeight(d)).toBeGreaterThanOrEqual(0); expect(h.walkable(d)).toBe(true); }
  recount(p, h); expect(landArea(p)).toBeGreaterThan(before + 800); // ~π·18² m² of new land
  expect(fillPit(h)).toBe(0); expect(events).toHaveLength(1);
  expect(PIT_LAND_R).toBeGreaterThan(LAIR.rimIn);
  expect(atollHeight(PIT_LAND_R, -40)).toBeGreaterThan(0); // (the cells at its edge are the natural beach: left alone)
});
test("'done' survives the save round trip and never re-triggers; the filled land is in the save", () => {
  const h = new Heightfield(), sp = spawnState(h);
  const player = { pos: sp.pos.clone(), forward: sp.forward.clone(), pitch: 0, lastSafe: sp.pos.clone() };
  const l = holeLair(LAIR.holeFill - 10), sink = lairSink(l, () => {});
  sink.take(10, LAIR_DIR); expect(l.stage).toBe('done'); fillPit(h);
  const str = serialize({ heightfield: h, player, sand: { pile: 0, carried: 0, sack: 0 }, surv: newSurvival(), lair: l });
  expect(JSON.parse(str).lair).toMatchObject({ stage: 'done', fill: LAIR.holeFill });
  const h2 = new Heightfield(), d = deserialize(str, h2);
  expect(d.lair.stage).toBe('done');
  expect(h2.walkable(LAIR_DIR)).toBe(true); expect(fillPit(h2)).toBe(0);
  const calls = []; const s2 = lairSink(d.lair, (...a) => calls.push(a));
  expect(s2.at(LAIR_DIR)).toBe(false); expect(s2.take(100, LAIR_DIR)).toBe(0); expect(addHoleSand(d.lair, 100).finished).toBe(false); expect(calls).toHaveLength(0);
  // a 'done' save with a bad fill is still done and full
  expect(lairFromSave({ stage: 'done', fill: 12 })).toMatchObject({ stage: 'done', fill: LAIR.holeFill });
});

test('the ending counters: days, coins (only rises), treasures, crabs, play time', () => {
  const s = newStats();
  expect(s).toEqual({ days: 0, coins: 0, treasures: 0, crabs: 0, time: 0 });
  countDay(s, 100, 120); expect(s.days).toBe(0);
  countDay(s, 595, 2); expect(s.days).toBe(1);
  let seen = 0; seen = countCoins(s, seen, 50); seen = countCoins(s, seen, 20); seen = countCoins(s, seen, 45); // earn 50, spend 30, earn 25
  expect(s.coins).toBe(75); expect(seen).toBe(45);
  bump(s, 'treasures'); bump(s, 'treasures'); bump(s, 'crabs', 3); bump(s, 'crabs', 0); bump(s, 'crabs', -2); bump(s, 'nope', 5);
  expect(s.treasures).toBe(2); expect(s.crabs).toBe(3); expect(s.nope).toBeUndefined();
  s.time += 3725.4;
  expect(formatPlayTime(s.time)).toBe('1:02:05'); expect(formatPlayTime(65)).toBe('1:05'); expect(formatPlayTime(0)).toBe('0:00');
  const rows = Object.fromEntries(endingRows(s, 12345.6, true));
  expect(rows).toMatchObject({ 'Days played': '2', 'Land made': '12,345 m\u00b2', 'Coins earned': '75', 'Treasures found': '2', 'Crabs beaten': '3', 'Sea monster': 'Beaten', 'Play time': '1:02:05' });
  expect(Object.fromEntries(endingRows(newStats(), 0, false))['Sea monster']).toBe('Still out there');
});
test('the counters go through the whole-game save (key `stats`); old saves start at 0; bad values are mended', () => {
  const h = new Heightfield(), sp = spawnState(h);
  const player = { pos: sp.pos.clone(), forward: sp.forward.clone(), pitch: 0, lastSafe: sp.pos.clone() };
  const tally = { days: 3, coins: 4567.8, treasures: 12, crabs: 9, time: 1234.56 };
  const str = serialize({ heightfield: h, player, sand: { pile: 0, carried: 0, sack: 0 }, surv: newSurvival(), tally });
  expect(JSON.parse(str).stats).toEqual({ days: 3, coins: 4567, treasures: 12, crabs: 9, time: 1235 });
  expect(deserialize(str, new Heightfield()).tally).toEqual({ days: 3, coins: 4567, treasures: 12, crabs: 9, time: 1235 });
  const old = JSON.parse(str); delete old.stats;
  expect(deserialize(JSON.stringify(old), new Heightfield()).tally).toEqual(newStats());
  expect(statsFromSave({ days: -1, coins: 'x', treasures: NaN, crabs: 2.7, time: Infinity })).toEqual({ days: 0, coins: 0, treasures: 0, crabs: 2, time: 0 });
  expect(statsToSave(statsFromSave(null))).toEqual(newStats());
});

const finite = (v) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
test('slerpDir: the great circle from the lair to the pole, with no NaN near the far side or for opposite points', () => {
  const P = HOURGLASS_DIR, arc = LAIR_DIR.angleTo(P);
  for (let k = 0; k <= 1.0001; k += 0.05) {
    const d = slerpDir(LAIR_DIR, P, k);
    expect(finite(d)).toBe(true); expect(d.length()).toBeCloseTo(1, 9);
    expect(d.angleTo(LAIR_DIR)).toBeCloseTo(arc * k, 6); expect(d.angleTo(P)).toBeCloseTo(arc * (1 - k), 6);
  }
  const anti = P.clone().negate(); // the exact far point and its neighbourhood
  for (const b of [anti, new THREE.Vector3(1e-9, -1, 0).normalize(), new THREE.Vector3(0.001, -1, 0.002).normalize()]) {
    for (const k of [0, 0.3, 0.5, 1]) { const d = slerpDir(P, b, k); expect(finite(d)).toBe(true); expect(d.length()).toBeCloseTo(1, 6); }
    expect(slerpDir(P, b, 0.5).angleTo(P)).toBeCloseTo(P.angleTo(b) / 2, 3);
  }
  expect(slerpDir(P, P, 0.5).equals(P)).toBe(true);
  expect(finite(slerpDir(LAIR_DIR, P, -0.02))).toBe(true); // (a little behind the lair: the rise's top)
});
test('the fly-around: rises over the lair, crosses to the home island and ends orbiting it, looking at the hourglass; smooth and finite', () => {
  const start = lairPoint(8, 1).multiplyScalar(R + 1.7);
  const p0 = flyPose(0, start, 2.2);
  expect(p0.pos.distanceTo(start)).toBeLessThan(1e-6);
  const top = flyPose(ENDING.rise, start, 2.2);
  expect(top.pos.length() - R).toBeCloseTo(ENDING.riseH, 3); expect(groundDistance(top.pos, LAIR_DIR)).toBeCloseTo(ENDING.riseBack, 1);
  const mid = flyPose((ENDING.rise + ENDING.travel) / 2, start, 2.2);
  expect(mid.pos.length() - R).toBeGreaterThan(ENDING.cruiseH); // high up half way
  const end = flyPose(ENDING.time, start, 2.2);
  expect(groundDistance(end.pos, HOURGLASS_DIR)).toBeCloseTo(ENDING.orbitR, 3); expect(end.pos.length() - R).toBeCloseTo(ENDING.orbitH, 3);
  expect(end.look.clone().normalize().angleTo(HOURGLASS_DIR)).toBeLessThan(1e-9);
  expect(groundDistance(ORBIT_START, HOURGLASS_DIR)).toBeCloseTo(ENDING.orbitR, 6); expect(finite(RISE_TOP)).toBe(true);
  let prev = null, maxStep = 0;
  for (let t = 0; t <= ENDING.time + 1e-9; t += 1 / 60) {
    const p = flyPose(t, start, 2.2);
    for (const v of [p.pos, p.look, p.up]) expect(finite(v)).toBe(true);
    expect(p.pos.distanceTo(p.look)).toBeGreaterThan(5); // (lookAt never degenerates)
    expect(p.pos.length()).toBeGreaterThan(R + 1); // never under ground / the sea
    if (prev) maxStep = Math.max(maxStep, p.pos.distanceTo(prev));
    prev = p.pos.clone();
  }
  expect(maxStep).toBeLessThan(15); // no jumps (top speed ~600 m/s at 60 fps)
  expect(finite(flyAheadDir(5, 1.2))).toBe(true); expect(flyAheadDir(ENDING.time, 1.2).length()).toBeCloseTo(1, 9);
});
test('the fly-around passes over the hidden ferry islet on the way home', () => {
  let best = Infinity;
  for (let t = ENDING.rise; t <= ENDING.travel; t += 1 / 60) best = Math.min(best, groundDistance(flyPose(t, null, 2.2).pos, ISLET_DIR));
  expect(best).toBeLessThan(150);
});
test('the hole mesh: the empty bowl sits clear above the pit slope, its lip dips under the beach; the floor rises from the bottom to the rim', () => {
  let prev = floorHeight(0); // by volume: rising all the way, fast in the narrow bottom, slow near the wide top
  for (let f = 0.01; f <= 1.0001; f += 0.01) { const F = floorHeight(f); expect(F).toBeGreaterThan(prev); prev = F; }
  expect(floorHeight(0.5)).toBeGreaterThan((HOLE_BOTTOM + HOLE_FULL) / 2 + 1);
  expect(floorHeight(0.1) - floorHeight(0)).toBeGreaterThan(3 * (floorHeight(1) - floorHeight(0.9)));
  for (let r = 0; r < 17; r += 0.1) expect(holeBase(r)).toBeGreaterThanOrEqual(atollHeight(r, -40) + 0.2);
  expect(Math.min(...Array.from({ length: 170 }, (_, i) => holeBase(i / 10)))).toBeCloseTo(HOLE_BOTTOM, 6);
  expect(holeBase(21.5)).toBeLessThan(atollHeight(21.5, -40) - 0.1); // the outer edge is under the beach
  expect(holeBase(18)).toBeGreaterThan(atollHeight(18, -40) + 0.2); // the lip stands on it
  expect(floorHeight(0)).toBe(HOLE_BOTTOM); expect(floorHeight(1)).toBeCloseTo(HOLE_FULL, 9); expect(floorHeight(3)).toBeCloseTo(HOLE_FULL, 9);
});
