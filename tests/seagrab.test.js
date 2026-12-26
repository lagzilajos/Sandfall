import { describe, it, expect } from 'vitest';
import { newSeaGrab, seaGrabTick, seaGrabDip, seaGrabDark } from '../src/game/seagrab.js';
import { SEAGRAB } from '../src/config.js';

const W = SEAGRAB.warnAfter, G = SEAGRAB.grabAfter;
const swim = { swimming: true, safe: false };
/** Tick `seconds` in 0.1 s frames; returns every event. */
const run = (s, seconds, ctx = swim) => { const out = []; for (let i = 0; i < Math.round(seconds * 10); i++) out.push(...seaGrabTick(s, 0.1, ctx)); return out; };

describe('sea grab', () => {
  it('uses the designer numbers', () => { expect(SEAGRAB.warnAfter).toBe(3); expect(SEAGRAB.grabAfter).toBe(3); expect(SEAGRAB.warnAfter + SEAGRAB.grabAfter + SEAGRAB.grabTime).toBeLessThan(10); expect(SEAGRAB.grabTime).toBe(1.2); });

  it('warns at 3 s and grabs at 6 s', () => {
    const s = newSeaGrab();
    expect(run(s, 2.9)).toEqual([]);
    expect(run(s, 0.1)).toEqual(['warn']);
    expect(s.phase).toBe('warn');
    expect(run(s, 2.9)).toEqual([]);
    expect(s.progress).toBeCloseTo(2.9 / 3);
    expect(run(s, 0.1)).toEqual(['grab']);
    expect(s.phase).toBe('grab');
    expect(s.progress).toBe(0);
  });

  it('grabs once, finishes after grabTime and cannot be escaped', () => {
    const s = newSeaGrab();
    run(s, W + G);
    expect(run(s, 0.6, { swimming: false, safe: true })).toEqual([]);
    expect(s.phase).toBe('grab');
    expect(s.progress).toBeCloseTo(0.5);
    expect(run(s, 0.6)).toEqual([]);
    expect(s.progress).toBe(1);
    expect(run(s, 30)).toEqual([]);
  });

  it('leaving the water resets the timer at once', () => {
    const s = newSeaGrab();
    run(s, W - 1);
    expect(run(s, 0.1, { swimming: false })).toEqual([]);
    expect(s.t).toBe(0);
    expect(run(s, W - 0.1)).toEqual([]);
    expect(run(s, 0.1)).toEqual(['warn']);
    expect(run(s, 0.1, { swimming: false })).toEqual(['clear']);
    expect(s.phase).toBe('idle');
    expect(run(s, 0.5, { swimming: false })).toEqual([]);
  });

  it('a short stand in the shallows (a bumpy floor) only pauses the count; a long one starts it over', () => {
    const s = newSeaGrab(), wade = { swimming: false, wading: true };
    run(s, W - 1);
    expect(run(s, SEAGRAB.wadeGrace - 0.5, wade)).toEqual([]);
    expect(s.t).toBeCloseTo(W - 1);
    expect(run(s, 1)).toEqual(['warn']);
    expect(run(s, SEAGRAB.wadeGrace + 0.2, wade)).toEqual(['clear']);
    expect(s.t).toBe(0);
    expect(run(s, 30, wade)).toEqual([]); // wading alone never counts
  });

  it('never counts in a safe state', () => {
    const s = newSeaGrab();
    expect(run(s, 60, { swimming: true, safe: true })).toEqual([]);
    run(s, W + 1);
    expect(run(s, 0.1, { swimming: true, safe: true })).toEqual(['clear']);
    expect(s.t).toBe(0);
  });

  it('dips and darkens only during the grab', () => {
    const s = newSeaGrab();
    run(s, W + G - 1);
    expect([seaGrabDip(s), seaGrabDark(s)]).toEqual([0, 0]);
    run(s, 1);
    run(s, 1.2);
    expect(seaGrabDip(s)).toBeCloseTo(SEAGRAB.dip);
    expect(seaGrabDark(s)).toBeCloseTo(SEAGRAB.dark);
  });
});
