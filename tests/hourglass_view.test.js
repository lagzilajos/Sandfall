import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createHourglass } from '../src/render/hourglass.js';
import { newSandState, tickPile } from '../src/game/sand.js';
import { mirrorDue } from '../src/render/mirrors.js';

const camera = (target) => { const c = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 620); c.position.set(0, 1002, 30); c.lookAt(target); return c; };

describe('the hourglass off screen', () => {
  const mk = () => { const scene = new THREE.Scene(), h = createHourglass(scene, 0), stream = h.group.children.find((o) => o.isPoints); return { h, stream }; };
  const ys = (stream) => Array.from(stream.geometry.attributes.position.array);

  it('draws and moves the falling sand only while the player camera can see it, and picks it up where it stopped', () => {
    const { h, stream } = mk(), seen = camera(new THREE.Vector3(0, 1006, 0)), away = camera(new THREE.Vector3(0, 1002, 90));
    h.update(0.1, 0, 0, seen); expect(stream.visible).toBe(true);
    const before = ys(stream);
    h.update(0.1, 0, 0, away); h.update(0.1, 0, 0, away);
    expect(stream.visible).toBe(false); expect(ys(stream)).toEqual(before);
    h.update(0.1, 0, 0, seen); expect(stream.visible).toBe(true); expect(ys(stream)).not.toEqual(before);
  });
  it('beyond the view distance it is not drawn either', () => {
    const { h, stream } = mk(), far = camera(new THREE.Vector3(0, 1006, 0)); far.far = 15; far.updateProjectionMatrix();
    h.update(0.1, 0, 0, far); expect(stream.visible).toBe(false);
  });
  it('the pile grows at the same rate whether it is watched or not', () => {
    const run = (target) => { const { h } = mk(), sand = newSandState(), eye = camera(target); for (let i = 0; i < 200; i++) { tickPile(sand, 0.05, 2, 500); h.update(0.05, sand.pile, 0, eye); } return sand.pile; };
    const watched = run(new THREE.Vector3(0, 1006, 0));
    expect(watched).toBeGreaterThan(0);
    expect(run(new THREE.Vector3(0, 1002, 90))).toBeCloseTo(watched, 9);
  });
});

describe('the truck mirrors take turns', () => {
  it('at once when a glass comes on screen, then every third frame each, never when off screen', () => {
    expect(mirrorDue(0, 1, true, false)).toBe(true);
    expect(mirrorDue(0, 1, false, false)).toBe(false);
    const drawn = (i) => [3, 4, 5, 6, 7, 8].filter((n) => mirrorDue(i, n, true, true));
    expect(drawn(0)).toEqual([3, 6]); expect(drawn(1)).toEqual([4, 7]);
  });
});
