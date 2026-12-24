// The colour and strength of the lights by the sun's height (graphics pass 3, designer 2026-12-24), from the sky's own colours
// (skyColors.js): neutral white at noon, golden in the late afternoon, orange when the sun is low, blue moonlight at night;
// the ambient light is the sky's blue from above and the sand's warmth from below. Pure (no scene).
import * as THREE from 'three';
import { skyPalette } from './skyColors.js';

const NOON = new THREE.Color('#fffaf0'), GOLD = new THREE.Color('#ffd794'), MOON = new THREE.Color('#9db6ff'), WHITE = new THREE.Color('#ffffff');
const LOW = skyPalette(0.5).horSun.clone().lerp(GOLD, 0.2); // the sunset sky's own orange
const SAND = new THREE.Color('#d2ab72'), SKY_NIGHT = new THREE.Color('#a4b9ff'), GROUND_NIGHT = new THREE.Color('#2a4070');
export const LIGHT = { sun: 1.75, moon: 0.75, hemiDay: 1.05, hemiNight: 0.52 };
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };

export const newLight = () => ({ color: new THREE.Color(), intensity: 0, hemiSky: new THREE.Color(), hemiGround: new THREE.Color(), hemiIntensity: 0, moon: false });

/** `sinA`: the sine of the sun's angle (> 0 = up); `nf`: the night factor 0..1; `pal`: the sky's palette now. */
export function lightFor(sinA, nf, pal, out = newLight()) {
  out.moon = sinA < 0;
  if (out.moon) { out.color.copy(MOON); out.intensity = LIGHT.moon * clamp01(-sinA / 0.3) * nf; }
  else {
    out.color.copy(NOON).lerp(GOLD, 1 - smooth((sinA - 0.35) / 0.55)).lerp(LOW, 1 - smooth((sinA - 0.08) / 0.34));
    out.intensity = LIGHT.sun * clamp01(sinA / 0.25);
  }
  out.hemiSky.copy(WHITE).lerp(pal.zenith, 0.3).lerp(pal.midSun, 0.12).lerp(SKY_NIGHT, nf);
  out.hemiGround.copy(SAND).lerp(pal.horSun, 0.2).lerp(GROUND_NIGHT, nf);
  out.hemiIntensity = LIGHT.hemiDay + (LIGHT.hemiNight - LIGHT.hemiDay) * nf;
  return out;
}
