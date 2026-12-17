import { test, expect } from 'vitest';
import { SHOP_ITEMS, GUN_SHOP_ITEMS, shopItem, itemState, buyItem, furnaceText } from '../src/game/shop.js';
import { buy, newUpgrades, statsFor, sanitizeUpgrades, hasSack, SHOP_TOOLS } from '../src/game/upgrades.js';
import { SHOP_PRICES, FURNACE, MACHINE } from '../src/config.js';
import { serialize, deserialize } from '../src/game/save.js';
import { Heightfield } from '../src/world/heightfield.js';
import { spawnState } from '../src/player/controller.js';

const item = (id) => SHOP_ITEMS.find((i) => i.id === id);
const F0 = { size: 0, speed: 0, money: 0, reserve: 0 };
const C0 = { size: 0, recipe: 0, can: 0, stir: 0 };
const G0 = { owned: 0, mag: 0, scope: 0, acc: 0, rate: 0, power: 0 };
const fullBench = () => { const up = newUpgrades(); up.levels.tool = 4; return up; };

test('prices: shovel 40, sand sack 90, bucket 180, big sack 400, hand pump 50', () => {
  expect(SHOP_PRICES).toEqual({ shovel: 40, sack: 90, bucket: 180, bigsack: 400, pump: 50 });
  expect(SHOP_ITEMS.filter((i) => i.group !== 'furnace' && i.group !== 'cauldron' && i.group !== 'net' && i.group !== 'radar' && i.group !== 'key' && i.group !== 'gun').map((i) => [i.id, i.price])).toEqual([['shovel', 40], ['sack', 90], ['bucket', 180], ['bigsack', 400], ['pump', 50], ['foot', 120], ['motor', 320], ['motor2', 750], ['giant', 1800]]);
});

test('the shovel needs the workbench tool ladder at its last step (toy shovel)', () => {
  const up = newUpgrades(), w = { money: 1000 };
  expect(itemState(up, w.money, item('shovel'))).toBe('locked');
  expect(buyItem(up, w, 'shovel')).toEqual({ ok: false, reason: 'locked' });
  expect(w.money).toBe(1000);
  up.levels.tool = 3; expect(buyItem(up, w, 'shovel').reason).toBe('locked');
  up.levels.tool = 4; expect(itemState(up, w.money, item('shovel'))).toBe('ready');
});

test('shop tools go in order and raise the tool stats; money is deducted', () => {
  const up = fullBench(), w = { money: 400 };
  expect(buyItem(up, w, 'bucket').reason).toBe('locked'); expect(buyItem(up, w, 'sack').reason).toBe('locked');
  expect(buyItem(up, w, 'shovel')).toEqual({ ok: true }); expect(w.money).toBe(360);
  expect(statsFor(up).tool).toBe('shovel'); expect(statsFor(up).carryMax).toBe(SHOP_TOOLS[0].carryMax);
  expect(buyItem(up, w, 'shovel').reason).toBe('owned');
  expect(buyItem(up, w, 'bucket').reason).toBe('locked');
  expect(buyItem(up, w, 'sack').ok).toBe(true); expect(w.money).toBe(270);
  expect(statsFor(up).carryLook).toBe('sack');
  expect(buyItem(up, w, 'bucket').ok).toBe(true); expect(w.money).toBe(90);
  expect(statsFor(up).tool).toBe('bucket'); expect(statsFor(up).toolAmount).toBe(12);
  expect(buyItem(up, w, 'bigsack').reason).toBe('poor'); w.money = 400;
  expect(buyItem(up, w, 'bigsack').ok).toBe(true); expect(w.money).toBe(0);
  const s = statsFor(up); expect(up.shop.tool).toBe(4);
  expect(s).toMatchObject({ carryLook: 'bigsack', carryMax: 30, tool: 'bucket', toolAmount: 12, toolCarry: 24 }); expect(hasSack(s)).toBe(true);
  expect(buyItem(up, w, 'bigsack').reason).toBe('owned');
});

test("can't afford: nothing is bought, nothing is spent", () => {
  const up = fullBench(), w = { money: 39 };
  expect(itemState(up, w.money, item('shovel'))).toBe('poor');
  expect(buyItem(up, w, 'shovel')).toEqual({ ok: false, reason: 'poor' });
  expect(w.money).toBe(39); expect(up.shop.tool).toBe(0);
  w.money = 40; expect(buyItem(up, w, 'shovel').ok).toBe(true); expect(w.money).toBe(0);
});

