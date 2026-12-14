import { test, expect } from 'vitest';
import { serialize, deserialize, saveGame, loadGame, clearSave } from '../src/game/save.js';
import { Heightfield } from '../src/world/heightfield.js';
import { spawnState, stepPlayer } from '../src/player/controller.js';
import { newSurvival } from '../src/game/survival.js';
import { dirFromPole } from '../src/world/landmarks.js';
import { PLANET_RADIUS as R } from '../src/config.js';
import { CELL_COUNT } from '../src/world/cubeSphere.js';
import { newPump } from '../src/game/pump.js';

function makeGame() {
  const heightfield = new Heightfield();
  return { heightfield, player: spawnState(heightfield), sand: { pile: 42.5, carried: 7, sack: 0 }, surv: { ...newSurvival(), water: 61, mugSips: 1 } };
}
const memStore = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

test('round trip restores terrain and player', () => {
  const g = makeGame();
  g.heightfield.addSand(dirFromPole(60, 1), 40, 4);
  stepPlayer(g.player, { moveZ: 1, moveX: 0, lookDX: 0.3, lookDY: 0.2 }, 0.1, g.heightfield);
  const hf2 = new Heightfield();
  const back = deserialize(serialize(g), hf2);
  expect(back).not.toBeNull();
  for (const i of g.heightfield.changedCells()) expect(hf2.height(i)).toBeCloseTo(g.heightfield.height(i), 2);
  expect(back.player.pos.distanceTo(g.player.pos)).toBeLessThan(1e-6);
  expect(back.player.forward.distanceTo(g.player.forward)).toBeLessThan(1e-6);
  expect(back.player.pitch).toBeCloseTo(g.player.pitch);
  expect(back.sand).toEqual(g.sand);
  expect(back.surv).toMatchObject({ water: 61, mugSips: 1, passedOut: false });
});
test('only changed cells are stored', () => {
  expect(JSON.parse(serialize(makeGame())).cells.length).toBe(0);
});
test('deserialize rejects garbage', () => {
  const hf = new Heightfield();
  const good = JSON.parse(serialize(makeGame()));
  const bad = ['', 'nope', 'null', '{"v":99}', '{"v":1,"cells":"x"}',
    JSON.stringify({ ...good, cells: [[CELL_COUNT, 10]] }),
    JSON.stringify({ ...good, cells: [[5, 'x']] }),
    JSON.stringify({ ...good, player: { ...good.player, pos: [0, 0] } }),
    JSON.stringify({ ...good, sand: null })];
  for (const s of bad) expect(deserialize(s, hf)).toBeNull();
  expect([...hf.changedCells()].length).toBe(0);
});
test('rejected save does not partly modify terrain', () => {
  const hf = new Heightfield();
  const good = JSON.parse(serialize(makeGame()));
  expect(deserialize(JSON.stringify({ ...good, cells: [[5, 10], [6, 'oops']] }), hf)).toBeNull();
  expect(hf.height(5)).toBe(hf.seabed(5));
});
test('saveGame/loadGame use storage', () => {
  const st = memStore(), g = makeGame();
  expect(loadGame(new Heightfield(), st)).toBeNull();
  saveGame(g, st);
  expect(loadGame(new Heightfield(), st)).not.toBeNull();
  clearSave(st);
  expect(loadGame(new Heightfield(), st)).toBeNull();
});
test('storage errors do not throw', () => {
  const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
  expect(() => saveGame(makeGame(), boom)).not.toThrow();
  expect(loadGame(new Heightfield(), boom)).toBeNull();
  expect(() => clearSave(boom)).not.toThrow();
  expect(loadGame(new Heightfield(), undefined)).toBeNull();
  expect(R).toBeGreaterThan(0);
});
test('a cell just under the sea stays sea after save/load', () => {
  const g = makeGame();
  const i = g.heightfield.cellAt(dirFromPole(200, 1));
  g.heightfield.setHeight(i, -0.003);
  const hf2 = new Heightfield();
  deserialize(serialize(g), hf2);
  expect(hf2.isLand(i)).toBe(false);
});

test('an old save (bigger cells) is converted: each old cell becomes its small cells', async () => {
  const { GRID_N } = await import('../src/config.js');
  const { Heightfield } = await import('../src/world/heightfield.js');
  const old = 640, k = GRID_N / old, f = 2, i = 100, j = 200;
  const str = JSON.stringify({ v: 1, cells: [[f * old * old + j * old + i, 40]],
    player: { pos: [0, 1001, 0], forward: [0, 0, 1], pitch: 0 }, sand: { pile: 10, carried: 2 }, surv: { water: 50, mugSips: 1 } });
  const h = new Heightfield();
  expect(deserialize(str, h)).not.toBeNull();
  for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) {
    expect(h.height(f * GRID_N * GRID_N + (j * k + b) * GRID_N + (i * k + a))).toBeCloseTo(0.4, 5);
  }
  expect(h.height(f * GRID_N * GRID_N + (j * k + k) * GRID_N + (i * k))).not.toBeCloseTo(0.4, 5);
});
test('new saves record the grid size', () => {
  const h = new Heightfield();
  const g = { heightfield: h, player: spawnState(h), sand: { pile: 1, carried: 0 }, surv: { water: 1, mugSips: 0 } };
  expect(JSON.parse(serialize(g)).v).toBe(2);
});

