// The treasure radar as a thing in your hand overlay: a small handheld panel at the lower right of the view with a round screen
// (a CanvasTexture, redrawn about 10 times a second from `redraw`, never per frame; the rings and range numbers are drawn once per range
// on a second canvas and stamped on). It sits low in the corner and comes up, bigger, when you look down. Pure view code: the blips come
// from game/radar.js. The screen shows YOU in the middle, ahead = up, a sweep line, range rings and one dot per find in range by value.
import * as THREE from 'three';
import { RADAR } from '../config.js';
import { blipColor, blipTier } from '../game/radar.js';

const SIZE = 256, C = SIZE / 2, SCREEN_R = 118; // canvas pixels: the whole canvas, its centre, the round screen's radius
const PLOT_R = 106; // the range ring sits here (the rim keeps a little margin)
const BODY = new THREE.MeshLambertMaterial({ color: '#3b4a52', flatShading: true });
const TRIM = new THREE.MeshLambertMaterial({ color: '#e08a2e', flatShading: true });
const DARK = new THREE.MeshLambertMaterial({ color: '#1d2428', flatShading: true });
const CORD = new THREE.MeshLambertMaterial({ color: '#5a3d22', flatShading: true });
const BTN_A = new THREE.MeshLambertMaterial({ color: '#d9473a', flatShading: true });
const BTN_B = new THREE.MeshLambertMaterial({ color: '#f1c24a', flatShading: true });

