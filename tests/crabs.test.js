import { test, expect } from 'vitest';
import * as THREE from 'three';
import { cellToDir } from '../src/world/cubeSphere.js';
import { Heightfield, cellsInDisc } from '../src/world/heightfield.js';
import { newPlanet, trackLand, landArea, updatePlanet } from '../src/game/planet.js';
import { newSurvival, tickHealth } from '../src/game/survival.js';
import { newStations, raiseDisc, SPOTS } from '../src/game/stations.js';
import { makeWall } from '../src/game/wall.js';
import { dirFromPole, groundDistance, HUT_DIR, HANGAR_DIR } from '../src/world/landmarks.js';
import { CRABS as C, DAYNIGHT as DN, BEACH_HEIGHT, PLANET_RADIUS as R } from '../src/config.js';
import {
  newCrabs, clearCrabs, tickCrabs, spawnCrab, hitCrab, aliveCount, liveBubbles, findTarget, washPatch, protectedSpot, tierAt, maxAlive, nearestCrab,
} from '../src/game/crabs.js';

const NIGHT = DN.day + 60, DAWN = DN.day + DN.night - 10, DAY = 200;
const lcg = (seed = 7) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const setup = () => {
  const hf = new Heightfield(), planet = newPlanet(); trackLand(planet, hf);
  return { hf, planet, cs: newCrabs(lcg()), surv: newSurvival(), st: newStations(), clock: { t: NIGHT }, pos: dirFromPole(0, 0).multiplyScalar(R) };
};
const ctxOf = (s, extra = {}) => ({ hf: s.hf, clock: s.clock, playerPos: s.pos, surv: s.surv, stations: s.st, inCab: false, ...extra });
const run = (s, secs, extra = {}, dt = 0.1) => { const c = ctxOf(s, extra); for (let t = 0; t < secs; t += dt) tickCrabs(s.cs, c, dt); };
const patch = (hf, dir, r) => { const cells = [...cellsInDisc(dir, r).keys()].filter((c) => hf.seabed(c) < 0); for (const c of cells) hf.setHeight(c, BEACH_HEIGHT, true); hf.emit(cells); return cells; };
const at = (m, phi) => dirFromPole(m, phi);
const away = (dir, m, bearing = 0) => { // a spot `m` metres from dir (a sea spot toward `bearing`)
  const up = dir.clone().normalize(), ref = Math.abs(up.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const t1 = new THREE.Vector3().crossVectors(up, ref).normalize(), t2 = new THREE.Vector3().crossVectors(up, t1);
  return up.addScaledVector(t1, Math.cos(bearing) * m / R).addScaledVector(t2, Math.sin(bearing) * m / R).normalize();
};

test('crabs come out only at night: none by day, the first a few seconds into the night', () => {
  const s = setup(); s.clock.t = DAY; run(s, 60);
  expect(s.cs.list.length).toBe(0);
  s.clock.t = NIGHT; run(s, C.firstDelay - 1);
  expect(s.cs.list.length).toBe(0);
  run(s, 2.5);
  expect(s.cs.list.length).toBe(1);
});

test('spawn spots: 60..110 m from the player, in the sea, never on land or in a placed wall; one every 15 s', () => {
  const s = setup(); s.pos = at(120, 1.0).multiplyScalar(R); // out in the shallows
  const seen = [];
  for (let k = 0; k < 4; k++) { s.cs.spawnT = 0; s.cs.list.length = 0; run(s, 0.2); seen.push(...s.cs.list.map((c) => c.dir.clone())); }
  expect(seen.length).toBe(4);
  for (const d of seen) {
    const m = groundDistance(d, s.pos);
    expect(m).toBeGreaterThanOrEqual(C.spawnMin - 0.5); expect(m).toBeLessThanOrEqual(C.spawnMax + 0.5);
    expect(s.hf.groundHeight(d)).toBeLessThan(0); expect(s.hf.height(s.hf.cellAt(d))).toBeLessThan(0);
  }
  // a fixed random draw: the spot is the same every try; put a wall exactly there and no crab comes
  const t = setup(); t.pos = at(120, 1.0).multiplyScalar(R); t.cs.rng = () => 0.25; t.cs.spawnT = 0; run(t, 0.1);
  expect(t.cs.list.length).toBe(1);
  const spot = t.cs.list[0].dir.clone(); t.cs.list.length = 0;
  t.hf.setWall(makeWall(spot, 0, { water: 0 })); t.cs.spawnT = 0; run(t, 0.1);
  expect(t.cs.list.length).toBe(0);
  // and on land: raise the spot into a beach, still none
  const u = setup(); u.pos = at(120, 1.0).multiplyScalar(R); u.cs.rng = () => 0.25; u.cs.spawnT = 0; run(u, 0.1);
  const p = u.cs.list[0].dir.clone(); u.cs.list.length = 0; patch(u.hf, p, 4); u.cs.spawnT = 0; run(u, 0.1);
  expect(u.cs.list.length).toBe(0);
  // one every 15 s
  const v = setup(); run(v, C.firstDelay + 0.2); expect(v.cs.list.length).toBe(1);
  run(v, C.every - 1); expect(v.cs.list.length).toBe(1);
  run(v, 1.5); expect(v.cs.list.length).toBe(2);
});

test('tier by the ring of the spawn point; hp and speed from the config', () => {
  const rings = [at(300, 0.3), at(900, 0.3), at(1900, 0.3), at(2700, 0.3)];
  expect(rings.map(tierAt)).toEqual([0, 1, 2, 3]);
  const cs = newCrabs();
  rings.forEach((d, i) => { const c = spawnCrab(cs, d); expect(c.tier).toBe(i); expect(c.hp).toBe(C.tiers[i].hp); expect(c.speed).toBe(C.tiers[i].speed); });
  expect(C.tiers.map((t) => t.hp)).toEqual([3, 6, 12, 20]);
  expect(C.tiers.map((t) => t.speed)).toEqual([1.6, 2.0, 2.2, 2.4]);
});

test('at most 4 / 5 / 6 / 7 crabs by the ring the player is in', () => {
  expect([300, 900, 1900, 2700].map((m) => maxAlive(at(m, 0.3).multiplyScalar(R)))).toEqual([4, 5, 6, 7]);
  const s = setup(); s.pos = at(120, 1.0).multiplyScalar(R);
  let most = 0; const c = ctxOf(s);
  for (let t = 0; t < 150; t += 0.1) { tickCrabs(s.cs, c, 0.1); most = Math.max(most, aliveCount(s.cs)); }
  expect(most).toBe(4);
  const w = setup(); w.pos = at(900, 0.3).multiplyScalar(R); const c2 = ctxOf(w); most = 0;
  for (let t = 0; t < 150; t += 0.1) { tickCrabs(w.cs, c2, 0.1); most = Math.max(most, aliveCount(w.cs)); }
  expect(most).toBe(5);
});

test('target: the nearest player-made land within 120 m (a closer patch wins, none in range = none)', () => {
  const s = setup(), here = at(150, 1.0);
  const out = new THREE.Vector3();
  expect(findTarget(s.hf, here, s.st, out)).toBe(false);
  patch(s.hf, away(here, 80, 0.5), 3); patch(s.hf, away(here, 30, 2.5), 3);
  expect(findTarget(s.hf, here, s.st, out)).toBe(true);
  const d = groundDistance(out, here);
  expect(d).toBeGreaterThan(24); expect(d).toBeLessThan(33); // the near patch (edge ~27 m)
  expect(s.hf.isPlayerSand(s.hf.cellAt(out))).toBe(true);
  expect(findTarget(s.hf, away(here, 300, 1), s.st, out)).toBe(false); // too far from both
  expect(findTarget(s.hf, here, s.st, out, 20)).toBe(false);
});

test('a crab walks to the land, washes a 2 m patch of player sand once and goes back out to sea', () => {
  const s = setup(), centre = at(150, 1.0);
  const cells = patch(s.hf, centre, 6); updatePlanet(s.planet);
  const before = landArea(s.planet); expect(before).toBeGreaterThan(80);
  const c = spawnCrab(s.cs, away(centre, 40, 0.2));
  const ctx = ctxOf(s); let washedAt = -1;
  for (let t = 0; t < 120 && c.state !== 'gone'; t += 0.1) { tickCrabs(s.cs, ctx, 0.1); if (c.washed && washedAt < 0) washedAt = t; }
  expect(washedAt).toBeGreaterThan(0);
  const gone = cells.filter((i) => !s.hf.isPlayerSand(i)), kept = cells.filter((i) => s.hf.isPlayerSand(i));
  expect(gone.length).toBeGreaterThan(5); expect(kept.length).toBeGreaterThan(40);
  for (const i of gone) expect(groundDistance(cellDir(i), c.target)).toBeLessThanOrEqual(C.washRadius + 1.0); // every washed cell lies within 2 m (plus a cell's reach) of the target
  for (const i of gone) expect(s.hf.height(i)).toBe(s.hf.seabed(i));
  expect(landArea(s.planet)).toBeLessThan(before); // the planet meter followed the emit
  expect(s.planet.open).toBeGreaterThanOrEqual(1); // (rings never close)
  const left = kept.length; run(s, 30); // once only: more time changes nothing
  expect(cells.filter((i) => s.hf.isPlayerSand(i)).length).toBe(left);
  expect(c.washed).toBe(true);
  expect(s.cs.list.includes(c)).toBe(false); // out at sea: gone
});
const cellDir = (i) => cellToDir(i, new THREE.Vector3());

test('it washes only player sand: natural land stays, whatever is in the 2 m circle', () => {
  const hf = new Heightfield(), edge = at(39, 0.9), seabed0 = [...cellsInDisc(edge, 2).keys()].map((i) => [i, hf.height(i)]);
  const n = washPatch(hf, edge, newStations());
  expect(n).toBe(0);
  for (const [i, h] of seabed0) expect(hf.height(i)).toBe(h);
  expect(hf.changed.size).toBe(0);
});

test('a crab with no player land only roams the home island shore and never washes it', () => {
  const s = setup(), c = spawnCrab(s.cs, at(90, 1.0));
  run(s, 90);
  expect(s.cs.list.includes(c)).toBe(true);
  expect(c.state).toBe('roam'); expect(c.washed).toBe(false);
  const m = groundDistance(c.dir, new THREE.Vector3(0, 1, 0));
  expect(m).toBeGreaterThan(38); expect(m).toBeLessThan(52);
  expect(s.hf.changed.size).toBe(0);
});

test('protected: the inside of a placed wall and the sand discs of built water stations are never washed', () => {
  const s = setup(), c0 = at(150, 1.0);
  patch(s.hf, c0, 5);
  s.hf.setWall(makeWall(c0, 0, { water: 0 })); // a wall standing on the patch (radius 3.2): its inside is protected
  const inner = [...cellsInDisc(c0, 2).keys()].filter((i) => s.hf.isPlayerSand(i));
  expect(protectedSpot(s.hf, c0, s.st)).toBe(true);
  expect(washPatch(s.hf, c0, s.st)).toBeLessThan(inner.length); // the inside stays...
  for (const i of inner) if (protectedSpot(s.hf, cellDir(i), s.st)) expect(s.hf.isPlayerSand(i)).toBe(true);
  const out = new THREE.Vector3(); // ...and a crab does not choose it as a target either
  expect(findTarget(s.hf, away(c0, 20, 0), s.st, out)).toBe(true);
  expect(protectedSpot(s.hf, out, s.st)).toBe(false);
  // stations
  const t = setup(), spot = SPOTS[0]; raiseDisc(t.hf, spot); t.st.built[spot.id] = { lvl: 1, water: 6 };
  const disc = [...cellsInDisc(spot.dir, 2).keys()].filter((i) => t.hf.isPlayerSand(i));
  expect(disc.length).toBeGreaterThan(10);
  expect(washPatch(t.hf, spot.dir, t.st)).toBe(0);
  expect(findTarget(t.hf, away(spot.dir, 10, 1), t.st, out)).toBe(false); // the only land round is the protected disc
  expect(washPatch(t.hf, spot.dir, newStations())).toBeGreaterThan(10); // (an unbuilt spot would have been fair game)
});

test('bubbles: only when the player is within 8 m of a crab, and not in the cab or inside the hut / hangar', () => {
  const near = (m) => { const s = setup(); s.pos = at(60, 1.0).multiplyScalar(R); spawnCrab(s.cs, away(s.pos.clone().normalize(), m, 0.3)); return s; };
  let s = near(6); run(s, 1.5); expect(liveBubbles(s.cs)).toBeGreaterThan(0);
  s = near(12); run(s, 6); expect(liveBubbles(s.cs)).toBe(0); expect(s.cs.list[0].shooting).toBe(false);
  s = near(6); run(s, 6, { inCab: true }); expect(s.surv.health).toBe(100); expect(liveBubbles(s.cs)).toBe(0);
  for (const dir of [HUT_DIR, HANGAR_DIR]) { s = setup(); s.pos = dir.clone().multiplyScalar(R); spawnCrab(s.cs, away(dir, 5, 0.3)); run(s, 6); expect(liveBubbles(s.cs)).toBe(0); expect(s.surv.health).toBe(100); }
  s = near(6); s.clock.t = DAY; run(s, 4); expect(s.surv.health).toBe(100); // by day they only go home
});

test('a bubble hit costs 12 health, pauses regen for 3 s, and at 0 you pass out (cause crab)', () => {
  const s = setup(); s.pos = at(60, 1.0).multiplyScalar(R);
  spawnCrab(s.cs, away(s.pos.clone().normalize(), 4, 0.3));
  const ctx = ctxOf(s); let t = 0;
  while (s.surv.health === 100 && t < 5) { tickCrabs(s.cs, ctx, 0.1); t += 0.1; }
  expect(s.surv.health).toBe(100 - C.bubbleDamage);
  expect(s.surv.regenPause).toBe(C.regenPause);
  const h = s.surv.health;
  for (let k = 0; k < 25; k++) tickHealth(s.surv, null, 0.1); // 2.5 s on land: still paused
  expect(s.surv.health).toBe(h);
  for (let k = 0; k < 10; k++) tickHealth(s.surv, null, 0.1); // 3.5 s: the pause is over, it regenerates
  expect(s.surv.health).toBeGreaterThan(h);
  const f = setup(); f.pos = s.pos.clone(); f.surv.health = 10; spawnCrab(f.cs, away(s.pos.clone().normalize(), 4, 0.3));
  run(f, 5);
  expect(f.surv.passedOut).toBe(true); expect(f.surv.faintCause).toBe('crab'); expect(f.surv.health).toBe(0);
});

test('dawn: every crab walks back to sea and is gone; a washed crab leaves too; crabs are not kept by clearCrabs', () => {
  const s = setup(); s.clock.t = DAWN;
  spawnCrab(s.cs, at(70, 1.0)); spawnCrab(s.cs, at(300, 2.0)); spawnCrab(s.cs, at(150, 4.0));
  run(s, 1); expect(s.cs.list.every((c) => c.state === 'leave')).toBe(true);
  run(s, 90); expect(s.cs.list.length).toBe(0);
  expect(aliveCount(s.cs)).toBe(0);
  s.clock.t = DN.day + DN.night - 1; run(s, 40); expect(s.cs.list.length).toBe(0); // and no new ones at dawn
  s.clock.t = NIGHT; spawnCrab(s.cs, at(100, 1)); clearCrabs(s.cs); expect(s.cs.list.length).toBe(0);
});

test('hitCrab: hp goes down, the crab flashes and gets pushed; at 0 it is dead (and removed after its tip-over)', () => {
  const s = setup(), c = spawnCrab(s.cs, at(300, 1.0)), from = away(c.dir, 3, 0);
  const d0 = c.dir.clone();
  expect(hitCrab(s.cs, c, 1, 1.5, from)).toBe(false);
  expect(c.hp).toBe(2); expect(c.flash).toBeGreaterThan(0);
  expect(groundDistance(c.dir, d0)).toBeGreaterThan(1.2);
  expect(nearestCrab(s.cs, c.dir, 2)).toBe(c);
  expect(hitCrab(s.cs, c, 10)).toBe(true);
  expect(c.state).toBe('dead'); expect(aliveCount(s.cs)).toBe(0); expect(nearestCrab(s.cs, c.dir, 5)).toBe(null);
  expect(hitCrab(s.cs, c, 1)).toBe(false); // already dead
  run(s, 1); expect(s.cs.list.length).toBe(0);
});

test('a crab never walks through a placed wall: it slides round it', () => {
  const s = setup(), centre = at(150, 1.0);
  patch(s.hf, away(centre, 14, 0), 3); // land 14 m off; the wall (3.2 m radius) sits between the crab and the land
  s.hf.setWall(makeWall(away(centre, 7, 0), 0, { water: 0 }));
  const c = spawnCrab(s.cs, away(centre, -2, 0));
  const ctx = ctxOf(s); let onBand = false;
  for (let t = 0; t < 30; t += 0.1) { tickCrabs(s.cs, ctx, 0.1); if (s.hf.groundHeight(c.dir) >= 0.5) onBand = true; }
  expect(onBand).toBe(false); // never up on the wall top
  expect(protectedSpot(s.hf, c.dir, s.st)).toBe(false); // never inside it
});

// step 7: crabs on the far side belong to the lair atoll (they roam its shore, not the home island's 3 km away)
import { homeOf } from '../src/game/crabs.js';
import { LAIR_DIR as _LAIR, lairPoint as _lp, dirFromPole as _dfp } from '../src/world/landmarks.js';
test('homeOf: the lair atoll on the far side, the home island elsewhere', () => {
  expect(homeOf(_lp(60, 1))).toBe(_LAIR);
  expect(homeOf(_dfp(60, 1)).y).toBe(1);
});
