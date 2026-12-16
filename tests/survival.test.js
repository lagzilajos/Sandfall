import { test, expect } from 'vitest';
import * as THREE from 'three';
import { drainRate, tickSurvival, drink, slurp, SLURP, usePond, respawn, newSurvival, survivalContext } from '../src/game/survival.js';
import { POND_DIR, dirFromPole, hutPoint, hangarPoint, HUT, HANGAR } from '../src/world/landmarks.js';
import { Heightfield } from '../src/world/heightfield.js';
import { spawnState } from '../src/player/controller.js';
import { GRASS_MULT, WATER_MAX, DRAIN_BASE, PLAYER_SAND_MULT, MUG_SIPS, SIP_RESTORE, MAX_DT, PLANET_RADIUS as R, POND_RADIUS, SHADE_RADIUS } from '../src/config.js';

const sun = { inShade: false, onPlayerSand: false, angleFromHome: 0 };

test('shade stops the drain but does not refill', () => {
  expect(drainRate({ ...sun, inShade: true })).toBe(0);
  const s = { ...newSurvival(), water: 50 };
  tickSurvival(s, { ...sun, inShade: true }, 5);
  expect(s.water).toBe(50);
  s.water = WATER_MAX; tickSurvival(s, { ...sun, inShade: true }, 0.1);
  expect(s.water).toBe(WATER_MAX);
});
test('drains faster on player sand and further from home', () => {
  expect(drainRate(sun)).toBeCloseTo(DRAIN_BASE);
  expect(drainRate({ ...sun, onPlayerSand: true })).toBeCloseTo(DRAIN_BASE * PLAYER_SAND_MULT);
  expect(drainRate({ ...sun, angleFromHome: Math.PI / 2 })).toBeCloseTo(DRAIN_BASE * 2);
});
test('pass out at zero, respawn resets', () => {
  const hf = new Heightfield();
  const s = { ...newSurvival(), water: 0.01 };
  tickSurvival(s, sun, 0.1);
  expect(s.water).toBe(0); expect(s.passedOut).toBe(true);
  const game = { player: spawnState(hf), sand: { pile: 50, carried: 20 }, surv: { ...s, mugSips: 0 }, heightfield: hf };
  game.player.pos.applyAxisAngle(new THREE.Vector3(1, 0, 0), 0.02);
  respawn(game);
  expect(game.sand.carried).toBe(0); expect(game.sand.pile).toBe(50);
  expect(game.surv).toMatchObject({ water: WATER_MAX, mugSips: MUG_SIPS, passedOut: false });
  expect(game.player.pos.distanceTo(spawnState(hf).pos)).toBeLessThan(1e-6);
});
test('drink uses a sip; empty mug does nothing', () => {
  const s = { ...newSurvival(), water: 10 };
  drink(s); expect(s.water).toBe(10 + SIP_RESTORE); expect(s.mugSips).toBe(MUG_SIPS - 1);
  s.water = 90; drink(s); expect(s.water).toBe(WATER_MAX);
  s.mugSips = 0; s.water = 5; drink(s); expect(s.water).toBe(5);
});
test('pond fills mug and water only when near', () => {
  const far = { water: 10, mugSips: 0, passedOut: false };
  usePond(far, dirFromPole(40, 2).multiplyScalar(R));
  expect(far).toMatchObject({ water: 10, mugSips: 0 });
  const near = { water: 10, mugSips: 0, passedOut: false };
  usePond(near, POND_DIR.clone().multiplyScalar(R + 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), (POND_RADIUS + 1) / R));
  expect(near).toMatchObject({ water: WATER_MAX, mugSips: MUG_SIPS });
});
test('survivalContext: shade near hourglass, player sand detected', () => {
  const hf = new Heightfield();
  expect(survivalContext(dirFromPole(SHADE_RADIUS - 1, 1).multiplyScalar(R), hf).inShade).toBe(true);
  expect(survivalContext(dirFromPole(SHADE_RADIUS + 3, 1).multiplyScalar(R), hf).inShade).toBe(false);
  const d = dirFromPole(0.1 * R, 0);
  hf.addSand(d, 1e4, 6);
  const ctx = survivalContext(d.clone().multiplyScalar(R), hf);
  expect(ctx.onPlayerSand).toBe(true); expect(ctx.angleFromHome).toBeCloseTo(0.1, 3);
});
test('huge dt is clamped', () => {
  const s = newSurvival();
  tickSurvival(s, { ...sun, onPlayerSand: true, angleFromHome: Math.PI }, 60);
  expect(WATER_MAX - s.water).toBeLessThanOrEqual(DRAIN_BASE * PLAYER_SAND_MULT * 3 * MAX_DT + 1e-9);
});

