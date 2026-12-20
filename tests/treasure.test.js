import { test, expect } from 'vitest';
import * as THREE from 'three';
import { Heightfield } from '../src/world/heightfield.js';
import { dirFromPole } from '../src/world/landmarks.js';
import { seabedHeight } from '../src/world/seabed.js';
import { makeWall, localToDir, level } from '../src/game/wall.js';
import { TREASURE, PLANET_RADIUS as R, GRID_N } from '../src/config.js';
import { KINDS, KIND_IDS, newTreasure, seeded, valueOf, findInReach, findPoint, pickUp, bagCounts, bagValue, sellOne, sellAll, depthFactor, bagCapacity, bagFull,
  shelfNew, shelfPut, shelfTake, shelfPutKind, heldFind, treasureToSave, treasureFromSave, generateCell, createField, cellOfDir, cellKey, expectedCount, densityAt,
  WALL_INSIDE_AREA, exposure, waterOver, isExposed, placeFinds } from '../src/game/treasure.js';
import { sellFind, sellEverything, shopItem, itemState, buyItem } from '../src/game/shop.js';
import { newUpgrades, statsFor, sanitizeUpgrades } from '../src/game/upgrades.js';
import { serialize, deserialize } from '../src/game/save.js';
import { spawnState } from '../src/player/controller.js';
import { newSurvival } from '../src/game/survival.js';
import { ADMIN_LAYERS, ADMIN_GIFTS, newAdminLayers, toggleAdminLayer, adminLayerLine, adminGiftLine, routeNumberKey } from '../src/game/admin.js';

const CPF = GRID_N / TREASURE.world.cellCells;
const FACE_AREA = 4 * Math.PI * R * R / 6;
const faceCells = (face) => Array.from({ length: CPF * CPF }, (_, i) => face * CPF * CPF + i);

test('the eight kinds, with the designer\'s sell values', () => {
  expect(KINDS.map((k) => [k.id, k.value])).toEqual([['shell', 5], ['bottle', 8], ['coins', 20], ['compass', 35], ['anchor', 60], ['chest', 120], ['idol', 250], ['crown', 600]]);
  expect(KINDS.map((k) => k.rarity)).toEqual(['common', 'common', 'uncommon', 'uncommon', 'rare', 'rare', 'epic', 'legendary']);
  // one colour per tier, from the config
  expect(TREASURE.tiers.common.color).toBe('#e8eef2'); expect(TREASURE.tiers.uncommon.color).toBe('#6ee07a'); expect(TREASURE.tiers.rare.color).toBe('#4aa8ff'); expect(TREASURE.tiers.epic.color).toBe('#d66bff'); expect(TREASURE.tiers.legendary.color).toBe('#ffd24a');
  for (const k of KINDS) expect(TREASURE.tiers[k.rarity].color).toMatch(/^#[0-9a-f]{6}$/);
});

// ---- the treasure on the seabed ----
test('generation is deterministic: the same cell always gives the same finds, other cells give other ones', () => {
  const key = cellOfDir(dirFromPole(300, 1));
  const a = generateCell(key), b = generateCell(key), c = generateCell(cellOfDir(dirFromPole(900, 2)));
  expect(a.length).toBeGreaterThan(0);
  expect(b).toEqual(a);
  expect(c).not.toEqual(a);
  for (const f of a) { expect(KIND_IDS).toContain(f.kind); expect(Math.hypot(...f.dir)).toBeCloseTo(1, 6); expect(cellOfDir({ x: f.dir[0], y: f.dir[1], z: f.dir[2] })).toBe(key); }
  expect(new Set(a.map((f) => f.id)).size).toBe(a.length); // stable, unique ids
  // two fields that walk different ways meet the same finds
  const f1 = createField(), f2 = createField(), p = dirFromPole(400, 0.5);
  f1.update(p, Infinity); f2.update(dirFromPole(380, 0.5), Infinity); f2.update(p, Infinity);
  // f2 also kept cells from where it started, but every cell both have is identical
  for (const [k, fs] of f1.cells) if (f2.cells.has(k)) expect(f2.cells.get(k)).toEqual(fs);
  expect(f1.cells.size).toBeGreaterThan(30); expect([...f1.cells.keys()].every((k) => f2.cells.has(k))).toBe(true);
});

test('no finds on natural land, and none closer together than the spacing', () => {
  // the home island sits at the pole: its cells must hold nothing on the land part
  let n = 0;
  for (const m of [0, 15, 30, 45, 70, 110, 200]) for (const phi of [0, 1.5, 3, 4.6]) {
    for (const f of generateCell(cellOfDir(dirFromPole(m, phi)))) {
      n++;
      expect(f.sea).toBeLessThan(0);
      expect(seabedHeight({ x: f.dir[0], y: f.dir[1], z: f.dir[2] })).toBeLessThan(0);
    }
  }
  expect(n).toBeGreaterThan(20);
  expect(generateCell(cellOfDir(dirFromPole(0, 0)))).toEqual(generateCell(cellOfDir(dirFromPole(0, 0)))); // the pole cell
  const a = generateCell(cellOfDir(dirFromPole(700, 1)));
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
    expect(new THREE.Vector3(...a[i].dir).angleTo(new THREE.Vector3(...a[j].dir)) * R).toBeGreaterThanOrEqual(TREASURE.spacing - 1e-3);
  }
  // a seabed that is all land has no treasure at all
  for (const k of faceCells(2).slice(0, 40)) expect(generateCell(k, () => 0.4)).toEqual([]);
});

