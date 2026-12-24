// The sky's colours by the time of day (graphics pass 2, designer 2026-12-24). Pure: the shader in skyDome.js mixes the same
// values the same way, and the fog takes the horizon's colour from here (horizonColor) so the sea's far edge blends in.
import * as THREE from 'three';
import { PLANET_RADIUS as R } from '../config.js';

// bands from the horizon up to the zenith; `Sun` = on the sun's side of the sky, `Anti` = opposite it (they only differ at dusk / dawn)
export const SKY_KEYS = ['horSun', 'midSun', 'highSun', 'horAnti', 'midAnti', 'highAnti', 'zenith', 'cloudSun', 'cloudAnti', 'cloudShade'];
const palette = (hex) => Object.fromEntries(SKY_KEYS.map((k) => [k, new THREE.Color(hex[k])]));
const both = (hor, mid, high, zenith, cloud, cloudShade) => ({ horSun: hor, horAnti: hor, midSun: mid, midAnti: mid, highSun: high, highAnti: high, zenith, cloudSun: cloud, cloudAnti: cloud, cloudShade });

const DAY = palette(both('#cdebf7', '#a2d7f5', '#6cb6ec', '#2b6fc4', '#ffffff', '#d6e6f6'));
const NIGHT = palette(both('#1d305a', '#142347', '#0c1734', '#060c22', '#2b3b61', '#16223f'));
const DUSK = palette({
  horSun: '#ff8f3c', midSun: '#f7748a', highSun: '#9d6db4', zenith: '#34437f',
  horAnti: '#a596bd', midAnti: '#8287bd', highAnti: '#5d6fae',
  cloudSun: '#ffb184', cloudAnti: '#d9a3bd', cloudShade: '#8a5f95',
});

export const newSkyPalette = () => Object.fromEntries(SKY_KEYS.map((k) => [k, new THREE.Color()]));

/** The sky's colours at night factor `nf` (0 day .. 1 night, game/daynight.js): day to night, with the warm palette half way through dusk / dawn. */
export function skyPalette(nf, out = newSkyPalette()) {
  const warm = Math.sin(Math.PI * Math.max(0, Math.min(1, nf))) * 0.95;
  for (const k of SKY_KEYS) out[k].copy(DAY[k]).lerp(NIGHT[k], nf).lerp(DUSK[k], warm);
  return out;
}

/** How much of the sun's side a direction has: `cos` = cosine of its compass angle from the sun (1 toward it, -1 away). */
export const sunSide = (cos) => { const k = Math.max(0, Math.min(1, cos * 0.5 + 0.5)); return k * k; };

/** The horizon's colour at sun side share `w` (0..1). */
export const horizonColor = (pal, w, out = new THREE.Color()) => out.copy(pal.horAnti).lerp(pal.horSun, w);

/** The sine of the angle the sea's horizon lies below level, for an eye `dist` m from the planet's centre (0 at or under sea level). */
export const horizonDip = (dist) => (dist > R ? Math.sqrt(1 - (R / dist) ** 2) : 0);
