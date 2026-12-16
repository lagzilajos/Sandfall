import { test, expect } from 'vitest';
import { Heightfield } from '../src/world/heightfield.js';
import { newPlanet } from '../src/game/planet.js';
import { newSurvival } from '../src/game/survival.js';
import { newUpgrades } from '../src/game/upgrades.js';
import { serialize, deserialize } from '../src/game/save.js';
import { spawnState } from '../src/player/controller.js';
import { DAYNIGHT as DN } from '../src/config.js';
import {
  newClock, tickClock, nightFactor, isNight, phase, nextChange, formatCountdown, clockText, sunAngle, adminJump, cycleLength, clockToSave, clockFromSave,
} from '../src/game/daynight.js';
import { ADMIN_GIFTS, routeNumberKey, newAdminLayers } from '../src/game/admin.js';

const at = (t) => ({ t });

test('numbers: 10 min day, 3 min night, 25 s dusk and dawn; a new game starts in the morning', () => {
  expect(DN).toEqual({ day: 600, night: 180, fade: 25 });
  expect(cycleLength()).toBe(780);
  expect(newClock()).toEqual({ t: 0 });
  expect(phase(newClock())).toBe('day');
  expect(isNight(newClock())).toBe(false);
});

test('phases and boundaries', () => {
  expect(phase(at(0))).toBe('day'); expect(phase(at(599.9))).toBe('day');
  expect(phase(at(600))).toBe('dusk'); expect(phase(at(624.9))).toBe('dusk');
  expect(phase(at(625))).toBe('night'); expect(phase(at(700))).toBe('night'); expect(phase(at(754.9))).toBe('night');
  expect(phase(at(755))).toBe('dawn'); expect(phase(at(779.9))).toBe('dawn');
  // isNight: from the start of dusk to the end of dawn
  expect(isNight(at(599.99))).toBe(false); expect(isNight(at(600))).toBe(true);
  expect(isNight(at(700))).toBe(true); expect(isNight(at(779.99))).toBe(true);
  const c = at(779.5); tickClock(c, 1); expect(isNight(c)).toBe(false); expect(c.t).toBeCloseTo(0.5, 6);
});

test('nightFactor: 0 by day, ramps over the dusk, 1 at night, ramps back over the dawn', () => {
  expect(nightFactor(at(0))).toBe(0); expect(nightFactor(at(599.99))).toBe(0); expect(nightFactor(at(600))).toBe(0);
  expect(nightFactor(at(612.5))).toBeCloseTo(0.5, 6);
  expect(nightFactor(at(625))).toBe(1); expect(nightFactor(at(690))).toBe(1); expect(nightFactor(at(755))).toBe(1);
  expect(nightFactor(at(767.5))).toBeCloseTo(0.5, 6);
  expect(nightFactor(at(780 - 1e-9))).toBeCloseTo(0, 6);
  let prev = 0;
  for (let t = 600; t <= 625; t += 1) { const f = nightFactor(at(t)); expect(f).toBeGreaterThanOrEqual(prev); prev = f; }
  prev = 1;
  for (let t = 755; t < 780; t += 1) { const f = nightFactor(at(t)); expect(f).toBeLessThanOrEqual(prev); prev = f; }
  for (let t = 0; t < 780; t += 7.3) { const f = nightFactor(at(t)); expect(f).toBeGreaterThanOrEqual(0); expect(f).toBeLessThanOrEqual(1); }
});

test('the clock wraps round the cycle and ignores a bad dt', () => {
  const c = newClock();
  tickClock(c, 500); expect(c.t).toBe(500);
  tickClock(c, 300); expect(c.t).toBeCloseTo(20, 6);
  tickClock(c, 0); tickClock(c, -5); tickClock(c, NaN); expect(c.t).toBeCloseTo(20, 6);
  for (let i = 0; i < 7800; i++) tickClock(c, 0.1);
  expect(c.t).toBeGreaterThanOrEqual(0); expect(c.t).toBeLessThan(780);
  expect(c.t).toBeCloseTo(20, 3); // ten whole cycles later
});