import { newUpgrades as _newUp } from '../src/game/upgrades.js';
test('upgrades (levels and banked sand) survive save and load; old saves get none', async () => {
  const { serialize, deserialize } = await import('../src/game/save.js');
  const { Heightfield } = await import('../src/world/heightfield.js');
  const THREE = await import('three');
  const hf = new Heightfield();
  const player = { pos: new THREE.Vector3(0, 1, 0), forward: new THREE.Vector3(0, 0, 1), pitch: 0 };
  const upgrades = _newUp(); upgrades.bank = 7; upgrades.levels.boots = 2; upgrades.levels.crack = 1;
  const str = serialize({ heightfield: hf, player, sand: { pile: 1, carried: 0 }, surv: { water: 50, mugSips: 3 }, upgrades });
  const l = deserialize(str, new Heightfield());
  expect(l.upgrades.bank).toBe(7); expect(l.upgrades.levels.boots).toBe(2); expect(l.upgrades.levels.crack).toBe(1);
  const old = JSON.parse(str); delete old.upgrades;
  expect(deserialize(JSON.stringify(old), new Heightfield()).upgrades).toEqual(_newUp());
});

test('a mug that is partly drunk (quarter sips) saves and loads', async () => {
  const { serialize, deserialize } = await import('../src/game/save.js');
  const { Heightfield } = await import('../src/world/heightfield.js');
  const { spawnState } = await import('../src/player/controller.js');
  const hf = new Heightfield();
  const str = serialize({ heightfield: hf, player: spawnState(hf), sand: { pile: 1, carried: 0 }, surv: { water: 40, mugSips: 2.25 } });
  expect(deserialize(str, new Heightfield()).surv.mugSips).toBe(2.25);
});

// ---- Part 4: health and never loading into water ----
import { HEALTH_MAX } from '../src/config.js';
test('health round-trips; an old save without health loads at full health', () => {
  const g = makeGame(); g.surv.health = 37;
  expect(deserialize(serialize(g), new Heightfield()).surv.health).toBe(37);
  const d = JSON.parse(serialize(g)); delete d.surv.health;
  expect(deserialize(JSON.stringify(d), new Heightfield()).surv.health).toBe(HEALTH_MAX);
});
test('a save made while swimming loads back on land (at lastSafe)', () => {
  const g = makeGame();
  const safe = g.player.pos.clone();
  g.player.lastSafe = safe.clone();
  g.player.pos.copy(dirFromPole(200, 1)).multiplyScalar(R); // deep sea
  g.player.swimming = true;
  const back = deserialize(serialize(g), new Heightfield());
  expect(back.player.pos.distanceTo(safe)).toBeLessThan(1e-3);
  const hf2 = new Heightfield();
  expect(hf2.walkable(back.player.pos)).toBe(true);
});
test('an old save with a position in the sea (no lastSafe) loads at home', () => {
  const g = makeGame();
  g.player.pos.copy(dirFromPole(200, 1)).multiplyScalar(R);
  const d = JSON.parse(serialize(g)); delete d.player.lastSafe;
  const back = deserialize(JSON.stringify(d), new Heightfield());
  expect(back.player.pos.distanceTo(spawnState(new Heightfield()).pos)).toBeLessThan(1e-3);
});

test('evaporator tank and money round trip', () => {
  const g = makeGame();
  g.evap = { tank: 17.5, reserve: 0, sipFrac: 0, coinFrac: 0.5, used: true, levels: { size: 0, speed: 0, money: 0, reserve: 0 } }; g.wallet = { money: 42 };
  const back = deserialize(serialize(g), new Heightfield());
  expect(back.money).toBe(42);
  expect(back.evap).toEqual({ tank: 17.5, reserve: 0, sipFrac: 0, coinFrac: 0.5, used: true, levels: { size: 0, speed: 0, money: 0, reserve: 0 } });
  expect(typeof back.evapAt).toBe('number');
});

