// Admin mode helpers: what kind of ground each cell is, for the F3 overlay.
import { cellsInDisc } from '../world/heightfield.js';
import { cellToDir } from '../world/cubeSphere.js';

/** 'walk' = dry ground; 'wade' = shallow water you can walk in; 'almost' = nearly land; 'water' = sea. */
export function classifyPoint(hf, dir) {
  const g = hf.groundHeight(dir);
  if (g >= 0) return 'walk';
  if (hf.walkable(dir)) return 'wade';
  if (Math.max(g, hf.heightAtDir(dir)) > -0.25) return 'almost';
  return 'water';
}
export function classifyCell(hf, idx) {
  return classifyPoint(hf, cellToDir(idx));
}

export function cellsAround(dir, radiusMetres) {
  return [...cellsInDisc(dir, radiusMetres).keys()];
}

// ---- admin layers: while admin mode is on the number keys toggle these instead of switching the hotbar ----
/** In key order: key 1 is the first. More layers can be added at the end. */
export const ADMIN_LAYERS = [
  { id: 'grid', name: 'Grid' },
  { id: 'treasure', name: 'Treasure glow' },
];
export const newAdminLayers = () => ({ grid: true, treasure: false });
/** A number key (slot 0..8, i.e. keys 1..9) toggled in admin mode. Returns the layer id it switched, or null when no layer has that key. */
export function toggleAdminLayer(layers, slot) {
  const l = ADMIN_LAYERS[slot];
  if (!l) return null;
  layers[l.id] = !layers[l.id];
  return l.id;
}
/** The keys after the layers give you things (admin only): key 3 = 1000 coins, key 4 = 1000 sand in the workbench bank, key 5 = jump to dusk / back to morning. */
export const ADMIN_GIFTS = [
  { id: 'coins', name: '+1000 coins', amount: 1000 },
  { id: 'sand', name: '+1000 sand', amount: 1000 },
  { id: 'time', name: 'dusk / morning', amount: 0 }, // key 5: by day jump to dusk, at night back to the morning (`adminJump` in game/daynight.js)
  { id: 'ferry', name: 'lair dock / home', amount: 0 }, // key 6: jump to the lair atoll's ferry dock, from the far side back to the home dock (step 7; game/ferry.js adminFerryDock)
  { id: 'vortex', name: '+500 vortex / +1000 hole', amount: 500, hole: 1000 }, // key 7: pour 500 sand straight into the lair's vortex (step 7 task 2, for testing; game/lair.js addLairSand), or 1000 into the beaten monster's hole (task 4)
  { id: 'bossdmg', name: '-100 sea monster', amount: 100 }, // key 8: 100 damage to the sea monster while it fights (step 7 task 3, for testing)
  { id: 'barricade', name: 'build barricade', amount: 0 }, // key 9: every barricade slot gets sandbags, broken ones are mended (step 7 task 3; game/barricade.js buildAll)
  { id: 'ending', name: 'replay ending', amount: 0 }, // key 0: the fly-around and the ending screen again (step 7 task 4; the lair's stage is not touched)
];
/** "1 Grid ✓ · 2 Treasure glow ✗" */
export function adminLayerLine(layers) {
  return ADMIN_LAYERS.map((l, i) => `${i + 1} ${l.name} ${layers[l.id] ? '\u2713' : '\u2717'}`).join(' \u00b7 ');
}
/** "3 +1000 coins · 4 +1000 sand · … · 9 build barricade · 0 replay ending" (the tenth key is 0) */
export const adminGiftLine = () => ADMIN_GIFTS.map((g, i) => `${(ADMIN_LAYERS.length + i + 1) % 10} ${g.name}`).join(' \u00b7 ');
/** Where a number key goes (slot 0..8 = keys 1..9, 9 = key 0, -1 = none): in admin mode it toggles a layer (or, for the keys after the layers, gives a
 *  gift) and never reaches the hotbar; otherwise only keys 1..7 reach it. Returns { slot, toggled, gift } (the hotbar slot to use or -1, the
 *  layer id that was switched or null, the ADMIN_GIFTS entry to hand out or null). */
export function routeNumberKey(adminOn, layers, slot) {
  if (slot < 0) return { slot: -1, toggled: null, gift: null };
  if (adminOn) return { slot: -1, toggled: toggleAdminLayer(layers, slot), gift: ADMIN_GIFTS[slot - ADMIN_LAYERS.length] || null };
  return { slot: slot <= 6 ? slot : -1, toggled: null, gift: null };
}
