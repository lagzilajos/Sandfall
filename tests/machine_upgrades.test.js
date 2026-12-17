import { test, expect } from 'vitest';
import { BRANCHES, STATIONS, newUpgrades, statsFor, buy, sanitizeUpgrades, machineStats, pileMax, branchLocked } from '../src/game/upgrades.js';
import { MACHINE } from '../src/config.js';

test('without the machine: not owned, small look, start steps', () => {
  expect(machineStats(newUpgrades())).toMatchObject({ owned: false, look: 0, bedMax: 300, grab: 20, fuelMax: 100, radius: 1.5, reach: 6, dropRadius: 3 });
});
test('everything bought: giant look and the top numbers', () => {
  const up = newUpgrades(); Object.assign(up.levels, { machine: 1, mbed: 3, mgrab: 3, mtank: 3, mreach: 3, mspeed: 3, mengine: 3, msuck: 3 });
  expect(machineStats(up)).toMatchObject({ owned: true, look: 2, bedMax: 2400, grab: 0, pipe: true, pourRate: MACHINE.pourRate / MACHINE.crane[3], fuelMax: 800, radius: 3.2, reach: 18, dropRadius: MACHINE.pipeRadius });
  expect(statsFor(up).machine).toEqual(machineStats(up)); expect(statsFor(up).pileMax).toBe(2400);
});
test('looks change with the number of steps bought (seven ladders: medium from 5, giant from 11)', () => {
  const up = newUpgrades(); up.levels.machine = 1;
  Object.assign(up.levels, { mbed: 2, mgrab: 2, mtank: 0 }); expect(machineStats(up).look).toBe(0);
  Object.assign(up.levels, { mbed: 2, mgrab: 2, mtank: 1 }); expect(machineStats(up).look).toBe(1);
  Object.assign(up.levels, { mbed: 3, mgrab: 3, mtank: 3 }); expect(machineStats(up).look).toBe(1);
  Object.assign(up.levels, { mbed: 3, mgrab: 3, mtank: 3, mreach: 1 }); expect(machineStats(up).look).toBe(1);
  Object.assign(up.levels, { mbed: 3, mgrab: 3, mtank: 3, mreach: 2 }); expect(machineStats(up).look).toBe(2);
});
test('the ladders are locked until the machine is bought; the machine key costs 5000 coins', () => {
  const up = newUpgrades(), w = { money: 20000 };
  expect(branchLocked(up, 'mbed')).toBe(true);
  expect(buy(up, 'mbed', 'hangar', w)).toEqual({ ok: false, reason: 'locked' });
  expect(buy(up, 'machine', 'hangar', { money: 4999 })).toEqual({ ok: false, reason: 'poor' });
  expect(buy(up, 'machine', 'hangar', w)).toEqual({ ok: true }); expect(w.money).toBe(15000);
  expect(buy(up, 'mbed', 'hangar', w)).toEqual({ ok: true }); expect(w.money).toBe(13000); expect(up.levels.mbed).toBe(1);
  expect(buy(up, 'mbed', 'bench', w)).toEqual({ ok: false, reason: 'station' });
});
test('the hangar menu has seven columns (the Truck key is a key row below them, not a column), all paid in coins', () => {
  expect(STATIONS.hangar.columns).toEqual(['barrow', 'mbed', 'mgrab', 'mtank', 'mwater', 'mradar', 'mtrack']); expect(STATIONS.hangar.columns).not.toContain('machine');
  for (const id of ['machine', 'mbed', 'mgrab', 'mtank', 'mwater', 'mradar', 'mtrack']) { const b = BRANCHES.find((x) => x.id === id); expect(b.station).toBe('hangar'); expect(b.costs.length).toBe(b.levels.length - 1); }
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

test('tracks: a separate hangar upgrade, locked without the machine, 4000 coins, wheels -> tracks', () => {
  const up = newUpgrades(), w = { money: 30000 };
  expect(branchLocked(up, 'mtrack')).toBe(true);
  expect(buy(up, 'mtrack', 'hangar', w)).toEqual({ ok: false, reason: 'locked' });
  buy(up, 'machine', 'hangar', w); expect(w.money).toBe(25000);
  const b = BRANCHES.find((x) => x.id === 'mtrack');
  expect(b.levels.map((l) => l.name)).toEqual(['Wheels', 'Tracks']); expect(b.costs).toEqual([4000]); expect(b.show(b.levels[0])).toBe('four big wheels'); expect(b.show(b.levels[1])).toBe('crawler tracks, turns faster');
  expect(machineStats(up)).toMatchObject({ tracks: false, turn: 1.4, look: 0 });
  expect(buy(up, 'mtrack', 'hangar', w)).toEqual({ ok: true }); expect(w.money).toBe(21000); expect(up.levels.mtrack).toBe(1);
  expect(machineStats(up)).toMatchObject({ tracks: true, turn: 1.9, look: 0 }); // tracks don't change the look
  expect(statsFor(up).machine).toEqual(machineStats(up));
});
test('sanitize: tracks need the machine and clamp to 0..1', () => {
  expect(sanitizeUpgrades({ levels: { mtrack: 1 } }).levels.mtrack).toBe(0);
  expect(sanitizeUpgrades({ levels: { machine: 1, mtrack: 5 } }).levels.mtrack).toBe(1);
  expect(sanitizeUpgrades({ levels: { machine: 1, mtrack: -2 } }).levels.mtrack).toBe(0);
});

test('the machine column is the Machine key: two levels, 5000 coins, same branch id; covered = not owned', () => {
  const b = BRANCHES.find((x) => x.id === 'machine');
  expect(b.title).toBe('Machine key'); expect(b.levels.map((l) => l.name)).toEqual(['No key', 'Machine key']); expect(b.levels[1].currency).toBe('coins'); expect(b.costs).toEqual([5000]);
  expect(b.show(b.levels[0])).toBe('the machine stays under its tarp'); expect(b.show(b.levels[1])).toBe('the tarp is off: drive, suck sand, grab and drop');
  const up = newUpgrades();
  expect(machineStats(up)).toMatchObject({ owned: false, covered: true }); expect(branchLocked(up, 'mtrack')).toBe(true); // ladders locked while covered
  up.levels.machine = 1; expect(machineStats(up)).toMatchObject({ owned: true, covered: false }); expect(branchLocked(up, 'mtrack')).toBe(false);
});
