import { test, expect } from 'vitest';
import * as THREE from 'three';
import { BRANCHES, STATIONS, newUpgrades, buy, sanitizeUpgrades, machineStats, branchLocked, levelCurrency } from '../src/game/upgrades.js';
import { newMachine, parkMachine, driveMachine, suckSand, suckFuel, startGrab, grabBlock, canEnter } from '../src/game/machine.js';
import { MACHINE, PLANET_RADIUS as R } from '../src/config.js';
import { OBSTACLES, blocked, moveBlocked, segmentObstacle, setMachineObstacle } from '../src/world/collision.js';
import { CRANEBENCH, CRANEBENCH_DIR, HANGAR, HANGAR_MENU_DIR, hangarPoint, hangarLocal, groundDistance, dirFromPole } from '../src/world/landmarks.js';

const IDS = ['mreach', 'mspeed', 'mengine', 'msuck', 'mwsuck'];
const up = (lv = {}) => { const u = newUpgrades(); Object.assign(u.levels, { machine: 1, ...lv }); return u; };

test('the five crane bench ladders: station cranebench, coins, noStats, locked without the machine key', () => {
  expect(STATIONS.cranebench).toEqual({ title: 'Crane bench', columns: IDS });
  const u = newUpgrades(), w = { money: 99999 };
  for (const id of IDS) {
    const b = BRANCHES.find((x) => x.id === id);
    expect(b.station).toBe('cranebench'); expect(b.noStats).toBe(true); expect(b.levels.length).toBe(4); expect(b.costs.length).toBe(3);
    expect(branchLocked(u, id)).toBe(true); expect(buy(u, id, 'cranebench', w)).toEqual({ ok: false, reason: 'locked' });
    for (let i = 1; i < 4; i++) expect(levelCurrency(id, i)).toBe('coins');
  }
});
test('prices', () => {
  const c = (id) => BRANCHES.find((x) => x.id === id).costs;
  expect(c('mreach')).toEqual([2000, 6000, 15000]); expect(c('mspeed')).toEqual([1500, 5000, 12000]);
  expect(c('mengine')).toEqual([2000, 6000, 15000]); expect(c('msuck')).toEqual([1500, 5000, 12000]); expect(c('mwsuck')).toEqual([1500, 5000, 12000]);
  const u = up(), w = { money: 10000 };
  expect(buy(u, 'mreach', 'hangar', w)).toEqual({ ok: false, reason: 'station' });
  expect(buy(u, 'mreach', 'cranebench', w)).toEqual({ ok: true }); expect(w.money).toBe(8000); expect(u.levels.mreach).toBe(1);
});
test('stats per level', () => {
  expect(machineStats(up())).toMatchObject({ reach: 6, grabTime: 1, speed: 11, reverse: 5, suckRate: 15, fuelRate: 5 });
  const s = machineStats(up({ mreach: 1, mspeed: 1, mengine: 1, msuck: 1 }));
  expect(s).toMatchObject({ reach: 9, grabTime: 0.7, speed: 13, suckRate: 25 });
  expect(s.reverse).toBeCloseTo(13 * 5 / 11, 9); expect(s.fuelRate).toBeCloseTo(25 / 3, 9);
  const t = machineStats(up({ mreach: 3, mspeed: 3, mengine: 3, msuck: 3 }));
  expect(t).toMatchObject({ reach: 18, grabTime: 0.35, speed: 17, suckRate: 60 }); expect(t.fuelRate).toBeCloseTo(20, 9);
  expect(machineStats(up({ mreach: 2 })).reach).toBe(13); expect(machineStats(up({ mspeed: 2 })).grabTime).toBe(0.5); expect(machineStats(up({ mengine: 2 })).speed).toBe(15); expect(machineStats(up({ msuck: 2 })).suckRate).toBe(40);
});
test('water suction ladder (the hose at the water tank): 8 / 14 / 22 / 35 sips per second, no effect on the look, on the tank or on the sand suction', () => {
  const b = BRANCHES.find((x) => x.id === 'mwsuck');
  expect(b.levels.map((l) => l.v)).toEqual([8, 14, 22, 35]); expect(b.levels.map((l) => l.name)).toEqual(['Water suction 8', 'Water suction 14', 'Water suction 22', 'Water suction 35']);
  expect(b.show(b.levels[2])).toBe('22 sips/s'); expect(b.title).toBe('Water suction');
  expect(machineStats(up()).waterRate).toBe(8); expect(MACHINE.waterRate).toBe(8);
  for (const [step, v] of [[1, 14], [2, 22], [3, 35]]) expect(machineStats(up({ mwsuck: step })).waterRate).toBe(v);
  const t = machineStats(up({ mwsuck: 3 })); expect(t.look).toBe(0); expect(t.suckRate).toBe(15); expect(t.waterMax).toBe(0);
  const u = up(), w = { money: 99999 };
  expect(buy(u, 'mwsuck', 'hangar', w)).toEqual({ ok: false, reason: 'station' }); expect(buy(u, 'mwsuck', 'cranebench', w)).toEqual({ ok: true }); expect(w.money).toBe(99999 - 1500); expect(machineStats(u).waterRate).toBe(14);
});
test('sanitize: 0 without the key, clamped 0..3', () => {
  expect(sanitizeUpgrades({ levels: { mwsuck: 2 } }).levels.mwsuck).toBe(0); expect(sanitizeUpgrades({ levels: { machine: 1, mwsuck: 9 } }).levels.mwsuck).toBe(3); expect(sanitizeUpgrades({ levels: { machine: 1, mwsuck: -2 } }).levels.mwsuck).toBe(0);
  expect(sanitizeUpgrades({ levels: { mreach: 2, mspeed: 1, mengine: 3, msuck: 1 } }).levels).toMatchObject({ mreach: 0, mspeed: 0, mengine: 0, msuck: 0 });
  expect(sanitizeUpgrades({ levels: { machine: 1, mreach: 9, mspeed: -1, mengine: 2, msuck: 1 } }).levels).toMatchObject({ mreach: 3, mspeed: 0, mengine: 2, msuck: 1 });
});
test('the look counts seven ladders: medium from 5 steps, giant from 11', () => {
  expect(MACHINE.lookAt).toEqual([5, 11]);
  const look = (lv) => machineStats(up(lv)).look;
  expect(look({ mbed: 3, mgrab: 1 })).toBe(0); expect(look({ mbed: 3, mgrab: 2 })).toBe(1);
  expect(look({ mreach: 3, mspeed: 1 })).toBe(0); expect(look({ mreach: 3, mspeed: 2 })).toBe(1); expect(look({ mengine: 2, msuck: 3 })).toBe(1);
  expect(look({ mbed: 3, mgrab: 3, mtank: 3, mreach: 1 })).toBe(1); // 10 steps
  expect(look({ mbed: 3, mgrab: 3, mtank: 3, mreach: 2 })).toBe(2); // 11 steps
  expect(look({ mbed: 3, mgrab: 3, mtank: 3, mreach: 3, mspeed: 3, mengine: 3, msuck: 3 })).toBe(2);
  expect(look({ mreach: 3, mspeed: 3, mengine: 3, msuck: 2 })).toBe(2);
});
test('reach does not come from the look any more', () => {
  const giant = machineStats(up({ mbed: 3, mgrab: 3, mtank: 3, mengine: 2 }));
  expect(giant.look).toBe(2); expect(giant.reach).toBe(6);
  expect(machineStats(up({ mreach: 3 })).look).toBe(0); expect(machineStats(up({ mreach: 3 })).reach).toBe(18);
  for (const l of MACHINE.looks) expect(l.reach).toBeUndefined();
});

