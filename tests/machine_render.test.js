import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { jawAnim, tarpPose, TARP_SECONDS, boomRise, LOOKS } from '../src/render/machine.js';
import { createTarp, curtainGeometry } from '../src/render/tarp.js';
import { MACHINE } from '../src/config.js';
import { extMinAt } from '../src/game/machine.js';
import { TARPFRAME, HANGAR } from '../src/world/landmarks.js';

describe('jawAnim', () => {
  it('a pick closes the jaws from half open to shut while the sand in them grows to full', () => {
    expect(jawAnim(1, 0)).toEqual({ open: 0.5, load: 0 });
    const e = jawAnim(1, 1); expect(e.open).toBe(0); expect(e.load).toBe(1);
    let po = 0.5, pl = 0;
    for (let i = 0; i <= 20; i++) { const a = jawAnim(1, i / 20); expect(a.open).toBeLessThanOrEqual(po + 1e-12); expect(a.load).toBeGreaterThanOrEqual(pl - 1e-12); po = a.open; pl = a.load; }
  });
  it('a drop opens the jaws wide, the sand goes, and they come back to half open', () => {
    expect(jawAnim(-1, 0)).toEqual({ open: 0.5, load: 1 });
    expect(jawAnim(-1, 0.35).open).toBe(1); expect(jawAnim(-1, 0.3).load).toBe(1); expect(jawAnim(-1, 0.7).load).toBe(0);
    const e = jawAnim(-1, 1); expect(e.open).toBe(0.5); expect(e.load).toBe(0);
    for (let i = 0; i <= 20; i++) { const a = jawAnim(-1, i / 20); expect(a.open).toBeGreaterThanOrEqual(0.5 - 1e-12); expect(a.open).toBeLessThanOrEqual(1); }
  });
  it('clamps t', () => { expect(jawAnim(1, -3).load).toBe(0); expect(jawAnim(-1, 9).open).toBe(0.5); });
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

describe('the machine\'s height', () => {
  // the highest static point of a look: the cab's beacon, the turret's top (py + 0.2 s) and the boom folded over the bed (it rises 0.05 s over the turret's axis, its bar is 0.32 s thick)
  const topOf = (i) => { const o = LOOKS[i], l = MACHINE.looks[i], s = l.craneS;
    return { cab: o.cab.y1 + 0.03 + 0.12 * o.k, turret: l.cranePy + 0.2 * s, boom: l.cranePy + 0.05 * s + 0.16 * s }; };
  it('the giant look (the tallest) stays within 6.3 m, every look clears the door by half a metre and the tarp frame by half a metre', () => {
    for (let i = 0; i < 3; i++) {
      const t = topOf(i), top = Math.max(t.cab, t.turret, t.boom);
      expect(top).toBeLessThanOrEqual(6.3);
      expect(top + 0.5).toBeLessThanOrEqual(HANGAR.doorH);
      expect(top + 0.5).toBeLessThanOrEqual(TARPFRAME.bottom);
      expect(top).toBeGreaterThan(MACHINE.looks[i].eye); // (sanity: it is the top)
    }
    expect(Math.max(...Object.values(topOf(2)))).toBeGreaterThan(5.5); // the giant really is the tallest
    expect(Math.max(...Object.values(topOf(2)))).toBeGreaterThan(Math.max(...Object.values(topOf(1))));
  });
  it('the config and the model agree on the tops (config cab / cranePy are the model\'s)', () => {
    LOOKS.forEach((o, i) => { expect(MACHINE.looks[i].body.cab[3]).toBeCloseTo(o.cab.y1, 2); expect(MACHINE.looks[i].cranePy).toBe(o.crane.py); });
  });
  it('the running gear is in proportion: the tyres fill the space under the body, the mudguards\' crowns meet its underside, the tracks end 0.34 k under the deck', () => {
    LOOKS.forEach((o) => {
      const w = o.wheels, crown = 2 * w.r + w.gap + w.th;
      expect(crown).toBeGreaterThan(o.deck); expect(crown).toBeLessThan(o.deck + 0.12 * o.k); // the arch's crown is sunk into the floor slab (0.12 k thick), never above it
      expect(2 * w.r).toBeGreaterThan(0.4 * o.deck); // big wheels (a real loader's), no air gap
      const flange = o.tracks.h * 1.04 + 0.09 * o.k;
      expect(flange).toBeLessThan(o.deck - 0.31 * o.k); expect(flange).toBeGreaterThan(o.deck - 0.4 * o.k); // under the tanks, no gap
    });
  });
  it('the water tanks sit between the wheels\' mudguards (nothing of the arch reaches them), under the bed, and are still long enough to see', () => {
    LOOKS.forEach((o) => {
      const w = o.wheels, t = o.tank;
      expect(t.z0).toBeGreaterThanOrEqual(w.z[1] + w.ext + 0.05 * o.k); expect(t.z1).toBeLessThanOrEqual(w.z[0] - w.ext - 0.05 * o.k);
      expect(t.z0).toBeGreaterThanOrEqual(o.bed.z0); expect(t.z1).toBeLessThanOrEqual(o.bed.z1);
      expect(t.z1 - t.z0).toBeGreaterThan(0.55 * o.k); // room for the reel (0.24 k + 0.33 k)
    });
  });
});

describe('the tarp frame', () => {
  it('clears the small look all round by 0.3 m and the giant look from above (below the vault)', () => {
    expect(TARPFRAME.x - 1.7).toBeGreaterThanOrEqual(0.3); expect(TARPFRAME.z0 + 2.65).toBeLessThanOrEqual(-0.3); expect(TARPFRAME.z1 - 1.62).toBeGreaterThanOrEqual(0.3);
    expect(TARPFRAME.bottom).toBeGreaterThanOrEqual(Math.max(...LOOKS.map((o, i) => Math.max(o.cab.y1 + 0.03 + 0.12 * o.k, MACHINE.looks[i].cranePy + 0.21 * MACHINE.looks[i].craneS))) + 0.5); expect(TARPFRAME.bottom + TARPFRAME.beam).toBeLessThan(HANGAR.wallH + 2.4);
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
  it('post and seat sit on the rear deck behind the bed: the post clear of the bed (rim included), the seat directly behind the post, both inside the deck', () => {
    LOOKS.forEach((o) => {
      const k = o.k, s = o.crane.s, t = o.seat, rc = 0.22 * s; // rc: the column's foot radius
      expect(o.crane.z + rc).toBeLessThan(o.bed.z0 - 0.05 - 0.05); // the column's front edge clears the rim (which reaches 5 cm past the bed's end) by 5 cm
      expect(o.crane.z - rc).toBeGreaterThan(t.z0); expect(o.crane.x - rc).toBeGreaterThan(-t.hw); expect(o.crane.x).toBeLessThan(-0.3 * k);
      expect(t.px).toBe(o.crane.x); expect(t.px - 0.25 * k).toBeGreaterThan(-t.hw); expect(t.px + 0.25 * k).toBeLessThan(t.hw); // the seat on the post's x, on the deck
      expect(t.zs - 0.23 * k).toBeGreaterThan(t.z0); expect(t.zs + 0.21 * k).toBeLessThan(o.crane.z - rc); // the cushion on the deck; the backrest stops short of the column (never touching it)
      expect(o.spot.z).toBeLessThan(t.z0 - 0.3 * k); expect(o.spot.x).toBe(t.px); expect(o.cab.z0).toBe(MACHINE.looks[LOOKS.indexOf(o)].cabRear);
    });
  });
  it('the seated eye is outside the column, with the column behind the operator (who faces -z) and well below the turret and boom', () => {
    LOOKS.forEach((o, i) => {
      const s = o.crane.s, t = o.seat, rc = 0.22 * s, ext = MACHINE.looks[i].extMin;
      expect(t.zs).toBeLessThan(o.crane.z - rc - 0.1); // eye behind the column's back edge (the column is at the operator's back: facing -z it lies at +z)
      expect(Math.hypot(t.px - o.crane.x, t.zs - o.crane.z)).toBeGreaterThan(rc + 0.2); // outside the column's cylinder by a margin
      expect(t.eyeY).toBeLessThan(o.crane.py - 0.2 * s - 0.5); // under the turret's underside by half a metre
      expect(t.eyeY).toBeGreaterThan(o.deck + 0.9); // a seated head, above the deck
      expect(o.crane.z - ext).toBeLessThan(t.zs - 1); // the shortest arm's tip is at least 1 m behind the eye
      // the boom's underside above the eye at its lowest pitch: from the turret to the eye the boom rises, never dips
      expect(o.crane.py - 0.16 * s).toBeGreaterThan(t.eyeY + 0.5);
    });
  });
  it('a hanging grab at the shortest arm swung round the whole circle stays 0.9 m from the eye (horizontal)', () => {
    LOOKS.forEach((o, i) => {
      const t = o.seat, ms = MACHINE.looks[i];
      for (let y = -Math.PI; y <= Math.PI + 1e-9; y += 0.05) {
        const ext = extMinAt(y, ms), gx = o.crane.x - ext * Math.sin(y), gz = o.crane.z - ext * Math.cos(y);
        expect(Math.hypot(gx - t.px, gz - t.zs)).toBeGreaterThan(0.9);
        expect(ext).toBeGreaterThanOrEqual(MACHINE.craneExtMin * o.crane.s - 1e-9);
      }
    });
  });
  it('the boom and turret pass over the seat with a clear margin at every swing: the eye is outside the turret and well under it', () => {
    LOOKS.forEach((o) => {
      const s = o.crane.s, t = o.seat, turretR = Math.hypot(0.275 * s, 0.3 * s), boomLow = o.crane.py - 0.16 * s;
      expect(Math.hypot(t.px - o.crane.x, t.zs - o.crane.z)).toBeGreaterThan(turretR + 0.05); // outside the turret's footprint at any yaw
      expect(t.eyeY).toBeLessThan(o.crane.py - 0.2 * s - 0.5); // under the turret's underside by half a metre
      expect(boomLow).toBeGreaterThan(t.eyeY + 0.5); // and the boom (it only rises from the turret) never below that
    });
  });
  it('the game\'s body numbers (config looks[i].body) match the model: bed, cab, body, wheels, the eye behind the post', () => {
    LOOKS.forEach((o, i) => {
      const l = MACHINE.looks[i], b = l.body, bw = o.hw - 0.05, near = (a, c) => expect(a).toBeCloseTo(c, 2);
      near(b.k, o.k); near(b.deck, o.deck); near(b.hw, o.hw); near(b.hl, o.hl); near(b.tk, 0.1 * o.k); near(b.tail, o.seat.z0);
      near(b.bed[0], o.bed.z0); near(b.bed[1], o.bed.z1); near(b.bed[2], o.bed.wall);
      near(b.cab[0], o.cab.z0); near(b.cab[1], o.cab.z1); near(b.cab[2], o.cab.hw); near(b.cab[3], o.cab.y1);
      near(b.gear[0], bw + 0.08 * o.k + o.wheels.w); near(b.gear[1], Math.max(...o.wheels.z.map(Math.abs)) + o.wheels.ext); near(b.gear[2], o.deck + 0.05 * o.k);
      near(l.eyeBack, o.crane.z - o.seat.zs);
    });
  });
});
