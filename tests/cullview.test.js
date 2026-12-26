import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { routeCullKey, zoomCull, frustumCorners, frustumOf, outsideView, cullOutside, restoreCulled, horizonDistance, CULL_CAM } from '../src/game/cullview.js';

const eye = () => { const c = new THREE.PerspectiveCamera(90, 2, 0.1, 100); c.updateMatrixWorld(); return c; }; // at the origin looking along -z
const ball = (x, y, z, r = 1) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r)); m.position.set(x, y, z); m.updateMatrixWorld(); return m; };

describe('culling view', () => {
  it('V toggles only in admin mode; leaving admin mode turns it off', () => {
    expect(routeCullKey(false, false, true)).toBe(false);
    expect(routeCullKey(true, false, true)).toBe(true);
    expect(routeCullKey(true, true, false)).toBe(true);
    expect(routeCullKey(true, true, true)).toBe(false);
    expect(routeCullKey(false, true, false)).toBe(false);
  });
  it('the wheel zooms within its limits', () => {
    expect(zoomCull(40, 1)).toBeGreaterThan(40);
    expect(zoomCull(40, -100)).toBe(CULL_CAM.min);
    expect(zoomCull(40, 100)).toBe(CULL_CAM.max);
  });
  it('gives the far corners of the view at a distance', () => {
    const [tl, tr, br, bl] = frustumCorners(eye(), 10);
    [[tl, -20, 10], [tr, 20, 10], [br, 20, -10], [bl, -20, -10]].forEach(([v, x, y]) => {
      expect(v.x).toBeCloseTo(x); expect(v.y).toBeCloseTo(y); expect(v.z).toBeCloseTo(-10);
    });
  });
  it('culls spheres outside the view only', () => {
    const f = frustumOf(eye());
    expect(outsideView(ball(0, 0, -10), f)).toBe(false); // ahead
    expect(outsideView(ball(0, 0, 10), f)).toBe(true); // behind
    expect(outsideView(ball(0, 30, -10), f)).toBe(true); // above
    expect(outsideView(ball(0, 10.5, -10), f)).toBe(false); // sticking in over the edge
    expect(outsideView(ball(0, 0, -200), f)).toBe(true); // past the far plane
    const never = ball(0, 0, 10); never.frustumCulled = false;
    expect(outsideView(never, f)).toBe(false);
  });
  it('takes outside things out of the render and puts them back, without touching `visible`', () => {
    const root = new THREE.Group(), seen = ball(0, 0, -10), gone = ball(0, 0, 10), child = ball(0, 0, -20);
    gone.add(child); child.position.set(0, 0, -20); root.add(seen, gone); root.updateMatrixWorld();
    const mask = gone.layers.mask, list = cullOutside(root, frustumOf(eye()));
    expect([seen.layers.mask, gone.layers.mask, child.layers.mask, gone.visible]).toEqual([mask, 0, mask, true]); // (a child in view stays)
    restoreCulled(list);
    expect(gone.layers.mask).toBe(mask);
    expect(list.length).toBe(0);
  });
  it('knows how far the horizon is', () => {
    expect(horizonDistance(1.7, 1000)).toBeCloseTo(58.3, 0);
  });
});
