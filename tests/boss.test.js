import { test, expect } from 'vitest';
import * as THREE from 'three';
import { BOSS, PLANET_RADIUS as R, GUN } from '../src/config.js';
import { LAIR_DIR, lairPoint } from '../src/world/landmarks.js';
import { newBoss, tickBoss, hitBoss, faintReset, phaseOf, phaseTop, targetable, punchBoss, hurtPlayer, bossToSave, bossFromSave, EYES, BODY } from '../src/game/boss.js';
import { newBarricade, buildAll, damage } from '../src/game/barricade.js';
import { newLair, bossBeaten, lairToSave, lairFromSave } from '../src/game/lair.js';
import { newGun, gunStats, newGunShop, tickBalls } from '../src/game/gun.js';
import { newCrabs, launchBubble, tickCrabs, spawnCrab, hunterCount } from '../src/game/crabs.js';
import { newSurvival } from '../src/game/survival.js';
import { newClock } from '../src/game/daynight.js';
import { Heightfield } from '../src/world/heightfield.js';

const PLAYER = lairPoint(30, 0).multiplyScalar(R + 0.4);
const zero = () => 0;
/** A monster that has surfaced and fights (the ring built). */
function upBoss(bar = (() => { const b = newBarricade(); buildAll(b); return b; })()) {
  const b = newBoss();
  for (let i = 0; i < 200 && b.state !== 'fight'; i++) tickBoss(b, 0.05, { bar, playerPos: PLAYER, near: true, rng: zero });
  return { b, bar };
}
const run = (b, bar, secs, dt = 0.05, f = null) => { for (let t = 0; t < secs - 1e-9; t += dt) { const ev = tickBoss(b, dt, { bar, playerPos: PLAYER, near: true, rng: zero }); if (f) f(ev, t + dt); } };

test('it waits under the sea until the ring is complete, or 60 s pass; untouchable until it is up', () => {
  const bar = newBarricade(), b = newBoss();
  expect(b.state).toBe('wait'); expect(targetable(b)).toBe(false);
  expect(hitBoss(b, null, 50)).toBe(false); expect(b.hp).toBe(900);
  run(b, bar, 30); expect(b.state).toBe('wait');
  tickBoss(b, 10, { bar, playerPos: PLAYER, near: false, rng: zero }); expect(b.waitT).toBeLessThan(31); // (only counts while you are there)
  let surfaced = false; run(b, bar, 31, 0.05, (ev) => { if (ev.surfaced) surfaced = true; }); expect(surfaced).toBe(true); expect(b.state).toBe('rise');
  run(b, bar, BOSS.riseTime + 0.1); expect(b.state).toBe('fight'); expect(b.rise).toBe(1);
  const b2 = newBoss(), bar2 = newBarricade(); buildAll(bar2);
  tickBoss(b2, 0.05, { bar: bar2, playerPos: PLAYER, near: true, rng: zero }); expect(b2.state).toBe('rise'); // a complete ring: up at once
});

test('phases at 600 and 300; eyes take x3; untouchable while diving; it dies at 0', () => {
  const { b, bar } = upBoss();
  expect(phaseOf(900)).toBe(0); expect(phaseOf(601)).toBe(0); expect(phaseOf(600)).toBe(1); expect(phaseOf(300)).toBe(2);
  expect(hitBoss(b, b.bodyW[0], 4)).toBe(false); expect(b.hp).toBe(896);
  expect(hitBoss(b, b.eyeW[0], 4)).toBe(true); expect(b.hp).toBe(884);
  b.hp = 610; hitBoss(b, b.eyeW[1], 4); // 12 would cross the line: it stops at 600 and dives
  expect(b.hp).toBe(600); expect(b.phase).toBe(1); expect(b.state).toBe('dive');
  expect(hitBoss(b, b.eyeW[0], 4)).toBe(false); expect(b.hp).toBe(600);
  let dive = false; run(b, bar, 0.1, 0.05, (ev) => { if (ev.dive) dive = true; }); expect(dive).toBe(true);
  run(b, bar, BOSS.diveTime); expect(b.state).toBe('fight');
  b.hp = 301; hitBoss(b, null, 4); expect(b.hp).toBe(300); expect(b.phase).toBe(2);
  run(b, bar, BOSS.diveTime + 0.1);
  b.hp = 2; hitBoss(b, null, 4); expect(b.hp).toBe(0); expect(b.state).toBe('dying');
  let died = false; run(b, bar, BOSS.dieTime + 0.2, 0.05, (ev) => { if (ev.died) died = true; }); expect(died).toBe(true); expect(b.state).toBe('dead');
  const l = newLair(); l.stage = 'boss'; l.fill = 3000; expect(bossBeaten(l)).toBe(true); expect(l.stage).toBe('drain'); expect(l.fill).toBe(0);
});

