// The treasure chest on the machine's rear deck (designer change 2026-12-17): store / take, the capacity, the save, selling at the counter when parked near the hut, and the old saves.
import { test, expect } from 'vitest';
import * as THREE from 'three';
import { MACHINE, PLANET_RADIUS } from '../src/config.js';
import { newTreasure, valueOf } from '../src/game/treasure.js';
import { newMachine, parkMachine, machineToSave, machineFromSave } from '../src/game/machine.js';
import { chestRoom, chestAction, storeFinds, takeFinds, chestValue, chestSellable, sellChest, chestCounts } from '../src/game/chest.js';
import { machineStats } from '../src/game/upgrades.js';
import { HUT_DOOR_DIR } from '../src/world/landmarks.js';
import { sellEverything } from '../src/game/shop.js';

const ms = machineStats({ levels: { machine: 1 } });
const mk = () => { const m = newMachine(); parkMachine(m, new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), 100); return m; };
const bagOf = (...k) => { const t = newTreasure(); t.bag.push(...k); return t; };

test('the chest holds 20 finds (config), starts empty and has room for all of them', () => {
  expect(MACHINE.chest.size).toBe(20); expect(MACHINE.chest.range).toBeGreaterThan(1); expect(newMachine().chest).toEqual([]); expect(chestRoom(mk())).toBe(20);
});
test('E with finds in the bag stores them all (the newest first) while there is room', () => {
  const m = mk(), t = bagOf('shell', 'coins', 'anchor');
  expect(chestAction(t, m, 5)).toEqual({ kind: 'store', n: 3 });
  expect(storeFinds(t, m)).toBe(3); expect(t.bag).toEqual([]); expect(m.chest).toEqual(['anchor', 'coins', 'shell']); expect(chestRoom(m)).toBe(17);
});
test('storing moves only as many as fit; a full chest does nothing and leaves the bag alone', () => {
  const m = mk(); m.chest = Array(18).fill('shell');
  const t = bagOf('coins', 'coins', 'anchor', 'idol', 'shell');
  expect(chestAction(t, m, 8)).toEqual({ kind: 'store', n: 2 }); expect(storeFinds(t, m)).toBe(2);
  expect(m.chest.length).toBe(20); expect(t.bag).toEqual(['coins', 'coins', 'anchor']);
  expect(chestAction(t, m, 8)).toBe(null); expect(storeFinds(t, m)).toBe(0); expect(t.bag.length).toBe(3); expect(chestRoom(m)).toBe(0);
});
test('E with an empty bag takes the chest\'s finds back, as many as the bag holds; nothing when both are empty or the bag holds anything', () => {
  const m = mk(), t = newTreasure();
  expect(chestAction(t, m, 5)).toBe(null); expect(takeFinds(t, m, 5)).toBe(0);
  m.chest = ['shell', 'coins', 'anchor', 'idol', 'shell', 'shell', 'coins'];
  expect(chestAction(t, m, 5)).toEqual({ kind: 'take', n: 5 }); expect(takeFinds(t, m, 5)).toBe(5);
  expect(t.bag.length).toBe(5); expect(m.chest.length).toBe(2);
  expect(chestAction(t, m, 5)).toEqual({ kind: 'store', n: 5 }); // the bag holds finds now: E stores them again
  expect(chestAction(bagOf('shell'), m, 5)).toEqual({ kind: 'store', n: 1 }); // with anything in the bag E stores, never takes
  const full = newTreasure(); full.bag.push('shell'); expect(takeFinds(full, m, 5)).toBe(0);
  const none = newTreasure(); expect(chestAction(none, m, 0)).toBe(null); // a bag of size 0: nothing fits
});
test('store then take round trips the same finds and keeps their value', () => {
  const m = mk(), t = bagOf('idol', 'shell', 'anchor'), v = t.bag.reduce((s, k) => s + valueOf(k), 0);
  storeFinds(t, m); expect(chestValue(m)).toBe(v); takeFinds(t, m, 5); expect([...t.bag].sort()).toEqual(['anchor', 'idol', 'shell']); expect(m.chest).toEqual([]);
});
test('the chest\'s finds are saved with the machine and come back; the chest is sanitised on load', () => {
  const m = mk(); m.chest = ['shell', 'idol', 'anchor'];
  const back = machineFromSave(JSON.parse(JSON.stringify(machineToSave(m))), ms); expect(back.chest).toEqual(['shell', 'idol', 'anchor']);
  const d = machineToSave(m);
  d.chest = ['shell', 'nonsense', 42, null, 'coins', { x: 1 }]; expect(machineFromSave(d, ms).chest).toEqual(['shell', 'coins']); // unknown kinds and junk drop out
  d.chest = Array(50).fill('shell'); expect(machineFromSave(d, ms).chest.length).toBe(20); // never more than the chest holds
  d.chest = 'lots'; expect(machineFromSave(d, ms).chest).toEqual([]); d.chest = { 0: 'shell' }; expect(machineFromSave(d, ms).chest).toEqual([]);
});
test('old saves (no chest key) load with an empty chest; an unplaced machine has an empty chest too', () => {
  const m = mk(), d = machineToSave(m); delete d.chest; const back = machineFromSave(d, ms); expect(back.chest).toEqual([]); expect(back.placed).toBe(true);
  expect(machineFromSave(null, ms).chest).toEqual([]); expect(machineFromSave({ placed: false }, ms).chest).toEqual([]);
});
test('the counter sells the chest\'s finds when the machine is parked within 30 m of the hut door, not when it is further or unplaced', () => {
  const m = mk(), wallet = { money: 7 };
  m.chest = ['shell', 'idol']; m.placed = true; expect(MACHINE.sellRange).toBe(30);
  m.pos.copy(HUT_DOOR_DIR); expect(chestSellable(m, HUT_DOOR_DIR)).toBe(true);
  const edge = (metres) => { const q = new THREE.Vector3(1, 0, 0).cross(HUT_DOOR_DIR).normalize(); return HUT_DOOR_DIR.clone().applyAxisAngle(q, metres / PLANET_RADIUS).normalize(); };
  m.pos.copy(edge(29)); expect(chestSellable(m, HUT_DOOR_DIR)).toBe(true);
  m.pos.copy(edge(31)); expect(chestSellable(m, HUT_DOOR_DIR)).toBe(false);
  m.pos.copy(edge(10)); m.placed = false; expect(chestSellable(m, HUT_DOOR_DIR)).toBe(false); m.placed = true;
  expect(chestCounts(m)).toEqual([{ kind: 'shell', count: 1 }, { kind: 'idol', count: 1 }]);
  const r = sellChest(m, wallet); expect(r).toEqual({ ok: true, coins: valueOf('shell') + valueOf('idol') }); expect(wallet.money).toBe(7 + r.coins); expect(m.chest).toEqual([]);
  expect(sellChest(m, wallet)).toEqual({ ok: false, coins: 0 }); expect(wallet.money).toBe(7 + r.coins);
});
test('selling the bag does not touch the chest and the other way round', () => {
  const m = mk(), t = bagOf('shell'), w = { money: 0 }; m.chest = ['anchor'];
  sellEverything(t, w); expect(w.money).toBe(valueOf('shell')); expect(m.chest).toEqual(['anchor']);
  sellChest(m, w); expect(w.money).toBe(valueOf('shell') + valueOf('anchor'));
});