export function createRadarDevice() {
  const group = new THREE.Group();
  group.visible = false;
  // body: a thick slab. Every other part overlaps it by a clear margin (nothing shares a face with it)
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.17, 0.018), BODY);
  group.add(body);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.012, 0.024), TRIM); // an orange bumper along the bottom edge, wider and deeper than the body
  rail.position.y = -0.088; group.add(rail);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.012, 0.024), TRIM); // and along the top
  cap.position.y = 0.088; group.add(cap);
  // screen: a flat disc a little in front of the body's face, with a bezel ring half sunk in the face over its edge
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  const bg = document.createElement('canvas'); bg.width = bg.height = SIZE; // rings and range numbers of the current range
  const bctx = bg.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const screen = new THREE.Mesh(new THREE.CircleGeometry(0.052, 40), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  screen.position.set(0, 0.012, 0.0122); group.add(screen);
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.0555, 0.0052, 8, 40), DARK);
  bezel.position.set(0, 0.012, 0.0102); group.add(bezel);
  // aerial: a short rod sunk into the top bumper with a bulb on its end
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0044, 0.075, 8), DARK);
  rod.position.set(0.045, 0.125, -0.002); rod.rotation.z = -0.12; group.add(rod);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.0072, 8, 6), BTN_A);
  bulb.position.set(0.0515, 0.1625, -0.002); group.add(bulb);
  // two push buttons under the screen (half sunk in the face)
  for (const [x, m] of [[-0.02, BTN_A], [0.02, BTN_B]]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.008, 12), m);
    b.rotation.x = Math.PI / 2; b.position.set(x, -0.0585, 0.0105); group.add(b);
  }
  // little speaker slots would share the face; the dial is a knob on the right side instead (sunk into the body's side)
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.012, 12), TRIM);
  knob.rotation.z = Math.PI / 2; knob.position.set(0.0655, 0.0, 0.0); group.add(knob);

  let range = 0, drawnRange = -1, lastAspect = 16 / 9, k = 0, shown = false, t = 0;
  const labels = []; // "5 m"-style numbers, built once per range
  const valueText = new Map(); // coin value -> its string (no new string per redraw)
  const valueStr = (v) => { let s = valueText.get(v); if (!s) { s = String(Math.round(v)); valueText.set(v, s); } return s; };

  function drawBackground() {
    drawnRange = range;
    const g = bctx;
    g.clearRect(0, 0, SIZE, SIZE);
    const grad = g.createRadialGradient(C, C, 4, C, C, SCREEN_R);
    grad.addColorStop(0, '#0f3a2a'); grad.addColorStop(1, '#06201a');
    g.fillStyle = grad; g.beginPath(); g.arc(C, C, SCREEN_R, 0, Math.PI * 2); g.fill();
    g.lineWidth = 2; g.strokeStyle = 'rgba(80,235,150,0.45)';
    for (let i = 1; i <= 3; i++) { g.beginPath(); g.arc(C, C, PLOT_R * i / 3, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = 'rgba(80,235,150,0.22)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(C - PLOT_R, C); g.lineTo(C + PLOT_R, C); g.moveTo(C, C - PLOT_R); g.lineTo(C, C + PLOT_R); g.stroke();
    // the range numbers sit on their rings at the lower right (the centre stays clear): 1/3, 2/3 and the full range (with "m")
    g.font = 'bold 20px "Trebuchet MS", system-ui, sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle';
    labels.length = 0;
    for (let i = 1; i <= 3; i++) labels.push(i === 3 ? `${Math.round(range)} m` : String(Math.round(range * i / 3)));
    for (let i = 1; i <= 3; i++) {
      const a = Math.PI * 0.3, r = PLOT_R * i / 3, x = C + Math.sin(a) * r + 6, y = C + Math.cos(a) * r; // lower right of the ring
      g.lineWidth = 5; g.strokeStyle = 'rgba(4,24,18,0.95)'; g.strokeText(labels[i - 1], x, y);
      g.fillStyle = i === 3 ? '#9ff5c8' : 'rgba(150,240,195,0.92)'; g.fillText(labels[i - 1], x, y);
    }
    g.lineWidth = 3; g.strokeStyle = '#1d3b30'; g.beginPath(); g.arc(C, C, SCREEN_R - 1.5, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ffffff'; // the "ahead" notch on the rim
    g.beginPath(); g.moveTo(C, 4); g.lineTo(C - 7, 18); g.lineTo(C + 7, 18); g.closePath(); g.fill();
  }

  /** Redraw the screen (call about every RADAR.redraw seconds): `blips[0..n)` from radarBlips, `top` the most valuable one in range (or null). */
  function redraw(blips, n, top, now) {
    if (range <= 0) return;
    if (drawnRange !== range) drawBackground();
    const g = ctx;
    g.clearRect(0, 0, SIZE, SIZE);
    g.drawImage(bg, 0, 0);
    g.save(); g.beginPath(); g.arc(C, C, SCREEN_R - 3, 0, Math.PI * 2); g.clip();
    // the sweep: a bright line turning round with a fading tail of thinner lines behind it
    const sw = ((now / RADAR.sweep) % 1) * Math.PI * 2; // 0 = up, clockwise
    g.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const a = sw - i * 0.075;
      g.strokeStyle = `rgba(110,255,170,${(0.62 * (1 - i / 9) ** 1.5).toFixed(3)})`; g.lineWidth = i === 0 ? 3 : 5;
      g.beginPath(); g.moveTo(C, C); g.lineTo(C + Math.sin(a) * PLOT_R, C - Math.cos(a) * PLOT_R); g.stroke();
    }
    // the dots: cheapest first so the valuable ones lie on top; a dot glows when the sweep has just passed it
    const tiers = RADAR.colors.length; 
    for (let tier = 0; tier < tiers; tier++) {
      const col = RADAR.colors[tier].color, rad = 6 + tier * 1.3;
      for (let i = 0; i < n; i++) {
        const b = blips[i];
        if (blipTier(b.value) !== tier) continue;
        const r = Math.min(1, b.dist / range) * PLOT_R, x = C + Math.sin(b.angle) * r, y = C - Math.cos(b.angle) * r;
        let lag = sw - (b.angle < 0 ? b.angle + Math.PI * 2 : b.angle); if (lag < 0) lag += Math.PI * 2;
        g.globalAlpha = 0.62 + 0.38 * Math.max(0, 1 - lag / 3.2);
        g.fillStyle = col; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
        g.lineWidth = 2.4; g.strokeStyle = 'rgba(2,14,10,0.95)'; g.stroke();
      }
    }
    g.globalAlpha = 1;
    // the best find in range: a ring round its dot and its value beside it
    if (top) {
      const r = Math.min(1, top.dist / range) * PLOT_R, x = C + Math.sin(top.angle) * r, y = C - Math.cos(top.angle) * r, col = blipColor(top.value);
      g.lineWidth = 2.2; g.strokeStyle = col; g.beginPath(); g.arc(x, y, 12.5 + blipTier(top.value) * 0.6, 0, Math.PI * 2); g.stroke();
      g.fillStyle = col; g.beginPath(); g.arc(x, y, 6 + blipTier(top.value) * 1.3, 0, Math.PI * 2); g.fill(); g.lineWidth = 2.4; g.strokeStyle = 'rgba(2,14,10,0.95)'; g.stroke();
      const s = valueStr(top.value);
      g.font = 'bold 26px "Trebuchet MS", system-ui, sans-serif'; g.textBaseline = 'middle';
      const left = x > C + 20; // near the right edge the number goes to the left of the dot
      g.textAlign = left ? 'right' : 'left';
      const tx = left ? x - 19 : x + 19; let ty = Math.max(24, Math.min(SIZE - 24, y));
      if (Math.abs(ty - C) < 18 && Math.abs(tx - C) < 40) ty = C + (ty < C ? -22 : 22); // keep the centre (you) clear
      g.lineWidth = 5; g.strokeStyle = 'rgba(2,14,10,0.95)'; g.strokeText(s, tx, ty);
      g.fillStyle = col; g.fillText(s, tx, ty);
    }
    g.restore();
    // you: a white arrowhead in the middle pointing up
    g.fillStyle = '#ffffff'; g.strokeStyle = 'rgba(2,14,10,0.95)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(C, C - 10); g.lineTo(C + 7, C + 8); g.lineTo(C, C + 4); g.lineTo(C - 7, C + 8); g.closePath(); g.stroke(); g.fill();
    tex.needsUpdate = true;
  }

  const sm = (x) => x * x * (3 - 2 * x);
  /** Per frame: where the device sits. `pitch` is how far you look up (+) or down (-); the panel is low in the corner and comes up, larger, as you look down. */
  function update(dt, { on, range: rg, pitch, aspect, bob }) {
    if (rg !== range) { range = rg; drawnRange = -1; }
    shown = on && rg > 0;
    group.visible = shown;
    if (!shown) return;
    t += dt;
    const target = sm(Math.max(0, Math.min(1, (-pitch - 0.12) / 0.5)));
    k += (target - k) * Math.min(1, dt * 7);
    lastAspect = aspect;
    const halfW = 0.4 * Math.tan(THREE.MathUtils.degToRad(27.5)) * aspect; // half the view's width at the device's depth
    const sc = 0.76 + 0.74 * k;
    const x = Math.min(0.28, halfW - 0.075 * sc) - 0.1 * k, y = -0.02 + 0.0 * k + bob, z = -0.4 - 0.02 * k;
    group.position.set(x, y, z);
    group.scale.setScalar(sc);
    group.rotation.set(-0.3 - 0.35 * k, -0.45 + 0.2 * k, 0.07 * (1 - k), 'YXZ');
  }
  return { group, redraw, update, get shown() { return shown; }, get time() { return t; }, dispose() { tex.dispose(); } };
}
