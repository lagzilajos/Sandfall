import { test, expect } from 'vitest';
import { HAND_SEA, PLANET_RADIUS } from '../src/config.js';
import { newHandSea, aimedAtOpenSea, scoopHandBlock, scoopHandSea, spillHandSea } from '../src/game/handwater.js';
import { newCauldron, pourIn, seaAvailable, pourBlock } from '../src/game/cauldron.js';

const wall = (water) => ({ water, cap: 40 });
const eye = { x: 0, y: PLANET_RADIUS + 1.7, z: 0 };

test('HAND_SEA is one sip', () => { expect(HAND_SEA).toBe(1); });

test('open sea: looking down at water that is deeper than 0 within reach', () => {
  const down = { x: 0, y: -0.8, z: 0.6 }; // 53 degrees down: hits sea level 2.3 m ahead
  expect(aimedAtOpenSea(eye, down, () => -0.5)).toBe(true);
  expect(aimedAtOpenSea(eye, down, () => 0.4)).toBe(false); // that spot is dry land
  expect(aimedAtOpenSea(eye, { x: 0, y: -0.2, z: 0.98 }, () => -0.5)).toBe(false); // too far away (hits beyond reach)
  expect(aimedAtOpenSea(eye, { x: 0, y: 0.3, z: 0.95 }, () => -0.5)).toBe(false); // looking up
});

test('scoop block reasons', () => {
  const h = newHandSea();
  expect(scoopHandBlock(h, { source: null })).toBe('noWater');
  expect(scoopHandBlock(h, { source: 'sea', swimming: true })).toBe('swimming');
  expect(scoopHandBlock(h, { source: 'sea', sand: 0.5 })).toBe(null); // carried sand rides in the bag: the hands are free
  expect(scoopHandBlock(h, { source: 'wall', wall: wall(0) })).toBe('noWater');
  expect(scoopHandBlock(h, { source: 'sea' })).toBe(null);
});
test('scooping the open sea fills the hands, then they are full', () => {
  const h = newHandSea();
  expect(scoopHandSea(h, { source: 'sea' })).toMatchObject({ ok: true, taken: HAND_SEA });
  expect(h.sips).toBe(HAND_SEA);
  expect(scoopHandSea(h, { source: 'sea' })).toMatchObject({ ok: false, reason: 'full' });
});
test('scooping inside the wall takes the water out of the enclosure', () => {
  const h = newHandSea(), w = wall(10);
  expect(scoopHandSea(h, { source: 'wall', wall: w }).ok).toBe(true);
  expect(w.water).toBeCloseTo(9); expect(h.sips).toBe(HAND_SEA);
});
test('scooping water leaves the carried sand alone', () => {
  const h = newHandSea(), ctx = { source: 'sea', sand: 2 };
  expect(scoopHandSea(h, ctx)).toMatchObject({ ok: true, taken: HAND_SEA });
  expect(ctx.sand).toBe(2);
});
test('spill empties the hands', () => {
  const h = { sips: 1 }; expect(spillHandSea(h)).toBe(1); expect(h.sips).toBe(0); expect(spillHandSea(h)).toBe(0);
});

const src = (o = {}) => ({ sand: { sack: 50 }, sandKey: 'sack', surv: { mugSips: 5 }, pail: { sips: 4 }, pump: { sack: 12 }, handSea: { sips: 1 }, seaFrom: 'hands', ...o });
test('pourIn from the cupped hands: one sip goes in, the pail and the pump sack stay', () => {
  const c = newCauldron(), s = src();
  expect(seaAvailable(s)).toBe(1);
  const r = pourIn(c, s);
  expect(r.ok).toBe(true); expect(r.added.sea).toBe(1); expect(c.sea).toBe(1);
  expect(s.handSea.sips).toBe(0); expect(s.pail.sips).toBe(4); expect(s.pump.sack).toBe(12);
});
test('five scoops of hand water complete the sea part of a batch', () => {
  const c = newCauldron(), s = src({ sand: { sack: 50 }, surv: { mugSips: 0 } });
  for (let i = 0; i < 5; i++) { s.handSea.sips = 1; pourIn(c, s); }
  expect(c.sea).toBe(5); expect(c.sand).toBe(5);
});
test('empty hands, nothing to pour of the sea part', () => {
  const c = newCauldron(), s = src({ sand: { sack: 0 }, surv: { mugSips: 0 }, handSea: { sips: 0 } });
  expect(pourBlock(c, { sand: 0, drink: 0, sea: seaAvailable(s) })).toBe('empty');
  expect(pourIn(c, s)).toMatchObject({ ok: false, reason: 'empty' });
});
