import { test, expect } from 'vitest';
import { BRANCHES, STATIONS, newUpgrades, statsFor, buy, sanitizeUpgrades, machineStats, pileMax, branchLocked } from '../src/game/upgrades.js';
import { MACHINE } from '../src/config.js';

test('without the machine: not owned, small look, start steps', () => {
  expect(machineStats(newUpgrades())).toMatchObject({ owned: false, look: 0, bedMax: 300, grab: 20, fuelMax: 100, radius: 1.5, reach: 6, dropRadius: 3 });
});
test('everything bought: giant look and the top numbers', () => {
  const up = newUpgrades(); Object.assign(up.levels, { machine: 1, mbed: 3, mgrab: 3, mtank: 3 });
  expect(machineStats(up)).toMatchObject({ owned: true, look: 2, bedMax: 2400, grab: 100, fuelMax: 800, radius: 3.2, reach: 13, dropRadius: 5 });
  expect(statsFor(up).machine).toEqual(machineStats(up)); expect(statsFor(up).pileMax).toBe(2400);
});
test('looks change with the number of steps bought', () => {
  const up = newUpgrades(); up.levels.machine = 1;
  Object.assign(up.levels, { mbed: 1, mgrab: 1, mtank: 0 }); expect(machineStats(up).look).toBe(0);
  Object.assign(up.levels, { mbed: 1, mgrab: 1, mtank: 1 }); expect(machineStats(up).look).toBe(1);
  Object.assign(up.levels, { mbed: 3, mgrab: 3, mtank: 0 }); expect(machineStats(up).look).toBe(1);
  Object.assign(up.levels, { mbed: 3, mgrab: 3, mtank: 1 }); expect(machineStats(up).look).toBe(2);
});
test('the ladders are locked until the machine is bought; the machine costs 15000 coins', () => {
  const up = newUpgrades(), w = { money: 20000 };
  expect(branchLocked(up, 'mbed')).toBe(true);
  expect(buy(up, 'mbed', 'hangar', w)).toEqual({ ok: false, reason: 'locked' });
  expect(buy(up, 'machine', 'hangar', { money: 14999 })).toEqual({ ok: false, reason: 'poor' });
  expect(buy(up, 'machine', 'hangar', w)).toEqual({ ok: true }); expect(w.money).toBe(5000);
  expect(buy(up, 'mbed', 'hangar', w)).toEqual({ ok: true }); expect(w.money).toBe(3000); expect(up.levels.mbed).toBe(1);
  expect(buy(up, 'mbed', 'bench', w)).toEqual({ ok: false, reason: 'station' });
});
test('the hangar menu has five columns, all paid in coins', () => {
  expect(STATIONS.hangar.columns).toEqual(['barrow', 'machine', 'mbed', 'mgrab', 'mtank']);
  for (const id of ['machine', 'mbed', 'mgrab', 'mtank']) { const b = BRANCHES.find((x) => x.id === id); expect(b.station).toBe('hangar'); expect(b.costs.length).toBe(b.levels.length - 1); }
  expect(BRANCHES.find((x) => x.id === 'mbed').costs).toEqual(MACHINE.costs.bed);
});
test('pileMax: 300 without the machine, the bed size with it', () => {
  const up = newUpgrades(); expect(pileMax(up)).toBe(300);
  up.levels.machine = 1; expect(pileMax(up)).toBe(300); // the start bed is 300
  up.levels.mbed = 3; expect(pileMax(up)).toBe(2400);
  up.levels.machine = 0; expect(pileMax(up)).toBe(300);
});
test('sanitize: ladders without the machine are 0, levels clamp to 0..3', () => {
  expect(sanitizeUpgrades({ levels: { mbed: 2, mgrab: 1, mtank: 3 } }).levels).toMatchObject({ machine: 0, mbed: 0, mgrab: 0, mtank: 0 });
  expect(sanitizeUpgrades({ levels: { machine: 1, mbed: 9, mgrab: -2, mtank: 2 } }).levels).toMatchObject({ machine: 1, mbed: 3, mgrab: 0, mtank: 2 });
});