test('the hand pump needs the sandbag wall, then costs 50', () => {
  const up = newUpgrades(), w = { money: 80 };
  expect(buyItem(up, w, 'pump').reason).toBe('locked');
  expect(statsFor(up).pump).toBe(false);
  up.levels.wall = 1;
  expect(buyItem(up, w, 'pump')).toEqual({ ok: true }); expect(w.money).toBe(30);
  expect(statsFor(up).pump).toBe(true);
  expect(buyItem(up, w, 'pump').reason).toBe('owned');
});

test('unknown item', () => { expect(buyItem(newUpgrades(), { money: 9 }, 'jetpack')).toEqual({ ok: false, reason: 'unknown' }); });

test('sanitize: old saves have no shop; bad shop data is repaired', () => {
  expect(sanitizeUpgrades({ bank: 3, levels: { tool: 2 } }).shop).toEqual({ tool: 0, pump: 0, net: 0, radar: 0, furnace: F0, cauldron: C0, gun: G0 });
  expect(sanitizeUpgrades({ bank: 0, levels: { tool: 4 }, shop: { tool: 2, pump: 1 } }).shop).toEqual({ tool: 2, pump: 0, net: 0, radar: 0, furnace: F0, cauldron: C0, gun: G0 }); // pump needs the wall
  expect(sanitizeUpgrades({ bank: 0, levels: { tool: 4, wall: 1 }, shop: { tool: 9, pump: 1 } }).shop).toEqual({ tool: 4, pump: 1, net: 0, radar: 0, furnace: F0, cauldron: C0, gun: G0 });
  expect(sanitizeUpgrades({ bank: 0, levels: { tool: 3 }, shop: { tool: 2 } }).shop.tool).toBe(0); // shop tools only on top of the toy shovel
  expect(sanitizeUpgrades({ bank: 0, levels: { tool: 4 }, shop: { tool: 'x', pump: null } }).shop).toEqual({ tool: 0, pump: 0, net: 0, radar: 0, furnace: F0, cauldron: C0, gun: G0 });
  // the refund of the old workbench shovel/sack/bucket still only applies to old (level > 4) saves
  expect(sanitizeUpgrades({ bank: 0, levels: { tool: 6 } }).bank).toBe(45 + 80);
});

test('purchases and the pump tank survive save and load', () => {
  const hf = new Heightfield(), player = spawnState(hf);
  const up = fullBench(); up.levels.wall = 1; up.shop = { tool: 2, pump: 1 };
  const str = serialize({ heightfield: hf, player, sand: { pile: 1, carried: 0 }, surv: { water: 50, mugSips: 3 }, upgrades: up, wallet: { money: 12 }, pump: { sack: 7.5, placed: null } });
  const l = deserialize(str, new Heightfield());
  expect(l.upgrades.shop).toEqual({ tool: 2, pump: 1, net: 0, radar: 0, furnace: F0, cauldron: C0, gun: G0 }); expect(l.pump.sack).toBe(7.5); expect(l.money).toBe(12);
  const old = JSON.parse(str); delete old.pump; delete old.upgrades.shop;
  const o = deserialize(JSON.stringify(old), new Heightfield());
  expect(o.pump.sack).toBe(0); expect(o.upgrades.shop).toEqual({ tool: 0, pump: 0, net: 0, radar: 0, furnace: F0, cauldron: C0, gun: G0 });
});

