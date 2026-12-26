// Designer change 2026-12-26: the overgrown sea monster, its bubbles against the barricade, the towed barge, the fire's night glow, and the truck's cab.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { BOSS, BARRICADE, FERRY, FUEL, PLANET_RADIUS as R } from '../src/config.js';
import { lairPoint, groundDistance, LAIR_DIR } from '../src/world/landmarks.js';
import { newBarricade, buildAll, wallHit, segBearing, BURST_R } from '../src/game/barricade.js';
import { newCrabs, launchBubble, tickCrabs, liveBubbles } from '../src/game/crabs.js';
import { newStations } from '../src/game/stations.js';
import { newClock } from '../src/game/daynight.js';
import { Heightfield } from '../src/world/heightfield.js';
import { DOCKS, RIDE_T, ridePhase, bargeSize, rollPlan, rollPose, deckLocal } from '../src/game/ferry.js';
import { aimRingAllowed, newMachine, suckFuel } from '../src/game/machine.js';
import { newCauldron } from '../src/game/cauldron.js';
import { createCauldron } from '../src/render/cauldron.js';
import { machineStats } from '../src/game/upgrades.js';
import { poolShade, FIRE_GLOW } from '../src/render/evaporator.js';
import { bodyGeometry, weedGeometry, rimRoots, clawRoots, pincerGeometry } from '../src/render/bossDeco.js';

const hf = new Heightfield();

describe('the sea monster\'s bubbles and the barricade', () => {
  const fly = (bar, bearing) => {
    const cs = newCrabs(() => 0.5), surv = { health: 100, passedOut: false, regenPause: 0 };
    const dir = lairPoint(BOSS.bubbleStart, bearing), fwd = lairPoint(BOSS.bubbleStart + 1, bearing).sub(dir);
    launchBubble(cs, dir, fwd, { speed: BOSS.bubbleSpeed, dmg: BOSS.bubbleDamage, life: BOSS.bubbleLife, hitR: BOSS.bubbleHit, big: true });
    const player = lairPoint(BARRICADE.radius + 4, bearing);
    const ctx = { hf, clock: newClock(), playerPos: player.clone().multiplyScalar(R + 1), surv, stations: newStations(), inCab: false, bar };
    let far = 0;
    for (let i = 0; i < 600 && liveBubbles(cs) > 0; i++) { tickCrabs(cs, ctx, 1 / 60); const b = cs.bubbles[0]; if (b.alive) far = Math.max(far, groundDistance(b.dir, LAIR_DIR)); }
    return { surv, far, pops: cs.pops };
  };
  it('a standing segment stops them: they burst on its inner face and wear it down', () => {
    const bar = newBarricade(); buildAll(bar);
    const before = bar.hp[2], r = fly(bar, segBearing(2));
    expect(r.surv.health).toBe(100);
    expect(r.far).toBeLessThan(BARRICADE.radius);
    expect(bar.hp[2]).toBe(before - BOSS.bubbleWallDmg);
    expect(bar.hp[1]).toBe(before);
  });
  it('through a gap (not built, or broken) they reach you', () => {
    for (const broken of [false, true]) {
      const bar = newBarricade(); buildAll(bar);
      if (broken) bar.hp[2] = 0; else bar.tier[2] = 0;
      expect(fly(bar, segBearing(2)).surv.health).toBe(100 - BOSS.bubbleDamage);
    }
  });
  it('wallHit: the straight wall lies farther out toward its corners; only outward steps count', () => {
    const bar = newBarricade(); buildAll(bar);
    const corner = 0.05;
    expect(wallHit(bar, lairPoint(BURST_R - 0.2, segBearing(0)), lairPoint(BURST_R + 0.1, segBearing(0)))).toBe(0);
    expect(wallHit(bar, lairPoint(BURST_R - 0.2, corner), lairPoint(BURST_R + 0.1, corner))).toBe(-1);
    expect(wallHit(bar, lairPoint(BURST_R + 0.1, segBearing(0)), lairPoint(BURST_R - 0.2, segBearing(0)))).toBe(-1);
  });
});