test('it heals only while a barricade segment is missing or broken, never above its phase start; and swipes through the gap', () => {
  const { b, bar } = upBoss();
  b.hp = 700; run(b, bar, 5); expect(b.hp).toBe(700);
  damage(bar, 2, 1000);
  let heal = 0, swipes = []; run(b, bar, 5, 0.05, (ev) => { heal += ev.heal; if (ev.swipeHit >= 0) swipes.push(ev.swipeHit); });
  expect(b.hp).toBeCloseTo(710, 5); expect(heal).toBeCloseTo(10, 5);
  expect(swipes.length).toBeGreaterThan(0); expect(new Set(swipes)).toEqual(new Set([2]));
  run(b, bar, 200); expect(b.hp).toBe(900); // (capped at phase 1's start)
  b.phase = 1; b.hp = 500; run(b, bar, 200); expect(b.hp).toBe(600);
});

test('attack timers per phase', () => {
  const count = (phase, secs) => {
    const { b, bar } = upBoss(); b.phase = phase; b.hp = phaseTop(phase); tickBoss(b, 0, { bar, playerPos: PLAYER, near: true, rng: zero });
    // restart the timers for this phase
    b.state = 'dive'; b.prev = 'dive'; b.t = BOSS.diveTime; tickBoss(b, 0.001, { bar, playerPos: PLAYER, near: true, rng: zero });
    const c = { bubbles: 0, crabs: 0, slams: 0, groundTele: 0, groundHit: 0 };
    run(b, bar, secs, 0.05, (ev) => { c.bubbles += ev.bubbles.length; c.crabs += ev.crabs.length; if (ev.slam >= 0) c.slams++; if (ev.groundTele) c.groundTele++; if (ev.groundHit) c.groundHit++; });
    return c;
  };
  const p1 = count(0, 60); // rings every 6 s from 3 s: 10 rings of 12; 2 crabs every 20 s from 10 s: 6; slams every 8 s from 4 s: 7 (the last lands just after 60? 4..52 -> 7)
  expect(p1.bubbles).toBe(10 * 12); expect(p1.crabs).toBe(3 * 2); expect(p1.slams).toBeGreaterThanOrEqual(7); expect(p1.groundTele).toBe(0);
  const p2 = count(1, 45); // two rings every 4.5 s from 2.25 s: 10 × 24; 3 crabs every 15 s from 7.5 s: 9; slams twice as often
  expect(p2.bubbles).toBe(10 * 24); expect(p2.crabs).toBe(3 * 3); expect(p2.slams).toBeGreaterThan(p1.slams);
  const p3 = count(2, 30); // a spiral of 14 every 3 s from 1.5 s: 10 × 14; 4 crabs every 12 s from 6 s: 12; ground slams every 9 s from 4.5 s
  expect(p3.bubbles).toBe(10 * 14); expect(p3.crabs).toBe(3 * 4); expect(p3.groundTele).toBe(3); expect(p3.groundHit).toBe(3); // (4.5, 13.5, 22.5 s)
});

test('passing out resets it to the start of its current phase, not full', () => {
  const { b, bar } = upBoss(); b.phase = 1; b.hp = 420;
  faintReset(b); expect(b.hp).toBe(600); expect(b.phase).toBe(1);
  const surv = newSurvival(); surv.health = 20;
  expect(hurtPlayer(surv, BOSS.groundDmg)).toBe(true); expect(surv.passedOut).toBe(true); expect(surv.faintCause).toBe('boss');
});

