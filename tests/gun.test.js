import { test, expect } from 'vitest';
import * as THREE from 'three';
import { GUN, PLANET_RADIUS as R, SCOOP_RANGE } from '../src/config.js';
import { Heightfield } from '../src/world/heightfield.js';
import { dirFromPole } from '../src/world/landmarks.js';
import { newCrabs, spawnCrab } from '../src/game/crabs.js';
import { newUpgrades, statsFor, sanitizeUpgrades } from '../src/game/upgrades.js';
import { SHOP_ITEMS, GUN_SHOP_ITEMS, buyItem, itemState } from '../src/game/shop.js';
import { newInventory, selectSlot, held, unlocked, SLOTS } from '../src/game/inventory.js';
import { newSurvival } from '../src/game/survival.js';
import { spawnState } from '../src/player/controller.js';
import { serialize, deserialize } from '../src/game/save.js';
import {
  newGun, gunStats, newGunShop, sanitizeGunShop, reload, fire, fireBlock, shotDirs, tickBalls, liveBalls, zoomFor, crossRadius, capAmmo, gunToSave, gunFromSave, clearBalls, crabSphere,
} from '../src/game/gun.js';

const lvl = (o = {}) => ({ ...newGunShop(), owned: 1, ...o });
const stOf = (o) => gunStats(lvl(o));
const item = (id) => GUN_SHOP_ITEMS.find((i) => i.id === id);
const lcg = (seed = 3) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const FAR = dirFromPole(500, 1).multiplyScalar(R); // far from the hourglass
const NEAR = dirFromPole(2, 0.3).multiplyScalar(R); // at the hourglass
const UP = new THREE.Vector3(0, 1, 0);
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.dot(b)))) * 180 / Math.PI;

test('prices and order of the gun and every mod ladder', () => {
  const g = GUN_SHOP_ITEMS.filter((i) => i.group === 'gun');
  expect(g.map((i) => [i.id, i.price])).toEqual([['gun', 200], ['mag1', 250], ['mag2', 700], ['mag3', 1800], ['scope1', 300], ['scope2', 900], ['acc1', 250], ['acc2', 800], ['rate1', 300], ['rate2', 900], ['rate3', 2000], ['burst1', 800], ['burst2', 2500], ['power1', 400], ['power2', 1200], ['power3', 3000]]);
  expect(GUN.mag).toEqual([6, 10, 16, 24]); expect(GUN.scope).toEqual([1, 1.5, 2.5]); expect(GUN.acc).toEqual([4, 2, 0.8]); expect(GUN.rate).toEqual([0.6, 0.4, 0.3, 0.25]);
});

test('the gun needs nothing; each mod needs the gun and the step before it; coins are deducted', () => {
  const up = newUpgrades(), w = { money: 100000 };
  expect(itemState(up, w.money, item('gun'))).toBe('ready');
  expect(buyItem(up, w, 'mag1').reason).toBe('locked'); expect(buyItem(up, w, 'burst1').reason).toBe('locked');
  expect(buyItem(up, w, 'gun')).toEqual({ ok: true }); expect(w.money).toBe(99800); expect(buyItem(up, w, 'gun').reason).toBe('owned');
  expect(buyItem(up, w, 'mag2').reason).toBe('locked'); expect(buyItem(up, w, 'rate3').reason).toBe('locked'); expect(buyItem(up, w, 'burst2').reason).toBe('locked');
  for (const id of ['mag1', 'mag2', 'mag3', 'scope1', 'scope2', 'acc1', 'acc2', 'rate1', 'rate2', 'rate3', 'burst1', 'burst2', 'power1', 'power2', 'power3']) expect(buyItem(up, w, id).ok).toBe(true);
  expect(up.shop.gun).toEqual({ owned: 1, mag: 3, scope: 2, acc: 2, rate: 3, burst: 2, power: 3 });
  expect(w.money).toBe(100000 - 200 - 250 - 700 - 1800 - 300 - 900 - 250 - 800 - 300 - 900 - 2000 - 800 - 2500 - 400 - 1200 - 3000);
  expect(buyItem(up, { money: 0 }, 'mag1').reason).toBe('owned');
});
test('a poor player cannot buy the gun', () => { const up = newUpgrades(), w = { money: 199 }; expect(buyItem(up, w, 'gun').reason).toBe('poor'); expect(w.money).toBe(199); });