describe('the barge and the truck', () => {
  it('with the truck the ride has a roll-off before you stand at the other dock', () => {
    const a = RIDE_T.arrive;
    expect(ridePhase(a + 0.01, true)).toMatchObject({ view: 'roll', done: false });
    expect(ridePhase(a + FERRY.roll / 2, true)).toMatchObject({ view: 'roll', fade: 0 });
    expect(ridePhase(a + FERRY.roll + 0.01, true)).toMatchObject({ view: 'to', fade: 1 });
    expect(ridePhase(FERRY.ride + FERRY.roll, true).done).toBe(true);
    expect(ridePhase(a + 0.01).view).toBe('to'); // (without it, as before)
  });
  it('at both docks it lands in the shallows clear of the jetty and drives up from the deck to the ground', () => {
    const body = machineStats({ levels: { machine: 1 }, shop: {} }).body, size = bargeSize(body), h = (d) => hf.baseGroundHeight(d);
    for (const dock of Object.values(DOCKS)) {
      const p = rollPlan(dock, size, h);
      expect(-p.across - size.w / 2).toBeGreaterThan(FERRY.deck.half);
      expect(p.shore).toBeGreaterThan(deckLocal(dock, dock.pad).along);
      expect(h(dock.local(p.shore, p.across))).toBeLessThanOrEqual(-0.3);
      const a = rollPose(dock, p, 0, h), b = rollPose(dock, p, 1, h);
      expect(a.along).toBeCloseTo(p.from, 6); expect(a.h).toBeCloseTo(FERRY.barge.deck, 6);
      expect(b.along).toBeCloseTo(p.to, 6); expect(b.h).toBeCloseTo(Math.max(0, h(dock.local(p.to, p.across))), 6);
      expect(p.from - size.originAt).toBeCloseTo(p.centre - 2 * size.originAt, 6);
    }
  });
});

describe('in the truck', () => {
  it('the aiming ring shows on foot and in crane mode, never while driving', () => {
    expect(aimRingAllowed(false, false)).toBe(true);
    expect(aimRingAllowed(true, true)).toBe(true);
    expect(aimRingAllowed(true, false)).toBe(false);
  });
  it('the pot\'s picture empties as the truck sucks it dry', () => {
    const scene = new THREE.Scene(), view = createCauldron(scene, hf), c = newCauldron(), cs = { recipe: FUEL.recipe, batch: FUEL.batch };
    const m = newMachine(); m.fuel = 0; c.fuel = FUEL.batch;
    const visibleNow = () => { view.setState(c, cs); let n = 0; view.group.traverseVisible((o) => { if (o.isMesh) n++; }); return n; };
    const full = visibleNow();
    for (let i = 0; i < 600; i++) suckFuel(m, c, 1 / 10, { fuelMax: 100, fuelRate: 10 });
    expect(c.fuel).toBe(0); expect(m.fuel).toBeCloseTo(FUEL.batch, 6);
    expect(visibleNow()).toBeLessThan(full); // (the liquid is gone)
  });
});

describe('the looks', () => {
  it('the fire\'s pool of light fades smoothly to nothing at its rim', () => {
    expect(poolShade(0)).toBe(1); expect(poolShade(1)).toBe(0); expect(poolShade(1.4)).toBe(0);
    for (let r = 0.05; r <= 1; r += 0.05) expect(poolShade(r)).toBeLessThanOrEqual(poolShade(r - 0.05));
    expect(FIRE_GLOW.spriteY).toBeGreaterThanOrEqual(FIRE_GLOW.sprite / 2); // (the small glow never cuts the ground)
  });
  it('the monster\'s body, claws and seaweed build; the weed sways only away from its roots', () => {
    for (const g of [bodyGeometry(), pincerGeometry()]) { expect(g.attributes.color.count).toBe(g.attributes.position.count); expect(Number.isFinite(g.attributes.position.array.reduce((a, b) => a + b, 0))).toBe(true); }
    for (const roots of [rimRoots(), clawRoots()]) {
      const w = weedGeometry(roots), s = w.attributes.sway.array;
      expect(Math.min(...s)).toBe(0); expect(Math.max(...s)).toBe(1); expect(s.length).toBe(w.attributes.position.count);
    }
  });
});