const flat = { groundHeight: () => 0.5 };
const park = () => { const m = newMachine(); parkMachine(m, new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), 100); m.fuel = 100; return m; };
test('driving speed and reverse follow the engine ladder (old ms without the fields still drive at 11 / 5)', () => {
  for (const [step, sp] of [[0, 11], [1, 13], [3, 17]]) {
    const m = park(), ms = machineStats(up({ mengine: step })), s0 = m.pos.clone();
    driveMachine(m, { moveX: 0, moveZ: 1 }, 1, flat, { ...ms, radius: 1.5 }, []); expect(groundDistance(s0, m.pos)).toBeCloseTo(sp, 1);
    const b = park(); driveMachine(b, { moveX: 0, moveZ: -1 }, 1, flat, { ...ms, radius: 1.5 }, []); expect(groundDistance(s0, b.pos)).toBeCloseTo(sp * 5 / 11, 1);
  }
  const m = park(), s0 = m.pos.clone(); driveMachine(m, { moveX: 0, moveZ: 1 }, 1, flat, { radius: 1.5 }, []); expect(groundDistance(s0, m.pos)).toBeCloseTo(11, 1);
});
test('suction and fuel suction follow the suction ladder; the grab time follows the crane ladder', () => {
  const ms = machineStats(up({ msuck: 3, mspeed: 3, mbed: 3, mtank: 3 })), m = park(); m.bed = 0;
  suckSand(m, { pile: 1000 }, 0.5, ms); expect(m.bed).toBeCloseTo(30, 6);
  const f = park(); f.fuel = 0.5; const c = { fuel: 100 }; suckFuel(f, c, 1, ms); expect(f.fuel - 0.5).toBeCloseTo(20, 6);
  const g = park(); g.bed = 10; startGrab(g, ms); expect(g.grabT).toBe(0.35);
  const h = park(); h.bed = 10; startGrab(h, { grab: 20 }); expect(h.grabT).toBe(MACHINE.grabTime);
  const r = park(); r.bed = 10; r.grabLoad = 5; const far = dirFromPole(15, 0.3); expect(grabBlock(r, flat, far, machineStats(up()))).toBe('reach'); expect(grabBlock(r, flat, far, machineStats(up({ mreach: 2 })))).toBe('reach'); expect(grabBlock(r, flat, far, machineStats(up({ mreach: 3 })))).toBe(null);
});