// average finds in an area the size of a wall's inside, over a whole cube face of seabed that is `depth` m deep everywhere
function perWall(depth) {
  let n = 0, value = 0;
  for (const k of faceCells(0)) for (const f of generateCell(k, () => -depth)) { n++; value += valueOf(f.kind); }
  return { count: n / FACE_AREA * WALL_INSIDE_AREA, value: value / FACE_AREA * WALL_INSIDE_AREA, kinds: null };
}
test('the density per m2 reproduces the old per-wall table: about 0.4 finds at 0.5 m, 1.1 at 1.0 m and 2 at 1.4 m (more deeper: see the deep band test)', () => {
  expect(WALL_INSIDE_AREA).toBeGreaterThan(20); expect(WALL_INSIDE_AREA).toBeLessThan(25);
  expect(expectedCount(0)).toBeCloseTo(0.44, 2); expect(expectedCount(0.5)).toBeCloseTo(1.1, 2); expect(expectedCount(1)).toBeCloseTo(2.0, 2);
  expect(densityAt(1)).toBeCloseTo(2 / WALL_INSIDE_AREA, 6);
  const shallow = perWall(0.5), mid = perWall(1.0), deep = perWall(1.4);
  expect(shallow.count).toBeGreaterThan(0.44 * 0.9); expect(shallow.count).toBeLessThan(0.44 * 1.1);
  expect(mid.count).toBeGreaterThan(1.1 * 0.9); expect(mid.count).toBeLessThan(1.1 * 1.1);
  expect(deep.count).toBeGreaterThan(2 * 0.9); expect(deep.count).toBeLessThan(2 * 1.1);
  // and the same tier / depth weights: about 92 coins' worth at 3 m and deeper, almost nothing but shells at the island's edge
  expect(deep.value).toBeGreaterThan(75); expect(deep.value).toBeLessThan(115);
  expect(shallow.value).toBeLessThan(4);
});
test('deeper seabed gives more finds and more valuable ones', () => {
  const s = perWall(0.5), m = perWall(1.0), d = perWall(1.72);
  expect(m.count).toBeGreaterThan(s.count); expect(d.count).toBeGreaterThan(m.count);
  expect(m.value).toBeGreaterThan(s.value); expect(d.value).toBeGreaterThan(m.value * 1.5);
  expect(depthFactor(-0.5)).toBe(0); expect(depthFactor(-1.4)).toBe(1); expect(depthFactor(-2.2)).toBeCloseTo(1.5, 6); expect(depthFactor(-3)).toBe(2); expect(depthFactor(-40)).toBe(2);
  // the idol (and the rare kinds) never turn up in shallow water but do in deep
  const kindsAt = (depth) => { const out = {}; for (const k of faceCells(1)) for (const f of generateCell(k, () => -depth)) out[f.kind] = (out[f.kind] || 0) + 1; return out; };
  const sh = kindsAt(0.767), dp = kindsAt(2.04);
  expect(Object.keys(sh).sort()).toEqual(['bottle', 'coins', 'shell']);
  expect(dp.idol).toBeGreaterThan(0); expect(dp.chest).toBeGreaterThan(0); expect(dp.anchor).toBeGreaterThan(0);
  expect(Object.keys(kindsAt(0.5)).sort()).toEqual(['bottle', 'shell']);
  expect(Object.keys(kindsAt(2.328)).includes('crown')).toBe(false);
});