test('furnace ladders: in order, coins AND banked sand, stats follow', () => {
  const up = newUpgrades(), w = { money: 100 }; up.bank = 5;
  expect(buyItem(up, w, 'size2').reason).toBe('locked');
  expect(buyItem(up, w, 'size1')).toEqual({ ok: false, reason: 'poor' }); // 60 coins ok, but 10 sand needed, 5 banked
  expect(w.money).toBe(100); expect(up.bank).toBe(5);
  up.bank = 10; w.money = 59; expect(buyItem(up, w, 'size1').reason).toBe('poor');
  w.money = 100; expect(buyItem(up, w, 'size1')).toEqual({ ok: true });
  expect(w.money).toBe(100 - FURNACE.prices[0][0]); expect(up.bank).toBe(0);
  expect(statsFor(up).furnace).toEqual({ size: 1, speed: 0, money: 0, reserve: 0 });
  expect(buyItem(up, w, 'size1').reason).toBe('owned');
  expect(buyItem(up, w, 'speed1').reason).toBe('poor'); // the ladders are independent: speed1 is unlocked, but no sand left
  expect(buyItem(up, w, 'speed2').reason).toBe('locked');
});
test('the water tank ladder: tank1..tank4 in order, none to start with, coins AND sand, holds 100 / 200 / 400 / 800', () => {
  expect(SHOP_ITEMS.filter((i) => i.ladder === 'reserve').map((i) => [i.id, i.price, i.sand, i.stat])).toEqual([['tank1', 100, 15, 'holds 100'], ['tank2', 250, 35, 'holds 200'], ['tank3', 600, 70, 'holds 400'], ['tank4', 1400, 120, 'holds 800']]);
  expect(furnaceText('reserve', 0)).toBe('none');
  const up = newUpgrades(), w = { money: 5000 }; up.bank = 400;
  expect(statsFor(up).furnace.reserve).toBe(0);
  expect(buyItem(up, w, 'tank2').reason).toBe('locked');
  for (let i = 1; i <= 4; i++) expect(buyItem(up, w, 'tank' + i)).toEqual({ ok: true });
  expect(w.money).toBe(5000 - 100 - 250 - 600 - 1400); expect(up.bank).toBe(400 - 15 - 35 - 70 - 120);
  expect(statsFor(up).furnace.reserve).toBe(4);
  expect(buyItem(up, w, 'tank4').reason).toBe('owned');
  expect(up.shop.furnace.size).toBe(0); // independent of the other ladders
  const poor = newUpgrades(); poor.bank = 14; expect(buyItem(poor, { money: 999 }, 'tank1').reason).toBe('poor');
});
test('furnace purchases survive save and load; an old numeric furnace is ignored', () => {
  expect(sanitizeUpgrades({ bank: 0, levels: { tool: 4 }, shop: { furnace: { size: 3, speed: 9, money: -1, reserve: 9 } } }).shop.furnace).toEqual({ size: 3, speed: 5, money: 0, reserve: 4 });
  expect(sanitizeUpgrades({ bank: 0, levels: { tool: 4 }, shop: { furnace: { size: 1, reserve: -2 } } }).shop.furnace.reserve).toBe(0);
  expect(sanitizeUpgrades({ bank: 0, levels: { tool: 4 }, shop: { furnace: { size: 1 } } }).shop.furnace.reserve).toBe(0); // (older saves: no tank)
  expect(sanitizeUpgrades({ bank: 0, levels: { tool: 4 }, shop: { furnace: 2 } }).shop.furnace).toEqual(F0);
  const hf = new Heightfield(), player = spawnState(hf), up = newUpgrades(); up.shop.furnace = { size: 2, speed: 1, money: 4, reserve: 2 };
  const l = deserialize(serialize({ heightfield: hf, player, sand: { pile: 1, carried: 0 }, surv: { water: 50, mugSips: 3 }, upgrades: up, wallet: { money: 0 } }), new Heightfield());
  expect(l.upgrades.shop.furnace).toEqual({ size: 2, speed: 1, money: 4, reserve: 2 }); expect(l.evap.levels).toEqual({ size: 2, speed: 1, money: 4, reserve: 2 });
});

test('the giant pump can be bought after the double motor pump', () => {
  const up = newUpgrades(), w = { money: 1800 };
  up.levels.wall = 1; up.shop.pump = 4;
  expect(itemState(up, w.money, item('giant'))).toBe('ready');
  expect(buyItem(up, w, 'giant').ok).toBe(true);
  expect(up.shop.pump).toBe(5); expect(w.money).toBe(0);
});

import { priceParts } from '../src/game/shop.js';
test('priceParts: coins and sand are reported missing on their own', () => {
  const up = newUpgrades(), f = item('size1');
  expect(priceParts(up, f.price, f)).toEqual({ coins: false, sand: true });
  up.bank = f.sand; expect(priceParts(up, f.price, f)).toEqual({ coins: false, sand: false });
  expect(priceParts(up, f.price - 1, f)).toEqual({ coins: true, sand: false });
  expect(priceParts(up, 0, item('shovel'))).toEqual({ coins: true, sand: false }); // no sand price: never missing
});

