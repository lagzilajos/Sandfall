import { test, expect } from 'vitest';
import { cauldronStats } from '../src/game/cauldron.js';
import { gunStats } from '../src/game/gun.js';
import { BRANCHES, STATIONS, SHOP_TOOLS, newUpgrades, stationLevels, levelStation, maxLevel, statsFor, nextCost, buy, deposit, sanitizeUpgrades, levelCurrency, hasSack, poolKey, barrowLocked, branchLocked, machineStats, pileMax } from '../src/game/upgrades.js';
import { PILE_MAX, PILE_RATE, CARRY_MAX, THROW_AMOUNT, THROW_RADIUS, WADE_DIST, MUG_SIPS, WALL_RADIUS, WALL_WATER } from '../src/config.js';

test('starting stats are the slow-start config values', () => {
  expect(statsFor(newUpgrades())).toEqual({ pileRate: PILE_RATE, carryMax: CARRY_MAX, carryLook: 'one', mugLook: 'mug', bootsLook: 'bare', glove: false, tool: null, handAmount: THROW_AMOUNT, handRadius: THROW_RADIUS,
    toolAmount: 0, toolRadius: 0, toolCarry: 0, wadeDist: WADE_DIST, speedMult: 1, swimMult: 1, mugSips: MUG_SIPS, wall: null, wallRadius: 0, wallWater: 0, wallMaxDepth: 0, thirstMult: 1, suitLook: 'shirt', hutKey: false, pump: false, pumpStep: 0, cauldronOn: false, netLevel: 0, radarRange: 0, bagMax: 1, furnace: { size: 0, reserve: 0, speed: 0, money: 0 }, cauldronLevels: { size: 0, recipe: 0, can: 0, stir: 0 }, cauldron: cauldronStats(), gun: gunStats(), machine: machineStats(newUpgrades()), pileMax: PILE_MAX });
});
test('every branch gets better each level and costs go up', () => {
  for (const b of BRANCHES) {
    expect(b.costs.length).toBe(b.levels.length - 1);
    for (let i = 1; i < b.costs.length; i++) expect(b.costs[i]).toBeGreaterThan(b.costs[i - 1]);
    for (let i = 1; i <= maxLevel(b); i++) expect(b.value(b.levels[i])).toBeGreaterThan(b.value(b.levels[i - 1])); // (the `soon` cards after the last working step have no numbers yet)
  }
});
test('the first upgrade of every branch is cheap (a few minutes of sand)', () => {
  for (const b of BRANCHES.filter((x) => x.id !== 'wall' && x.id !== 'key' && x.id !== 'suit' && x.id !== 'barrow' && !x.station?.startsWith('hangar') && x.station !== 'cranebench')) expect(b.costs[0]).toBeLessThanOrEqual(6); // the wall (20), the hut key (60), the suit (40) and the wheelbarrow (1500 coins) are bigger first purchases
});
test('deposit moves the sand in your hand into the bank', () => {
  const up = newUpgrades(), sand = { pile: 0, carried: 2 };
  expect(deposit(up, sand)).toBe(2);
  expect(up.bank).toBe(2); expect(sand.carried).toBe(0);
});
test('buy: needs enough banked sand, pays, raises the level and the stat', () => {
  const up = newUpgrades();
  up.bank = 3;
  expect(buy(up, 'crack')).toEqual({ ok: false, reason: 'poor' });
  expect(up.levels.crack).toBe(0); expect(up.bank).toBe(3);
  up.bank = 5;
  expect(buy(up, 'crack')).toEqual({ ok: true });
  expect(up.levels.crack).toBe(1); expect(up.bank).toBe(1);
  expect(statsFor(up).pileRate).toBeGreaterThan(PILE_RATE);
});
test('buy stops at the last level', () => {
  const up = newUpgrades(); up.bank = 1e6;
  const b = BRANCHES.find((x) => x.id === 'boots');
  for (let i = 0; i < b.costs.length; i++) expect(buy(up, 'boots').ok).toBe(true);
  expect(nextCost(up, 'boots')).toBe(null);
  expect(buy(up, 'boots')).toEqual({ ok: false, reason: 'max' });
});
test('sanitizeUpgrades repairs bad data', () => {
  expect(sanitizeUpgrades(undefined)).toEqual(newUpgrades());
  const up = sanitizeUpgrades({ bank: -5, levels: { crack: 99, boots: 2, nope: 3, mug: 'x' } });
  expect(up.bank).toBe(0);
  expect(up.levels.crack).toBe(BRANCHES[0].levels.length - 1);
  expect(up.levels.boots).toBe(2); expect(up.levels.mug).toBe(0); expect(up.levels.nope).toBeUndefined();
});