test('deeper than 1.4 m keeps getting a little better: more finds, a bigger rare share, the legendary crown only from about 2.4 m', () => {
  expect(expectedCount(2)).toBeGreaterThan(2.5); expect(expectedCount(2)).toBeLessThan(3);
  expect(expectedCount(1.5)).toBeGreaterThan(expectedCount(1)); expect(expectedCount(2)).toBeGreaterThan(expectedCount(1.5));
  const p3 = perWall(1.4), p5 = perWall(2.04), p8 = perWall(3.0), p10 = perWall(4);
  expect(p5.count).toBeGreaterThan(p3.count * 1.05); expect(p8.count).toBeGreaterThan(p5.count);
  expect(p8.count).toBeGreaterThan(2.65 * 0.9); expect(p8.count).toBeLessThan(2.65 * 1.1);
  expect(p10.count).toBeGreaterThan(2.65 * 0.9); expect(p10.count).toBeLessThan(2.65 * 1.1); // 8 m and deeper is the same
  expect(p8.value).toBeGreaterThan(p3.value * 1.4);
  const share = (depth) => { let rare = 0, all = 0; for (const k of faceCells(1)) for (const f of generateCell(k, () => -depth)) { all++; if (['anchor', 'chest', 'idol', 'crown'].includes(f.kind)) rare++; } return rare / all; };
  expect(share(3.0)).toBeGreaterThan(share(1.4) * 1.1);
  // the crown never lies shallower than about 2.4 m, in any generated cell on any face
  for (const d of [0.5, 1.4, 2.04, 2.328]) for (const face of [0, 1, 2]) for (const k of faceCells(face)) for (const f of generateCell(k, () => -d)) expect(f.kind).not.toBe('crown');
  // ... and in deep water it is about one per 15 to 25 walls (2.5 m and deeper)
  for (const d of [2.52, 3.0, 4]) {
    let crowns = 0; for (const face of [0, 1, 2]) for (const k of faceCells(face)) for (const f of generateCell(k, () => -d)) if (f.kind === 'crown') crowns++;
    const walls = 3 * FACE_AREA / WALL_INSIDE_AREA, perCrown = walls / crowns;
    expect(perCrown).toBeGreaterThan(15); expect(perCrown).toBeLessThan(25);
  }
  // the real seabed: shallow stretches of the real seabed never roll a crown
  expect(depthFactor(-2.36)).toBeCloseTo(1.6, 6); expect(KINDS.find((k) => k.id === 'crown').minF).toBeGreaterThanOrEqual(1.6);
});

test('the field generates lazily around you, a few cells a frame, and forgets what is far away', () => {
  const field = createField(), p = dirFromPole(500, 0.5);
  const waiting = field.update(p, 2);
  expect(waiting).toBeGreaterThan(0); expect(field.cells.size).toBe(2);
  let guard = 0; while (field.update(p, 2) > 0 && guard++ < 500);
  expect(field.cells.size).toBeGreaterThan(30);
  const n = field.list.length; expect(n).toBeGreaterThan(100);
  // everything generated lies within about the radius (plus the cell size) of you
  for (const f of field.list) expect(new THREE.Vector3(...f.dir).angleTo(p) * R).toBeLessThan(TREASURE.world.genRadius + 60);
  // walking far away drops the cells behind
  const far = dirFromPole(1500, 0.5);
  guard = 0; while (field.update(far, 50) > 0 && guard++ < 500);
  for (const f of field.list) expect(new THREE.Vector3(...f.dir).angleTo(far) * R).toBeLessThan(TREASURE.world.dropRadius);
  // and coming back gives exactly the same finds
  guard = 0; while (field.update(p, 50) > 0 && guard++ < 500);
  expect(field.list.length).toBe(n);
});

