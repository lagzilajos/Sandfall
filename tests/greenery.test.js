import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { grassAmount, tuftAllowed, underSomething } from '../src/world/grass.js';
import { palmShape } from '../src/world/palmShape.js';
import { PALM_SPOTS, dirFromPole, hutPoint, hangarPoint, gunshopPoint, POND_DIR } from '../src/world/landmarks.js';
import { Heightfield } from '../src/world/heightfield.js';
import { cellTufts, createGrassTufts, TUFTS } from '../src/render/grassTufts.js';
import { flagsFor } from '../src/game/quality.js';
import { GRASS_HEIGHT, PLANET_RADIUS } from '../src/config.js';

const open = dirFromPole(17, 0.2); // bare grass: no building, palm or pond
const ok = { cellHeight: 0.52, ground: 0.52, playerSand: false };

describe('where the grass and its tufts are', () => {
  it('blends at the beach and leaves the atoll and the islet pure sand', () => {
    expect(grassAmount(open, 0.44)).toBe(0);
    expect(grassAmount(open, 0.4)).toBe(0);
    expect(grassAmount(open, 0.5)).toBe(1);
  });
  it('puts tufts on open grass only, never on sand or player-made sand', () => {
    expect(tuftAllowed(open, ok)).toBe(true);
    expect(tuftAllowed(open, { ...ok, cellHeight: GRASS_HEIGHT })).toBe(false);
    expect(tuftAllowed(open, { ...ok, ground: 0.4 })).toBe(false);
    expect(tuftAllowed(open, { ...ok, playerSand: true })).toBe(false);
  });
  it('keeps them out of the buildings, the pond, the hourglass and the palm trunks', () => {
    for (const d of [hutPoint(0, 0), hangarPoint(0, 0), hangarPoint(0, 7), gunshopPoint(0, 0), POND_DIR, dirFromPole(3, 1), dirFromPole(...PALM_SPOTS[0])]) expect(underSomething(d)).toBe(true);
  });
  it('grows the same tufts in the same cell every time, none at sea', () => {
    const hf = new Heightfield(), cell = hf.cellAt(open);
    const a = cellTufts(hf, cell);
    expect(a.length).toBe(TUFTS.perCell);
    expect(cellTufts(hf, cell).map((t) => t.pos.toArray())).toEqual(a.map((t) => t.pos.toArray()));
    expect(cellTufts(hf, hf.cellAt(dirFromPole(60, 0)))).toEqual([]);
  });
  it('fills the ring round the camera on the island, none far out, none on Low', () => {
    const t = createGrassTufts(new THREE.Scene(), new Heightfield());
    t.update(open.clone().multiplyScalar(PLANET_RADIUS + 2), 0);
    expect(t.mesh.count).toBeGreaterThan(1000);
    expect(t.mesh.count).toBeLessThan(TUFTS.max);
    t.update(dirFromPole(300, 0).multiplyScalar(PLANET_RADIUS + 2), 0);
    expect(t.mesh.count).toBe(0);
    expect(flagsFor('high').tufts).toBe(true);
    expect(flagsFor('low').tufts).toBe(false);
  });
});

describe('each palm\'s shape', () => {
  it('is the same every time, differs between palms, with 7–9 fronds', () => {
    const all = PALM_SPOTS.map(palmShape);
    expect(palmShape(PALM_SPOTS[3])).toEqual(all[3]);
    expect(new Set(all.map((s) => s.height)).size).toBe(all.length);
    for (const s of all) { expect(s.fronds.length).toBeGreaterThanOrEqual(7); expect(s.fronds.length).toBeLessThanOrEqual(9); }
    expect(all.some((s) => s.coconuts > 0)).toBe(true);
    expect(all.some((s) => s.coconuts === 0)).toBe(true);
  });
});
