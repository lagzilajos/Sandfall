import { test, expect } from 'vitest';
import * as THREE from 'three';
import { newCrabs, spawnCrab } from '../src/game/crabs.js';
import { newPunch, tickPunch, punch, punchTarget, punchBlock } from '../src/game/punch.js';
import { PUNCH, PLANET_RADIUS as R } from '../src/config.js';

const at = (m, side = 0) => new THREE.Vector3(side / R, 1, m / R).normalize(); // m metres along +z from the pole line (side metres along +x)
const eye = at(0).multiplyScalar(R + 1.6), look = new THREE.Vector3(0, 0, 1); // standing at the pole looking along +z
const setup = (m, side = 0, tier = 0) => { const cs = newCrabs(() => 0.5); const c = spawnCrab(cs, at(m, side), tier); return { cs, c }; };
const ctx = (over = {}) => ({ pos: eye, look, swimming: false, inCab: false, ...over });

test('PUNCH numbers', () => { expect(PUNCH).toEqual({ range: 1.8, cone: 45, dmg: 1, push: 2.5, cooldown: 0.5 }); });
test('range: measured to the crab\'s edge, 1.8 m', () => {
  const near = setup(2.0); // small crab: radius 0.4 -> edge at 1.6 m
  expect(punchTarget(near.cs, eye, look)).toBe(near.c);
  const far = setup(2.4); // edge at 2.0 m
  expect(punchTarget(far.cs, eye, look)).toBe(null);
});
test('cone: within 45 degrees of where you look', () => {
  expect(punchTarget(setup(1.5, 1.0).cs, eye, look)).not.toBe(null); // ~34 deg
  expect(punchTarget(setup(1.0, 1.4).cs, eye, look)).toBe(null); // ~54 deg
  expect(punchTarget(setup(1.5, 0).cs, eye, look.clone().negate())).toBe(null); // behind you
});
test('a punch hits for 1 and pushes the crab 2.5 m away', () => {
  const { cs, c } = setup(1.5, 0, 1); // medium, 6 hp
  const before = new THREE.Vector3().copy(c.dir);
  const r = punch(newPunch(), cs, ctx());
  expect(r.ok).toBe(true); expect(r.crab).toBe(c); expect(c.hp).toBe(5); expect(c.flash).toBeGreaterThan(0);
  expect(Math.acos(Math.min(1, c.dir.dot(before))) * R).toBeGreaterThan(1.5); // shoved away from you
  expect(c.dir.z).toBeGreaterThan(before.z);
});
test('cooldown: one punch every 0.5 s', () => {
  const { cs, c } = setup(1.3, 0, 1); const p = newPunch();
  expect(punch(p, cs, ctx()).ok).toBe(true);
  c.dir.copy(at(1.3)); // (stay in reach)
  expect(punch(p, cs, ctx())).toMatchObject({ ok: false, reason: 'cooldown' }); expect(c.hp).toBe(5);
  tickPunch(p, 0.3); expect(punchBlock(p, ctx())).toBe('cooldown');
  tickPunch(p, 0.25); expect(punchBlock(p, ctx())).toBe(null);
  expect(punch(p, cs, ctx()).ok).toBe(true); expect(c.hp).toBe(4);
});
test('not while swimming or in the cab; a miss still counts as a swing and hurts nothing', () => {
  const { cs, c } = setup(1.3, 0, 1);
  expect(punch(newPunch(), cs, ctx({ swimming: true }))).toMatchObject({ ok: false, reason: 'swimming' });
  expect(punch(newPunch(), cs, ctx({ inCab: true }))).toMatchObject({ ok: false, reason: 'cab' });
  expect(c.hp).toBe(6);
  const none = newCrabs(); const p = newPunch();
  expect(punch(p, none, ctx())).toMatchObject({ ok: true, crab: null }); expect(p.cd).toBe(0.5);
});
test('a small crab (3 hp) dies after 3 punches', () => {
  const { cs, c } = setup(1.2, 0, 0); const p = newPunch(); let killed = false;
  expect(c.hp).toBe(3);
  for (let i = 0; i < 3; i++) { c.dir.copy(at(1.2)); killed = punch(p, cs, ctx()).killed; tickPunch(p, 0.6); }
  expect(killed).toBe(true); expect(c.state).toBe('dead');
  expect(punchTarget(cs, eye, look)).toBe(null); // a dead crab is not a target
});