// ---- seeing and picking up: only what the pumping has uncovered ----
const wallAt = (m, phi = 1, floor = -2) => makeWall(dirFromPole(m, phi), 0.3, { floor, water: 10, cap: 10 });
test('a find fades in over the last half metre of water above it and is pickable once the water is below it', () => {
  const w = wallAt(300), d = localToDir(w, 0.4, 0.2);
  const f = { id: 'x', kind: 'shell', dir: [d.x, d.y, d.z] }, h = -1; // lying 1 m down
  const set = (water) => { w.water = water; };
  set(10); expect(level(w)).toBeCloseTo(0, 6); expect(exposure(f, h, w)).toBeCloseTo(TREASURE.world.shallowAlpha * (1 - 1 / TREASURE.world.shallowDepth), 6); expect(isExposed(f, h, w)).toBe(false); // water 1 m above it
  set(7.5); expect(level(w)).toBeCloseTo(-0.5, 6); expect(waterOver(f, h, w)).toBeCloseTo(0.5, 6);
  expect(exposure(f, h, w)).toBeGreaterThan(0); expect(exposure(f, h, w)).toBeLessThan(0.3); expect(isExposed(f, h, w)).toBe(false);
  set(6.5); const half = exposure(f, h, w); expect(half).toBeGreaterThan(0.4); expect(half).toBeLessThan(0.9);
  set(6.2); expect(exposure(f, h, w)).toBeGreaterThan(half); // rising in view as the level drops
  set(5.5); expect(isExposed(f, h, w)).toBe(false); expect(exposure(f, h, w)).toBeGreaterThan(0.85); // 10 cm to go: nearly fully in view
  set(5.2); expect(level(w)).toBeCloseTo(-0.96, 6); expect(exposure(f, h, w)).toBe(1); expect(isExposed(f, h, w)).toBe(true); // 4 cm to go: within the slack
  set(5); expect(exposure(f, h, w)).toBe(1); expect(isExposed(f, h, w)).toBe(true);
  set(0); expect(isExposed(f, h, w)).toBe(true);
  // out in the open sea they stay hidden when the ground is above the water (sand thrown over the sea), and are never pickable
  expect(exposure(f, 0.2, null)).toBe(0); expect(isExposed(f, -0.4, null)).toBe(false); expect(isExposed(f, 0.2, null)).toBe(false);
  // but one a wall already uncovered stays uncovered after the wall is gone
  const seen = new Set(['x']);
  expect(exposure(f, 0.2, null, seen)).toBe(1); expect(isExposed(f, 0.2, null, seen)).toBe(true);
  // a find outside the wall is not helped by the wall's pumping
  const out = localToDir(w, 9, 0), g = { id: 'y', kind: 'shell', dir: [out.x, out.y, out.z] };
  set(0); expect(isExposed(g, -1, w)).toBe(false);
  // nor is one under the bags
  const band = localToDir(w, w.apothem, 0), b = { id: 'z', kind: 'shell', dir: [band.x, band.y, band.z] };
  expect(exposure(b, -1, w)).toBe(0); expect(isExposed(b, -1, w)).toBe(false);
});

test('a find under shallow water shows faintly (open sea and wet wall), without being pickable or seen', () => {
  const W = TREASURE.world, seen = new Set();
  const f = { id: 'q', kind: 'shell', dir: [0, 1, 0] };
  // open sea
  expect(exposure(f, -0.01, null, seen)).toBeCloseTo(W.shallowAlpha, 1);
  const mid = exposure(f, -0.6, null, seen); expect(mid).toBeGreaterThan(0); expect(mid).toBeLessThan(W.shallowAlpha);
  expect(exposure(f, -0.3, null, seen)).toBeGreaterThan(mid); // fainter the deeper it lies
  expect(exposure(f, -W.shallowDepth, null, seen)).toBe(0); expect(exposure(f, -2, null, seen)).toBe(0);
  expect(exposure(f, 0.2, null, seen)).toBe(0); // dry ground that no wall uncovered stays hidden
  for (const h of [-0.01, -0.6, -1.1]) { expect(isExposed(f, h, null, seen)).toBe(false); expect(exposure(f, h, null, seen)).toBeLessThanOrEqual(W.shallowAlpha); }
  expect(seen.size).toBe(0); // exposure never writes `seen`
  // inside a wall that still holds water: faint when shallow, hidden when deep, 1 once drained
  const w = wallAt(300), d = localToDir(w, 0.4, 0.2), g = { id: 'r', kind: 'shell', dir: [d.x, d.y, d.z] }, h = -1;
  w.water = 10; expect(waterOver(g, h, w)).toBeCloseTo(1, 6); expect(exposure(g, h, w, seen)).toBeGreaterThan(0); expect(exposure(g, h, w, seen)).toBeLessThan(W.shallowAlpha);
  expect(exposure(g, -2, w, seen)).toBe(0); expect(isExposed(g, h, w, seen)).toBe(false);
  w.water = 5; expect(exposure(g, h, w, seen)).toBe(1); expect(isExposed(g, h, w, seen)).toBe(true); // draining still goes to 1
  w.water = 6.2; expect(exposure(g, h, w, seen)).toBeGreaterThan(W.shallowAlpha); // the reveal wins over the faint look
  // under the bags: hidden
  const band = localToDir(w, w.apothem, 0), b = { id: 's', kind: 'shell', dir: [band.x, band.y, band.z] };
  expect(exposure(b, -0.3, w, seen)).toBe(0);
  expect(seen.size).toBe(0);
});