test('the HUD clock: "Night in 3:20" by day, "Dawn in 1:05" at night', () => {
  expect(clockText(at(400))).toBe('Night in 3:20');
  expect(clockText(at(0))).toBe('Night in 10:00');
  expect(clockText(at(715))).toBe('Dawn in 1:05');
  expect(clockText(at(600))).toBe('Dawn in 3:00');
  expect(nextChange(at(599)).label).toBe('Night');
  expect(formatCountdown(59.2)).toBe('1:00'); expect(formatCountdown(5)).toBe('0:05'); expect(formatCountdown(0)).toBe('0:00');
});

test('the sun climbs over the day, sets half way through the dusk, is down at night and is back up by the morning', () => {
  expect(Math.sin(sunAngle(at(612.5)))).toBeCloseTo(0, 6); // sunset: mid-dusk
  expect(Math.sin(sunAngle(at(767.5)))).toBeCloseTo(0, 6); // sunrise: mid-dawn
  expect(Math.sin(sunAngle(at(0)))).toBeGreaterThan(0);
  expect(Math.sin(sunAngle(at(300)))).toBeCloseTo(1, 1); // high noon
  expect(Math.sin(sunAngle(at(599.9)))).toBeGreaterThan(0); // still up as the day ends: it sets during the dusk
  expect(Math.sin(sunAngle(at(690)))).toBeLessThan(-0.9); // deep night: well below the horizon
  expect(sunAngle(at(779.999))).toBeCloseTo(sunAngle(at(0)) + 2 * Math.PI, 2); // continuous round the wrap
  expect(Math.sin(sunAngle(at(779.9)))).toBeGreaterThan(0); // up again before the day starts
});

test('admin jump: by day to dusk, at night back to the morning', () => {
  const c = at(123);
  adminJump(c); expect(c.t).toBe(600); expect(isNight(c)).toBe(true); expect(phase(c)).toBe('dusk');
  adminJump(c); expect(c.t).toBe(0); expect(isNight(c)).toBe(false);
  adminJump(at(700)); const d = at(700); adminJump(d); expect(d.t).toBe(0);
  // the admin key (5) is a gift entry that is never a hotbar slot
  expect(ADMIN_GIFTS[2]).toMatchObject({ id: 'time' });
  expect(routeNumberKey(true, newAdminLayers(), 4)).toEqual({ slot: -1, toggled: null, gift: ADMIN_GIFTS[2] });
});

test('save: the clock round trips; an old save (no clock) is morning; junk is morning too', () => {
  expect(clockFromSave(clockToSave(at(321.5)))).toEqual({ t: 321.5 });
  expect(clockFromSave(undefined)).toEqual({ t: 0 }); expect(clockFromSave(null)).toEqual({ t: 0 });
  expect(clockFromSave({ t: 'x' })).toEqual({ t: 0 }); expect(clockFromSave({ t: NaN })).toEqual({ t: 0 });
  expect(clockFromSave({ t: 780 + 30 })).toEqual({ t: 30 }); expect(clockFromSave({ t: -10 }).t).toBeCloseTo(770, 6);

  const hf = new Heightfield(), sp = spawnState(hf);
  const base = { heightfield: hf, player: { pos: sp.pos, forward: sp.forward, pitch: 0, lastSafe: sp.pos }, sand: { pile: 0, carried: 0 }, surv: newSurvival(), upgrades: newUpgrades(), planet: newPlanet() };
  const json = serialize({ ...base, clock: at(650.25) });
  expect(JSON.parse(json).clock).toEqual({ t: 650.25 });
  expect(deserialize(json, new Heightfield()).clock).toEqual({ t: 650.25 });
  const old = JSON.parse(serialize({ ...base })); delete old.clock; // a save from before the day / night cycle
  expect(deserialize(JSON.stringify(old), new Heightfield()).clock).toEqual({ t: 0 });
});

test('the clock is frozen when nothing ticks it (title menu, pause): only tickClock moves it, a save / load keeps it as it was', () => {
  const c = at(100), before = { ...c };
  const json = serialize({ heightfield: new Heightfield(), player: { pos: spawnState(new Heightfield()).pos, forward: spawnState(new Heightfield()).forward, pitch: 0, lastSafe: spawnState(new Heightfield()).pos }, sand: { pile: 0, carried: 0 }, surv: newSurvival(), upgrades: newUpgrades(), clock: c });
  expect(c).toEqual(before);
  const back = deserialize(json, new Heightfield()).clock; // closing the game does not run the clock: it comes back exactly as saved
  expect(back).toEqual(before);
});
