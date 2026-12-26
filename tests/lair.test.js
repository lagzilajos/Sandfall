import { test, expect } from 'vitest';
import * as THREE from 'three';
import { LAIR, FERRY, PLANET_RADIUS as R, MUG_SIPS } from '../src/config.js';
import { newLair, addLairSand, inVortex, vortexTakes, vortexAnger, nearLair, lairSink, wakeSpot, lairToSave, lairFromSave, LAIR_HUD_RANGE, ATOLL_RANGE,
  LAIR_BARREL_DIR, LAIR_BARREL_SOLID, nearBarrel, barrelFill } from '../src/game/lair.js';
import { LAIR_DIR, lairPoint, LAIR_ROCKS, groundDistance, dirFromPole } from '../src/world/landmarks.js';
import { DOCKS, rideTarget, deckHeight } from '../src/game/ferry.js';
import { Heightfield } from '../src/world/heightfield.js';
import { throwSand } from '../src/game/sand.js';
import { serialize, deserialize } from '../src/game/save.js';
import { newSurvival, respawn } from '../src/game/survival.js';
import { spawnState } from '../src/player/controller.js';
import { OBSTACLES, blocked } from '../src/world/collision.js';
import { vortexLook } from '../src/render/vortex.js';

const hf = new Heightfield();