test('findInReach only finds uncovered finds: in a wall once pumped, never in the open sea, never ones already collected', () => {
  const hf = new Heightfield(), t = newTreasure();
  const w = wallAt(300, 1, -3); hf.setWall(w);
  const d = localToDir(w, 0.5, 0), h = hf.groundHeight(d);
  expect(h).toBeLessThan(-0.3);
  w.floor = h - 0.2;
  const f = { id: 'g1', kind: 'chest', dir: [d.x, d.y, d.z] };
  const pos = new THREE.Vector3(), stand = (x, y) => { const s = localToDir(w, x, y); return pos.copy(s).multiplyScalar(R + hf.groundHeight(s)); };
  const fwd = () => { const v = new THREE.Vector3(d.x, d.y, d.z).sub(pos); v.addScaledVector(pos.clone().normalize(), -v.dot(pos.clone().normalize())); return v.normalize(); };
  stand(-0.6, 0); // standing inside the wall, a metre and a bit from the find
  w.water = 10; expect(findInReach(t, hf, pos, fwd(), [f])).toBeNull(); // sea over it
  w.water = 5; expect(findInReach(t, hf, pos, fwd(), [f])).toBeNull(); // pumping, water still above
  w.water = 0; expect(findInReach(t, hf, pos, fwd(), [f])).toBe(f); // dry
  t.finds.push(f); expect(findInReach(t, hf, pos, fwd(), [])).toBe(f); // a loose find works too
  t.finds.length = 0;
  t.collected.add('g1'); expect(findInReach(t, hf, pos, fwd(), [f])).toBeNull(); // already taken
  t.collected.clear();
  hf.setWall(null); expect(findInReach(t, hf, pos, fwd(), [f])).toBeNull(); // no wall: the open sea covers it again
});

test('pickup: in reach and roughly in front, nearest first; it goes into the bag', () => {
  const hf = new Heightfield(), t = newTreasure();
  const home = dirFromPole(30, 1); // on the dry island
  const f = { id: 'a', kind: 'idol', dir: [home.x, home.y, home.z] };
  t.finds.push(f); t.seen.add('a'); // a loose find that is already uncovered
  const pos = new THREE.Vector3();
  const stand = (m, phi = 1) => { const d = dirFromPole(m, phi); return pos.copy(d).multiplyScalar(R + hf.groundHeight(d)); };
  const fwdTo = (m) => { const a = dirFromPole(m, 1), b = dirFromPole(30, 1); const v = b.clone().sub(a); v.addScaledVector(a, -v.dot(a)); return v.normalize(); };
  expect(findInReach(t, hf, stand(28.5), fwdTo(28.5))).toBe(f); // 1.5 m away, looking at it
  expect(findInReach(t, hf, stand(28.5), fwdTo(28.5).negate())).toBeNull(); // looking away
  expect(findInReach(t, hf, stand(20), fwdTo(20))).toBeNull(); // too far
  expect(findInReach(t, hf, stand(29.7), fwdTo(29.7).negate())).toBe(f); // right at your feet always counts
  expect(pickUp(t, 'zzz')).toBeNull();
  expect(pickUp(t, 'a')).toBe('idol'); // a loose find can be taken by id
  expect(t.finds).toEqual([]); expect(t.bag).toEqual(['idol']);
  expect(findInReach(t, hf, stand(29.5), fwdTo(29.5))).toBeNull();
});

test('a collected seabed find never respawns: not after the cell is generated again, not after a save', () => {
  const key = cellOfDir(dirFromPole(500, 1)), t = newTreasure();
  const [first, second] = generateCell(key);
  expect(pickUp(t, first, 3)).toBe(first.kind);
  expect(t.collected.has(first.id)).toBe(true); expect(t.finds).toEqual([]); expect(t.bag).toEqual([first.kind]);
  expect(pickUp(t, first, 3)).toBeNull(); // the same find cannot be taken twice
  expect(t.bag.length).toBe(1);
  // the cell is generated again (as when you walk back): the find is still in it, but it is remembered as taken
  const again = generateCell(key); expect(again.map((f) => f.id)).toContain(first.id);
  const back = treasureFromSave(JSON.parse(JSON.stringify(treasureToSave(t))));
  expect(back.collected.has(first.id)).toBe(true); expect(back.collected.has(second.id)).toBe(false);
  expect(pickUp(back, again.find((f) => f.id === first.id), 3)).toBeNull();
  expect(pickUp(back, again.find((f) => f.id === second.id), 3)).toBe(second.kind);
  // and a full bag leaves it lying there
  const t2 = newTreasure(); expect(pickUp(t2, first, 0)).toBeNull(); expect(t2.collected.size).toBe(0);
});

test('finds rest on top of the ground, wherever it is (sand that rises under them lifts them)', () => {
  const hf = new Heightfield(), d = dirFromPole(60, 1), f = { id: 'a', kind: 'shell', dir: [d.x, d.y, d.z] }, p = { x: 0, y: 0, z: 0 };
  findPoint(f, hf, p); const r0 = Math.hypot(p.x, p.y, p.z);
  hf.addSand(d, 40, 4);
  findPoint(f, hf, p); expect(Math.hypot(p.x, p.y, p.z)).toBeGreaterThan(r0 + 0.1);
});