// --- the game uses the upgraded numbers ---
import * as THREE from 'three';
import { tickPile, scoop, throwSand } from '../src/game/sand.js';
import { usePond, newSurvival } from '../src/game/survival.js';
import { POND_DIR } from '../src/world/landmarks.js';
import { Heightfield } from '../src/world/heightfield.js';

test('pile, carry, throw and mug follow the upgrade stats', () => {
  const s = tickPile({ pile: 0, carried: 0 }, 10, 1);
  expect(s.pile).toBeCloseTo(10);
  scoop(s, new THREE.Vector3(0, 1, 0), 7);
  expect(s.carried).toBe(7);
  const hf = { addSand: (dir, amt, r) => { hf.r = r; return amt; } };
  const r = throwSand(s, new THREE.Vector3(0, 1, 0), hf, 3, 1.7);
  expect(r.used).toBe(3); expect(hf.r).toBe(1.7); expect(s.carried).toBe(4);
  const w = newSurvival(); w.mugSips = 0;
  usePond(w, POND_DIR, 6);
  expect(w.mugSips).toBe(6);
});
test('boots: a wider wade distance lets you stand further out', () => {
  const hf = new Heightfield();
  // walk out from the island along a meridian until the ground is ~0.3 m under water
  let m = 20, p;
  for (; m < 200; m += 0.05) { p = dirFromPoleT(m); if (hf.groundHeight(p) < -0.3) break; }
  // find a spot 1.5 m past the last dry point
  let dry = m; while (hf.groundHeight(dirFromPoleT(dry)) < 0) dry -= 0.02;
  const spot = dirFromPoleT(dry + 1.5);
  if (hf.groundHeight(spot) < -0.6) return; // coast too steep here to test wading depth
  hf.wadeDist = 0.6; expect(hf.walkable(spot)).toBe(false);
  hf.wadeDist = 2; expect(hf.walkable(spot)).toBe(true);
});
import { dirFromPole } from '../src/world/landmarks.js';
const dirFromPoleT = (m) => dirFromPole(m, 0);

