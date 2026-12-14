import { describe, it, expect } from 'vitest';
import { grabPhase } from '../src/render/machine.js';

describe('grabPhase', () => {
  it('starts at the bed with the grab open', () => {
    const p = grabPhase(0);
    expect(p.swing).toBe(0); expect(p.open).toBe(1); expect(p.toTarget).toBe(false);
  });
  it('is closed over the bed at 0.3', () => {
    const p = grabPhase(0.3);
    expect(p.open).toBe(0); expect(p.swing).toBeLessThan(0.05); expect(p.toTarget).toBe(false);
  });
  it('is closed and on the way to the target at 0.7', () => {
    const p = grabPhase(0.7);
    expect(p.open).toBe(0); expect(p.swing).toBeGreaterThan(0.7); expect(p.swing).toBeLessThan(1); expect(p.toTarget).toBe(true);
  });
  it('ends over the target with the grab open', () => {
    const p = grabPhase(1);
    expect(p.swing).toBe(1); expect(p.open).toBe(1); expect(p.toTarget).toBe(true);
  });
  it('clamps t and swings monotonically', () => {
    expect(grabPhase(-1).swing).toBe(0); expect(grabPhase(5).swing).toBe(1);
    let prev = 0;
    for (let i = 0; i <= 20; i++) { const s = grabPhase(i / 20).swing; expect(s).toBeGreaterThanOrEqual(prev); prev = s; }
  });
});
