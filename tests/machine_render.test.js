import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { grabPhase, tarpPose, TARP_SECONDS, boomRise, LOOKS } from '../src/render/machine.js';
import { createTarp, curtainGeometry } from '../src/render/tarp.js';
import { MACHINE } from '../src/config.js';
import { TARPFRAME, HANGAR } from '../src/world/landmarks.js';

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
  const o = { h: 0, roll: 0 };
  it('hangs full at 0, is rolled up at 1, and clamps outside', () => {
    tarpPose(0, o); expect(o.h).toBe(1); expect(o.roll).toBe(0);
    tarpPose(1, o); expect(o.h).toBe(0); expect(o.roll).toBe(1);
    tarpPose(-1, o); expect(o.h).toBe(1); expect(o.roll).toBe(0); tarpPose(9, o); expect(o.h).toBe(0); expect(o.roll).toBe(1);
  });
  it('the curtains only shorten and the bundles only grow, and they always add up (h + roll = 1)', () => {
    let ph = 1, pr = 0; for (let i = 0; i <= 30; i++) { tarpPose(i / 30, o); expect(o.h).toBeLessThanOrEqual(ph + 1e-9); expect(o.roll).toBeGreaterThanOrEqual(pr - 1e-9); expect(o.h + o.roll).toBeCloseTo(1, 9); ph = o.h; pr = o.roll; }
    expect(TARP_SECONDS).toBeGreaterThan(1); expect(TARP_SECONDS).toBeLessThan(2);
  });
});

describe('the tarp rig', () => {
  const mk = () => { const parent = new THREE.Group(); return { parent, tarp: createTarp(parent) }; };
  it('starts rolled up; covered hangs the curtains and is solid; unlocking rolls up over TARP_SECONDS and stops being solid midway', () => {
    const { parent, tarp } = mk();
    expect(tarp.shown()).toBe(false); expect(tarp.solid()).toBe(false);
    tarp.setCovered(true); expect(tarp.shown()).toBe(true); expect(tarp.solid()).toBe(true);
    const curtains = parent.children[0]; expect(curtains.visible).toBe(true); expect(curtains.scale.y).toBe(1);
    tarp.setCovered(false); expect(tarp.shown()).toBe(true); expect(tarp.solid()).toBe(true);
    tarp.tick(TARP_SECONDS * 0.3); expect(tarp.solid()).toBe(true); expect(curtains.scale.y).toBeLessThan(1); expect(curtains.scale.y).toBeGreaterThan(0.3);
    tarp.tick(TARP_SECONDS * 0.3); expect(tarp.solid()).toBe(false); expect(tarp.shown()).toBe(true);
    tarp.tick(TARP_SECONDS); expect(tarp.shown()).toBe(false); expect(curtains.visible).toBe(false);
    expect(parent.children.slice(1).every((m) => m.visible && m.scale.x > 0.15)).toBe(true); // four rolled bundles
  });
  it('instant roll-up (a loaded game with the key) is rolled at once, and covered() again hangs the curtains', () => {
    const { parent, tarp } = mk();
    tarp.setCovered(true); tarp.setCovered(false, true); expect(tarp.shown()).toBe(false); expect(tarp.solid()).toBe(false); expect(parent.children[0].visible).toBe(false);
    tarp.setCovered(true); expect(tarp.solid()).toBe(true);
    tarp.setCovered(true); tarp.tick(5); expect(tarp.solid()).toBe(true); // safe to call every frame; ticking while hanging does nothing
  });
  it('the curtains stay inside the frame and clear of the floor and the small machine', () => {
    const g = curtainGeometry(), p = g.attributes.position; let minY = 1e9, maxY = -1e9, minX = 1e9, maxX = -1e9;
    for (let i = 0; i < p.count; i++) { minY = Math.min(minY, p.getY(i)); maxY = Math.max(maxY, p.getY(i)); minX = Math.min(minX, p.getX(i)); maxX = Math.max(maxX, p.getX(i)); }
    const yc = TARPFRAME.bottom + TARPFRAME.beam / 2;
    expect(yc + minY).toBeGreaterThan(0.15); expect(yc + minY).toBeLessThan(0.35); expect(maxY).toBeLessThanOrEqual(0);
    expect(minX).toBeGreaterThan(-TARPFRAME.x - 0.1); expect(maxX).toBeLessThan(TARPFRAME.x + 0.1);
  });
});

describe('the tarp frame', () => {
  it('clears the small look all round by 0.3 m and the giant look from above (below the vault)', () => {
    expect(TARPFRAME.x - 1.7).toBeGreaterThanOrEqual(0.3); expect(TARPFRAME.z0 + 2.3).toBeLessThanOrEqual(-0.3); expect(TARPFRAME.z1 - 1.62).toBeGreaterThanOrEqual(0.3);
    expect(TARPFRAME.bottom).toBeGreaterThanOrEqual(6.3 + 0.5); expect(TARPFRAME.bottom + TARPFRAME.beam).toBeLessThan(HANGAR.wallH + 2.4);
  });
});

describe('the crane lift', () => {
  it('lift raises the tip, never below the turret and never above the cap', () => {
    for (const s of [0.9, 1.25, 1.8]) for (const d of [1.5, 3, 9, 18]) {
      let prev = -1;
      for (let i = 0; i <= 10; i++) { const r = boomRise(d, i / 10, s); expect(r).toBeGreaterThanOrEqual(prev - 1e-9); expect(r).toBeGreaterThan(0); expect(r).toBeLessThanOrEqual(MACHINE.craneRise * s + 1e-9); prev = r; }
      expect(boomRise(d, 1, s)).toBeGreaterThanOrEqual(boomRise(d, 0, s));
    }
    expect(boomRise(3, -5, 1)).toBe(boomRise(3, 0, 1)); expect(boomRise(3, 9, 1)).toBe(boomRise(3, 1, 1)); // clamped
    expect(boomRise(3, 1, 1)).toBeGreaterThan(boomRise(3, 0, 1) + 1); // a visible difference at the default ext
  });
  it('the tip stays well above the cab roof and the bed even with the arm flat and short', () => {
    LOOKS.forEach((o) => expect(o.crane.py + boomRise(MACHINE.craneExtMin, 0, o.crane.s)).toBeGreaterThan(o.cab.y1 + 0.2));
  });
});

describe('the rear deck', () => {
  it('post and seat sit on the rear deck behind the bed, the post clear of the bed (rim included), the seat beside it, both inside the deck', () => {
    LOOKS.forEach((o) => {
      const k = o.k, s = o.crane.s, t = o.seat;
      expect(o.crane.z + 0.26 * s).toBeLessThan(o.bed.z0 - 0.05 - 0.05); // the column's front edge clears the rim (which reaches 5 cm past the bed's end) by 5 cm
      expect(o.crane.z - 0.26 * s).toBeGreaterThan(t.z0); expect(o.crane.x - 0.26 * s).toBeGreaterThan(-t.hw); expect(o.crane.x).toBeLessThan(-0.3 * k);
      expect(t.px - 0.25 * k).toBeGreaterThan(o.crane.x + 0.26 * s + 0.1); expect(t.px + 0.25 * k).toBeLessThan(t.hw); // beside the post, on the deck
      expect(t.zs - 0.23 * k).toBeGreaterThan(t.z0); expect(t.zs + 0.21 * k).toBeLessThan(o.bed.z0 - 0.05); // the seat's cushion and backrest on the deck, behind the rim
      expect(o.spot.z).toBeLessThan(t.z0 - 0.3 * k); expect(o.cab.z0).toBe(MACHINE.looks[LOOKS.indexOf(o)].cabRear);
    });
  });
});