test('sand tools (carry merged in): workbench ladder goes up to the toy shovel; shovel, sack and bucket are for the shop', () => {
  const b = BRANCHES.find((x) => x.id === 'tool');
  expect(b.levels.map((l) => l.name)).toEqual(['One hand', 'Both hands', 'Work gloves', 'Spoon', 'Toy shovel']);
  expect(SHOP_TOOLS.map((l) => l.name)).toEqual(['Shovel', 'Sand sack', 'Bucket', 'Big sack']);
  expect(BRANCHES.find((x) => x.id === 'carry')).toBeUndefined();
  const up = newUpgrades(); up.bank = 1e6;
  expect(statsFor(up).tool).toBe(null);
  buy(up, 'tool'); expect(statsFor(up).carryLook).toBe('both'); expect(statsFor(up).handAmount).toBe(2);
  buy(up, 'tool'); expect(statsFor(up).glove).toBe(true);
  buy(up, 'tool'); expect(statsFor(up).tool).toBe('spoon'); expect(statsFor(up).toolAmount).toBeGreaterThan(statsFor(up).handAmount);
  buy(up, 'tool'); expect(statsFor(up).tool).toBe('toyShovel');
  expect(buy(up, 'tool')).toEqual({ ok: false, reason: 'max' });
});
test('old saves: throw ladder → tool level; separate Carry → tool moved to its new step and carry refunded', () => {
  expect(sanitizeUpgrades({ bank: 1, levels: { throw: 2 } }).levels.tool).toBe(2);
  const up = sanitizeUpgrades({ bank: 5, levels: { crack: 1, carry: 2, tool: 3, boots: 0, mug: 0 } }); // old toy shovel, pockets
  expect(up.levels.tool).toBe(4); // toy shovel
  expect(up.bank).toBe(5 + 3 + 10); // carry refunded
  // a shovel/sack/bucket bought on the workbench moves to the shop: back to the toy shovel, its sand refunded
  const s2 = sanitizeUpgrades({ bank: 0, levels: { tool: 6 } });
  expect(s2.levels.tool).toBe(4); expect(s2.bank).toBe(45 + 80);
  expect(up.levels.carry).toBeUndefined();
});
import { carryLimit } from '../src/game/upgrades.js';
test('the carry limit follows what you hold: the tool its own capacity, bare hands stop at 5, the sack its 20', () => {
  const up = newUpgrades(); up.bank = 1e6;
  for (let i = 0; i < 4; i++) buy(up, 'tool');
  expect([carryLimit(statsFor(up), 'tool'), carryLimit(statsFor(up), 'hands')]).toEqual([8, 5]); // toy shovel: bare hands never carry more than 5
  up.shop.tool = 1; expect([carryLimit(statsFor(up), 'tool'), carryLimit(statsFor(up), 'hands')]).toEqual([10, 5]); // shovel
  up.shop.tool = 2; expect([carryLimit(statsFor(up), 'tool'), carryLimit(statsFor(up), 'hands')]).toEqual([10, 20]); // sack: shovel still 10
  up.shop.tool = 3; expect([carryLimit(statsFor(up), 'tool'), carryLimit(statsFor(up), 'hands')]).toEqual([24, 20]); // bucket is a container holding its own 24; the sack stays 20
  up.shop.tool = 4; expect([carryLimit(statsFor(up), 'tool'), carryLimit(statsFor(up), 'hands')]).toEqual([24, 30]); // the big sack holds 30, the bucket stays the tool
  expect(carryLimit(statsFor(newUpgrades()), 'hands')).toBe(2);
});

test('the sack stays at 20 once you own the bucket; the bucket has its own 24', () => {
  const up = newUpgrades(); up.bank = 1e6;
  for (let i = 0; i < 4; i++) buy(up, 'tool');
  up.shop.tool = 2; expect(statsFor(up).carryMax).toBe(20);
  up.shop.tool = 3;
  const s = statsFor(up);
  expect(s.tool).toBe('bucket'); expect(s.carryMax).toBe(20); expect(s.toolCarry).toBe(24);
  expect(SHOP_TOOLS[1].carryMax).toBe(SHOP_TOOLS[2].carryMax);
});

test('the big sack: carryLook bigsack, 30 sand, the bucket stays the tool, counts as a sack', () => {
  const up = newUpgrades(); up.bank = 1e6;
  for (let i = 0; i < 4; i++) buy(up, 'tool');
  up.shop.tool = 3; expect(hasSack(statsFor(up))).toBe(true);
  up.shop.tool = 4;
  const s = statsFor(up);
  expect(s).toMatchObject({ carryLook: 'bigsack', carryMax: 30, tool: 'bucket', toolAmount: 12, toolCarry: 24 });
  expect(hasSack(s)).toBe(true); expect(poolKey(s, 'hands')).toBe('sack'); expect(poolKey(s, 'tool')).toBe('carried');
  expect(hasSack({ carryLook: 'both' })).toBe(false);
  expect(sanitizeUpgrades({ levels: { tool: 4, wall: 0 }, shop: { tool: 4 } }).shop.tool).toBe(4);
  expect(sanitizeUpgrades({ levels: { tool: 4 }, shop: { tool: 5 } }).shop.tool).toBe(4);
});

test('the wall branch: level 0 has no wall, the sandbag wall costs 20 sand and gives the wall stats', () => {
  const up = newUpgrades();
  expect(up.levels.wall).toBe(0);
  expect(statsFor(up).wall).toBeNull();
  expect(nextCost(up, 'wall')).toBe(20);
  up.bank = 19; expect(buy(up, 'wall')).toEqual({ ok: false, reason: 'poor' });
  up.bank = 25; expect(buy(up, 'wall').ok).toBe(true);
  expect(up.bank).toBe(5);
  expect(statsFor(up)).toMatchObject({ wall: 'sandbag', wallRadius: WALL_RADIUS, wallWater: WALL_WATER });
  expect(buy(up, 'wall')).toEqual({ ok: false, reason: 'poor' }); // the stone wall costs coins (and is sold at the wall bench)
});
test('old saves without a wall level load with no wall', () => {
  const up = sanitizeUpgrades({ bank: 3, levels: { crack: 2, tool: 1, boots: 0, mug: 1 } });
  expect(up.levels.wall).toBe(0);
  expect(up.levels.crack).toBe(2);
  expect(sanitizeUpgrades({ levels: { wall: 7 } }).levels.wall).toBe(4); // clamped
  expect(sanitizeUpgrades({ levels: { wall: -2 } }).levels.wall).toBe(0);
});

