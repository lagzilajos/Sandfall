import { test, expect } from 'vitest';
import * as THREE from 'three';
import { vacAim, STREAM_TOP } from '../src/game/hose.js';
import { suckSand, newMachine } from '../src/game/machine.js';
import { pileShape } from '../src/game/sand.js';
import { MACHINE, PILE_MAX } from '../src/config.js';

const up = new THREE.Vector3(0, 1, 0), base = new THREE.Vector3(0, 0, 0), out = new THREE.Vector3();
/** Distance to the hit looking from an eye 1.7 m up, `back` m from the axis, at the point (x, y, 0). */
function look(back, x, y, amount) {
  const eye = new THREE.Vector3(back, 1.7, 0), view = new THREE.Vector3(x, y, 0).sub(eye).normalize(), s = pileShape(amount);
  return vacAim(eye, view, base, up, s.r, s.h, out);
}
const inReach = (d) => d >= 0 && d <= MACHINE.vacuumReach;

test('anywhere on the visible pile: its foot, its flank, its top, small and full', () => {
  for (const amount of [1, 20, 100, PILE_MAX]) {
    const { r, h } = pileShape(amount), back = Math.min(r + 0.9, 2.6);
    for (const [x, y] of [[r - 0.15, 0.05], [r / 2, h / 2], [0.05, h - 0.05]]) expect(inReach(look(back, x, y, amount)), `${amount} ${x} ${y}`).toBe(true);
  }
});
test('the falling stream is a target up to the glass; the sky beside it and the far pile are not in reach', () => {
  expect(inReach(look(2, 0, 2.5, 0))).toBe(true); expect(vacAim.stream).toBe(true);
  expect(inReach(look(2, 0, 3.5, 0))).toBe(true);
  expect(STREAM_TOP).toBeGreaterThan(6);
  expect(look(2, 4, 3, 0)).toBe(-1); // looking away
  const far = look(9, 4, 0.1, PILE_MAX); expect(far).toBeGreaterThan(MACHINE.vacuumReach); // too far
});
test('held in the stream the sand goes straight onto the bed, even with the pile empty, and burns fuel', () => {
  const m = newMachine(), sand = { pile: 0 }, ms = { bedMax: 300, suckRate: 15 };
  m.fuel = 10;
  expect(suckSand(m, sand, 1, ms).reason).toBe('empty');
  expect(suckSand(m, sand, 1, ms, 4).ok).toBe(true);
  expect(m.bed).toBeCloseTo(4); expect(sand.pile).toBe(0); expect(m.fuel).toBeLessThan(10);
  expect(suckSand(m, sand, 1, ms, 40).taken).toBeCloseTo(40); // never less than the stream's rate
});
