// The look of the grass (designer 2026-12-25): where it blends into the beach, its patches, and where the little tufts
// may stand. Pure (no scene). Where grass counts for the game is unchanged: natural land higher than GRASS_HEIGHT.
import { GRASS_HEIGHT, PLANET_RADIUS as R, POND_RADIUS } from '../config.js';
import { valueNoise } from './seabed.js';
import {
  HOURGLASS_DIR, POND_DIR, PALM_SPOTS, dirFromPole, groundDistance, HUT, hutLocal, WORKBENCH_DIR, HANGAR, hangarLocal,
  GUNSHOP, gunshopLocal, EVAPORATOR_DIR, EVAP_TANK_DIR, CAULDRON_DIR,
} from './landmarks.js';

const BLEND_LOW = GRASS_HEIGHT - 0.009; // above the atoll's (0.44) and the islet's (0.4) highest point: they stay pure sand
const BLEND_HIGH = GRASS_HEIGHT + 0.016;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const noiseAt = (d, metres) => valueNoise(d.x * R / metres, d.y * R / metres, d.z * R / metres);

/** How green the ground looks, 0 (sand) .. 1 (grass), at unit direction `d` and height `h`: a soft, slightly ragged border. */
export function grassAmount(d, h) {
  if (h <= BLEND_LOW) return 0;
  return smooth(BLEND_LOW, BLEND_HIGH, h + noiseAt(d, 2.5) * 0.008);
}
/** The patches: `dark` and `light` 0..1 (two soft noise layers), `dry` 0..1 (yellower near the beach). */
export function grassPatch(d, h) {
  return {
    dark: smooth(0.0, 0.45, noiseAt(d, 6)),
    light: smooth(0.05, 0.5, noiseAt({ x: d.x + 0.013, y: d.y, z: d.z - 0.007 }, 3.4)),
    dry: 1 - smooth(GRASS_HEIGHT, GRASS_HEIGHT + 0.07, h),
  };
}

const POND_CLEAR = POND_RADIUS + 1.1; // the water and its sandy rim
const HOURGLASS_CLEAR = 7.2; // the hourglass's wooden platform
const CIRCLES = [[HOURGLASS_DIR, HOURGLASS_CLEAR], [POND_DIR, POND_CLEAR], [WORKBENCH_DIR, 1.5], [EVAPORATOR_DIR, 1.9],
  [EVAP_TANK_DIR, 1.0], [CAULDRON_DIR, 1.5], ...PALM_SPOTS.map(([m, phi]) => [dirFromPole(m, phi), 0.42])];
const _l = { x: 0, z: 0 };

/** Is this spot taken by a building, its doorway, the pond, the hourglass, a station or a palm trunk? */
export function underSomething(d) {
  for (const [c, r] of CIRCLES) if (groundDistance(d, c) < r) return true;
  if (groundDistance(d, HOURGLASS_DIR) > 40) return false; // (the buildings are all on the home island; their local frames are only good near them)
  let l = hutLocal(d, _l);
  if (Math.abs(l.x) < HUT.hw + 0.4 && l.z > -(HUT.hd + 0.4) && l.z < HUT.hd + 0.4) return true;
  if (Math.abs(l.x) < 1.3 && l.z > 0 && l.z < HUT.hd + 1.6) return true; // the way in at the door
  l = hangarLocal(d, _l);
  if (Math.abs(l.x) < HANGAR.hw + 0.4 && l.z > -(HANGAR.hd + 0.4) && l.z < HANGAR.hd + 2.2) return true; // the walls and the apron before the roller door
  l = gunshopLocal(d, _l);
  return Math.abs(l.x) < GUNSHOP.hw + 0.4 && l.z > -(GUNSHOP.hd + 0.4) && l.z < GUNSHOP.hd + 1.3;
}

/** May a tuft stand here? `cellHeight` is the cell's, `ground` the drawn surface's at the spot; never on sand or player-made sand. */
export function tuftAllowed(d, { cellHeight, ground, playerSand }) {
  return !playerSand && cellHeight > GRASS_HEIGHT && ground > GRASS_HEIGHT && !underSomething(d);
}
