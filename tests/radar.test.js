import { test, expect } from 'vitest';
import { radarBlips, blipColor, blipTier, radarRangeFor } from '../src/game/radar.js';
import { statsFor, newUpgrades, sanitizeUpgrades, buy, branchLocked, BRANCHES, STATIONS } from '../src/game/upgrades.js';
import { SHOP_ITEMS } from '../src/game/shop.js';
import { RADAR, PLANET_RADIUS as R } from '../src/config.js';

// the player stands at the north pole (0, 1, 0) facing +z (forward); right = forward x up = -x
const pos = { x: 0, y: R, z: 0 }, fwd = { x: 0, y: 0, z: 1 };
// a find `m` metres away on the ground at compass angle `a` (0 = ahead, + = right)
const at = (id, kind, m, a) => { const t = m / R; return { id, kind, dir: [-Math.sin(t) * Math.sin(a), Math.cos(t), Math.sin(t) * Math.cos(a)] }; };

test('only finds within range, with their value and distance', () => {
  const list = [at('a', 'shell', 10, 0), at('b', 'idol', 14, 1), at('c', 'chest', 16, 0)];
  const out = []; const n = radarBlips([list], new Set(), pos, fwd, 15, out);
  expect(n).toBe(2);
  expect(out.slice(0, n).map((b) => b.value)).toEqual([250, 5]); // most valuable first
  expect(out[1].dist).toBeCloseTo(10, 1); expect(out[0].dist).toBeCloseTo(14, 1);
});

test('collected finds are left out', () => {
  const list = [at('a', 'shell', 5, 0), at('b', 'anchor', 8, 0)];
  const out = []; expect(radarBlips([list], new Set(['a']), pos, fwd, 15, out)).toBe(1);
  expect(out[0].value).toBe(60);
});

test('the angle is relative to the way you face (0 ahead, + right, - left, PI behind)', () => {
  const one = (a, fw = fwd) => { const out = []; expect(radarBlips([[at('x', 'shell', 10, a)]], new Set(), pos, fw, 15, out)).toBe(1); return out[0].angle; };
  expect(one(0)).toBeCloseTo(0, 3); expect(one(Math.PI / 2)).toBeCloseTo(Math.PI / 2, 3); expect(one(-Math.PI / 2)).toBeCloseTo(-Math.PI / 2, 3); expect(Math.abs(one(Math.PI))).toBeCloseTo(Math.PI, 3);
  const list = [at('right', 'shell', 10, Math.PI / 2)];
  // turning to face the right: the find that was on the right is now ahead
  const turned = { x: -1, y: 0, z: 0 }, out2 = []; radarBlips([list], new Set(), pos, turned, 15, out2);
  expect(out2.some((b) => Math.abs(b.angle) < 1e-3)).toBe(true);
  });

test('the most valuable first, the nearer one first on equal value, capped at max, the array and its blips reused', () => {
  const list = []; for (let i = 0; i < 20; i++) list.push(at('f' + i, 'shell', 19 - i, i * 0.3)); // equal value: the nearest is the last
  list.push(at('g', 'chest', 14, 0), at('h', 'idol', 9, 0), at('i', 'chest', 3, 1));
  const out = []; let n = radarBlips([list], new Set(), pos, fwd, 30, out, 5);
  expect(n).toBe(5);
  expect(out.slice(0, 5).map((b) => [b.value, Math.round(b.dist)])).toEqual([[250, 9], [120, 3], [120, 14], [5, 0], [5, 1]]);
  const first = out[0], len = out.length;
  n = radarBlips([list], new Set(), pos, fwd, 30, out, 5);
  expect(out.length).toBe(len); expect(new Set(out.slice(0, 5)).size).toBe(5);
  expect(out.slice(0, 5).some((b) => b === first)).toBe(true);
  expect(RADAR.blips).toBe(25);
});

test('the top-value find in range is reported (and is the first blip)', () => {
  const list = [at('a', 'shell', 1, 0), at('b', 'shell', 2, 0), at('c', 'crown', 14, 1)];
  const out = []; const n = radarBlips([list], new Set(), pos, fwd, 15, out, 2);
  expect(n).toBe(2); expect(out.hasTop).toBe(true); expect(out.top.value).toBe(600); expect(out.top.dist).toBeCloseTo(14, 1);
  expect(out[0].value).toBe(600); expect(out[1].dist).toBeCloseTo(1, 1);
  expect(radarBlips([[]], new Set(), pos, fwd, 15, out)).toBe(0); expect(out.hasTop).toBe(false);
});

test('two lists are merged', () => {
  const out = []; expect(radarBlips([[at('a', 'shell', 3, 0)], [at('b', 'coins', 4, 0)]], new Set(), pos, fwd, 15, out)).toBe(2);
});