test('canEnter: from any side within 1.5 m of the circle edge, but not under the tarp, not through a wall', () => {
  const ms = machineStats(up({ mbed: 3, mgrab: 3, mtank: 3, mreach: 3, mspeed: 3, mengine: 3, msuck: 3 })); // giant, radius 3.2
  const m = newMachine(); parkMachine(m, hangarPoint(0, 0), hangarPoint(0, 5), 100);
  const at = (x, z) => hangarPoint(x, z).multiplyScalar(R);
  expect(ms.radius).toBe(3.2);
  expect(canEnter(at(0, 4.6), m, ms)).toBe(true); // in front
  expect(canEnter(at(0, -4.6), m, ms)).toBe(true); // behind
  expect(canEnter(at(-4.6, 0), m, ms)).toBe(true); // the side
  expect(canEnter(at(4.8, 0), m, ms)).toBe(false); // 1.6 m off the edge
  const cov = machineStats(newUpgrades()); expect(canEnter(at(0, 2.5), m, cov)).toBe(false); // covered (no key)
  const unplaced = newMachine(); expect(canEnter(at(0, 4.6), unplaced, ms)).toBe(false);
  // a wall between: a player outside the hangar's back wall next to the machine cannot get in, even within range
  const small = { ...ms, radius: 1.5 }, m2 = newMachine(); parkMachine(m2, hangarPoint(0, -4), hangarPoint(0, 5), 100); // machine 4 m behind the middle: its centre 1.9 m from the back wall
  expect(canEnter(at(0, -7.1), m2, { ...small, radius: 3.2 })).toBe(false); expect(hangarLocal(at(0, -7.1)).z).toBeLessThan(-HANGAR.hd);
});

test('the crane bench stands inside the hangar, is solid, clear of the machine, the counter and the way in', () => {
  const [bx, bz] = CRANEBENCH.stand;
  expect(Math.abs(CRANEBENCH.x)).toBeLessThan(HANGAR.hw - HANGAR.t); expect(Math.abs(CRANEBENCH.z)).toBeLessThan(HANGAR.hd - HANGAR.t);
  expect(blocked(hangarPoint(CRANEBENCH.x, CRANEBENCH.z), 0)).toBe(true); // the bench itself
  expect(blocked(hangarPoint(CRANEBENCH.x, CRANEBENCH.z - 0.9), 0)).toBe(true);
  expect(blocked(CRANEBENCH_DIR, 0)).toBe(false); // the spot in front of it is free
  expect(moveBlocked(hangarPoint(CRANEBENCH.stand[0], CRANEBENCH.stand[1]), hangarPoint(CRANEBENCH.x, CRANEBENCH.z), 0)).toBe(true); // can't walk into it
  expect(groundDistance(CRANEBENCH_DIR, HANGAR_MENU_DIR)).toBeGreaterThan(1.3 + 1.4 + 0.5); // the two use circles stay apart
  // clear of the giant machine's parking circle (3.2 m, with a walking gap)
  const bl = hangarLocal(hangarPoint(CRANEBENCH.x, CRANEBENCH.z));
  expect(Math.hypot(bl.x, bl.z)).toBeGreaterThan(3.2 + 1);
  // the machine can still drive out of the door with the giant look: a 3.2 m circle from the parking spot to the door and beyond is never blocked
  for (const z of [0, 1, 2, 3, 4, 5, 6, 8]) expect(blocked(hangarPoint(0, z), 0, OBSTACLES.filter((o) => o.id !== 'hangarDoor'), 3.2)).toBe(false);
});