test('the stats follow the steps: magazine, zoom, spread, rate, splash, balls', () => {
  expect(statsFor(newUpgrades()).gun.owned).toBe(false);
  const a = stOf({}); expect([a.magMax, a.zoom, a.hasScope, a.spread, a.interval, a.splash, a.balls]).toEqual([6, 1, false, 4, 0.6, false, 1]);
  const b = stOf({ mag: 2, scope: 1, acc: 1, rate: 2, burst: 1 }); expect([b.magMax, b.zoom, b.hasScope, b.spread, b.interval, b.splash, b.balls]).toEqual([16, 1.5, true, 2, 0.3, true, 1]);
  const c = stOf({ mag: 3, scope: 2, acc: 2, rate: 3, burst: 2 }); expect([c.magMax, c.zoom, c.spread, c.interval, c.splash, c.balls]).toEqual([24, 2.5, 0.8, 0.25, true, 3]);
});

test('slot 7 is locked until you own the gun; held reads gun', () => {
  const inv = newInventory(), sand = { pile: 0, carried: 0 };
  expect(SLOTS[6]).toEqual({ id: 'gun', key: '7' });
  expect(unlocked(inv, 6)).toBe(false); expect(selectSlot(inv, 6, sand)).toEqual({ ok: false, reason: 'locked' });
  inv.gun = true;
  expect(unlocked(inv, 6)).toBe(true); expect(selectSlot(inv, 6, sand).ok).toBe(true); expect(held(inv)).toBe('gun');
});

test('zoom: none without the scope, 1.5x then 2.5x with it, only while aiming', () => {
  expect(zoomFor(stOf({}), true)).toBe(1);
  expect(zoomFor(stOf({ scope: 1 }), false)).toBe(1); expect(zoomFor(stOf({ scope: 1 }), true)).toBe(1.5); expect(zoomFor(stOf({ scope: 2 }), true)).toBe(2.5);
  expect(crossRadius(stOf({ acc: 2 }), 70, 1, 720)).toBeLessThan(crossRadius(stOf({}), 70, 1, 720)); // a tighter gun: a smaller circle
});

test('reload takes sand from the carry, a ball a sand, never above the magazine', () => {
  const st = stOf({}), gun = newGun(), sand = { pile: 100, carried: 0, sack: 4.7 };
  expect(reload(gun, st, sand, FAR)).toMatchObject({ ok: true, added: 4 }); // whole sand only
  expect(gun.ammo).toBe(4); expect(sand.sack).toBeCloseTo(0.7); expect(sand.pile).toBe(100); // far from the hourglass: the pile is out of reach
  sand.carried = 5;
  expect(reload(gun, st, sand, FAR)).toMatchObject({ ok: true, added: 2 }); // only 2 fit
  expect(gun.ammo).toBe(6); expect(sand.carried).toBe(3);
  expect(reload(gun, st, sand, FAR)).toMatchObject({ ok: false, reason: 'full' });
  gun.ammo = 0; sand.sack = 0; sand.carried = 0;
  expect(reload(gun, st, sand, FAR)).toMatchObject({ ok: false, reason: 'nosand' });
});
test('reload at the hourglass pile fills from the pile, within the scoop range only', () => {
  const st = stOf({ mag: 1 }), gun = newGun(), sand = { pile: 7.9, carried: 0, sack: 0 };
  expect(distanceFromPole(NEAR)).toBeLessThanOrEqual(SCOOP_RANGE);
  expect(reload(gun, st, sand, NEAR)).toMatchObject({ ok: true, added: 7 }); expect(gun.ammo).toBe(7); expect(sand.pile).toBeCloseTo(0.9);
  sand.pile = 50; expect(reload(gun, st, sand, NEAR)).toMatchObject({ ok: true, added: 3 }); expect(gun.ammo).toBe(10); expect(sand.pile).toBe(47); // partial: only what fits
  gun.ammo = 0; const far = dirFromPole(SCOOP_RANGE + 5, 0.3).multiplyScalar(R);
  expect(reload(gun, st, sand, far)).toMatchObject({ ok: false, reason: 'nosand' }); expect(sand.pile).toBe(47);
});
test('reload uses the carry first and tops up from the pile', () => {
  const st = stOf({}), gun = newGun(), sand = { pile: 10, carried: 2, sack: 0 };
  expect(reload(gun, st, sand, NEAR)).toMatchObject({ ok: true, added: 6 }); expect(sand.carried).toBe(0); expect(sand.pile).toBe(6);
});
test('no gun, no reload', () => { expect(reload(newGun(), gunStats(null), { pile: 9, carried: 9 }, NEAR)).toMatchObject({ ok: false, reason: 'locked' }); });
function distanceFromPole(p) { return new THREE.Vector3(0, 1, 0).angleTo(p) * R; }

