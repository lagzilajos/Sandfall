import { describe, it, expect } from 'vitest';
import { grabPhase, tarpPose } from '../src/render/machine.js';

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

describe('tarpPose', () => {
  const o = { y: 0, z: 0, tilt: 0, opacity: 1 };
  it('starts on the machine, ends gone', () => {
    tarpPose(0, o); expect(o.y).toBe(0); expect(Math.abs(o.z)).toBe(0); expect(o.opacity).toBe(1);
    tarpPose(1, o); expect(o.opacity).toBe(0); expect(o.z).toBeLessThan(-3); expect(o.y).toBeLessThan(-1);
  });
  it('lifts first, slides back monotonically, fades only late', () => {
    tarpPose(0.3, o); expect(o.y).toBeGreaterThan(0.3); expect(o.opacity).toBe(1);
    let prev = 0; for (let i = 0; i <= 20; i++) { tarpPose(i / 20, o); expect(o.z).toBeLessThanOrEqual(prev + 1e-9); prev = o.z; }
    tarpPose(-1, o); expect(o.opacity).toBe(1); tarpPose(9, o); expect(o.opacity).toBe(0);
  });
});

import { LOOKS } from '../src/render/machine.js';
import { MACHINE as MC } from '../src/config.js';
describe('crane seat on the model', () => {
  it('stands on a rear platform behind the crane post, the spot to stand on is clear behind the platform, the eye is above and behind the crane', () => {
    LOOKS.forEach((o, i) => {
      const s = o.seat, cfg = MC.looks[i];
      expect(o.crane.x).toBe(cfg.post.x); expect(o.crane.z).toBe(cfg.post.z);
      expect(s.z0).toBeLessThan(-o.hl); // the platform sticks out behind the rear bumper
      expect(s.z1).toBeGreaterThan(-o.hl + 0.1); // and runs into the chassis frame (clearly overlapping, no shared face)
      expect(cfg.spot.z).toBeLessThan(s.z0 - 0.3); // the standing spot is clear of the platform
      expect(s.zs).toBeLessThan(o.crane.z); expect(s.eyeY).toBeGreaterThan(o.deck + 0.5); expect(s.eyeY).toBeLessThan(o.crane.py);
      expect(Math.abs(s.px - o.crane.x)).toBeGreaterThan(0.3 * o.k); // beside the crane post, not in its way
      expect(MC.looks[i].radius).toBeGreaterThan(0);
    });
  });
});
