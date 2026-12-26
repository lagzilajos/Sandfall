import { test, expect } from 'vitest';
import { Heightfield, CELL_SIZE } from '../src/world/heightfield.js';
import { cellToDir, dirToCell } from '../src/world/cubeSphere.js';
import { newPlanet, trackLand, updatePlanet, landArea } from '../src/game/planet.js';
import { planFill, fillable, cellCost, neighbours, spendOrder, showOrder, showPhase, SHOW_TIME } from '../src/game/autofill.js';
import { makeWall, inside, onBand } from '../src/game/wall.js';
import { SPOTS } from '../src/game/stations.js';
import { dirFromPole, groundDistance } from '../src/world/landmarks.js';
import { ringOf, angleFromPole } from '../src/world/seabed.js';
import { PLANET, BEACH_HEIGHT, WATER_STATIONS } from '../src/config.js';

function world() { const hf = new Heightfield(), planet = newPlanet(); trackLand(planet, hf); return { hf, planet }; }
const build = (hf, cells) => { for (const c of cells) hf.setHeight(c, BEACH_HEIGHT, true); hf.emit(cells); };

test('the cost is the sand the depth takes, not the area', () => {
  const { hf, planet } = world();
  const plan = planFill(hf, planet);
  expect(plan.ok).toBe(true);
  plan.cells.forEach((c, k) => { expect(plan.costs[k]).toBeCloseTo(BEACH_HEIGHT - hf.height(c), 6); });
  expect(plan.total).toBeCloseTo(plan.costs.reduce((a, b) => a + b, 0), 6);
  expect(plan.total).toBeGreaterThan(plan.cells.length * BEACH_HEIGHT); // (more than a film of sand: the sea floor is under it)
  const c = plan.cells[0];
  hf.setHeight(c, -0.1); expect(cellCost(hf, c)).toBeCloseTo(BEACH_HEIGHT + 0.1, 6);
  hf.setHeight(c, -1); expect(cellCost(hf, c)).toBeCloseTo(BEACH_HEIGHT + 1, 6);
});

test('every cell touches land or a cell built before it', () => {
  const { hf, planet } = world();
  const plan = planFill(hf, planet), built = new Set();
  expect(new Set(plan.cells).size).toBe(plan.cells.length);
  for (const c of plan.cells) {
    expect(neighbours(c).some((n) => built.has(n) || hf.height(n) >= 0)).toBe(true);
    built.add(c);
  }
});

test('neighbours cross a cube face seam both ways', () => {
  const c = dirToCell({ x: 1, y: 0.999999, z: 0.1 });
  for (const n of neighbours(c)) { expect(n).not.toBe(c); expect(neighbours(n)).toContain(c); }
});

test('the goal is met, just over, and the ring opens', () => {
  const { hf, planet } = world();
  const plan = planFill(hf, planet);
  build(hf, plan.cells);
  const cell = CELL_SIZE * CELL_SIZE;
  expect(landArea(planet)).toBeGreaterThanOrEqual(PLANET.goals[0]);
  expect(landArea(planet)).toBeLessThan(PLANET.goals[0] + 3 * cell);
  expect(updatePlanet(planet)).toBe(true);
  expect(planet.open).toBe(2);
});

test('the placed wall and the water station spots are left alone', () => {
  const { hf, planet } = world();
  const free = planFill(hf, planet);
  const wall = makeWall(cellToDir(free.cells[0], { x: 0, y: 0, z: 0 }), 0, { radius: 5, kind: 'metal' });
  hf.setWall(wall);
  const walled = (c) => { const d = cellToDir(c, { x: 0, y: 0, z: 0 }); return inside(wall, d.x, d.y, d.z) || onBand(wall, d.x, d.y, d.z); };
  expect(free.cells.some(walled)).toBe(true);
  const plan = planFill(hf, planet);
  expect(plan.ok).toBe(true);
  expect(plan.cells.some(walled)).toBe(false);
  hf.setWall(null);
  planet.open = PLANET.goals.length; // the biggest goal: the fill reaches far out
  const big = planFill(hf, planet);
  for (const s of SPOTS) for (const c of big.cells) expect(groundDistance(cellToDir(c, { x: 0, y: 0, z: 0 }), s.dir)).toBeGreaterThan(WATER_STATIONS.radius);
  expect(fillable(hf, dirToCell(SPOTS[0].dir), 4)).toBe(false);
});

test('a closed ring and all rings open', () => {
  const { hf, planet } = world();
  expect(fillable(hf, dirToCell(dirFromPole(800, 1)), 1)).toBe(false); // ring 1, not open yet
  planet.open = PLANET.goals.length + 1;
  expect(planFill(hf, planet)).toBe(null);
});

test('no room: nothing buildable round the island', () => {
  const { hf, planet } = world();
  hf.setWall(makeWall({ x: 0, y: 1, z: 0 }, 0, { radius: 400, kind: 'metal' })); // a wall round everything ring 0 could use
  const plan = planFill(hf, planet);
  expect(plan.ok).toBe(false);
  expect(plan.reason).toBe('room');
});

test('ring by ring: only the next goal is planned, and each plan fits its open rings, however deep', () => {
  const { hf, planet } = world();
  for (let k = 0; k < 3; k++) {
    const plan = planFill(hf, planet);
    expect(plan.ok).toBe(true);
    for (const c of plan.cells) expect(ringOf(angleFromPole(cellToDir(c, { x: 0, y: 0, z: 0 })))).toBeLessThan(planet.open);
    build(hf, plan.cells);
    expect(updatePlanet(planet)).toBe(true);
    expect(planet.open).toBe(k + 2); // one ring at a time
  }
});

test('sand is taken from the bed, then the pile, then the bank', () => {
  expect(spendOrder(10, { bed: 30, pile: 30, bank: 30 })).toEqual({ bed: 10, pile: 0, bank: 0 });
  expect(spendOrder(50, { bed: 30, pile: 30, bank: 30 })).toEqual({ bed: 30, pile: 20, bank: 0 });
  expect(spendOrder(75, { bed: 30, pile: 30, bank: 30 })).toEqual({ bed: 30, pile: 30, bank: 15 });
  expect(spendOrder(91, { bed: 30, pile: 30, bank: 30 })).toBe(null);
});

test('the show builds every cell once and lasts 8 to 12 s', () => {
  const cells = planFill(world().hf, newPlanet()).cells, order = showOrder(cells);
  expect([...order].sort((a, b) => a - b)).toEqual([...cells].sort((a, b) => a - b));
  expect(SHOW_TIME).toBeGreaterThanOrEqual(8); expect(SHOW_TIME).toBeLessThanOrEqual(12);
  expect(showPhase(0)).toEqual({ zoom: 0, sweep: 0, done: false });
  expect(showPhase(5).zoom).toBe(1);
  expect(showPhase(SHOW_TIME)).toEqual({ zoom: 0, sweep: 1, done: true });
});