const view = (pitch = 0) => { const v = dirFromPole(0, 0).clone(); return v; };
const aimAt = (from) => { // a horizontal view at `from` (a point on the planet)
  const up = from.clone().normalize(), t = new THREE.Vector3(0, 1, 0).cross(up).normalize();
  return { up, fwd: t.cross(up).multiplyScalar(-1).normalize() };
};

test('firing uses ammo and respects the rate', () => {
  const st = stOf({}), gun = newGun(); gun.ammo = 3;
  const { up, fwd } = aimAt(FAR), muz = FAR.clone().addScaledVector(up, 1.6);
  expect(fire(gun, st, {}, muz, fwd, up)).toMatchObject({ ok: true, shots: 1 }); expect(gun.ammo).toBe(2); expect(liveBalls(gun)).toBe(1);
  expect(fire(gun, st, {}, muz, fwd, up)).toMatchObject({ ok: false, reason: 'rate' }); expect(gun.ammo).toBe(2);
  tickBalls(gun, st, new Heightfield(), null, up, 0.59); expect(fireBlock(gun, st, {})).toBe('rate');
  tickBalls(gun, st, new Heightfield(), null, up, 0.02); expect(fireBlock(gun, st, {})).toBeNull();
  expect(fire(gun, st, {}, muz, fwd, up).ok).toBe(true); expect(gun.ammo).toBe(1);
  const fast = stOf({ rate: 3 }), g2 = newGun(); g2.ammo = 2; fire(g2, fast, {}, muz, fwd, up); tickBalls(g2, fast, new Heightfield(), null, up, 0.26); expect(fire(g2, fast, {}, muz, fwd, up).ok).toBe(true);
});
test('an empty magazine does not fire', () => { const gun = newGun(), { up, fwd } = aimAt(FAR); expect(fire(gun, stOf({}), {}, FAR, fwd, up)).toMatchObject({ ok: false, reason: 'empty', shots: 0 }); });
test('refuses in the cab, while swimming and without the gun', () => {
  const gun = newGun(); gun.ammo = 5; const { up, fwd } = aimAt(FAR);
  expect(fire(gun, stOf({}), { inCab: true }, FAR, fwd, up)).toMatchObject({ ok: false, reason: 'cab' });
  expect(fire(gun, stOf({}), { swimming: true }, FAR, fwd, up)).toMatchObject({ ok: false, reason: 'swim' });
  expect(fire(gun, gunStats(null), {}, FAR, fwd, up)).toMatchObject({ ok: false, reason: 'locked' });
  expect(gun.ammo).toBe(5); expect(liveBalls(gun)).toBe(0);
});
test('burst 3 fires three balls but uses only one ammo, even with only one left', () => {
  const st = stOf({ burst: 2 }), gun = newGun(); gun.ammo = 2; const { up, fwd } = aimAt(FAR);
  expect(fire(gun, st, {}, FAR, fwd, up)).toMatchObject({ ok: true, shots: 3 }); expect(gun.ammo).toBe(1); expect(liveBalls(gun)).toBe(3);
  gun.cd = 0; expect(fire(gun, st, {}, FAR, fwd, up)).toMatchObject({ ok: true, shots: 3 }); expect(gun.ammo).toBe(0); expect(liveBalls(gun)).toBe(6);
  gun.cd = 0; expect(fire(gun, st, {}, FAR, fwd, up)).toMatchObject({ ok: false, reason: 'empty' }); expect(liveBalls(gun)).toBe(6);
  const one = stOf({ burst: 1 }), g1 = newGun(); g1.ammo = 5; expect(fire(g1, one, {}, FAR, fwd, up).shots).toBe(1); expect(g1.ammo).toBe(4); // (the splash step still fires one ball)
});

