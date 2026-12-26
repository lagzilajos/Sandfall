// A suction swirl: a whirlpool lying on a surface and being sucked into a hose. Layers (bottom to top): a dark core "hole",
// a slow outer spiral and a faster inner spiral (both faint three-armed textures), two expanding ripple rings and a stream of
// foam flecks (one InstancedMesh) spiralling in from the edge. Everything shares small lazy canvas textures; nothing is
// allocated per frame; every opacity is multiplied by the fade value.
import * as THREE from 'three';
import { inDetail } from './detailRange.js';
import { SWIRL } from '../config.js';

const COLORS = { water: '#cfeffc', sand: '#d9c48d', oil: '#2a2622' };
const CORES = { water: '#1d4f63', sand: '#7a6338', oil: '#0d0b0a' };
const FLECKS = { water: '#eef9ff' };
const Y = new THREE.Vector3(0, 1, 0);

/** The fade value 0..1: rises to 1 while `on`, falls to 0 over `fade` seconds when off. Pure. */
export function swirlState(on, prev, dt, fade = SWIRL.fade) {
  const step = fade > 0 ? dt / fade : 1;
  return Math.max(0, Math.min(1, prev + (on ? step : -step)));
}

const makeCanvas = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };

let armTex = null; // shared white-on-transparent three-armed spiral, tinted by the material colour
function armTexture() {
  if (armTex || typeof document === 'undefined') return armTex;
  const N = 256, c = makeCanvas(N), g = c.getContext('2d'), M = 90, arms = 3;
  g.translate(N / 2, N / 2); g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 5;
  for (let arm = 0; arm < arms; arm++) {
    let px = 0, py = 0, pw = 0, first = true;
    for (let i = 0; i <= M; i++) {
      const t = i / M, a = arm * Math.PI * 2 / arms + (1 - t) * Math.PI * 2.2, r = 14 + t * 106; // t=0 centre, t=1 outer edge
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      // width and alpha: thin+faint at the rim, thick in the middle, fading out again near the centre
      const w = 0.8 + 5.5 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.85) * (0.35 + 0.65 * (1 - t) + 0.25 * t);
      if (!first) {
        const al = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.8) * 0.9, dx = x - px, dy = y - py, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
        g.globalAlpha = al; g.beginPath();
        g.moveTo(px + nx * pw, py + ny * pw); g.lineTo(x + nx * w, y + ny * w); g.lineTo(x - nx * w, y - ny * w); g.lineTo(px - nx * pw, py - ny * pw); g.closePath(); g.fill();
      }
      px = x; py = y; pw = w; first = false;
    }
  }
  armTex = new THREE.CanvasTexture(c);
  return armTex;
}

let coreTex = null; // shared radial gradient: ~0.55 alpha in the middle fading to nothing at 45% of the radius (white, tinted)
function coreTexture() {
  if (coreTex || typeof document === 'undefined') return coreTex;
  const N = 128, c = makeCanvas(N), g = c.getContext('2d'), gr = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.25)'); gr.addColorStop(0.9, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, N, N);
  coreTex = new THREE.CanvasTexture(c);
  return coreTex;
}

let ringTex = null; // shared thin soft ring for the ripples
function ringTexture() {
  if (ringTex || typeof document === 'undefined') return ringTex;
  const N = 128, c = makeCanvas(N), g = c.getContext('2d'), gr = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.8, 'rgba(255,255,255,0)'); gr.addColorStop(0.9, 'rgba(255,255,255,1)'); gr.addColorStop(0.97, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, N, N);
  ringTex = new THREE.CanvasTexture(c);
  return ringTex;
}

const rnd = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); }; // deterministic 0..1

