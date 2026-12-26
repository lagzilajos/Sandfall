// The treasure radar's screen: a round green display drawn on a CanvasTexture (rings and range numbers once per range on a second canvas, the sweep and the dots
// redrawn about 10 times a second from `redraw`, never per frame; nothing allocated per redraw). It is mounted in the big machine's cab (render/machine.js).
// Pure view code: the blips come from game/radar.js. The screen shows the MACHINE in the middle, its heading = up, a sweep line, range rings and one dot per find in range by value.
import * as THREE from 'three';
import { RADAR } from '../config.js';
import { blipColor, blipTier } from '../game/radar.js';

const SIZE = 256, C = SIZE / 2, SCREEN_R = 118; // canvas pixels: the whole canvas, its centre, the round screen's radius
const PLOT_R = 106; // the range ring sits here (the rim keeps a little margin)

export function createRadarScreen() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  const bg = document.createElement('canvas'); bg.width = bg.height = SIZE; // rings and range numbers of the current range
  const bctx = bg.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });

  let range = 0, drawnRange = -1, t = 0;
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

  /** Set the range in metres (a new range redraws the rings on the next redraw). */
  function setRange(rg) { if (rg !== range) { range = rg; drawnRange = -1; } }
  /** Advance the sweep clock (call every frame while the screen is on). */
  function tick(dt) { t += dt; }
  return { canvas, material, texture: tex, redraw, setRange, tick, get time() { return t; }, dispose() { tex.dispose(); material.dispose(); } };
}