test('spread: every ball stays inside the accuracy cone; a better gun is tighter; the fan spreads three balls', () => {
  const { up, fwd } = aimAt(FAR), out = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], rng = lcg(9);
  for (const [acc, deg] of [[0, 4], [1, 2], [2, 0.8]]) {
    let worst = 0, spread = 0;
    for (let i = 0; i < 300; i++) { shotDirs(out, 1, fwd, up, stOf({ acc }), rng); worst = Math.max(worst, angle(out[0], fwd)); spread += angle(out[0], fwd); }
    expect(worst).toBeLessThanOrEqual(deg + 1e-6); expect(worst).toBeGreaterThan(deg * 0.8); expect(spread / 300).toBeGreaterThan(deg * 0.4);
  }
  shotDirs(out, 3, fwd, up, stOf({ acc: 2, burst: 2 }), () => 0); // no randomness: the three balls fan out by the fan angle
  expect(angle(out[0], out[1])).toBeCloseTo(GUN.fan, 1); expect(angle(out[2], out[1])).toBeCloseTo(GUN.fan, 1); expect(angle(out[1], fwd)).toBeCloseTo(0, 3);
});

// ---- balls and crabs ----
const seaSpot = (m, phi) => dirFromPole(m, phi); // a unit direction well out in the sea
const shotAt = (cs, hf, crab, gunSt, muzzleDist = 8, burstDelay = 0) => { // a gun `muzzleDist` m from the crab, aiming straight at it
  const up = crab.dir.clone(), t = new THREE.Vector3(0, 1, 0).cross(up).normalize();
  const gunPos = up.clone().addScaledVector(t, muzzleDist / R).normalize(); // `muzzleDist` m along the ground
  const centre = new THREE.Vector3(); crabSphere(hf, crab, centre);
  const muz = gunPos.clone().multiplyScalar(R + Math.max(0, hf.groundHeight(gunPos)) + 1.6);
  const aim = centre.clone().sub(muz).normalize().addScaledVector(gunPos, 0.0).normalize();
  return { gunPos, muz, aim };
};
test('a ball flies in an arc and hits a crab: one damage and a push away from you', () => {
  const hf = new Heightfield(), cs = newCrabs(lcg()), c = spawnCrab(cs, seaSpot(60, 2), 1); c.state = 'walk';
  const st = stOf({}), gun = newGun(); gun.ammo = 3;
  const { gunPos, muz, aim } = shotAt(cs, hf, c, st, 8);
  // aim a little above the crab so gravity brings the ball down on it
  aim.addScaledVector(gunPos, 0.012).normalize();
  const before = c.dir.clone(), hp = c.hp;
  fire(gun, stOf({ acc: 2 }), {}, muz, aim, gunPos, () => 0.0);
  let hit = false; for (let i = 0; i < 40 && !hit; i++) { const o = tickBalls(gun, st, hf, cs, gunPos, 0.02); hit = o.hits > 0; }
  expect(hit).toBe(true); expect(c.hp).toBe(hp - 1); expect(liveBalls(gun)).toBe(0);
  const moved = Math.acos(Math.min(1, c.dir.dot(before))) * R; expect(moved).toBeGreaterThan(1); expect(moved).toBeLessThan(2); // pushed about 1.5 m
  expect(c.dir.angleTo(gunPos)).toBeGreaterThan(before.angleTo(gunPos)); // ... away from the gun
});
test('a ball that kills a crab reports the kill; the crab goes dead', () => {
  const hf = new Heightfield(), cs = newCrabs(lcg()), c = spawnCrab(cs, seaSpot(60, 2), 0); c.hp = 1;
  const st = stOf({}), gun = newGun(); gun.ammo = 1; const { gunPos, muz, aim } = shotAt(cs, hf, c, st, 6); aim.addScaledVector(gunPos, 0.006).normalize();
  fire(gun, st, {}, muz, aim, gunPos, () => 0);
  let kills = 0; for (let i = 0; i < 40; i++) kills += tickBalls(gun, st, hf, cs, gunPos, 0.02).kills;
  expect(kills).toBe(1); expect(c.state).toBe('dead');
});
test('splash: a hit also hurts crabs within 2 m for half damage (rounded down, at least 1), not farther ones', () => {
  const hf = new Heightfield(), cs = newCrabs(lcg());
  const c = spawnCrab(cs, seaSpot(60, 2), 2), nearC = spawnCrab(cs, seaSpot(60, 2), 2), farC = spawnCrab(cs, seaSpot(60, 2), 2);
  const t = new THREE.Vector3(0, 1, 0).cross(c.dir).normalize();
  nearC.dir.copy(c.dir).addScaledVector(t, 1.5 / R).normalize(); farC.dir.copy(c.dir).addScaledVector(t, 4 / R).normalize();
  const st = stOf({ burst: 1 }), gun = newGun(); gun.ammo = 1;
  const g = new THREE.Vector3(0, 1, 0).cross(c.dir).normalize(); // aim along the row so only the first crab is in line: shoot from the other side
  const gunPos = c.dir.clone().addScaledVector(g, -8 / R).normalize(), centre = new THREE.Vector3(); crabSphere(hf, c, centre);
  const muz = gunPos.clone().multiplyScalar(R + Math.max(0, hf.groundHeight(gunPos)) + 1.6), aim = centre.clone().sub(muz).normalize().addScaledVector(gunPos, 0.012).normalize();
  fire(gun, st, {}, muz, aim, gunPos, () => 0);
  for (let i = 0; i < 40; i++) tickBalls(gun, st, hf, cs, gunPos, 0.02);
  expect(c.hp).toBe(c.hpMax - 1); expect(nearC.hp).toBe(nearC.hpMax - 1); expect(farC.hp).toBe(farC.hpMax);
  // without the splash mod the neighbour is untouched
  const cs2 = newCrabs(lcg()), d = spawnCrab(cs2, seaSpot(60, 2), 2), e = spawnCrab(cs2, seaSpot(60, 2), 2); e.dir.copy(d.dir).addScaledVector(t, 1.5 / R).normalize();
  const g2 = newGun(); g2.ammo = 1; const gp2 = d.dir.clone().addScaledVector(g, -8 / R).normalize(), c2 = new THREE.Vector3(); crabSphere(hf, d, c2);
  const m2 = gp2.clone().multiplyScalar(R + Math.max(0, hf.groundHeight(gp2)) + 1.6), a2 = c2.clone().sub(m2).normalize().addScaledVector(gp2, 0.012).normalize();
  fire(g2, stOf({}), {}, m2, a2, gp2, () => 0); for (let i = 0; i < 40; i++) tickBalls(g2, stOf({}), hf, cs2, gp2, 0.02);
  expect(d.hp).toBe(d.hpMax - 1); expect(e.hp).toBe(e.hpMax);
});
test('a ball that lands in the sea or on the ground makes a puff and changes nothing; a ball dies after its lifetime', () => {
  const hf = new Heightfield(), st = stOf({}), gun = newGun(); gun.ammo = 2;
  const { up, fwd } = aimAt(FAR), muz = FAR.clone().addScaledVector(up, 1.6), cells = hf.changedCells().length;
  const down = fwd.clone().addScaledVector(up, -0.5).normalize();
  fire(gun, st, {}, muz, down, up, () => 0);
  let puffs = 0; for (let i = 0; i < 60; i++) puffs += tickBalls(gun, st, hf, null, up, 0.02).puffs;
  expect(puffs).toBe(1); expect(liveBalls(gun)).toBe(0); expect(gun.puffs[0].water).toBe(true); expect(gun.puffs[0].pos.length()).toBeGreaterThan(R - 0.01);
  expect(hf.changedCells().length).toBe(cells);
  gun.cd = 0; fire(gun, st, {}, muz, up, up, () => 0); // straight up: it comes back down within its 3 s
  let t = 0; while (liveBalls(gun) > 0 && t < 5) { tickBalls(gun, st, hf, null, up, 0.05); t += 0.05; }
  expect(t).toBeLessThanOrEqual(3.1); expect(liveBalls(gun)).toBe(0);
});
test('a fast ball does not tunnel through a crab on a long frame', () => {
  const hf = new Heightfield(), cs = newCrabs(lcg()), c = spawnCrab(cs, seaSpot(60, 2), 1);
  const st = stOf({}), gun = newGun(); gun.ammo = 1; const { gunPos, muz, aim } = shotAt(cs, hf, c, st, 8); aim.addScaledVector(gunPos, 0.012).normalize();
  fire(gun, st, {}, muz, aim, gunPos, () => 0);
  let hits = 0; for (let i = 0; i < 4; i++) hits += tickBalls(gun, st, hf, cs, gunPos, 0.1).hits; // 3.2 m a frame
  expect(hits).toBe(1);
});