export function createSwirl(parent, { color, kind = 'water' } = {}) {
  const col = new THREE.Color(color || COLORS[kind] || COLORS.water);
  const coreCol = new THREE.Color(CORES[kind] || CORES.water);
  const fleckCol = new THREE.Color(FLECKS[kind] || color || COLORS[kind] || COLORS.water);
  const group = new THREE.Group(); group.visible = false; parent.add(group);
  const mat = (map, c) => new THREE.MeshBasicMaterial({ color: c, map, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2); // lies in the local xz plane, facing +y
  const layer = (m, order) => { const o = new THREE.Mesh(geo, m); o.renderOrder = order; group.add(o); return o; };
  const coreMat = mat(coreTexture(), coreCol), core = layer(coreMat, 3);
  const armMat = mat(armTexture(), col), outer = layer(armMat, 4), inner = layer(armMat, 4);
  const ringMats = [mat(ringTexture(), col), mat(ringTexture(), col)], rings = ringMats.map((m) => layer(m, 4));
  const n = SWIRL.drops, fleckMat = mat(null, fleckCol);
  const flecks = new THREE.InstancedMesh(geo, fleckMat, n); flecks.renderOrder = 4; flecks.boundingSphere = new THREE.Sphere(new THREE.Vector3(), SWIRL.radius * 2); group.add(flecks); // (the flecks never leave this circle: culled with the whirl)
  const a0 = [], size = [];
  for (let i = 0; i < n; i++) { a0.push(rnd(i, 1) * Math.PI * 2); size.push(0.7 + rnd(i, 2) * 0.6); }
  const dummy = new THREE.Object3D();
  let fade = 0, clock = 0, angle = 0, flow = 0, strength = 1;
  return {
    /** Put the swirl at `pos` (on the surface) with its axis along `up`. */
    setAt(pos, up) { group.position.copy(pos); group.quaternion.setFromUnitVectors(Y, up); },
    /** Scale the whirl: radius x (0.8 + 0.2 s), spin and fleck speed x s (default 1). */
    setStrength(s) { strength = Math.max(0, s); },
    update(dt, on) {
      if (!(dt > 0)) dt = 0; // never run the clocks backwards
      fade = swirlState(on, fade, dt);
      group.visible = fade > 0 && inDetail(group);
      if (!group.visible) return;
      clock += dt; angle += SWIRL.spin * strength * dt; flow += dt * strength;
      const R = SWIRL.radius * (0.8 + 0.2 * strength); flecks.boundingSphere.radius = R * 1.1;
      const breath = 1 + 0.05 * Math.sin(clock * 3.1);
      coreMat.opacity = fade; armMat.opacity = fade * SWIRL.alpha;
      fleckMat.opacity = fade * 0.9;
      core.scale.setScalar(R * 2 * 0.9 * breath);
      outer.scale.setScalar(R * 2 * breath); outer.rotation.y = -angle;
      inner.scale.setScalar(R * 2 * SWIRL.inner * breath); inner.rotation.y = -angle * SWIRL.innerSpin;
      for (let j = 0; j < 2; j++) {
        const t = (clock / SWIRL.ripple + j * 0.5) % 1;
        ringMats[j].opacity = fade * 0.3 * Math.min(1, t * 6) * (1 - t);
        rings[j].scale.setScalar(R * 2 * (0.6 + t));
      }
      for (let i = 0; i < n; i++) {
        const k = (flow * 0.55 + i / n) % 1, r = R * (0.98 - 0.9 * k * (0.6 + 0.4 * k)), a = a0[i] + 4.2 * k + 7 * k * k * k;
        const s = 0.04 * size[i] * (1 - 0.75 * k) * Math.min(1, k * 8);
        dummy.position.set(Math.cos(a) * r, 0.004 - 0.012 * k, Math.sin(a) * r);
        dummy.rotation.set(0, -a + i, 0); dummy.scale.set(s * 1.6, 1, s); dummy.updateMatrix();
        flecks.setMatrixAt(i, dummy.matrix);
      }
      flecks.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      parent.remove(group); geo.dispose(); coreMat.dispose(); armMat.dispose(); fleckMat.dispose(); for (const m of ringMats) m.dispose(); flecks.dispose();
    },
  };
}
