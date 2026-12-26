import { test, expect } from 'vitest';
import { Heightfield, CELL_SIZE } from '../src/world/heightfield.js';
import { newPlanet, landArea, trackLand, recount, updatePlanet, ringLocked, planetProgress, planetToSave, planetFromSave } from '../src/game/planet.js';
import { serialize, deserialize } from '../src/game/save.js';
import { spawnState } from '../src/player/controller.js';
import { newSurvival } from '../src/game/survival.js';
import { dirFromPole } from '../src/world/landmarks.js';
import { PLANET, RING_ANGLES, BEACH_HEIGHT } from '../src/config.js';

function world() { const hf = new Heightfield(), planet = newPlanet(); trackLand(planet, hf); return { hf, planet }; }
const fullCount = (hf) => { let n = 0; for (const i of hf.changedCells()) if (hf.isPlayerSand(i)) n++; return n; };
const dirAt = (angle) => dirFromPole(angle * 1000, 0.3);

test('landArea counts only player sand, in m²', () => {
  const { hf, planet } = world();
  expect(landArea(planet)).toBe(0);
  hf.addSand(dirFromPole(120, 1), 30, 3);
  expect(planet.cells).toBe(fullCount(hf));
  expect(planet.cells).toBeGreaterThan(0);
  expect(landArea(planet)).toBeCloseTo(planet.cells * CELL_SIZE * CELL_SIZE);
  // sand that has not reached sea level yet is not land
  const hf2 = new Heightfield(), p2 = newPlanet(); trackLand(p2, hf2);
  hf2.addSand(dirFromPole(120, 1), 0.01, 3);
  expect(p2.cells).toBe(0);
});

test('the incremental count equals a full recount after a mix of changes', () => {
  const { hf, planet } = world();
  const a = dirFromPole(150, 0.2), b = dirFromPole(200, 2);
  hf.addSand(a, 60, 4);
  hf.addSandCells([...hf.changed].slice(0, 10), 5);
  const cells = [...require_cells(hf, b, 3)];
  hf.addSandCells(cells, 8);
  hf.setHeight(cells[0], -2); // scooped back down to sea
  hf.setHeight(cells[1], BEACH_HEIGHT, true); hf.emit([cells[1]]);
  hf.setHeight(cells[2], 0.1);
  hf.setHeight(cells[2], 0.1); // same value twice: no double count
  hf.addSand(a, 30, 6);
  expect(planet.cells).toBe(fullCount(hf));
  expect(planet.cells).toBeGreaterThan(5);
  const before = planet.cells;
  recount(planet, hf);
  expect(planet.cells).toBe(before);
});
function require_cells(hf, dir, r) { const out = new Set(); for (let k = 0; k < 6; k++) out.add(hf.cellAt(dirFromPole(200 + k * 1.1, 2))); for (let k = 0; k < 6; k++) out.add(hf.cellAt(dirFromPole(200, 2 + k * 0.01 * 1))); return out; }

test('goals open the rings in order and the rings never close', () => {
  const planet = newPlanet();
  expect(planet.open).toBe(1);
  const cellsFor = (m2) => Math.ceil(m2 / (CELL_SIZE * CELL_SIZE));
  planet.cells = cellsFor(PLANET.goals[0]) - 1;
  expect(updatePlanet(planet)).toBe(false); expect(planet.open).toBe(1);
  planet.cells = cellsFor(PLANET.goals[0]);
  expect(updatePlanet(planet)).toBe(true); expect(planet.open).toBe(2);
  expect(updatePlanet(planet)).toBe(false);
  planet.cells = cellsFor(PLANET.goals[2]);
  expect(updatePlanet(planet)).toBe(true); expect(planet.open).toBe(4);
  expect(planetProgress(planet)).toMatchObject({ name: 'The Trench', goal: PLANET.goals[3] });
  planet.cells = cellsFor(PLANET.goals[PLANET.goals.length - 1]);
  expect(updatePlanet(planet)).toBe(true); expect(planet.open).toBe(PLANET.names.length);
  planet.cells = 0; // the land washes away
  expect(updatePlanet(planet)).toBe(false); expect(planet.open).toBe(PLANET.names.length);
  expect(planetProgress(planet).name).toBeNull();
  const q = newPlanet();
  expect(planetProgress(q)).toMatchObject({ name: 'Deep water', goal: PLANET.goals[0] });
});

test('save round trip keeps the open rings; an old save has none and is worked out from the land', () => {
  const hf = new Heightfield(), planet = newPlanet(); planet.open = 3;
  const game = { heightfield: hf, player: spawnState(hf), sand: { pile: 1, carried: 0, sack: 0 }, surv: newSurvival(), planet };
  const back = deserialize(serialize(game), new Heightfield());
  expect(back.planet).toEqual({ open: 3 });
  expect(planetFromSave(planetToSave(planet))).toEqual({ open: 3 });
  const old = JSON.parse(serialize(game)); delete old.planet;
  expect(deserialize(JSON.stringify(old), new Heightfield()).planet).toEqual({ open: 1 });
  expect(planetFromSave({ open: 99 }).open).toBe(PLANET.names.length);
  expect(planetFromSave(null).open).toBe(1);
  // migration: loading land that already earned a ring opens it
  const hf2 = new Heightfield(), p2 = newPlanet(); trackLand(p2, hf2);
  for (let k = 0; k < 40 && p2.cells * CELL_SIZE * CELL_SIZE < PLANET.goals[0]; k++) hf2.addSand(dirFromPole(100 + k * 8, 1), 300, 8);
  expect(landArea(p2)).toBeGreaterThanOrEqual(PLANET.goals[0]);
  const p3 = newPlanet(); recount(p3, hf2); updatePlanet(p3);
  expect(p3.open).toBeGreaterThanOrEqual(2);
});

test('ringLocked: a direction in each ring with 1 / 2 / 4 rings open', () => {
  expect(RING_ANGLES.length).toBe(PLANET.goals.length); // one edge between each pair of rings
  const dirs = [0.1, 0.2, 0.4, 0.6].map(dirAt);
  const p = newPlanet();
  for (const [open, locked] of [[1, [false, true, true, true]], [2, [false, false, true, true]], [4, [false, false, false, false]]]) {
    p.open = open;
    expect(dirs.map((d) => ringLocked(p, d))).toEqual(locked);
  }
});