test('punches do 1, only within reach', () => {
  const { b } = upBoss();
  expect(punchBoss(b, PLAYER, 1.8)).toBe(false);
  const close = b.bodyW[0].clone().add(new THREE.Vector3().copy(LAIR_DIR).multiplyScalar(BODY[0].r + 1));
  expect(punchBoss(b, close, 1.8)).toBe(true); expect(b.hp).toBe(899);
});

test('sand gun balls hit its body (x1) and its eyes (x3) and stop there', () => {
  const hf = new Heightfield(), { b } = upBoss();
  const st = gunStats({ ...newGunShop(), owned: 1, power: 3 }); // 4 damage a ball
  const shoot = (target) => {
    const gun = newGun(), ball = gun.balls[0], from = PLAYER.clone().addScaledVector(LAIR_DIR, 1.2);
    ball.alive = true; ball.life = 3; ball.pos.copy(from); ball.vel.copy(target).sub(from).normalize().multiplyScalar(st.speed);
    let o = { bossHits: 0, eyeHits: 0 };
    for (let i = 0; i < 40 && ball.alive; i++) { const r = tickBalls(gun, st, hf, null, PLAYER.clone().normalize(), 0.02, { boss: b }); o = { bossHits: o.bossHits + r.bossHits, eyeHits: o.eyeHits + r.eyeHits }; }
    return { o, alive: ball.alive };
  };
  const hp0 = b.hp, body = shoot(b.bodyW[1]);
  expect(body.o).toEqual({ bossHits: 1, eyeHits: 0 }); expect(body.alive).toBe(false); expect(b.hp).toBe(hp0 - 4);
  const eye = shoot(b.eyeW[0].clone()); // (the gravity drop over 30 m is a few cm)
  expect(eye.o).toEqual({ bossHits: 1, eyeHits: 1 }); expect(b.hp).toBe(hp0 - 4 - 12);
});

test('its bubbles: big, hurt by day, drift over walls; its crabs hunt you by day', () => {
  const hf = new Heightfield(), cs = newCrabs(zero), clock = newClock(), surv = newSurvival();
  const dir = lairPoint(25, 0), fwd = lairPoint(26, 0).sub(dir);
  expect(launchBubble(cs, dir, fwd, { speed: BOSS.bubbleSpeed, dmg: BOSS.bubbleDamage, life: BOSS.bubbleLife, hitR: BOSS.bubbleHit, big: true })).toBe(true);
  const ctx = { hf, clock, playerPos: PLAYER, surv, stations: null, inCab: false };
  let hits = 0; for (let i = 0; i < 100; i++) hits += tickCrabs(cs, ctx, 0.05).hit;
  expect(hits).toBe(1); expect(surv.health).toBe(100 - BOSS.bubbleDamage);
  const c = spawnCrab(cs, lairPoint(BOSS.crabSpawnR, 0), BOSS.crabTier, { hunt: true });
  expect(hunterCount(cs)).toBe(1);
  const d0 = c.dir.angleTo(PLAYER.clone().normalize());
  for (let i = 0; i < 40; i++) tickCrabs(cs, ctx, 0.05);
  expect(c.state).not.toBe('leave'); expect(c.dir.angleTo(PLAYER.clone().normalize())).toBeLessThan(d0);
});

test('save round trip: the monster keeps its HP and phase, loads under the sea; old saves start full', () => {
  const { b } = upBoss(); b.phase = 1; b.hp = 512.3;
  const l = bossFromSave(JSON.parse(JSON.stringify(bossToSave(b))));
  expect(l.hp).toBe(512.3); expect(l.phase).toBe(1); expect(l.state).toBe('wait');
  expect(bossFromSave(undefined).hp).toBe(900);
  expect(bossFromSave({ hp: 600, phase: 0 })).toMatchObject({ hp: 600, phase: 1 });
  const lair = newLair(); lair.stage = 'boss'; lair.fill = 3000; lair.boss.hp = 450; lair.boss.phase = 1; lair.barricade.tier[4] = 3; lair.barricade.hp[4] = 321;
  const back = lairFromSave(JSON.parse(JSON.stringify(lairToSave(lair))));
  expect(back.boss.hp).toBe(450); expect(back.boss.phase).toBe(1); expect(back.barricade.tier[4]).toBe(3); expect(back.barricade.hp[4]).toBe(321);
  expect(lairFromSave({ fill: 3000, stage: 'boss' }).boss.hp).toBe(900);
});
