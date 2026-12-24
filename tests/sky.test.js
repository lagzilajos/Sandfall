import { describe, it, expect } from 'vitest';
import { skyPalette, sunSide, horizonColor, horizonDip, SKY_KEYS } from '../src/render/skyColors.js';
import { makeCloudGeometry } from '../src/render/skyDome.js';

const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

describe('sky colours', () => {
  it('by day: deeper blue overhead, pale at the horizon, the same all round', () => {
    const p = skyPalette(0);
    expect(lum(p.zenith)).toBeLessThan(lum(p.horSun) * 0.5);
    expect(p.zenith.b).toBeGreaterThan(p.zenith.r);
    for (const k of ['hor', 'mid', 'high']) expect(p[`${k}Sun`].getHex()).toBe(p[`${k}Anti`].getHex());
  });
  it('at dusk / dawn: warm on the sun side, cooler opposite', () => {
    const p = skyPalette(0.5);
    expect(p.horSun.r).toBeGreaterThan(p.horSun.b * 3);
    expect(p.horAnti.b).toBeGreaterThan(p.horAnti.r * 0.8);
    expect(p.cloudSun.r).toBeGreaterThan(p.cloudSun.b);
  });
  it('at night: dark navy, a little lighter near the horizon, faint clouds', () => {
    const p = skyPalette(1);
    expect(lum(p.zenith)).toBeLessThan(lum(p.horSun));
    expect(lum(p.horSun)).toBeLessThan(0.05);
    expect(p.zenith.b).toBeGreaterThan(p.zenith.r);
    expect(lum(p.cloudSun)).toBeLessThan(0.1);
  });
  it('the fog colour is the horizon colour toward the look', () => {
    const p = skyPalette(0.5);
    expect(horizonColor(p, sunSide(1)).getHex()).toBe(p.horSun.getHex());
    expect(horizonColor(p, sunSide(-1)).getHex()).toBe(p.horAnti.getHex());
    expect(SKY_KEYS.every((k) => p[k])).toBe(true);
  });
  it('the horizon dips as the eye rises', () => {
    expect(horizonDip(999)).toBe(0);
    expect(horizonDip(1002)).toBeCloseTo(0.063, 2);
    expect(horizonDip(1500)).toBeGreaterThan(horizonDip(1100));
  });
});

describe('clouds', () => {
  it('are all above the horizon, stored farthest first, the same every time', () => {
    const g = makeCloudGeometry(), p = g.attributes.position, lit = g.attributes.aLit;
    let lowest = 9;
    for (let i = 0; i < p.count; i++) lowest = Math.min(lowest, p.getY(i) / Math.hypot(p.getX(i), p.getY(i), p.getZ(i)));
    expect(lowest).toBeGreaterThan(0.04);
    const flat = (i) => Math.hypot(p.getX(i), p.getZ(i));
    expect(flat(0)).toBeGreaterThan(flat(p.count - 1));
    expect(Math.min(...lit.array)).toBe(0);
    expect(Math.max(...lit.array)).toBe(1);
    expect(makeCloudGeometry().attributes.position.array).toEqual(p.array);
  });
});
