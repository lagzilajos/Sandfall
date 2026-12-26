import { describe, it, expect } from 'vitest';
import { DETAIL_KEY, DETAIL_STEPS, DETAIL_DEFAULT, detailDistance, nextDetail, detailFor, loadDetail, saveDetail } from '../src/game/detail.js';
import { flagsFor } from '../src/game/quality.js';
import { makeCloudGeometry } from '../src/render/skyDome.js';
import { createGrassTufts, TUFTS } from '../src/render/grassTufts.js';
import { Heightfield } from '../src/world/heightfield.js';
import { dirFromPole } from '../src/world/landmarks.js';
import { PLANET_RADIUS } from '../src/config.js';
import * as THREE from 'three';

const high = flagsFor('high'), low = flagsFor('low');

describe('the Detail distance', () => {
  it('runs from 10 to 100 m, defaults to 50 m and cycles through its round steps', () => {
    expect(DETAIL_STEPS).toEqual([10, 25, 50, 100]);
    expect(DETAIL_DEFAULT).toBe(50);
    expect([10, 25, 50, 100].map(nextDetail)).toEqual([25, 50, 100, 10]);
    expect([null, 'x', 30, 0, 500].map(detailDistance)).toEqual([50, 50, 30, 10, 100]);
  });
  it('gives each feature its number on High', () => {
    const f = (m) => detailFor(m, high);
    expect(DETAIL_STEPS.map((m) => f(m).tuftRange)).toEqual([10, 25, 40, 40]);
    expect(DETAIL_STEPS.map((m) => f(m).seaFar)).toEqual([10, 25, 50, 100]);
    expect(DETAIL_STEPS.map((m) => f(m).shadowHalf)).toEqual([12, 25, 50, 50]);
    expect(DETAIL_STEPS.map((m) => f(m).clouds)).toEqual([0, 0, 1 / 3, 1]);
    expect(DETAIL_STEPS.map((m) => f(m).swayFar)).toEqual([10, 25, 50, 100]);
    expect(DETAIL_STEPS.map((m) => f(m).puffFar)).toEqual([10, 25, 50, 100]);
  });
  it('leaves Low graphics off whatever the distance', () => {
    for (const m of DETAIL_STEPS) expect(detailFor(m, low)).toMatchObject({ tuftRange: 0, seaFar: 0, clouds: 0, swayFar: 0, puffFar: Infinity });
  });
  it('is remembered, and survives a storage that throws', () => {
    const store = new Map(), get = () => ({ getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) });
    expect(loadDetail(get)).toBe(50);
    saveDetail(10, get);
    expect(store.get(DETAIL_KEY)).toBe('10');
    expect(loadDetail(get)).toBe(10);
    const broken = () => { throw new Error('private'); };
    expect(loadDetail(broken)).toBe(50);
    expect(() => saveDetail(25, broken)).not.toThrow();
  });
  it('can draw half the clouds', () => {
    const all = makeCloudGeometry().attributes.position.count, half = makeCloudGeometry(0.5).attributes.position.count;
    expect(half / all).toBeGreaterThan(0.4);
    expect(half / all).toBeLessThan(0.6);
  });
  it('grows the tufts only as far as asked, all of them within the cap', () => {
    const hf = new Heightfield(), tufts = createGrassTufts(new THREE.Scene(), hf);
    const d = dirFromPole(17, 0.2), eye = new THREE.Vector3(d.x, d.y, d.z).multiplyScalar(PLANET_RADIUS + 2);
    const count = (m) => { tufts.setRange(m); tufts.update(eye, 0); return tufts.mesh.count; };
    const near = count(10), mid = count(25), far = count(40);
    expect(near).toBeGreaterThan(0);
    expect(mid).toBeGreaterThan(near);
    expect(far).toBeGreaterThanOrEqual(mid);
    expect(far).toBeLessThan(TUFTS.max);
  });
});