test('the bag holds one find until you buy a net: the pickup is refused when it is full, selling or the shelf frees room', () => {
  const t = newTreasure(), w = { money: 0 };
  const fs = [{ id: 'a', kind: 'shell', dir: [0, 1, 0] }, { id: 'b', kind: 'idol', dir: [0, 1, 0] }, { id: 'c', kind: 'shell', dir: [0, 1, 0] }];
  t.finds.push(...fs);
  const up = newUpgrades();
  expect(statsFor(up).bagMax).toBe(1); expect(bagCapacity(0)).toBe(1);
  expect(pickUp(t, fs[0], statsFor(up).bagMax)).toBe('shell');
  expect(bagFull(t, 1)).toBe(true);
  expect(pickUp(t, fs[1], 1)).toBeNull(); expect(t.finds.map((f) => f.id)).toEqual(['b', 'c']); expect(t.bag).toEqual(['shell']);
  sellOne(t, w, 'shell'); expect(bagFull(t, 1)).toBe(false);
  expect(pickUp(t, fs[1], 1)).toBe('idol');
  expect(shelfPut(t, 'idol')).toBe('idol'); expect(pickUp(t, fs[2], 1)).toBe('shell'); // the shelf freed a place
});
test('the net upgrade: three steps in order, 30 / 80 / 160 coins, carry 3 / 6 / 10, saved and loaded (old saves: none)', () => {
  const up = newUpgrades(), w = { money: 1000 };
  expect(up.shop.net).toBe(0);
  const items = ['net1', 'net2', 'net3'].map(shopItem);
  expect(items.map((i) => [i.name, i.price])).toEqual([['Small net', 30], ['Fishing net', 80], ['Big net', 160]]);
  expect(itemState(up, 1000, items[1])).toBe('locked'); expect(itemState(up, 10, items[0])).toBe('poor'); expect(itemState(up, 30, items[0])).toBe('ready');
  expect(buyItem(up, w, 'net2')).toEqual({ ok: false, reason: 'locked' });
  for (const [id, cap, left] of [['net1', 3, 970], ['net2', 6, 890], ['net3', 10, 730]]) {
    expect(buyItem(up, w, id)).toEqual({ ok: true }); expect(w.money).toBe(left); expect(statsFor(up).bagMax).toBe(cap);
  }
  expect(buyItem(up, w, 'net3')).toEqual({ ok: false, reason: 'owned' });
  const heightfield = new Heightfield();
  const g = { heightfield, player: spawnState(heightfield), sand: { pile: 1, carried: 0, sack: 0 }, surv: newSurvival(), upgrades: up };
  const back = deserialize(serialize(g), new Heightfield());
  expect(back.upgrades.shop.net).toBe(3); expect(statsFor(back.upgrades).bagMax).toBe(10);
  const old = JSON.parse(serialize(g)); delete old.upgrades.shop.net;
  expect(deserialize(JSON.stringify(old), new Heightfield()).upgrades.shop.net).toBe(0);
  expect(sanitizeUpgrades({ shop: { net: 99 } }).shop.net).toBe(3); expect(sanitizeUpgrades({ shop: { net: -2 } }).shop.net).toBe(0); expect(sanitizeUpgrades({ shop: { net: 'x' } }).shop.net).toBe(0);
});

test('bag value and selling: coins go to the wallet', () => {
  const t = newTreasure(), w = { money: 10 };
  t.bag.push('shell', 'shell', 'anchor', 'chest', 'bottle');
  expect(bagValue(t)).toBe(5 + 5 + 60 + 120 + 8);
  expect(bagCounts(t)).toEqual([{ kind: 'shell', count: 2 }, { kind: 'bottle', count: 1 }, { kind: 'anchor', count: 1 }, { kind: 'chest', count: 1 }]);
  expect(sellOne(t, w, 'shell')).toBe(5); expect(w.money).toBe(15); expect(t.bag.filter((k) => k === 'shell').length).toBe(1);
  expect(sellFind(t, w, 'idol')).toEqual({ ok: false }); expect(w.money).toBe(15);
  expect(sellFind(t, w, 'chest')).toEqual({ ok: true, coins: 120 }); expect(w.money).toBe(135);
  expect(sellEverything(t, w)).toEqual({ ok: true, coins: 5 + 60 + 8 }); expect(w.money).toBe(208);
  expect(t.bag).toEqual([]);
  expect(sellEverything(t, w)).toEqual({ ok: false }); expect(sellAll(t, w)).toBe(0);
});

test('what is in your hand: the find picked up last; a bare hand when the bag is empty', () => {
  const t = newTreasure();
  expect(heldFind(t)).toBeNull();
  t.bag.push('shell'); expect(heldFind(t)).toBe('shell');
  t.bag.push('idol'); expect(heldFind(t)).toBe('idol');
  t.bag.pop(); expect(heldFind(t)).toBe('shell');
  t.bag.length = 0; expect(heldFind(t)).toBeNull();
});

