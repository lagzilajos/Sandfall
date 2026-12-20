import { test, expect } from 'vitest';
import { BARRICADE, LAIR } from '../src/config.js';
import { lairPoint, LAIR_DIR, groundDistance } from '../src/world/landmarks.js';
import { newBarricade, action, useSlot, damage, gaps, gapCount, complete, standing, slotAt, segMid, MID_R, SEGMENTS, buildAll, hint, barricadeToSave, barricadeFromSave, sandAvailable } from '../src/game/barricade.js';
import { OBSTACLES, blocked, setObstacleEnabled, barricadeId } from '../src/world/collision.js';
import { Heightfield } from '../src/world/heightfield.js';

const src = (money = 0, carried = 0, bed = null) => ({ wallet: { money }, sand: { sack: 0, carried }, keys: ['sack', 'carried'], machine: bed === null ? null : { bed } });

test('the tiers: sandbags 40 sand / 60 HP, stone 150 coins / 150 HP, metal 500 coins / 400 HP; 8 segments in a ring on the beach', () => {
  expect(BARRICADE.tiers.map((t) => [t.sand, t.coins, t.hp])).toEqual([[40, 0, 60], [0, 150, 150], [0, 500, 400]]);
  expect(SEGMENTS).toBe(8);
  expect(MID_R).toBeGreaterThan(LAIR.vortexR + 3); expect(MID_R).toBeLessThan(LAIR.rimIn + 2);
  const h = new Heightfield();
  for (let i = 0; i < 8; i++) expect(h.groundHeight(segMid(i))).toBeGreaterThan(0); // (on dry beach, out of the sea)
});

test('build with sand (carried first, then the truck bed), upgrade with coins, max at metal', () => {
  const bar = newBarricade();
  expect(action(bar, 0)).toMatchObject({ kind: 'build', sand: 40 });
  expect(useSlot(bar, 0, src(0, 30)).reason).toBe('poor');
  const s1 = src(0, 30, 100);
  expect(sandAvailable(s1)).toBe(130);
  expect(useSlot(bar, 0, s1)).toMatchObject({ ok: true, kind: 'build', tier: 1 });
  expect(s1.sand.carried).toBe(0); expect(s1.machine.bed).toBe(90);
  expect(bar.hp[0]).toBe(60);
  expect(action(bar, 0)).toMatchObject({ kind: 'upgrade', tier: 2, coins: 150 });
  const w = src(640);
  expect(useSlot(bar, 0, w)).toMatchObject({ ok: true, tier: 2 }); expect(w.wallet.money).toBe(490); expect(bar.hp[0]).toBe(150);
  expect(useSlot(bar, 0, w)).toMatchObject({ ok: false, reason: 'poor' });
  w.wallet.money = 500; expect(useSlot(bar, 0, w)).toMatchObject({ ok: true, tier: 3 }); expect(bar.hp[0]).toBe(400); expect(w.wallet.money).toBe(0);
  expect(action(bar, 0).kind).toBe('max'); expect(useSlot(bar, 0, src(9999)).reason).toBe('max');
  expect(hint(bar, 0)).toContain('Metal barricade');
});

test('damage, break, gaps and repair for half the tier price', () => {
  const bar = newBarricade();
  expect(gapCount(bar)).toBe(8); expect(complete(bar)).toBe(false);
  buildAll(bar); expect(complete(bar)).toBe(true); expect(gaps(bar)).toEqual([]);
  expect(damage(bar, 3, 15)).toBe(false); expect(bar.hp[3]).toBe(45);
  expect(action(bar, 3)).toMatchObject({ kind: 'repair', sand: 20 });
  const s = src(0, 25); expect(useSlot(bar, 3, s).ok).toBe(true); expect(s.sand.carried).toBe(5); expect(bar.hp[3]).toBe(60);
  expect(damage(bar, 3, 100)).toBe(true); expect(standing(bar, 3)).toBe(false); expect(gaps(bar)).toEqual([3]);
  expect(damage(bar, 3, 5)).toBe(false); // (already broken)
  bar.tier[5] = 2; bar.hp[5] = 10; expect(action(bar, 5)).toMatchObject({ kind: 'repair', coins: 75 });
  bar.tier[6] = 3; bar.hp[6] = 1; expect(action(bar, 6)).toMatchObject({ kind: 'repair', coins: 250 });
});

test('slotAt finds the slot within 3 m of its wall line, none in the middle of the pit or far out', () => {
  for (let i = 0; i < 8; i++) { expect(slotAt(segMid(i, MID_R + 2))).toBe(i); expect(slotAt(segMid(i, MID_R - 1))).toBe(i); }
  expect(slotAt(LAIR_DIR)).toBe(-1); expect(slotAt(segMid(2, MID_R + 6))).toBe(-1);
});

test('standing segments are solid; broken or missing ones are not', () => {
  const ids = OBSTACLES.filter((o) => typeof o.id === 'string' && o.id.startsWith('barricade'));
  expect(ids.length).toBe(8);
  const p = segMid(1);
  expect(blocked(p, 0)).toBe(false);
  setObstacleEnabled(barricadeId(1), true); expect(blocked(p, 0)).toBe(true);
  setObstacleEnabled(barricadeId(1), false); expect(blocked(p, 0)).toBe(false);
});

test('save round trip, old and bad saves', () => {
  const bar = newBarricade(); bar.tier[0] = 2; bar.hp[0] = 99.5; bar.tier[7] = 1; bar.hp[7] = 0;
  expect(barricadeFromSave(JSON.parse(JSON.stringify(barricadeToSave(bar))))).toEqual(bar);
  expect(barricadeFromSave(undefined)).toEqual(newBarricade());
  const bad = barricadeFromSave({ tier: [9, 1, 'x', 3], hp: [1, 999, 4, NaN] });
  expect(bad.tier.slice(0, 4)).toEqual([0, 1, 0, 3]); expect(bad.hp.slice(0, 4)).toEqual([0, 60, 0, 400]);
});
