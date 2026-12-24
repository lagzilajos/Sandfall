import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { glowShade } from '../src/render/headglow.js';
import { jawAnim, tarpPose, TARP_SECONDS, boomRise, LOOKS, LOOKS_STEPS, roadWheelCount, lampLevel, beaconPulse, HEADLAMP, loft, prism, revolve } from '../src/render/machine.js';
import { createTarp, curtainGeometry } from '../src/render/tarp.js';
import { MACHINE } from '../src/config.js';
import { extMinAt, jawFloorAt, lookAtStep, bedSand, bedSurface } from '../src/game/machine.js';
import { machineStats } from '../src/game/upgrades.js';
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
  it('the water tank hangs behind the rear bumper across the tail (designer change 2026-12-18), clear of the wheels, the ground and the bed, and grows with each water step', () => {
    LOOKS_STEPS.forEach((steps) => steps.forEach((o) => {
      const t = o.wtank, k = o.k, bw = o.hw - 0.05;
      expect(t.R[0]).toBe(0); expect(t.hl[0]).toBe(0);
      for (let st = 1; st <= 3; st++) {
        expect(t.R[st]).toBeGreaterThan(t.R[st - 1]); expect(t.hl[st]).toBeGreaterThan(t.hl[st - 1]); // bigger at each step
        expect(t.z[st] + t.R[st]).toBeLessThan(t.bumperBack); // behind the bumper's back face, with a gap
        expect(t.z[st] + t.R[st]).toBeCloseTo(t.bumperBack - 0.06 * k, 9); // (the front end stays put, the tank grows backwards)
        expect(t.hl[st]).toBeLessThan(bw - 0.1 * k); // inside the body's width, clear of the wheels and tracks beside it
        expect(t.cy - t.R[st]).toBeGreaterThan(0.3 * o.deck); // ground clearance
        expect(t.cy + t.R[st]).toBeLessThan(o.shelf.yb - 0.04 * k); // under the chest's shelf (and so under the reel's nozzle: see below)
      }
      expect(t.bumperBack).toBeCloseTo(o.bed.z0 - 0.04, 9);
      expect(o.rear.z0).toBeLessThan(t.z[3] - t.R[3]); // the tail is its rear end (or further back)
    }));
  });
  it('the sand-hungry capacities: 0 / 100 / 200 / 400 sips', () => { expect(MACHINE.water).toEqual([0, 100, 200, 400]); });
  it('the tracks grow with the bed: the rear end follows the rear axle, the front stays, the road wheels stay evenly spaced and one more joins once the track is long enough', () => {
    LOOKS_STEPS.forEach((steps) => {
      let prevN = 0, prevLen = 0;
      steps.forEach((o, st) => {
        const t = o.tracks, len = 2 * t.z, n = roadWheelCount(len, t.h);
        expect(len).toBeGreaterThan(prevLen - 1e-9); expect(n).toBeGreaterThanOrEqual(prevN); expect(n).toBeGreaterThanOrEqual(3);
        expect(o.wheels.z[1] + o.wheels.ext).toBeLessThan(o.ledge.z0); // (the rear axle and the track's rear end move together)
        expect(t.zc - t.z).toBeCloseTo(steps[0].tracks.zc - steps[0].tracks.z - o.grow, 9); expect(o.wheels.z[1]).toBeCloseTo(steps[0].wheels.z[1] - o.grow, 9);
        expect((len - t.h) / (n - 1)).toBeLessThanOrEqual(1.5 * t.h + 1e-9); // even spacing never wider than 1.5 track heights
        prevN = n; prevLen = len; void st;
      });
    });
    const small = LOOKS_STEPS[0].map((o) => roadWheelCount(2 * o.tracks.z, o.tracks.h)); expect(small).toEqual([3, 3, 4, 4]); // (the small look: four road wheels from the third bed step)
    expect(roadWheelCount(3, 1)).toBe(3); expect(roadWheelCount(6, 1)).toBe(5); expect(roadWheelCount(0.5, 1)).toBe(3);
  });
});