test('on the green grass of the island you get thirsty slower', () => {
  const sun = { inShade: false, onPlayerSand: false, angleFromHome: 0 };
  expect(drainRate({ ...sun, onGrass: true })).toBeCloseTo(DRAIN_BASE * GRASS_MULT);
  expect(drainRate({ ...sun, onGrass: true })).toBeLessThan(drainRate(sun));
});
test('survivalContext: the middle of the island is grass, thrown sand is not', async () => {
  const { Heightfield } = await import('../src/world/heightfield.js');
  const { dirFromPole } = await import('../src/world/landmarks.js');
  const hf = new Heightfield();
  expect(survivalContext(dirFromPole(15, 0.4), hf).onGrass).toBe(true);
  expect(survivalContext(dirFromPole(200, 0), hf).onGrass).toBe(false); // open sea
});

test('slurp: a quarter sip at a time; stops when the mug is empty or you are not thirsty', () => {
  const s = { water: 10, mugSips: 1, passedOut: false };
  expect(slurp(s)).toBe(SLURP);
  expect(s.mugSips).toBeCloseTo(1 - SLURP); expect(s.water).toBeCloseTo(10 + SIP_RESTORE * SLURP);
  for (let i = 0; i < 10; i++) slurp(s);
  expect(s.mugSips).toBe(0); expect(s.water).toBeCloseTo(10 + SIP_RESTORE);
  expect(slurp(s)).toBe(0); // empty
  const full = { water: WATER_MAX, mugSips: 2, passedOut: false };
  expect(slurp(full)).toBe(0); expect(full.mugSips).toBe(2); // not thirsty: water stays in the mug
});

// ---- Part 4: health ----
import { tickHealth } from '../src/game/survival.js';
import { HEALTH_MAX, SWIM_DAMAGE, HEALTH_REGEN } from '../src/config.js';
const inShade = { inShade: true, onPlayerSand: false, angleFromHome: 0 };

test('a new survival state has full health', () => {
  expect(newSurvival().health).toBe(HEALTH_MAX);
});
test('swimming drains health so a full bar lasts about 10 s; then you pass out (drowned)', () => {
  expect(HEALTH_MAX / SWIM_DAMAGE).toBeGreaterThan(9); expect(HEALTH_MAX / SWIM_DAMAGE).toBeLessThan(11);
  const s = newSurvival();
  for (let i = 0; i < 5 * 60; i++) tickSurvival(s, { ...inShade, swimming: true }, 1 / 60);
  expect(s.health).toBeCloseTo(HEALTH_MAX - 5 * SWIM_DAMAGE, 1);
  expect(s.passedOut).toBe(false);
  for (let i = 0; i < 6 * 60; i++) tickSurvival(s, { ...inShade, swimming: true }, 1 / 60);
  expect(s.health).toBe(0); expect(s.passedOut).toBe(true); expect(s.faintCause).toBe('drowned');
});
test('health regenerates on land, capped at the maximum', () => {
  const s = { ...newSurvival(), health: 40 };
  tickHealth(s, false, 1 / 10);
  expect(s.health).toBeCloseTo(40 + HEALTH_REGEN / 10, 5);
  for (let i = 0; i < 600; i++) tickHealth(s, false, 0.1);
  expect(s.health).toBe(HEALTH_MAX);
});
test('thirst keeps draining while swimming; running dry still faints from heat', () => {
  const s = newSurvival();
  tickSurvival(s, { ...sun, swimming: true }, MAX_DT);
  expect(s.water).toBeCloseTo(WATER_MAX - DRAIN_BASE * MAX_DT, 5);
  const t = { ...newSurvival(), water: 0.001 };
  tickSurvival(t, sun, MAX_DT);
  expect(t.passedOut).toBe(true); expect(t.faintCause).toBe('heat');
});
test('respawn after drowning: full health, not swimming, back home', () => {
  const heightfield = new Heightfield();
  const player = spawnState(heightfield); player.swimming = true; player.pos.setLength(R);
  const surv = { ...newSurvival(), health: 0, passedOut: true, faintCause: 'drowned' };
  respawn({ player, sand: { carried: 3 }, surv, heightfield });
  expect(surv.health).toBe(HEALTH_MAX); expect(surv.passedOut).toBe(false); expect(surv.faintCause).toBeNull();
  expect(player.swimming).toBe(false);
});