test('save: the gun steps and the ammo round trip; old saves load without a gun; the ammo is capped to the magazine', () => {
  const hf = new Heightfield(), up = newUpgrades(); up.shop.gun = { owned: 1, mag: 2, scope: 1, acc: 0, rate: 3, burst: 1, power: 2 };
  const gun = newGun(); gun.ammo = 9;
  const game = { heightfield: hf, player: spawnState(hf), sand: { pile: 1, carried: 0, sack: 0 }, surv: newSurvival(), upgrades: up, gun };
  const back = deserialize(serialize(game), new Heightfield());
  expect(back.upgrades.shop.gun).toEqual({ owned: 1, mag: 2, scope: 1, acc: 0, rate: 3, burst: 1, power: 2 }); expect(back.gun).toEqual({ ammo: 9 });
  const raw = JSON.parse(serialize(game)); delete raw.gun; delete raw.upgrades.shop.gun;
  const old = deserialize(JSON.stringify(raw), new Heightfield());
  expect(old.gun).toEqual({ ammo: 0 }); expect(old.upgrades.shop.gun).toEqual(newGunShop()); expect(statsFor(old.upgrades).gun.owned).toBe(false);
  raw.gun = { ammo: 500 }; raw.upgrades.shop.gun = { owned: 1, mag: 1, scope: 9, acc: -3, rate: 'x', burst: 7, power: 9 };
  const bad = deserialize(JSON.stringify(raw), new Heightfield());
  expect(bad.upgrades.shop.gun).toEqual({ owned: 1, mag: 1, scope: 2, acc: 0, rate: 0, burst: 2, power: 3 }); expect(bad.gun.ammo).toBe(10);
  raw.upgrades.shop.gun = { owned: 0, mag: 3 }; expect(deserialize(JSON.stringify(raw), new Heightfield()).upgrades.shop.gun).toEqual(newGunShop()); // mods without the gun count for nothing
  expect(gunFromSave({ ammo: 3.9 }, gunStats(lvl())).ammo).toBe(3); expect(gunFromSave(null, gunStats(lvl())).ammo).toBe(0); expect(gunToSave({ ammo: 4 })).toEqual({ ammo: 4 });
  const g = newGun(); g.ammo = 20; capAmmo(g, stOf({})); expect(g.ammo).toBe(6); clearBalls(g);
  expect(sanitizeUpgrades({ shop: { gun: { owned: 1 } } }).shop.gun).toEqual({ owned: 1, mag: 0, scope: 0, acc: 0, rate: 0, burst: 0, power: 0 });
});

