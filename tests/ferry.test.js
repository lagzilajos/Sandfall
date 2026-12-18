import { test, expect } from 'vitest';
import * as THREE from 'three';
import { DOCKS, ABYSS_OPEN, deckHeight, deckLocal, ferryBlock, dockAt, truckOnPad, ferryHint, rideTarget, ridePhase, seaPoint, adminFerryDock } from '../src/game/ferry.js';
import { FERRY, PLANET, PLANET_RADIUS as R, LAIR } from '../src/config.js';
import { Heightfield } from '../src/world/heightfield.js';
import { HUT_DIR, EVAPORATOR_DIR, GUNSHOP_DIR, POND_DIR, HANGAR_DIR, PALM_SPOTS, LAIR_DIR, dirFromPole, groundDistance } from '../src/world/landmarks.js';
import { OBSTACLES, JETTY_OBSTACLES, blocked } from '../src/world/collision.js';
import { newPlanet } from '../src/game/planet.js';
import { spawnState, stepPlayer } from '../src/player/controller.js';
import { SPOTS } from '../src/game/stations.js';

const hf = new Heightfield();
const at = (d, h = 0) => d.clone().multiplyScalar(R + h);

test('the ferry is locked until The Abyss is open', () => {
  expect(ABYSS_OPEN).toBe(PLANET.goals.length + 1);
  const p = newPlanet();
  for (let o = 1; o < ABYSS_OPEN; o++) { p.open = o; expect(ferryBlock(p.open)).toBe('locked'); expect(ferryHint(DOCKS.home, p.open)).toBe('Opens with The Abyss'); }
  p.open = ABYSS_OPEN; expect(ferryBlock(p.open)).toBe(null);
  expect(ferryHint(DOCKS.home, ABYSS_OPEN)).toBe('E \u2014 take the ferry');
  expect(ferryHint(DOCKS.lair, ABYSS_OPEN)).toBe('E \u2014 ferry home');
});
test('the home dock: on the island beach toward compass 5.2, clear of the stations, palms and water stations; its pad is dry land, the deck reaches out over the sea', () => {
  const d = DOCKS.home;
  expect(groundDistance(d.pad, dirFromPole(0))).toBeCloseTo(FERRY.pad.home, 1);
  for (const sp of [HUT_DIR, EVAPORATOR_DIR, GUNSHOP_DIR, POND_DIR, HANGAR_DIR]) expect(groundDistance(d.pad, sp)).toBeGreaterThan(15);
  for (const [m, phi] of PALM_SPOTS) expect(groundDistance(d.pad, dirFromPole(m, phi))).toBeGreaterThan(FERRY.pad.radius + 2);
  for (const s of SPOTS) expect(groundDistance(d.boat, s.dir)).toBeGreaterThan(15);
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; expect(hf.baseGroundHeight(d.pad.clone().addScaledVector(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).projectOnPlane(d.pad).normalize(), 4 / R).normalize())).toBeGreaterThan(0); }
  expect(hf.baseGroundHeight(d.b)).toBeLessThan(0); // the sea end is over water
  expect(hf.baseGroundHeight(d.boat)).toBeLessThan(-0.25); // the boat floats (its hull reaches 0.2 m down)
  for (const p of OBSTACLES) if (p.kind === 'circle' && p.top === Infinity) expect(groundDistance(d.pad, p.dir)).toBeGreaterThan(FERRY.pad.radius); // nothing solid on the pad
});
test('the lair dock: on the atoll\'s outer edge, facing out; pad on its beach, the sea end over deep water', () => {
  const d = DOCKS.lair;
  expect(groundDistance(d.pad, LAIR_DIR)).toBeCloseTo(FERRY.pad.lair, 1);
  expect(groundDistance(d.b, LAIR_DIR)).toBeGreaterThan(LAIR.rimOut);
  expect(groundDistance(d.a, LAIR_DIR)).toBeLessThan(LAIR.rimOut);
  expect(hf.baseGroundHeight(d.pad)).toBeGreaterThan(0.25);
  expect(hf.baseGroundHeight(d.b)).toBeLessThan(-2);
  for (const p of OBSTACLES) if (p.kind === 'circle' && p.top === Infinity) expect(groundDistance(d.pad, p.dir)).toBeGreaterThan(FERRY.pad.radius); // no rock on the pad or the deck
});
test('the deck is walkable ground at its top height; beside it is not', () => {
  for (const d of Object.values(DOCKS)) {
    expect(deckHeight(d.board)).toBe(FERRY.deck.top);
    expect(deckHeight(at(d.board, 0.7))).toBe(FERRY.deck.top); // (any length)
    expect(hf.groundHeight(d.board)).toBe(FERRY.deck.top);
    expect(hf.walkable(d.board)).toBe(true);
    const off = d.local(d.len / 2 - 2, FERRY.deck.half + 1.5);
    expect(deckHeight(off)).toBe(-Infinity);
    expect(hf.walkable(off)).toBe(false); // the deck is not shore: no wading out beside it
    const l = deckLocal(d, d.board); expect(l.along).toBeCloseTo(d.len / 2 - FERRY.board, 1); expect(Math.abs(l.across)).toBeLessThan(1e-6);
  }
  expect(deckHeight(dirFromPole(11, 0))).toBe(-Infinity);
});
test('a player can walk from the beach out along the home jetty to the boarding spot (and not off its side)', () => {
  const d = DOCKS.home, s = spawnState(hf);
  s.pos.copy(at(d.local(-d.len / 2 - 1.5, 0), hf.groundHeight(d.local(-d.len / 2 - 1.5, 0))));
  s.forward.copy(d.axis);
  for (let i = 0; i < 60 * 4 && !dockAt(s.pos); i++) stepPlayer(s, { moveX: 0, moveZ: 1, lookDX: 0, lookDY: 0, jump: false, sprint: false }, 1 / 60, hf);
  expect(dockAt(s.pos)).toBe(d);
  expect(s.pos.length() - R).toBeCloseTo(FERRY.deck.top, 1);
  // sideways: the deck edge holds you
  s.forward.copy(d.side);
  for (let i = 0; i < 60 * 2; i++) stepPlayer(s, { moveX: 0, moveZ: 1, lookDX: 0, lookDY: 0, jump: false, sprint: false }, 1 / 60, hf);
  expect(s.swimming).toBeFalsy(); expect(deckHeight(s.pos)).toBe(FERRY.deck.top);
});
test('dockAt: only within FERRY.range of a boarding spot', () => {
  expect(dockAt(at(DOCKS.home.board))).toBe(DOCKS.home);
  expect(dockAt(at(DOCKS.lair.board))).toBe(DOCKS.lair);
  expect(dockAt(at(DOCKS.home.local(DOCKS.home.len / 2 - FERRY.board - FERRY.range - 0.5, 0)))).toBe(null);
  expect(dockAt(at(dirFromPole(11, 0)))).toBe(null);
});
test('ride targets: home → the lair dock and back, standing on the boarding spot facing the land', () => {
  const t = rideTarget(DOCKS.home);
  expect(t.dock).toBe(DOCKS.lair);
  expect(t.stand.distanceTo(DOCKS.lair.board)).toBeLessThan(1e-9);
  expect(t.facing.dot(DOCKS.lair.axis)).toBeLessThan(-0.99); // toward the land (the deck's axis points to the sea)
  expect(Math.abs(t.facing.dot(t.stand))).toBeLessThan(1e-9);
  expect(t.pad.distanceTo(DOCKS.lair.pad)).toBeLessThan(1e-9);
  expect(t.truckHeading.dot(DOCKS.lair.axis)).toBeLessThan(-0.99);
  const b = rideTarget(DOCKS.lair);
  expect(b.dock).toBe(DOCKS.home); expect(b.facing.dot(DOCKS.home.axis)).toBeLessThan(-0.99);
  expect(adminFerryDock(at(dirFromPole(11, 0)))).toBe(DOCKS.lair);
  expect(adminFerryDock(at(DOCKS.lair.board))).toBe(DOCKS.home);
});
test('the truck goes along only when it stands on the pad', () => {
  const d = DOCKS.home;
  expect(truckOnPad(d.pad, d.pad)).toBe(true);
  expect(truckOnPad(d.local(-d.len / 2 - (FERRY.deck.home[0] - FERRY.pad.home) + 5, 0), d.pad)).toBe(true);
  expect(truckOnPad(d.local(-d.len / 2 - (FERRY.deck.home[0] - FERRY.pad.home) - 7, 0), d.pad)).toBe(false);
  expect(truckOnPad(dirFromPole(11, 0), d.pad)).toBe(false);
});
test('the truck cannot drive out onto a jetty', () => {
  for (const d of Object.values(DOCKS)) {
    expect(blocked(d.mid, 0, JETTY_OBSTACLES, 1.5)).toBe(true);
    expect(blocked(d.pad, 0, JETTY_OBSTACLES, 3.2)).toBe(false); // (the giant look fits on the pad)
  }
});
test('the ride: 8 s, fade out, the sea, fade out, the other dock, fade in', () => {
  expect(FERRY.ride).toBe(8);
  expect(ridePhase(0)).toMatchObject({ view: 'from', fade: 0, done: false });
  expect(ridePhase(0.79).view).toBe('from');
  const sea = ridePhase(3.5); expect(sea.view).toBe('sea'); expect(sea.fade).toBe(0); expect(sea.sea).toBeGreaterThan(0.3); expect(sea.sea).toBeLessThan(0.7);
  expect(ridePhase(6.5)).toMatchObject({ view: 'to', fade: 1 });
  expect(ridePhase(7.6).fade).toBeCloseTo(0.5, 5);
  expect(ridePhase(8)).toMatchObject({ view: 'to', fade: 0, done: true });
  for (let t = 0; t < 8; t += 0.05) { const p = ridePhase(t); expect(p.fade).toBeGreaterThanOrEqual(0); expect(p.fade).toBeLessThanOrEqual(1); }
});
test('the ride\'s boat sails on the open sea between the docks', () => {
  const p = new THREE.Vector3(), h = new THREE.Vector3();
  seaPoint(DOCKS.home, DOCKS.lair, 0, p, h);
  const p1 = p.clone(); seaPoint(DOCKS.home, DOCKS.lair, 1, p, h);
  expect(p1.distanceTo(p) * R).toBeCloseTo(30, 0);
  expect(Math.abs(h.dot(p))).toBeLessThan(1e-9); expect(h.length()).toBeCloseTo(1, 9);
  expect(h.dot(DOCKS.lair.board.clone().sub(p))).toBeGreaterThan(0);
  expect(hf.baseGroundHeight(p)).toBeLessThan(-5); expect(p.y).toBeGreaterThan(0.1); // deep sea, on the home half (the sky's frame is smooth there)
});
