import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { lightFor, LIGHT } from '../src/render/lightLook.js';
import { skyPalette } from '../src/render/skyColors.js';
import { snapToTexel, holdDir, shadowUp, createSunShadow, markShadows, cheapSoft } from '../src/render/shadows.js';
import { flagsFor, graphicsLevel, nextGraphics, loadGraphics, saveGraphics, GRAPHICS_KEY } from '../src/game/quality.js';
import { SHADOW } from '../src/config.js';

const at = (sinA, nf = 0) => lightFor(sinA, nf, skyPalette(nf));
const warmth = (c) => c.r / c.b;

describe('the light by the sun\'s height', () => {
  it('is near white at noon, golden in the late afternoon, orange when low', () => {
    expect(warmth(at(0.95).color)).toBeLessThan(1.15);
    expect(warmth(at(0.5).color)).toBeGreaterThan(warmth(at(0.95).color) + 0.2);
    expect(warmth(at(0.15).color)).toBeGreaterThan(warmth(at(0.5).color) + 0.5);
    expect(at(0.95).intensity).toBeCloseTo(LIGHT.sun);
  });
  it('fades out at the horizon and turns to blue moonlight at night', () => {
    expect(at(0).intensity).toBe(0);
    const night = at(-0.8, 1);
    expect(night.moon).toBe(true);
    expect(night.color.b).toBeGreaterThan(night.color.r);
    expect(night.intensity).toBeCloseTo(LIGHT.moon);
    expect(night.hemiIntensity).toBeCloseTo(LIGHT.hemiNight);
  });
  it('tints the ambient: blue from the sky, warm from the sand', () => {
    const noon = at(0.95);
    expect(noon.hemiSky.b).toBeGreaterThan(noon.hemiSky.r);
    expect(noon.hemiGround.r).toBeGreaterThan(noon.hemiGround.b);
  });
});

describe('the shadow box', () => {
  const dir = new THREE.Vector3(0.3, 0.8, 0.52).normalize(), texel = 70 / 1024;
  const up = shadowUp(dir), right = up.clone().cross(dir).normalize(), top = dir.clone().cross(right);
  it('moves only in whole texels across the light', () => {
    for (const x of [0, 0.013, 0.4, 3.3]) {
      const p = snapToTexel(new THREE.Vector3(x, 1000, 2 * x), dir, texel);
      for (const axis of [right, top]) { const n = p.dot(axis) / texel; expect(Math.abs(n - Math.round(n))).toBeLessThan(1e-6); }
    }
    const c = new THREE.Vector3(5, 1000, 7);
    expect(snapToTexel(c, dir, texel).distanceTo(c)).toBeLessThan(texel);
  });
  it('holds the light\'s direction until it has turned a step', () => {
    const held = dir.clone(), turned = (a) => dir.clone().applyAxisAngle(right, a);
    expect(holdDir(held, turned(0.003), 0.006).equals(dir)).toBe(true);
    expect(holdDir(held, turned(0.01), 0.006).angleTo(dir)).toBeCloseTo(0.01);
  });
  it('follows the player with the light aimed the same way', () => {
    const scene = new THREE.Scene(), light = new THREE.DirectionalLight(), s = createSunShadow(scene, light);
    const eye = new THREE.Vector3(30, 1000, 0);
    s.follow(dir, eye, 1.7);
    expect(light.target.position.distanceTo(eye.clone().setLength(eye.length() - 1.7))).toBeLessThan(0.1);
    expect(light.position.clone().sub(light.target.position).normalize().angleTo(dir)).toBeLessThan(1e-3);
    expect(light.shadow.camera.right).toBe(SHADOW.half);
  });
  it('swaps three\'s slow soft filter for the four-texel one', () => {
    const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
    expect(chunk).not.toContain('2.0 * dx');
    expect(chunk).toContain('vec2 texel =');
    expect(chunk).toContain('SHADOWMAP_TYPE_VSM');
    expect(cheapSoft(chunk)).toBe(chunk);
  });
  it('gives tiny parts no shadow', () => {
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), new THREE.MeshLambertMaterial());
    markShadows(bolt);
    expect(bolt.castShadow).toBe(false);
  });
  it('lets solid lit things cast, keeps flat ground things receiving only', () => {
    const root = new THREE.Group(), box = new THREE.BoxGeometry();
    const solid = new THREE.Mesh(box, new THREE.MeshLambertMaterial()), glass = new THREE.Mesh(box, new THREE.MeshLambertMaterial({ transparent: true }));
    const glow = new THREE.Mesh(box, new THREE.MeshBasicMaterial()), flat = new THREE.Mesh(box, new THREE.MeshLambertMaterial()), body = new THREE.Mesh(box, new THREE.MeshLambertMaterial());
    flat.userData.shadow = 'receive';
    const legs = new THREE.Group(); legs.userData.shadow = 'none'; legs.add(body);
    root.add(solid, glass, glow, flat, legs);
    markShadows(root);
    expect([solid, glass, glow, flat, body].map((m) => m.castShadow)).toEqual([true, false, false, false, false]);
    expect([solid, flat, body].map((m) => m.receiveShadow)).toEqual([false, true, false]);
  });
});

describe('the graphics setting', () => {
  it('defaults to High, and Low switches the costly things off', () => {
    expect(graphicsLevel(null)).toBe('high');
    expect(Object.values(flagsFor('high')).every(Boolean)).toBe(true);
    expect(Object.values(flagsFor('low')).some(Boolean)).toBe(false);
    expect(nextGraphics('high')).toBe('low');
    expect(nextGraphics('low')).toBe('high');
  });
  it('is remembered, and survives a storage that throws', () => {
    const map = new Map(), store = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
    saveGraphics('low', () => store);
    expect(map.get(GRAPHICS_KEY)).toBe('low');
    expect(loadGraphics(() => store)).toBe('low');
    const bad = () => { throw new Error('blocked'); };
    expect(loadGraphics(bad)).toBe('high');
    expect(() => saveGraphics('low', bad)).not.toThrow();
  });
});