test('boots levels each have a look for the legs', () => {
  const up = newUpgrades();
  const looks = [];
  for (let i = 0; i < 4; i++) { looks.push(statsFor(up).bootsLook); up.levels.boots = i + 1; }
  expect(looks).toEqual(['bare', 'sandals', 'rubber', 'waders']);
});
test('boots: each level adds walking speed (level 0 = 1x, +8% per level)', () => {
  const up = newUpgrades();
  expect(statsFor(up).speedMult).toBe(1);
  const got = [];
  for (let i = 0; i < 3; i++) { up.levels.boots = i + 1; got.push(statsFor(up).speedMult); }
  expect(got).toEqual([1.08, 1.16, 1.24]);
  expect(BRANCHES.find((x) => x.id === 'boots').show({ wadeDist: 1.2, speedMult: 1.08 })).toContain('+8% speed');
});

// ---- the stations (§7.22): the workbench outside the hut, the wall bench and the closet inside it, one shared sand bank ----
test('which columns belong to which station', () => {
  expect(STATIONS.bench.columns).toEqual(['crack', 'tool', 'mug', 'wall']); // no boots, no suit; the Hut key is a buy row, not a column
  expect(STATIONS.wallbench.columns).toEqual(['wall']);
  expect(STATIONS.closet.columns).toEqual(['boots', 'suit']);
  const all = Object.values(STATIONS).flatMap((st) => st.columns);
  for (const b of BRANCHES) if (b.id !== 'key' && b.id !== 'machine') expect(all).toContain(b.id); // every branch is sold somewhere (the key has its own buy row)
});
test('the wall is split: the sandbag wall at the workbench, the later walls at the wall bench', () => {
  expect(stationLevels('wall', 'bench')).toEqual([0, 1]);
  expect(stationLevels('wall', 'wallbench')).toEqual([2, 3, 4]);
  expect(stationLevels('boots', 'closet')).toEqual([0, 1, 2, 3]);
  expect(stationLevels('boots', 'bench')).toEqual([]);
  expect(stationLevels('crack', 'bench').length).toBe(BRANCHES.find((b) => b.id === 'crack').levels.length);
  const wall = BRANCHES.find((b) => b.id === 'wall');
  expect(levelStation(wall, 1)).toBe('bench');
  expect(wall.levels.slice(2).map((l) => l.name)).toEqual(['Stone wall', 'Metal wall', 'Giant octagon']);
  expect(wall.levels.slice(2).every((l) => !l.soon && l.currency === 'coins')).toBe(true);
  expect(wall.costs).toEqual([20, 150, 500, 1500]);
});
test('the suit column: light suit and desert suit are buyable at the closet only', () => {
  const suit = BRANCHES.find((b) => b.id === 'suit');
  expect(suit.levels.map((l) => l.name)).toEqual(['No suit', 'Light suit', 'Desert suit']);
  expect(suit.levels.some((l) => l.soon)).toBe(false);
  expect(suit.costs).toEqual([40, 120]);
  const up = newUpgrades(); up.bank = 9999;
  expect(buy(up, 'suit', 'bench')).toEqual({ ok: false, reason: 'station' });
  expect(buy(up, 'suit', 'closet').ok).toBe(true); expect(up.bank).toBe(9959);
  expect(statsFor(up)).toMatchObject({ thirstMult: 0.7, suitLook: 'light' });
  expect(buy(up, 'suit', 'closet').ok).toBe(true); expect(up.bank).toBe(9839);
  expect(statsFor(up)).toMatchObject({ thirstMult: 0.45, suitLook: 'desert' });
  expect(maxLevel(suit)).toBe(2);
  expect(sanitizeUpgrades({ levels: { suit: 2 } }).levels.suit).toBe(2);
  expect(sanitizeUpgrades({}).levels.suit).toBe(0); // old saves: no suit
});
test('every station pays from the same bank; a menu only sells its own steps', () => {
  const up = newUpgrades(); up.bank = 30;
  expect(buy(up, 'boots', 'bench')).toEqual({ ok: false, reason: 'station' }); // boots are not at the workbench any more
  expect(buy(up, 'boots', 'closet')).toEqual({ ok: true }); expect(up.bank).toBe(25); // 5 sand from the shared bank
  expect(buy(up, 'wall', 'wallbench')).toEqual({ ok: false, reason: 'station' }); // the first wall is at the workbench
  expect(buy(up, 'wall', 'bench')).toEqual({ ok: true }); expect(up.bank).toBe(5);
  expect(buy(up, 'wall', 'wallbench')).toEqual({ ok: false, reason: 'poor' }); // the stone wall is next here, for coins
  expect(buy(up, 'wall', 'bench')).toEqual({ ok: false, reason: 'station' });
  up.bank = 1; expect(buy(up, 'boots', 'closet')).toEqual({ ok: false, reason: 'poor' }); // 18 for the rubber boots
  up.bank = 18; expect(buy(up, 'boots', 'closet').ok).toBe(true); expect(up.bank).toBe(0);
  expect(statsFor(up)).toMatchObject({ bootsLook: 'rubber', wadeDist: 2 });
  const d = { bank: 3, sand: { carried: 4 } };
  expect(deposit(d, d.sand)).toBe(4); expect(d.bank).toBe(7); // F at the workbench still fills the one bank
});
test('old saves keep their owned boots and wall levels, nothing refunded or lost', () => {
  const up = sanitizeUpgrades({ bank: 12, levels: { crack: 1, tool: 2, boots: 3, mug: 1, wall: 1, key: 1 } });
  expect(up.levels).toMatchObject({ crack: 1, tool: 2, boots: 3, mug: 1, wall: 1, key: 1, suit: 0 });
  expect(up.bank).toBe(12);
  expect(statsFor(up)).toMatchObject({ bootsLook: 'waders', wadeDist: 3, wall: 'sandbag' });
  expect(sanitizeUpgrades(JSON.parse(JSON.stringify(up))).levels).toEqual(up.levels); // save round trip
});