test('the shelf: put one item on its spot (one per kind), take it back into the bag (only with room)', () => {
  const t = newTreasure();
  expect(shelfNew(t)).toEqual([]); expect(shelfPut(t, 'shell')).toBeNull(); expect(shelfPutKind(t, null)).toBeNull();
  t.bag.push('shell', 'shell', 'idol', 'coins');
  expect(shelfNew(t)).toEqual(['shell', 'coins', 'idol']);
  expect(shelfPutKind(t, 'idol')).toBe('idol'); // aimed at an empty spot you have the kind for
  expect(shelfPutKind(t, 'anchor')).toBe('coins'); // aimed at a spot you can't fill: the newest kind you carry
  expect(shelfPutKind(t, null)).toBe('coins');
  expect(shelfPut(t, 'idol')).toBe('idol'); expect(t.shelf).toEqual(['idol']); expect(t.bag).toEqual(['shell', 'shell', 'coins']);
  expect(shelfPut(t, 'idol')).toBeNull(); // not in the bag any more
  t.bag.push('idol'); expect(shelfPut(t, 'idol')).toBeNull(); // one per spot: a second idol stays in the bag
  expect(t.shelf).toEqual(['idol']); expect(shelfPutKind(t, 'idol')).not.toBe('idol');
  expect(shelfPut(t, 'shell')).toBe('shell'); expect(t.bag).toEqual(['shell', 'coins', 'idol']); expect(shelfNew(t)).toEqual(['coins']);
  // taking back
  t.bag.length = 0;
  expect(shelfTake(t, 'anchor', 3)).toBeNull(); // not on the shelf
  expect(shelfTake(t, 'idol', 3)).toBe('idol'); expect(t.shelf).toEqual(['shell']); expect(t.bag).toEqual(['idol']); expect(heldFind(t)).toBe('idol'); // and it is in your hand
  expect(shelfTake(t, 'shell', 1)).toBeNull(); expect(t.shelf).toEqual(['shell']); expect(t.bag).toEqual(['idol']); // the bag is full (max 1): it stays on the shelf
  expect(shelfTake(t, 'shell', 2)).toBe('shell'); expect(t.shelf).toEqual([]); expect(t.bag).toEqual(['idol', 'shell']);
});

test('treasure survives a save: loose finds, bag, shelf and the ids you collected; old saves have none', () => {
  const heightfield = new Heightfield(), treasure = newTreasure();
  treasure.finds.push({ id: 'x', kind: 'chest', dir: [0, 1, 0] });
  const [a, b] = generateCell(cellOfDir(dirFromPole(500, 1)));
  pickUp(treasure, a, 5); pickUp(treasure, b, 5);
  treasure.bag.push('coins'); treasure.shelf.push('idol', 'anchor');
  const g = { heightfield, player: spawnState(heightfield), sand: { pile: 1, carried: 0, sack: 0 }, surv: newSurvival(), treasure };
  const back = deserialize(serialize(g), new Heightfield());
  expect(back.treasure).toEqual(treasureFromSave(treasureToSave(treasure)));
  expect(back.treasure.finds.length).toBe(1); expect(back.treasure.bag).toEqual([a.kind, b.kind, 'coins']); expect(back.treasure.shelf).toEqual(['idol', 'anchor']);
  expect([...back.treasure.collected].sort()).toEqual([a.id, b.id].sort());
  const old = JSON.parse(serialize(g)); delete old.treasure;
  expect(deserialize(JSON.stringify(old), new Heightfield()).treasure).toEqual(newTreasure());
  // junk is dropped, not loaded
  const junk = treasureFromSave({ finds: [{ id: 1 }, { id: 'a', kind: 'nope', dir: [0, 1, 0] }], bag: ['shell', 'bogus', 7], shelf: ['idol', 'idol'], collected: ['k', 3] });
  expect(junk).toEqual({ finds: [], bag: ['shell'], shelf: ['idol'], collected: new Set(['k']), seen: new Set() });
  expect(treasureFromSave(null)).toEqual(newTreasure());
});