// ---- Round 2: shallow water damage, losing coins ----
import { SHALLOW_DAMAGE, DEATH_MONEY_LOSS } from '../src/config.js';
import { loseCoins } from '../src/game/survival.js';
test('shallow water drains health at a third of the swim rate', () => {
  expect(SHALLOW_DAMAGE).toBeCloseTo(SWIM_DAMAGE / 3, 5);
  const s = newSurvival();
  for (let i = 0; i < 5 * 60; i++) tickSurvival(s, { ...inShade, inWater: 'shallow' }, 1 / 60);
  expect(s.health).toBeCloseTo(HEALTH_MAX - SHALLOW_DAMAGE * 5, 1);
  expect(s.passedOut).toBe(false);
  const d = newSurvival(); tickHealth(d, 'swim', 0.1);
  expect(d.health).toBeCloseTo(HEALTH_MAX - SWIM_DAMAGE * 0.1, 5);
  const e = newSurvival(); tickHealth(e, 'shallow', 0.1); tickHealth(e, null, 0.1);
  expect(e.health).toBeCloseTo(Math.min(HEALTH_MAX, HEALTH_MAX - SHALLOW_DAMAGE * 0.1 + HEALTH_REGEN * 0.1), 5);
});
test('a full bar lasts about 30 s in shallow water, then you drown', () => {
  const s = newSurvival();
  for (let i = 0; i < 31 * 60; i++) tickSurvival(s, { ...inShade, inWater: 'shallow' }, 1 / 60);
  expect(s.passedOut).toBe(true); expect(s.faintCause).toBe('drowned');
});
test('passing out costs 25% of your coins, floored', () => {
  expect(DEATH_MONEY_LOSS).toBe(0.25);
  const w = { money: 50 };
  expect(loseCoins(w)).toBe(12); expect(w.money).toBe(38);
  const f = { money: 7.9 }; expect(loseCoins(f)).toBe(1); expect(f.money).toBeCloseTo(6.9, 5);
  const z = { money: 3 }; expect(loseCoins(z)).toBe(0); expect(z.money).toBe(3);
  expect(loseCoins({ money: 0 })).toBe(0);
});
test('respawn clears the water state too', () => {
  const heightfield = new Heightfield();
  const player = spawnState(heightfield); player.inWater = 'shallow';
  respawn({ player, sand: { carried: 1 }, surv: { ...newSurvival(), passedOut: true }, heightfield });
  expect(player.inWater).toBeNull();
});

test('survivalContext: inside the hut and the hangar is shade, just outside them is not', () => {
  const hf = new Heightfield();
  expect(survivalContext(hutPoint(0, 0).multiplyScalar(R), hf).inShade).toBe(true);
  expect(survivalContext(hangarPoint(0, 0).multiplyScalar(R), hf).inShade).toBe(true);
  expect(survivalContext(hutPoint(0, HUT.hd + 2).multiplyScalar(R), hf).inShade).toBe(false);
  expect(survivalContext(hangarPoint(0, HANGAR.hd + 2).multiplyScalar(R), hf).inShade).toBe(false);
});

test('the suit slows thirst: drain x thirstMult; water damage unchanged', () => {
  const lost = (mult) => { const x = newSurvival(); const w = x.water; tickSurvival(x, { ...sun, thirstMult: mult }, 0.1); return w - x.water; };
  const base = lost(undefined);
  expect(base).toBeGreaterThan(0);
  expect(lost(0.7)).toBeCloseTo(base * 0.7); expect(lost(0.45)).toBeCloseTo(base * 0.45);
  const h = newSurvival(); tickHealth(h, 'swim', 0.1); expect(h.health).toBeCloseTo(HEALTH_MAX - SWIM_DAMAGE * 0.1);
});