// ---- the wall ladder: depth limits, sizes and coin prices ----
test('wall ladder: depth limits, radii, water and coin prices', () => {
  const up = newUpgrades(); const got = { d: [], r: [], w: [], k: [] };
  for (let l = 1; l <= 4; l++) { up.levels.wall = l; const s = statsFor(up); got.d.push(s.wallMaxDepth); got.r.push(s.wallRadius); got.w.push(s.wallWater); got.k.push(s.wall); }
  expect(got.d).toEqual([1.5, 3, 5, 8]);
  expect(got.r).toEqual([3.2, 4, 5, 7]);
  expect(got.w).toEqual([40, 62, 98, 191]);
  expect(got.k).toEqual(['sandbag', 'stone', 'metal', 'giant']);
  expect(levelCurrency('wall', 1)).toBe('sand');
  expect(levelCurrency('wall', 2)).toBe('coins');
});
test('stone wall is bought with coins at the wall bench, not sand', () => {
  const up = newUpgrades(); up.levels.wall = 1; up.bank = 1000;
  const wallet = { money: 100 };
  expect(buy(up, 'wall', 'wallbench', wallet)).toEqual({ ok: false, reason: 'poor' });
  expect(up.bank).toBe(1000);
  wallet.money = 150;
  expect(buy(up, 'wall', 'wallbench', wallet)).toEqual({ ok: true });
  expect(wallet.money).toBe(0); expect(up.bank).toBe(1000); expect(up.levels.wall).toBe(2);
  const up2 = newUpgrades(); up2.levels.wall = 1; up2.bank = 1000;
  expect(buy(up2, 'wall', 'wallbench')).toEqual({ ok: false, reason: 'poor' });
});
test('sandbag wall still costs 20 sand at the workbench and ignores coins', () => {
  const up = newUpgrades(); up.bank = 20; const wallet = { money: 999 };
  expect(buy(up, 'wall', 'bench', wallet)).toEqual({ ok: true });
  expect(up.bank).toBe(0); expect(wallet.money).toBe(999);
});
test('old saves keep wall levels up to 4', () => {
  expect(sanitizeUpgrades({ levels: { wall: 4 } }).levels.wall).toBe(4);
  expect(sanitizeUpgrades({ levels: { wall: 9 } }).levels.wall).toBe(4);
});