test('key 7 reaches the hotbar outside admin mode (slot index 6)', async () => {
  const { routeNumberKey, newAdminLayers } = await import('../src/game/admin.js');
  expect(routeNumberKey(false, newAdminLayers(), 6).slot).toBe(6); expect(routeNumberKey(false, newAdminLayers(), 7).slot).toBe(-1);
});

test('Power mod: needs the gun and the step before; damage and speed per step; stat text', () => {
  const up = newUpgrades(), w = { money: 100000 };
  expect(buyItem(up, w, 'power1').reason).toBe('locked'); buyItem(up, w, 'gun');
  expect(buyItem(up, w, 'power2').reason).toBe('locked'); expect(buyItem(up, w, 'power1').ok).toBe(true);
  expect(GUN.powerDmg).toEqual([1, 2, 3, 4]); expect(GUN.powerSpeed).toEqual([32, 45, 60, 80]);
  for (let i = 0; i <= 3; i++) { const s = stOf({ power: i }); expect([s.dmg, s.speed]).toEqual([GUN.powerDmg[i], GUN.powerSpeed[i]]); }
  expect(item('power1').stat).toBe('2 dmg \u00b7 45 m/s'); expect(statsFor(up).gun.dmg).toBe(2); expect(statsFor(up).gun.speed).toBe(45);
});
test('Power mod: a ball launches at the step speed and drops less over 20 m the more power', () => {
  const drop = (power) => {
    const st = stOf({ power }), gun = newGun(); gun.ammo = 1; const { up, fwd } = aimAt(FAR), muz = FAR.clone().addScaledVector(up, 1.6), hf = new Heightfield();
    fire(gun, st, {}, muz, fwd, up, () => 0);
    expect(gun.balls[0].vel.length()).toBeCloseTo(st.speed, 5);
    let t = 0; const b = gun.balls[0]; const start = muz.clone();
    while (b.alive && start.distanceTo(b.pos) < 20 && t < 3) { tickBalls(gun, st, hf, null, up, 0.01); t += 0.01; }
    return b.pos.clone().sub(muz).dot(up); // height gained / lost relative to the muzzle (negative = dropped)
  };
  const d = [0, 1, 2, 3].map(drop);
  expect(d[1]).toBeGreaterThan(d[0]); expect(d[2]).toBeGreaterThan(d[1]); expect(d[3]).toBeGreaterThan(d[2]);
});
test('Power mod: splash is half the ball damage, rounded down, at least 1', () => {
  const run = (power) => {
    const hf = new Heightfield(), cs = newCrabs(lcg());
    const c = spawnCrab(cs, seaSpot(60, 2), 2), nearC = spawnCrab(cs, seaSpot(60, 2), 2); nearC.hpMax = nearC.hp = 20; c.hpMax = c.hp = 20;
    const t = new THREE.Vector3(0, 1, 0).cross(c.dir).normalize(); nearC.dir.copy(c.dir).addScaledVector(t, 1.5 / R).normalize();
    const st = stOf({ burst: 1, power }), gun = newGun(); gun.ammo = 1;
    const gunPos = c.dir.clone().addScaledVector(t, -8 / R).normalize(), centre = new THREE.Vector3(); crabSphere(hf, c, centre);
    const muz = gunPos.clone().multiplyScalar(R + Math.max(0, hf.groundHeight(gunPos)) + 1.6), aim = centre.clone().sub(muz).normalize().addScaledVector(gunPos, 0.006).normalize();
    fire(gun, st, {}, muz, aim, gunPos, () => 0);
    for (let i = 0; i < 60; i++) tickBalls(gun, st, hf, cs, gunPos, 0.02);
    return [20 - c.hp, 20 - nearC.hp];
  };
  expect(run(0)).toEqual([1, 1]); expect(run(1)).toEqual([2, 1]); expect(run(2)).toEqual([3, 1]); expect(run(3)).toEqual([4, 2]);
});
test('Power mod: saves round-trip and old saves read power 0', () => {
  expect(sanitizeGunShop({ owned: 1, power: 3 }).power).toBe(3); expect(sanitizeGunShop({ owned: 1, power: 9 }).power).toBe(3); expect(sanitizeGunShop({ owned: 1, mag: 1 }).power).toBe(0);
  expect(sanitizeUpgrades({ shop: { gun: { owned: 1, mag: 1 } } }).shop.gun.power).toBe(0);
});