describe('real lamps at night (designer change 2026-12-18)', () => {
  it('the headlamps burn with the night factor, are off by day and off under the tarp', () => {
    expect(lampLevel(0)).toBe(0); expect(lampLevel(1)).toBe(1); expect(lampLevel(0.4)).toBeCloseTo(0.4);
    expect(lampLevel(1, true)).toBe(0); expect(lampLevel(0.7, true)).toBe(0);
    expect(lampLevel(-1)).toBe(0); expect(lampLevel(3)).toBe(1); expect(lampLevel(NaN)).toBe(0);
  });
  it('the lamps are warm and reach well ahead, their glow is black on every edge, and the beacon pulses slowly between 0 and 1', () => {
    expect(HEADLAMP.reach).toBeGreaterThanOrEqual(14); expect(HEADLAMP.glow).toBeGreaterThan(0);
    for (let k = 0; k <= 1; k += 0.1) { expect(glowShade(0, k)).toBe(0); expect(glowShade(1, k)).toBe(0); expect(glowShade(k, 1)).toBe(0); expect(glowShade(k, -1)).toBe(0); }
    expect(glowShade(0.3, 0)).toBeGreaterThan(0.8);
    let lo = 1, hi = 0; for (let t = 0; t < 10; t += 0.05) { const v = beaconPulse(t); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    expect(lo).toBeLessThan(0.05); expect(hi).toBeGreaterThan(0.95); expect(beaconPulse(0.1)).not.toBeCloseTo(beaconPulse(0.9), 3);
  });
});

describe('the tarp frame', () => {
  it('clears the small look all round by 0.3 m and the giant look from above (below the vault)', () => {
    expect(TARPFRAME.x - 1.7).toBeGreaterThanOrEqual(0.3); expect(TARPFRAME.z0 - MACHINE.looks[0].body.tail).toBeLessThanOrEqual(-0.3 + 1e-9); expect(TARPFRAME.z1 - 1.62).toBeGreaterThanOrEqual(0.3); // (the covered machine is always the small look at the first bed step: its tail is the rearmost point)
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

describe('the crane pedestal, the seat, the ledge and ladder (designer change 2026-12-17)', () => {
  it('the column stands directly behind the cab on the pedestal deck, clear of the cab and of the bed behind it, on the centre line', () => {
    LOOKS.forEach((o) => {
      const rc = 0.22 * o.crane.s, p = o.ped;
      expect(o.crane.x).toBe(0);
      expect(o.crane.z + rc).toBeLessThan(o.cab.z0 - 0.04); // the foot stops short of the cab's rear wall
      expect(o.crane.z - rc).toBeGreaterThan(o.bed.z1 + 0.05 + 0.05); // and clears the bed's rim (which reaches 5 cm past the bed's end) by 5 cm
      expect(p.z0).toBeLessThan(o.crane.z - rc); expect(p.z1).toBeGreaterThan(o.crane.z + rc); expect(p.z0).toBeGreaterThan(o.bed.z1 - 0.1 * o.k); // the deck carries the foot and is tucked into the bed's front wall (0.1 k thick) and the cab's body
      expect(p.hw).toBeLessThan(o.hw - 0.05); expect(p.hw).toBeGreaterThan(o.cab.hw); // narrower than the bed floor (no shared side faces), wider than the cab
      expect(o.cab.z0).toBe(MACHINE.looks[LOOKS.indexOf(o)].cabRear);
    });
  });
  it('the seat sits BEHIND the column (between it and the bed), a little to its right, facing back over the bed: cushion and backrest on the pedestal, clear of the column and of the bed, the column well behind the sideways views', () => {
    LOOKS.forEach((o) => {
      const rc = 0.22 * o.crane.s, t = o.seat, p = o.ped, u = t.u;
      expect(t.zs).toBeLessThan(o.crane.z - rc); // behind the column's back (the column is at the operator's back)
      expect(t.zs + 0.21 * u).toBeLessThan(o.crane.z - rc - 0.03); // the backrest's front face clears the column's foot by a margin
      expect(t.px).toBeLessThan(o.crane.x); expect(t.px).toBeGreaterThan(-0.3 * u); // a hand's breadth to the right of the middle line (the boom's path along it passes over, a metre above the head), not far
      expect(t.px - 0.25 * u).toBeGreaterThan(-p.hw); // the cushion's outer edge stays on the deck
      expect(t.zs - 0.23 * u).toBeGreaterThan(p.z0); expect(t.zs + 0.21 * u).toBeLessThan(o.cab.z0); // the cushion on the deck; the backrest stops short of the cab's rear wall
      expect(t.zs - 0.23 * u).toBeGreaterThan(o.bed.z1 + 0.05 + 0.03); // the cushion's rear edge is in front of the bed's rim (which reaches 5 cm past the bed's end) by a margin
      // the column lies behind the operator: even its nearest edge is more than 48 degrees off both sideways views (the camera sees about +-51 degrees across), so looking left, right or back it is never in the picture
      const dz = o.crane.z - t.zs, dx = Math.abs(o.crane.x - t.px), deg = 180 / Math.PI; expect(dz).toBeGreaterThan(0); expect(Math.atan2(dz, dx) * deg - Math.asin(rc / Math.hypot(dx, dz)) * deg).toBeGreaterThan(48);
      expect(t.eyeY).toBeLessThan(o.crane.py - 0.2 * o.crane.s - 0.5); expect(t.eyeY).toBeGreaterThan(o.deck + 0.9); // a seated head under the turret's underside by half a metre, above the deck
    });
  });
  it('a hanging grab at the shortest arm swung round the whole circle keeps its distance from the eye (horizontal)', () => {
    LOOKS.forEach((o, i) => {
      const t = o.seat, ms = { ...MACHINE.looks[i], look: i };
      for (let y = -Math.PI; y <= Math.PI + 1e-9; y += 0.05) {
        const ext = extMinAt(y, ms), gx = o.crane.x - ext * Math.sin(y), gz = o.crane.z - ext * Math.cos(y);
        expect(Math.hypot(gx - t.px, gz - t.zs)).toBeGreaterThan(0.85 * t.u - 1e-9); // (never nearer than ~0.85 u to the operator's head)
        expect(ext).toBeGreaterThanOrEqual(MACHINE.craneExtMin * o.crane.s - 1e-9);
      }
    });
  });
  it('the boom and turret pass over the seat with a clear margin at every swing: the eye is outside the turret and well under it', () => {
    LOOKS.forEach((o) => {
      const s = o.crane.s, t = o.seat, turretR = Math.hypot(0.275 * s, 0.3 * s), boomLow = o.crane.py - 0.16 * s;
      expect(Math.hypot(t.px - o.crane.x, t.zs - o.crane.z)).toBeGreaterThan(turretR + 0.05); // outside the turret's footprint at any yaw
      expect(boomLow).toBeGreaterThan(t.eyeY + 0.5); // and the boom (it only rises from the turret) never below that
    });
  });
  it('the turret turns clear of the cab roof (its underside over the roof, or its whole turning circle behind the roof\'s rear edge: the giant\'s roof is higher); the boom itself never reaches the cab, the ring stays behind its rear wall', () => {
    LOOKS.forEach((o) => {
      const s = o.crane.s, roof = o.cab.y1 + 0.03, turretR = Math.hypot(0.275 * s, 0.3 * s), roofRear = o.cab.z0 - 0.08 * o.k; // the turret turns inside a circle of that radius; the roof reaches 0.08 k behind the cab's rear wall
      expect(o.crane.py - 0.2 * s > roof + 0.05 || o.crane.z + turretR < roofRear - 0.03).toBe(true);
      expect(MACHINE.looks[LOOKS.indexOf(o)].cabRear - 0.1 * o.k).toBeLessThan(roofRear); // (craneBlocked's line lies behind the roof's edge)
    });
  });
  it('the ledge lies between the wheel arches above the right water tank, the ladder\'s foot and the spot are on the right outside the circle', () => {
    LOOKS.forEach((o, i) => {
      const w = o.wheels, ld = o.ledge, l = MACHINE.looks[i], bw = o.hw - 0.05;
      expect(ld.z0).toBeGreaterThanOrEqual(w.z[1]); expect(ld.z1).toBeLessThanOrEqual(w.z[0] - w.ext - 0.04 * o.k); // not over the front arch (and the rear wheel is far behind)
      expect(ld.yb).toBeGreaterThan(o.deck + 0.03 * o.k); // above the tank's top
      expect(ld.x1).toBeLessThan(-(bw + 0.3 * o.k)); expect(ld.x0).toBeGreaterThan(-bw); // out of the body's side, its inner end sunk into the pedestal deck
      expect(l.spot.x).toBeLessThan(-l.radius); expect(Math.abs(l.spot.x - (o.ladder.xF - 0.1 * o.k))).toBeLessThan(0.05 * o.k); // the spot is by the ladder's foot, outside the circle (the machine's solid)
      expect(l.spot.z).toBeCloseTo((ld.z0 + ld.z1) / 2, 2);
    });
  });
});

describe('the ladder stays out of the wheels and tracks (designer change 2026-12-18)', () => {
  it('at every look and bed step the ladder (rails, rungs, ledge) does not overlap a wheel or a track box', () => {
    LOOKS_STEPS.flat().forEach((o) => {
      const k = o.k, ld = o.ledge, lad = o.ladder, lz = (ld.z0 + ld.z1) / 2, bw = o.hw - 0.05;
      const xmin = Math.min(lad.xT, lad.xF) - lad.rw, xmax = Math.max(lad.xT, lad.xF) + lad.rw, z0 = lz - 0.17 * k - lad.rw, z1 = lz + 0.17 * k + lad.rw; // |x| of the rails / rungs: x is negative on the right, so compare the outer sides
      const wx0 = bw + 0.08 * k, wx1 = wx0 + o.wheels.w, tx0 = bw + 0.04 * k, tx1 = tx0 + o.tracks.w; // the right wheels' / tracks' x range (absolute, outer edge)
      const ladX0 = -xmax, ladX1 = -xmin;
      expect(ladX0).toBeGreaterThan(Math.max(wx1, tx1) + 0.02 * k);
      expect(ladX0).toBeGreaterThan(0); expect(z1).toBeGreaterThan(z0);
      expect(-ld.x1).toBeGreaterThan(Math.max(wx1, tx1)); // (the ledge reaches out past them too)
    });
  });
});

describe('the back of the truck: no rear deck, the hose reel and the chest hang on the bed\'s rear wall, the water tank under them (designer change 2026-12-18)', () => {
  /** Boxes [x0, x1, y0, y1, z0, z1] of the rear parts (model frame), with the tank at its biggest. */
  const rearBoxes = (o) => {
    const k = o.k, c = o.chest, r = o.reel, sh = o.shelf, t = o.wtank, R = t.R[3];
    return {
      chest: [c.x - c.w / 2, c.x + c.w / 2, c.yt, c.yt + c.h, c.z - c.d / 2, c.z + c.d / 2],
      lid: [c.x - c.w / 2, c.x + c.w / 2, c.yt + c.h, c.top, c.z - c.d / 2 - 0.3 * k, c.z + c.d / 2],
      shelf: [c.x - c.w / 2 - 0.05 * k, c.x + c.w / 2 + 0.05 * k, sh.yb, sh.yt, sh.z0, sh.z1],
      reel: [r.x - 0.24 * k, r.x + 0.24 * k, r.yc - 0.17 * k, r.yc + 0.17 * k + 0.0, r.z - 0.17 * k, r.z + 0.17 * k],
      nozzle: [r.x - 0.04 * k, r.x + 0.04 * k, r.yc - 0.25 * k, r.yc - 0.17 * k, r.z - 0.04 * k, r.z + 0.04 * k],
      tank: [-t.hl[3], t.hl[3], t.cy - R, t.cy + R, t.z[3] - R, t.z[3] + R],
    };
  };
  const hit = (a, b) => a[0] < b[1] && b[0] < a[1] && a[2] < b[3] && b[2] < a[3] && a[4] < b[5] && b[4] < a[5];
  it('the chest and the reel hang behind the bed\'s rear wall (no deck): the chest to the right / middle on its shelf, the reel to the left, each with its own space', () => {
    LOOKS_STEPS.flat().forEach((o) => {
      const k = o.k, c = o.chest, r = o.reel, bw = o.hw - 0.05;
      expect(o.rear.hw).toBeLessThan(bw); expect(o.rear.z0).toBeLessThan(o.bed.z0); // (o.rear is just the tail now)
      expect(c.z + c.d / 2).toBeLessThan(o.bed.z0 - 0.05); expect(c.z - c.d / 2).toBeGreaterThan(o.shelf.z0); // behind the bed's rim, on its shelf
      expect(o.shelf.z1).toBeGreaterThan(o.bed.z0); expect(o.shelf.z1).toBeLessThan(o.bed.z0 + 0.1 * k); // the shelf is sunk a little into the wall
      expect(c.yt + c.h).toBeLessThan(o.deck + o.bed.wall * 0.95); // the chest's lid stays under the bed's rim
      expect(c.x - c.w / 2).toBeGreaterThan(-bw); expect(c.x + c.w / 2).toBeLessThan(bw);
      expect(r.x + 0.28 * k).toBeLessThan(bw); expect(r.x - 0.24 * k).toBeGreaterThan(c.x + c.w / 2 + 0.05 * k); // the reel's flanges and crank inside the body's width, clear of the chest
      expect(r.z + 0.17 * k).toBeLessThan(o.bed.z0 - 0.02 * k); expect(r.z - 0.17 * k).toBeGreaterThan(o.rear.z0); // the coil hangs behind the wall, in front of the tail
      expect(r.yc + 0.17 * k).toBeLessThan(o.deck + o.bed.wall); // under the bed's rim
      expect(c.x).toBeLessThanOrEqual(0); expect(r.x).toBeGreaterThan(0); // chest right of the middle line, reel on the left
    });
  });
  it('the tank, the reel with its nozzle, the chest with its lid and the shelf do not overlap each other (nor the bed or the bumper), at every look, bed step and water step', () => {
    LOOKS_STEPS.flat().forEach((o) => {
      const b = rearBoxes(o), keys = Object.keys(b);
      for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
        if ((keys[i] === 'chest' && keys[j] === 'shelf') || (keys[i] === 'chest' && keys[j] === 'lid') || (keys[i] === 'reel' && keys[j] === 'nozzle')) continue; // (these touch by design)
        expect(hit(b[keys[i]], b[keys[j]]), `${keys[i]} / ${keys[j]}`).toBe(false);
      }
      const bedBox = [-o.hw, o.hw, o.deck, o.deck + o.bed.wall + 0.07 * o.k, o.bed.z0 + 1e-6, o.bed.z1]; // the bed from its rear wall's outer face forwards
      for (const key of ['chest', 'lid', 'reel', 'nozzle', 'tank']) expect(hit(b[key], bedBox), `${key} / bed`).toBe(false);
      expect(b.tank[5]).toBeLessThan(o.wtank.bumperBack); // the tank is behind the bumper
    });
  });
  it('from the ground behind the machine (its circle\'s edge) the reel is within the hose range and the chest within its range, at every look and bed step', () => {
    LOOKS_STEPS.forEach((steps, i) => steps.forEach((o) => {
      const R = MACHINE.looks[i].radius, near = (px, pz) => Math.hypot(px, pz), dist = (px, pz) => Math.max(0, near(px, pz) - R);
      expect(dist(o.reel.x, o.reel.z)).toBeLessThanOrEqual(MACHINE.hoseRange); // the player can stand right at the circle (the machine's collision)
      expect(dist(o.chest.x, o.chest.z)).toBeLessThanOrEqual(MACHINE.chest.range);
    }));
  });
  it('the game\'s body numbers (config looks[i].body) match the model: bed, cab, body, wheels, the chest, the reel and the tank as jaw-floor boxes, the seat beside the post', () => {
    LOOKS.forEach((o, i) => {
      const l = MACHINE.looks[i], b = l.body, bw = o.hw - 0.05, near = (a, c) => expect(a).toBeCloseTo(c, 2);
      near(b.k, o.k); near(b.deck, o.deck); near(b.hw, o.hw); near(b.hl, o.hl); near(b.tk, 0.1 * o.k); near(b.tail, o.rear.z0);
      near(b.bed[0], o.bed.z0); near(b.bed[1], o.bed.z1); near(b.bed[2], o.bed.wall);
      near(b.cab[0], o.cab.z0); near(b.cab[1], o.cab.z1); near(b.cab[2], o.cab.hw); near(b.cab[3], o.cab.y1);
      near(b.gear[0], bw + 0.08 * o.k + o.wheels.w); near(b.gear[1], Math.max(...o.wheels.z.map(Math.abs)) + o.wheels.ext); near(b.gear[2], o.deck + 0.05 * o.k);
      near(l.eyeBack, o.crane.z - o.seat.zs); near(l.eyeSide, o.seat.px - o.crane.x);
      const c = o.chest, r = o.reel, t = o.wtank;
      [[c.x, c.z, c.w / 2, c.d / 2, c.top], [r.x, r.z, 0.26 * o.k, 0.2 * o.k, r.yc + 0.2 * o.k], [0, t.z[3], t.hl[3], t.R[3], t.cy + t.R[3]]].forEach((bx, j) => bx.forEach((v, q) => near(b.boxes[j][q], v)));
    });
  });
  it('the jaws cannot go lower than the chest, the reel or the tank (the ring over them lifts the grab)', () => {
    LOOKS.forEach((o, i) => {
      expect(jawFloorAt(MACHINE.looks[i], 0.5, o.chest.x, o.chest.z)).toBeGreaterThan(o.chest.top);
      expect(jawFloorAt(MACHINE.looks[i], 0.5, o.reel.x, o.reel.z)).toBeGreaterThan(o.reel.yc + 0.17 * o.k);
      expect(jawFloorAt(MACHINE.looks[i], 0.5, 0, o.wtank.z[3])).toBeGreaterThan(o.wtank.cy + o.wtank.R[3]);
    });
  });
});

describe('the bed gets longer with each bed upgrade (designer change 2026-12-17)', () => {
  it('every bed step is longer than the one before, growing towards the back (the front wall stays), by the config share of the first length', () => {
    LOOKS_STEPS.forEach((steps, i) => {
      const cfg = MACHINE.looks[i], len0 = steps[0].bed.z1 - steps[0].bed.z0;
      expect(steps.length).toBe(4); expect(cfg.bedGrow[0]).toBe(0);
      steps.forEach((o, st) => {
        expect(o.bed.z1 - o.bed.z0).toBeCloseTo(len0 * (1 + cfg.bedGrow[st]), 9); expect(o.bed.z1).toBeCloseTo(steps[0].bed.z1, 9);
        if (st) expect(o.bed.z1 - o.bed.z0).toBeGreaterThan(steps[st - 1].bed.z1 - steps[st - 1].bed.z0 + 0.05); // a visible step each time
      });
    });
    expect(MACHINE.looks[0].bedGrow).toEqual([0, 0.15, 0.3, 0.45]); expect(MACHINE.looks[1].bedGrow).toEqual([0, 0.15, 0.3, 0.45]); // (the small and medium looks: +15 / 30 / 45 %)
    expect(LOOKS_STEPS[1][3].bed.z1 - LOOKS_STEPS[1][3].bed.z0).toBeGreaterThan(1.4 * (LOOKS_STEPS[1][0].bed.z1 - LOOKS_STEPS[1][0].bed.z0));
  });
  it('what is behind the bed\'s front wall follows it back: the rear wheels / tracks, the frame, the tail with the chest, the reel and the water tank, and the hose socket; the front stays', () => {
    LOOKS_STEPS.forEach((steps) => steps.forEach((o, st) => {
      const o0 = steps[0], g = o.grow;
      expect(g).toBeCloseTo(o.bed.z0 === o0.bed.z0 ? 0 : o0.bed.z0 - o.bed.z0, 9);
      expect(o.wheels.z[0]).toBe(o0.wheels.z[0]); expect(o.wheels.z[1]).toBeCloseTo(o0.wheels.z[1] - g, 9); // the front axle stays, the rear one moves with the tail
      expect(o.tracks.zc + o.tracks.z).toBeCloseTo(o0.tracks.zc + o0.tracks.z, 9); expect(o.tracks.zc - o.tracks.z).toBeCloseTo(o0.tracks.zc - o0.tracks.z - g, 9); // the tracks' front end stays, their rear end moves
      expect(o.hr).toBeCloseTo(o0.hr + g, 9); expect(o.rear.z0).toBeCloseTo(o0.rear.z0 - g, 9);
      expect(o.chest.z).toBeCloseTo(o0.chest.z - g, 9); expect(o.reel.z).toBeCloseTo(o0.reel.z - g, 9);
      expect(o.wtank.z[3]).toBeCloseTo(o0.wtank.z[3] - g, 9); expect(o.shelf.z0).toBeCloseTo(o0.shelf.z0 - g, 9); // the water tank and the chest's shelf hang on the tail: they move back with it
      expect(o.hose.z).toBeLessThanOrEqual(o0.hose.z + 1e-9);
      // nothing overlaps: the rear wheel's arch stays behind the ledge and the seat's end of the machine, the chest clears the bed's rear rim
      expect(o.wheels.z[1] + o.wheels.ext).toBeLessThan(o.ledge.z0);
      expect(o.chest.z + o.chest.d / 2).toBeLessThan(o.bed.z0 - 0.05);
      expect(o.bed.z1).toBeLessThan(o.seat.zs - 0.23 * o.seat.u - 0.05); // the seat stays in front of the bed's front wall at every step
      void st;
    }));
  });
  it('the game and the model agree at every step: lookAtStep\'s bed, tail, chest / reel boxes and wheel reach are the model\'s; the sand in the bed fills the model\'s bed inside', () => {
    const near = (a, c) => expect(a).toBeCloseTo(c, 2);
    LOOKS_STEPS.forEach((steps, i) => steps.forEach((o, st) => {
      const lk = lookAtStep(MACHINE.looks[i], st), b = lk.body, sd = bedSand(lk), mid = (b.bed[0] + b.bed[1]) / 2;
      near(b.bed[0], o.bed.z0); near(b.bed[1], o.bed.z1); near(b.tail, o.rear.z0);
      near(b.gear[1], Math.max(...o.wheels.z.map(Math.abs)) + o.wheels.ext);
      near(b.boxes[0][1], o.chest.z); near(b.boxes[1][1], o.reel.z); near(b.boxes[2][1], o.wtank.z[3]);
      near(sd.z0, o.bed.z0 + 0.1 * o.k + 0.02 * o.k); near(sd.z1, o.bed.z1 - 0.1 * o.k - 0.02 * o.k); // the heap's ends (a margin inside the end walls: render/machine.js builds it from bedSand)
      near(jawFloorAt(lk, 0.5, 0, mid), bedSurface(lk, 0.5, 0, mid)); expect(jawFloorAt(lk, 0.5, 0, b.bed[0])).toBeGreaterThan(b.deck + b.bed[2]); // over the grown bed: sand; over its rear wall: higher
      expect(jawFloorAt(lk, 0.5, o.chest.x, o.chest.z)).toBeGreaterThan(o.chest.top); // the chest moved with the bed
    }));
    expect(lookAtStep(MACHINE.looks[0], 0)).toBe(MACHINE.looks[0]); // (step 0 is the config's own numbers)
    expect(lookAtStep(MACHINE.looks[0], 3).body.bed[0]).toBeLessThan(MACHINE.looks[0].body.bed[0]); expect(MACHINE.looks[0].body.bed[0]).toBeCloseTo(LOOKS[0].bed.z0, 9); // (config is never changed)
  });
  it('the machine\'s stats carry the grown body for the bed step bought', () => {
    const lv = (mbed) => machineStats({ levels: { machine: 1, mbed } });
    for (let st = 0; st < 4; st++) { const ms = lv(st); expect(ms.bedStep).toBe(st); expect(ms.body.bed[0]).toBeCloseTo(lookAtStep(MACHINE.looks[0], st).body.bed[0], 9); expect(ms.bedMax).toBe(MACHINE.bed[st]); }
    expect(lv(3).body.bed[0]).toBeLessThan(lv(0).body.bed[0]); expect(lv(0).body.bed[0]).toBeCloseTo(MACHINE.looks[0].body.bed[0], 9);
  });
  it('every look at the longest bed still fits in the hangar (behind the back wall by a margin, the covered small look under the tarp frame) and keeps its height', () => {
    const wall = HANGAR.hd - HANGAR.t;
    LOOKS_STEPS.forEach((steps) => steps.forEach((o) => {
      expect(o.rear.z0).toBeGreaterThan(-wall + 0.1); // the machine stands at the hangar's middle facing the door: its tail stays inside the back wall
      expect(o.hl + 0.15).toBeLessThan(wall); // and its nose inside the door line
      expect(o.hw + o.wheels.w + 0.2).toBeLessThan(HANGAR.doorHalf); // through the door
    }));
    const small0 = LOOKS_STEPS[0][0]; expect(TARPFRAME.z0).toBeLessThanOrEqual(small0.rear.z0 - 0.3 + 1e-9); // the covered machine (small look, first step) clears the frame's rear beam by 0.3 m
    expect(MACHINE.looks[2].bedGrow[3]).toBeLessThan(MACHINE.looks[0].bedGrow[3]); // (the giant's growth is capped: its tail would reach the back wall)
  });
});

describe('the look pass shape helpers (designer change 2026-12-18)', () => {
  // signed volume by the divergence theorem: positive and right only if the solid is closed and every face points outwards (front faces are the ones the material draws)
  const vol = (g) => { const p = g.attributes.position.array; let v = 0; for (let i = 0; i < p.length; i += 9) v += (p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6])) / 6; return v; };
  it('loft: a plain box, a chamfered and tapered one, along every axis, are closed and face outwards', () => {
    for (const ax of ['x', 'y', 'z']) {
      expect(vol(loft([{ t: 0, a0: -1, a1: 1, b0: 0, b1: 3 }, { t: 2, a0: -1, a1: 1, b0: 0, b1: 3 }], ax))).toBeCloseTo(12, 6);
      const c = 0.2; expect(vol(loft([{ t: 0, a0: -1, a1: 1, b0: 0, b1: 3, c }, { t: 2, a0: -1, a1: 1, b0: 0, b1: 3, c }], ax))).toBeCloseTo(2 * (6 - 2 * c * c), 6);
      expect(vol(loft([{ t: 0, a0: -1, a1: 1, b0: -1, b1: 1, c: 0.1 }, { t: 1, a0: -0.5, a1: 0.7, b0: -0.6, b1: 0.4, c: 0.1 }, { t: 1.5, a0: -0.4, a1: 0.4, b0: -0.4, b1: 0.4 }], ax))).toBeGreaterThan(0);
    }
  });
  it('prism and revolve are closed and face outwards', () => {
    expect(vol(prism([[0, 0], [2, 0], [3, 1], [1, 1]], 0, 0.5, 'z'))).toBeCloseTo(1, 6); // a parallelogram 2 x 1, 0.5 deep
    expect(vol(prism([[0, 0], [2, 0], [3, 1], [1, 1]], 0.5, 0, 'x'))).toBeCloseTo(1, 6);
    const ring = vol(revolve([[1, -0.5], [2, -0.5], [2, 0.5], [1, 0.5]], 64)); // a thick ring: pi (R^2 - r^2) h, a little less for the polygon
    expect(ring).toBeGreaterThan(0.97 * Math.PI * 3); expect(ring).toBeLessThan(Math.PI * 3);
  });
});