test('boots: each level adds a smaller swim bonus (1, 1.06, 1.12, 1.18) and the card says so', () => {
  const up = newUpgrades(), got = [];
  for (let i = 0; i < 4; i++) { up.levels.boots = i; got.push(statsFor(up).swimMult); }
  expect(got).toEqual([1, 1.06, 1.12, 1.18]);
  const b = BRANCHES.find((x) => x.id === 'boots');
  expect(b.show(b.levels[2])).toContain('+12% swim'); expect(b.show(b.levels[0])).not.toContain('swim');
});

test('the wheelbarrow: hangar, 1500 coins, only after the Big sack, carries and tips 60 in a 4 m circle', () => {
  const up = newUpgrades(); up.levels.tool = BRANCHES.find((b) => b.id === 'tool').levels.length - 1;
  up.shop.tool = 3; const wallet = { money: 5000 };
  expect(barrowLocked(up)).toBe(true); expect(branchLocked(up, 'barrow')).toBe(true); expect(branchLocked(up, 'wall')).toBe(false);
  expect(buy(up, 'barrow', 'hangar', wallet)).toEqual({ ok: false, reason: 'locked' });
  expect(wallet.money).toBe(5000);
  up.shop.tool = 4; expect(barrowLocked(up)).toBe(false);
  expect(buy(up, 'barrow', 'bench', wallet).ok).toBe(false); // only the hangar sells it
  expect(buy(up, 'barrow', 'hangar', wallet).ok).toBe(true); expect(wallet.money).toBe(3500);
  const s = statsFor(up);
  expect(s).toMatchObject({ tool: 'barrow', toolCarry: 60, toolAmount: 60, toolRadius: 4, carrySlow: 0.8, carryMax: 30 });
  expect(buy(up, 'barrow', 'hangar', wallet)).toEqual({ ok: false, reason: 'max' });
});
test('the wheelbarrow is sold at the hangar menu, for coins, and can be too dear', () => {
  expect(STATIONS.hangar.columns).toEqual(['barrow', 'mbed', 'mgrab', 'mtank', 'mwater', 'mradar', 'mtrack']);
  expect(levelCurrency('barrow', 1)).toBe('coins'); expect(stationLevels('barrow', 'hangar')).toEqual([0, 1]);
  expect(nextCost(newUpgrades(), 'barrow')).toBe(1500);
  const up = newUpgrades(); up.levels.tool = BRANCHES.find((b) => b.id === 'tool').levels.length - 1; up.shop.tool = 4;
  expect(buy(up, 'barrow', 'hangar', { money: 1499 })).toEqual({ ok: false, reason: 'poor' });
});
test('without the wheelbarrow nothing changes: no carrySlow, the bucket step stays', () => {
  const up = newUpgrades(); up.levels.tool = BRANCHES.find((b) => b.id === 'tool').levels.length - 1; up.shop.tool = 4;
  const s = statsFor(up);
  expect(s.tool).toBe('bucket'); expect(s.carrySlow).toBeUndefined();
});
test('a save with a wheelbarrow but no Big sack loads without it', () => {
  const d = JSON.parse(JSON.stringify(newUpgrades())); d.levels.barrow = 1; d.shop.tool = 2;
  expect(sanitizeUpgrades(d).levels.barrow).toBe(0);
  const e = JSON.parse(JSON.stringify(newUpgrades())); e.levels.tool = BRANCHES.find((b) => b.id === 'tool').levels.length - 1; e.shop.tool = 4; e.levels.barrow = 1;
  expect(sanitizeUpgrades(e).levels.barrow).toBe(1);
  e.levels.barrow = 7; expect(sanitizeUpgrades(e).levels.barrow).toBe(1);
  expect(sanitizeUpgrades({ ...e, levels: { ...e.levels, barrow: undefined } }).levels.barrow).toBe(0); // an old save has no barrow field
});
