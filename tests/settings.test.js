import { describe, it, expect } from 'vitest';
import { SETTINGS_KEY, DEFAULTS, RANGES, TOGGLES, validate, presetOf, applyPreset, flagsOf, loadSettings, saveSettings } from '../src/game/settings.js';
import { GRAPHICS_KEY, flagsFor, loadGraphics } from '../src/game/quality.js';
import { DETAIL_KEY, detailFor, loadDetail } from '../src/game/detail.js';
import { scaleLook } from '../src/player/input.js';
import { pickLod } from '../src/render/visibility.js';

const storage = (init = {}) => { const m = new Map(Object.entries(init)); return { m, get: () => ({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }) }; };

describe('settings', () => {
  it('has the old look as its default', () => {
    expect(DEFAULTS).toMatchObject({ viewDistance: 620, detail: 50, fov: 70, sensitivity: 1, renderScale: 100, graphics: 'high', invertY: false, showFps: false });
    expect(validate()).toEqual(DEFAULTS);
    expect(flagsOf(DEFAULTS)).toEqual(flagsFor('high'));
  });
  it('clamps and repairs what it is given', () => {
    const s = validate({ viewDistance: 9999, detail: 3, fov: 'x', sensitivity: 0.04, renderScale: 63, shadows: 'no', graphics: 7 });
    expect(s).toMatchObject({ viewDistance: 1500, detail: 10, fov: 70, sensitivity: 0.2, renderScale: 65, shadows: true, graphics: 'high' });
    for (const [k, r] of Object.entries(RANGES)) expect(validate({ [k]: null })[k]).toBe(r.def);
  });
  it('sets the toggles from a preset and says Custom after one is changed', () => {
    const low = applyPreset({ ...DEFAULTS, fov: 90 }, 'low');
    expect(TOGGLES.map((k) => low[k])).toEqual(TOGGLES.map(() => false));
    expect([presetOf(low), low.fov]).toEqual(['low', 90]);
    expect(flagsOf(low)).toEqual(flagsFor('low'));
    const custom = validate({ ...low, shadows: true });
    expect([presetOf(custom), custom.graphics]).toEqual(['custom', 'low']);
    expect(validate({ ...custom, shadows: false }).graphics).toBe('low');
    const allOff = validate({ ...DEFAULTS, ...Object.fromEntries(TOGGLES.map((k) => [k, false])) });
    expect(allOff.graphics).toBe('low');
  });
  it('takes over the old Graphics and Detail keys', () => {
    const { get } = storage({ [GRAPHICS_KEY]: 'low', [DETAIL_KEY]: '25' });
    expect(loadSettings(get)).toMatchObject({ graphics: 'low', detail: 25, shadows: false, clouds: false });
  });
  it('is saved under one key, keeping the old ones in step', () => {
    const { m, get } = storage({ [GRAPHICS_KEY]: 'low' });
    const s = validate({ viewDistance: 900, detail: 33, sway: false });
    saveSettings(s, get);
    expect(JSON.parse(m.get(SETTINGS_KEY))).toEqual(s);
    expect(loadSettings(get)).toEqual(s);
    expect([loadGraphics(get), loadDetail(get)]).toEqual(['high', 33]);
  });
  it('survives rubbish and a storage that throws', () => {
    expect(loadSettings(storage({ [SETTINGS_KEY]: '{nope', [DETAIL_KEY]: '10' }).get).detail).toBe(10);
    const broken = () => { throw new Error('private'); };
    expect(loadSettings(broken)).toEqual(DEFAULTS);
    expect(() => saveSettings(DEFAULTS, broken)).not.toThrow();
  });
  it('switches the sway on its own', () => {
    expect(detailFor(50, flagsOf(validate({ sway: false })))).toMatchObject({ swayFar: 0, tuftRange: 40, puffFar: 50 });
  });
  it('scales the mouse look and can invert its Y', () => {
    expect(scaleLook(1, 2, 1, false)).toEqual({ x: 1, y: 2 });
    expect(scaleLook(1, 2, 3, true)).toEqual({ x: 3, y: -6 });
  });
  it('can move the far terrain distance', () => {
    expect([pickLod(150, 200), pickLod(150, 100)]).toEqual([0, 1]);
  });
});