test('dot colours climb with the value', () => {
  expect([5, 20, 60, 250, 600].map(blipTier)).toEqual([0, 1, 2, 3, 4]);
  expect(blipColor(5)).toBe(RADAR.colors[0].color); expect(blipColor(600)).toBe(RADAR.colors[4].color);
});

test('the hangar ladder: 800 -> 1500 -> 4000 -> 10000 coins, ranges 15 / 30 / 60 / 120 m, locked without the machine key', () => {
  const b = BRANCHES.find((x) => x.id === 'mradar');
  expect(b.station).toBe('hangar'); expect(STATIONS.hangar.columns).toContain('mradar'); expect(b.noStats).toBe(true);
  expect(b.costs).toEqual([800, 1500, 4000, 10000]); expect(RADAR.ranges).toEqual([15, 30, 60, 120]);
  expect(b.levels.map((l) => l.name)).toEqual(['No radar', 'Radar 15 m', 'Radar 30 m', 'Radar 60 m', 'Radar 120 m']);
  expect(SHOP_ITEMS.some((i) => i.group === 'radar')).toBe(false); // not in the shop any more
  const up = newUpgrades(), w = { money: 100000 };
  expect(branchLocked(up, 'mradar')).toBe(true);
  expect(buy(up, 'mradar', 'hangar', w)).toEqual({ ok: false, reason: 'locked' });
  expect(buy(up, 'machine', 'hangar', w).ok).toBe(true); const after = w.money;
  expect(statsFor(up).radarRange).toBe(0);
  expect(buy(up, 'mradar', 'hangar', { money: 799 })).toEqual({ ok: false, reason: 'poor' });
  for (let i = 0; i < 4; i++) { expect(buy(up, 'mradar', 'hangar', w).ok).toBe(true); expect(statsFor(up).radarRange).toBe(RADAR.ranges[i]); }
  expect(w.money).toBe(after - 800 - 1500 - 4000 - 10000);
  expect(buy(up, 'mradar', 'hangar', w)).toEqual({ ok: false, reason: 'max' });
  expect(radarRangeFor(0)).toBe(0); expect(radarRangeFor(2)).toBe(30);
});

test('sanitize: the radar needs the machine key and clamps to 0..4', () => {
  expect(sanitizeUpgrades({ levels: { mradar: 3 } }).levels.mradar).toBe(0);
  expect(sanitizeUpgrades({ levels: { machine: 1, mradar: 3 } }).levels.mradar).toBe(3);
  expect(sanitizeUpgrades({ levels: { machine: 1, mradar: 99 } }).levels.mradar).toBe(4);
  expect(sanitizeUpgrades({ levels: { machine: 1, mradar: -1 } }).levels.mradar).toBe(0);
  const up = newUpgrades(); up.levels.machine = 1; up.levels.mradar = 2; expect(statsFor(up).radarRange).toBe(30);
  up.levels.machine = 0; expect(statsFor(up).radarRange).toBe(0); // the machine key off: no radar
});

test('old saves that bought the radar in the shop: the step is kept and joins the hangar radar once the machine key is owned', () => {
  // with the key: carried over at load (the higher of the two), the old field emptied
  const a = sanitizeUpgrades({ levels: { machine: 1 }, shop: { radar: 3 } });
  expect(a.levels.mradar).toBe(3); expect(a.shop.radar).toBe(0); expect(statsFor(a).radarRange).toBe(60);
  expect(sanitizeUpgrades({ levels: { machine: 1, mradar: 4 }, shop: { radar: 2 } }).levels.mradar).toBe(4);
  expect(sanitizeUpgrades({ levels: { machine: 1, mradar: 1 }, shop: { radar: 2 } }).levels.mradar).toBe(2);
  // without the key: stays stored (no radar yet), survives a second load, and arrives when the key is bought
  const b = sanitizeUpgrades({ levels: {}, shop: { radar: 2 } });
  expect(b.shop.radar).toBe(2); expect(b.levels.mradar).toBe(0); expect(statsFor(b).radarRange).toBe(0);
  const again = sanitizeUpgrades(JSON.parse(JSON.stringify(b))); expect(again.shop.radar).toBe(2);
  const w = { money: 20000 }; expect(buy(b, 'machine', 'hangar', w).ok).toBe(true);
  expect(b.levels.mradar).toBe(2); expect(b.shop.radar).toBe(0); expect(statsFor(b).radarRange).toBe(30);
  expect(buy(b, 'mradar', 'hangar', w).ok).toBe(true); expect(b.levels.mradar).toBe(3); // the next step is the hangar's
  expect(sanitizeUpgrades({ levels: {}, shop: { radar: 99 } }).shop.radar).toBe(4);
  expect(sanitizeUpgrades({ levels: {}, shop: { radar: 'x' } }).shop.radar).toBe(0);
});