test('a fresh lair is an empty vortex', () => {
  const l0 = newLair(); expect(l0.fill).toBe(0); expect(l0.stage).toBe('vortex'); expect(l0.boss.hp).toBe(900); expect(l0.barricade.tier).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  expect(LAIR.wakeFill).toBe(3000); expect(LAIR.holeFill).toBeUndefined();
});
test('addLairSand fills up to wakeFill, then the boss wakes once (stage boss) and nothing more goes in', () => {
  const l = newLair();
  expect(addLairSand(l, 1200)).toEqual({ taken: 1200, woke: false }); expect(l.fill).toBe(1200);
  expect(addLairSand(l, 0)).toEqual({ taken: 0, woke: false });
  expect(addLairSand(l, -5)).toEqual({ taken: 0, woke: false });
  expect(addLairSand(l, 1700)).toEqual({ taken: 1700, woke: false }); expect(l.stage).toBe('vortex');
  const r = addLairSand(l, 500); // only 100 fit
  expect(r).toEqual({ taken: 100, woke: true }); expect(l.fill).toBe(LAIR.wakeFill); expect(l.stage).toBe('boss');
  expect(addLairSand(l, 100)).toEqual({ taken: 0, woke: false }); expect(l.fill).toBe(LAIR.wakeFill);
  expect(vortexAnger(l)).toBe(1);
});
test('exactly wakeFill wakes it', () => {
  const l = newLair();
  expect(addLairSand(l, LAIR.wakeFill)).toEqual({ taken: LAIR.wakeFill, woke: true }); expect(l.stage).toBe('boss');
});
test('the vortex radius: inside takes sand, outside (the pit wall, the beach) does not; not once the boss is awake', () => {
  const l = newLair();
  expect(inVortex(LAIR_DIR)).toBe(true);
  expect(inVortex(lairPoint(LAIR.vortexR - 0.2, 1.0))).toBe(true);
  expect(inVortex(lairPoint(LAIR.vortexR + 0.3, 1.0))).toBe(false);
  expect(inVortex(lairPoint(30, 2))).toBe(false);
  expect(inVortex(dirFromPole(0))).toBe(false); // home
  expect(vortexTakes(l, lairPoint(5, 3))).toBe(true);
  l.stage = 'boss'; expect(vortexTakes(l, lairPoint(5, 3))).toBe(false);
});
test('throwSand routes a landing point inside the vortex to the lair (the heightfield is untouched); outside it lands as usual', () => {
  const h = new Heightfield(), l = newLair(), calls = [];
  const sink = lairSink(l, (taken, woke, dir) => calls.push({ taken, woke, dir }));
  const sand = { carried: 40 };
  const inside = lairPoint(6, 2.0), before = h.height(h.cellAt(inside));
  const r = throwSand(sand, inside, h, 25, 1.5, null, 'carried', sink);
  expect(r.used).toBe(25); expect(sand.carried).toBe(15); expect(l.fill).toBe(25);
  expect(h.height(h.cellAt(inside))).toBe(before); expect([...h.changedCells()].length).toBe(0);
  expect(calls).toHaveLength(1); expect(calls[0].taken).toBe(25); expect(calls[0].woke).toBe(false);
  // home sea near the island: lands on the heightfield, the lair is untouched
  const home = dirFromPole(60, 1.0);
  throwSand(sand, home, h, 10, 1.5, null, 'carried', sink);
  expect(l.fill).toBe(25); expect([...h.changedCells()].length).toBeGreaterThan(0);
  // the truck's bed: what the vortex can't take stays in the bed
  const l2 = newLair(); l2.fill = LAIR.wakeFill - 30;
  const bed = { bed: 100 };
  const used = throwSand(bed, inside, h, 100, 2, null, 'bed', lairSink(l2)).used;
  expect(used).toBe(30); expect(bed.bed).toBe(70); expect(l2.stage).toBe('boss');
});
test('the vortex looks angrier as it fills: deeper funnel, faster spin', () => {
  const a = vortexLook(0), b = vortexLook(0.5), c = vortexLook(1);
  expect(b.depth).toBeGreaterThan(a.depth); expect(c.depth).toBeGreaterThan(b.depth);
  expect(b.spin).toBeGreaterThan(a.spin); expect(c.spin).toBeGreaterThan(b.spin);
  const l = newLair(); l.fill = 1500; expect(vortexAnger(l)).toBeCloseTo(0.5);
});
test('the HUD range: near the atoll, not at home', () => {
  expect(LAIR_HUD_RANGE).toBe(120);
  expect(nearLair(lairPoint(100, 1))).toBe(true);
  expect(nearLair(lairPoint(130, 1))).toBe(false);
  expect(nearLair(dirFromPole(0))).toBe(false);
});
test('save round trip and old saves', () => {
  const l = newLair(); addLairSand(l, 1234.5678);
  expect(lairFromSave(JSON.parse(JSON.stringify(lairToSave(l))))).toMatchObject({ fill: 1234.568, stage: 'vortex' });
  expect(lairFromSave(undefined)).toEqual(newLair());
  expect(lairFromSave(null)).toEqual(newLair());
  expect(lairFromSave({ fill: 'x', stage: 'weird' })).toEqual(newLair());
  expect(lairFromSave({ fill: 99999, stage: 'vortex' })).toMatchObject({ fill: LAIR.wakeFill, stage: 'boss' });
  expect(lairFromSave({ fill: -4, stage: 'vortex' })).toEqual(newLair());
  expect(lairFromSave({ fill: 3000, stage: 'boss' })).toMatchObject({ fill: 3000, stage: 'boss' });
  expect(lairFromSave({ fill: 10, stage: 'hole' }).stage).toBe('drain');
});
test('the lair goes through the whole-game save (key `lair`), and an old save without it loads a fresh vortex', () => {
  const h = new Heightfield(), sp = spawnState(h);
  const player = { pos: sp.pos.clone(), forward: sp.forward.clone(), pitch: 0, lastSafe: sp.pos.clone() };
  const base = { heightfield: h, player, sand: { pile: 10, carried: 0, sack: 0 }, surv: newSurvival() };
  const l = newLair(); addLairSand(l, 2222);
  const str = serialize({ ...base, lair: l });
  expect(JSON.parse(str).lair).toMatchObject({ fill: 2222, stage: 'vortex' });
  expect(deserialize(str, new Heightfield()).lair).toMatchObject({ fill: 2222, stage: 'vortex' });
  const old = JSON.parse(str); delete old.lair;
  expect(deserialize(JSON.stringify(old), new Heightfield()).lair).toEqual(newLair());
});
test('passing out on the atoll wakes you at the lair dock, elsewhere at home', () => {
  expect(ATOLL_RANGE).toBe(LAIR.rimOut + 30);
  expect(wakeSpot(dirFromPole(0))).toBeNull();
  expect(wakeSpot(lairPoint(ATOLL_RANGE + 5, 2))).toBeNull();
  const w = wakeSpot(lairPoint(20, 3).multiplyScalar(R));
  expect(w).not.toBeNull();
  const t = rideTarget(DOCKS.islet);
  expect(groundDistance(w.dir, t.stand)).toBeLessThan(1e-6);
  expect(wakeSpot(lairPoint(LAIR.rimOut + 25, 4))).not.toBeNull(); // the wading strip / shallow sea round the atoll
  const h = new Heightfield(), sp = spawnState(h);
  const player = { pos: lairPoint(20, 3).multiplyScalar(R), forward: new THREE.Vector3(1, 0, 0), pitch: 0, lastSafe: new THREE.Vector3() };
  const sand = { pile: 0, carried: 5, sack: 2 }, surv = newSurvival(); surv.water = 0; surv.passedOut = true;
  respawn({ player, sand, surv, heightfield: h }, wakeSpot(player.pos));
  expect(groundDistance(player.pos, DOCKS.lair.board)).toBeLessThan(0.01);
  expect(player.pos.length()).toBeCloseTo(R + h.groundHeight(DOCKS.lair.board), 4); // standing on the deck
  expect(h.walkable(player.pos)).toBe(true);
  expect(player.forward.dot(t.facing)).toBeCloseTo(1, 6);
  expect(sand.carried).toBe(0); expect(surv.passedOut).toBe(false);
  respawn({ player, sand, surv, heightfield: h }); // no spot: home
  expect(groundDistance(player.pos, sp.pos)).toBeLessThan(0.01);
});
test('the lair dock water barrel: on the atoll beach by the jetty land end, solid, clear of the deck, the pad and the rocks; E fills the mug', () => {
  const d = DOCKS.lair;
  expect(hf.baseGroundHeight(LAIR_BARREL_DIR)).toBeGreaterThan(0.2); // dry beach
  expect(deckHeight(LAIR_BARREL_DIR)).toBe(-Infinity);
  expect(groundDistance(LAIR_BARREL_DIR, d.a)).toBeLessThan(5);
  expect(groundDistance(LAIR_BARREL_DIR, d.pad)).toBeGreaterThan(FERRY.pad.radius + 0.95 * Math.SQRT2 + 0.05); // (the barrel's deck corner clears the pad)
  for (const [m, b, size] of LAIR_ROCKS) expect(groundDistance(LAIR_BARREL_DIR, lairPoint(m, b))).toBeGreaterThan(size + 2);
  expect(groundDistance(LAIR_BARREL_DIR, LAIR_DIR)).toBeGreaterThan(LAIR.rimIn);
  expect(groundDistance(LAIR_BARREL_DIR, LAIR_DIR)).toBeLessThan(LAIR.rimOut);
  expect(OBSTACLES.some((o) => o.dir === LAIR_BARREL_DIR && o.radius === LAIR_BARREL_SOLID)).toBe(true);
  expect(blocked(LAIR_BARREL_DIR, 0)).toBe(true);
  expect(nearBarrel(LAIR_BARREL_DIR.clone().multiplyScalar(R))).toBe(true);
  expect(nearBarrel(d.board)).toBe(false); // the boarding spot is the ferry's
  expect(nearBarrel(dirFromPole(0))).toBe(false);
  const s = newSurvival(); s.mugSips = 1;
  expect(barrelFill(s, MUG_SIPS)).toEqual({ ok: true, moved: MUG_SIPS - 1 }); expect(s.mugSips).toBe(MUG_SIPS);
  expect(barrelFill(s, MUG_SIPS)).toEqual({ ok: false, reason: 'full', moved: 0 });
  s.mugSips = 0; expect(barrelFill(s, 6).ok).toBe(true); expect(s.mugSips).toBe(6); // a bigger mug fills too: the barrel never runs dry
});