test('the Hangar key: 2500 coins + 500 banked sand, poor until both, bought once', () => {
  const it = SHOP_ITEMS.find((i) => i.id === 'hangarKey');
  expect(it).toMatchObject({ price: 2500, sand: 500, name: 'Hangar key' });
  const up = newUpgrades(); up.bank = 499;
  expect(itemState(up, 2500, it)).toBe('poor'); expect(priceParts(up, 2500, it)).toEqual({ coins: false, sand: true });
  expect(buyItem(up, { money: 2500 }, 'hangarKey')).toEqual({ ok: false, reason: 'poor' });
  up.bank = 600; const w = { money: 3000 };
  expect(itemState(up, w.money, it)).toBe('ready');
  expect(buyItem(up, w, 'hangarKey')).toEqual({ ok: true });
  expect(w.money).toBe(500); expect(up.bank).toBe(100); expect(up.shop.hangarKey).toBe(1);
  expect(itemState(up, 99999, it)).toBe('owned');
  expect(buyItem(up, w, 'hangarKey')).toEqual({ ok: false, reason: 'owned' });
  expect(sanitizeUpgrades(JSON.parse(JSON.stringify(up))).shop.hangarKey).toBe(1);
  expect(sanitizeUpgrades({ shop: { hangarKey: 7 } }).shop.hangarKey).toBe(1);
  expect(sanitizeUpgrades({ shop: { hangarKey: 'x' } }).shop.hangarKey).toBeUndefined();
});

test('the sand gun row lives in the gun shop, not at the shop counter (same prices; old saves keep what they bought)', () => {
  expect(SHOP_ITEMS.some((i) => i.group === 'gun')).toBe(false);
  expect(GUN_SHOP_ITEMS.length).toBe(1 + 3 + 2 + 3 + 3 + 3);
  expect(GUN_SHOP_ITEMS.every((i) => i.group === 'gun')).toBe(true);
  expect(GUN_SHOP_ITEMS.map((i) => [i.id, i.price])).toEqual([['gun', 200], ['mag1', 250], ['mag2', 700], ['mag3', 1800], ['scope1', 300], ['scope2', 900], ['acc1', 250], ['acc2', 800], ['acc3', 2000], ['rate1', 300], ['rate2', 900], ['rate3', 2000], ['power1', 400], ['power2', 1200], ['power3', 3000]]);
  expect(shopItem('mag2')).toBe(GUN_SHOP_ITEMS.find((i) => i.id === 'mag2')); // buyItem still finds it
  const up = { shop: { gun: { owned: 1, mag: 2, scope: 0, acc: 0, rate: 0, power: 0 } } }; // an old save
  expect(itemState(up, 0, shopItem('gun'))).toBe('owned'); expect(itemState(up, 0, shopItem('mag2'))).toBe('owned'); expect(itemState(up, 9999, shopItem('mag3'))).toBe('ready');
});

test('the Truck key in the Keys row (designer 2026-12-17): needs the Hangar key, same state as the hangar bench, owned in both', () => {
  const it = SHOP_ITEMS.find((i) => i.id === 'machineKey');
  expect(it).toMatchObject({ group: 'key', name: 'Truck key', price: MACHINE.price });
  const up = newUpgrades();
  expect(itemState(up, 99999, it)).toBe('locked');
  expect(buyItem(up, { money: 99999 }, 'machineKey')).toEqual({ ok: false, reason: 'locked' });
  up.shop.hangarKey = 1;
  expect(buyItem(up, { money: MACHINE.price - 1 }, 'machineKey')).toEqual({ ok: false, reason: 'poor' });
  expect(itemState(up, MACHINE.price - 1, it)).toBe('poor');
  const w = { money: MACHINE.price + 10 };
  expect(buyItem(up, w, 'machineKey')).toEqual({ ok: true });
  expect(w.money).toBe(10); expect(up.levels.machine).toBe(1);
  expect(itemState(up, 0, it)).toBe('owned');
  expect(buyItem(up, w, 'machineKey')).toEqual({ ok: false, reason: 'owned' });
  // bought at the hangar bench: shows owned in the shop too
  const b = newUpgrades(); b.shop.hangarKey = 1; const bw = { money: MACHINE.price };
  expect(buy(b, 'machine', 'hangar', bw).ok).toBe(true);
  expect(itemState(b, 0, it)).toBe('owned');
});