test('old saves (rolled spots, loose finds, a drained wall) still load: the loose finds stay, nothing crashes', () => {
  const heightfield = new Heightfield(), w = wallAt(300, 1, -2); w.water = 0;
  heightfield.setWall(w);
  const g = { heightfield, player: spawnState(heightfield), sand: { pile: 1, carried: 0, sack: 0 }, surv: newSurvival() };
  const oldSave = JSON.parse(serialize(g));
  oldSave.treasure = { finds: [{ id: '5_6_7:0', kind: 'shell', dir: [0, 1, 0] }], bag: ['coins'], shelf: ['idol'], rolled: ['5_6_7', 'a_b'] };
  const back = deserialize(JSON.stringify(oldSave), new Heightfield());
  expect(back.wall).not.toBeNull();
  expect(back.treasure.finds.map((f) => f.id)).toEqual(['5_6_7:0']); expect(back.treasure.bag).toEqual(['coins']); expect(back.treasure.shelf).toEqual(['idol']);
  expect(back.treasure.collected.size).toBe(0); expect(back.treasure.rolled).toBeUndefined();
  const none = JSON.parse(serialize(g)); delete none.treasure;
  expect(deserialize(JSON.stringify(none), new Heightfield()).treasure).toEqual(newTreasure());
});

test('debug drops: loose finds inside a wall, spread out', () => {
  const w = wallAt(300), fs = placeFinds(w, ['shell', 'idol', 'coins'], seeded('t'), 'k');
  expect(fs.length).toBe(3); expect(new Set(fs.map((f) => f.id)).size).toBe(3);
  for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) expect(new THREE.Vector3(...fs[a].dir).angleTo(new THREE.Vector3(...fs[b].dir)) * R).toBeGreaterThan(TREASURE.spacing - 0.05);
});

test('admin keys: 1 grid, 2 treasure; they never reach the hotbar while admin is on', () => {
  const l = newAdminLayers();
  expect(l).toEqual({ grid: true, treasure: false });
  expect(ADMIN_LAYERS.map((x) => x.id)).toEqual(['grid', 'treasure']);
  expect(adminLayerLine(l)).toBe('1 Grid ✓ · 2 Treasure glow ✗');
  expect(routeNumberKey(true, l, 1)).toEqual({ slot: -1, toggled: 'treasure', gift: null }); expect(l.treasure).toBe(true);
  expect(routeNumberKey(true, l, 0)).toEqual({ slot: -1, toggled: 'grid', gift: null }); expect(l.grid).toBe(false);
  expect(adminLayerLine(l)).toBe('1 Grid ✗ · 2 Treasure glow ✓');
  expect(routeNumberKey(true, l, 7)).toEqual({ slot: -1, toggled: null, gift: ADMIN_GIFTS[5] }); // key 8: the sea monster -100 (step 7 task 3)
  expect(routeNumberKey(true, l, 9)).toEqual({ slot: -1, toggled: null, gift: ADMIN_GIFTS[7] }); expect(ADMIN_GIFTS[7]).toMatchObject({ id: 'ending' }); // key 0: replay the ending (step 7 task 4)
  expect(routeNumberKey(true, l, 10)).toEqual({ slot: -1, toggled: null, gift: null }); // no layer or gift there
  expect(routeNumberKey(false, l, 9)).toEqual({ slot: -1, toggled: null, gift: null }); // key 0 never reaches the hotbar
  expect(routeNumberKey(true, l, -1)).toEqual({ slot: -1, toggled: null, gift: null });
  expect(toggleAdminLayer(l, 8)).toBeNull();
  // not in admin mode: slots 1..5 reach the hotbar, nothing toggles
  const before = { ...l };
  expect(routeNumberKey(false, l, 1)).toEqual({ slot: 1, toggled: null, gift: null }); expect(routeNumberKey(false, l, 4)).toEqual({ slot: 4, toggled: null, gift: null });
  expect(routeNumberKey(false, l, 5)).toEqual({ slot: 5, toggled: null, gift: null }); expect(routeNumberKey(false, l, 7)).toEqual({ slot: -1, toggled: null, gift: null }); expect(l).toEqual(before);
});


test('admin keys 3 and 4 give 1000 coins and 1000 sand (and never reach the hotbar)', () => {
  const l = newAdminLayers();
  expect(routeNumberKey(true, l, 2)).toEqual({ slot: -1, toggled: null, gift: ADMIN_GIFTS[0] }); expect(ADMIN_GIFTS[0]).toMatchObject({ id: 'coins', amount: 1000 });
  expect(routeNumberKey(true, l, 3)).toEqual({ slot: -1, toggled: null, gift: ADMIN_GIFTS[1] }); expect(ADMIN_GIFTS[1]).toMatchObject({ id: 'sand', amount: 1000 });
  expect(routeNumberKey(false, l, 2).gift).toBeNull();
  expect(adminGiftLine()).toBe('3 +1000 coins \u00b7 4 +1000 sand \u00b7 5 dusk / morning \u00b7 6 islet / lair dock / home \u00b7 7 +500 vortex / +1000 hole \u00b7 8 -100 sea monster \u00b7 9 build barricade \u00b7 0 replay ending');
});