test('the reserve water tank round trips with the shop steps and is clamped to its size; old saves load with none', () => {
  const g = makeGame(); g.upgrades = _newUp(); g.upgrades.shop.furnace.reserve = 2; g.evap = { tank: 5, reserve: 150, sipFrac: 0, coinFrac: 0, used: true, levels: { size: 0, speed: 0, money: 0, reserve: 2 } };
  const back = deserialize(serialize(g), new Heightfield());
  expect(back.evap.reserve).toBe(150); expect(back.evap.levels.reserve).toBe(2);
  const raw = JSON.parse(serialize(g)); raw.evap.reserve = 99999;
  expect(deserialize(JSON.stringify(raw), new Heightfield()).evap.reserve).toBe(200); // the tank of step 2 holds 200
  raw.upgrades.shop.furnace.reserve = 0; // no tank owned: whatever the file says, nothing is in it
  expect(deserialize(JSON.stringify(raw), new Heightfield()).evap.reserve).toBe(0);
  delete raw.evap.reserve; delete raw.upgrades.shop.furnace.reserve;
  expect(deserialize(JSON.stringify(raw), new Heightfield()).evap.reserve).toBe(0);
});
test('old saves load with no money and an empty tank', () => {
  const old = JSON.parse(serialize(makeGame()));
  delete old.money; delete old.evap;
  const back = deserialize(JSON.stringify(old), new Heightfield());
  expect(back.money).toBe(0);
  expect(back.evap).toEqual({ tank: 0, reserve: 0, sipFrac: 0, coinFrac: 0, used: false, levels: { size: 0, speed: 0, money: 0, reserve: 0 } });
  expect(back.evapAt).toBeNull();
});

test('pail and pump (sack, placement) round trip; a pump without a wall is not placed', () => {
  const g = makeGame();
  g.pail = { sips: 3 }; g.pump = { sack: 6.5, placed: null };
  const back = deserialize(serialize(g), new Heightfield());
  expect(back.pail).toEqual({ sips: 3 }); expect(back.pump).toEqual({ ...newPump(), sack: 6.5 });
  g.pump = { sack: 2, placed: { x: 1, y: 2, n: 0.5 } }; // no wall in this game
  expect(deserialize(serialize(g), new Heightfield()).pump.placed).toBeNull();
});
test('old saves: pump tank becomes the sack, salty mug loads empty, no pail', () => {
  const old = JSON.parse(serialize(makeGame()));
  old.pump = { tank: 9 }; old.surv.mugSalt = true; old.surv.mugSips = 2; delete old.pail;
  const back = deserialize(JSON.stringify(old), new Heightfield());
  expect(back.pump).toEqual({ ...newPump(), sack: 9 }); expect(back.surv.mugSips).toBe(0); expect(back.pail).toEqual({ sips: 0 });
});

test('both sand pools are saved; older saves without a sack load with an empty one', () => {
  const hf = new Heightfield();
  const str = serialize({ heightfield: hf, player: spawnState(hf), sand: { pile: 1, carried: 4, sack: 13 }, surv: { water: 50, mugSips: 3 } });
  expect(deserialize(str, new Heightfield()).sand).toEqual({ pile: 1, carried: 4, sack: 13 });
  const old = JSON.parse(str); delete old.sand.sack;
  expect(deserialize(JSON.stringify(old), new Heightfield()).sand.sack).toBe(0);
});

test('the hangar lock survives save and load; an old save loads it locked', () => {
  const g = makeGame(); g.hangar = { key: true, unlocked: false };
  const str = serialize(g);
  expect(deserialize(str, new Heightfield()).hangar).toEqual({ key: true, unlocked: false });
  const old = JSON.parse(str); delete old.hangar;
  expect(deserialize(JSON.stringify(old), new Heightfield()).hangar).toEqual({ key: false, unlocked: false });
});

test('machine round trip, and old saves load with an unplaced machine', async () => {
  const { newMachine, parkMachine } = await import('../src/game/machine.js');
  const g = makeGame();
  g.upgrades = { bank: 0, levels: { machine: 1 }, shop: {} };
  const machine = newMachine();
  parkMachine(machine, new (await import('three')).Vector3(0.3, 0.9, 0.1), new (await import('three')).Vector3(1, 0, 0), 100);
  machine.bed = 77; machine.fuel = 12;
  const back = deserialize(serialize({ ...g, machine }), new Heightfield());
  expect(back.machine.placed).toBe(true);
  expect(back.machine.pos.distanceTo(machine.pos)).toBeLessThan(1e-9);
  expect(back.machine.heading.distanceTo(machine.heading)).toBeLessThan(1e-9);
  expect(back.machine.bed).toBe(77); expect(back.machine.fuel).toBe(12);
  const old = JSON.parse(serialize(g)); delete old.machine;
  expect(deserialize(JSON.stringify(old), new Heightfield()).machine.placed).toBe(false);
});
