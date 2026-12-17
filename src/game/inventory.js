// What's in your hand. One thing at a time: gloved hands for sand, the mug, or your sand tool (spoon, shovel…).
// Pure rules, no DOM: the hotbar UI and the first-person hands read from this.

export const SLOTS = [
  { id: 'hands', key: '1' },
  { id: 'mug', key: '2' },
  { id: 'tool', key: '3' }, // locked until you make your first tool at the workbench
  { id: 'wall', key: '4' }, // locked until you buy the wall upgrade: always the sandbag wall (place it, pick it up with E)
  { id: 'pump', key: '5' }, // unlocked with the wall: the bailing scoop until you own the hand pump; then the pump while you carry it, your free hand (works the handle) once it stands on the wall
  { id: 'can', key: '6' }, // locked until you own the motor pump (pump step 3, same as the cauldron): the fuel can, whether the pump is carried or placed
  { id: 'gun', key: '7' }, // locked until you buy the sand gun at the shop counter
];

/** wallPlaced: the wall stands in the water; pump: you own the hand pump; pumpPlaced: it stands on the wall (not in your hand). */
export function newInventory() { return { slot: 0, tool: null, wall: null, wallPlaced: false, pump: false, pumpPlaced: false, motor: false, hose: false, gun: false }; }
// hose: the machine's water hose is in your hand (E at its reel, game/hose.js): it takes the place of whatever the slot holds until you switch slot, swim or hang it up, so the held item reads 'hose'.
// gun: you own the sand gun (up.shop.gun.owned); it unlocks slot 7.
// motor: you own the motor pump (pump step >= 3, stats.cauldronOn); it unlocks slot 6, the fuel can.
/** Slot 4: always the sandbag wall. */
export function slot4() { return 'wall'; }
/** Slot 5: the bailing scoop ('pail') from the moment you own the wall, until you own the hand pump; then 'pump' while you carry it and,
 *  once it stands on the wall, 'hand' (your free hand: it works a hand or foot pump; a placed motor needs none, so it is free too). */
export function slot5(inv) { return inv.pump ? (inv.pumpPlaced ? 'hand' : 'pump') : 'pail'; }
/** Slot 6: always the fuel can. */
export function slot6() { return 'can'; }
export function held(inv) { if (inv.hose) return 'hose'; const id = SLOTS[inv.slot].id; return id === 'wall' ? slot4(inv) : id === 'pump' ? slot5(inv) : id; }
/** Is slot i usable yet? */
export function unlocked(inv, i) {
  const id = SLOTS[i].id;
  return id === 'tool' ? !!inv.tool : id === 'wall' ? !!inv.wall : id === 'pump' ? !!inv.pump || !!inv.wall : id === 'can' ? !!inv.motor : id === 'gun' ? !!inv.gun : true;
}
/** Hands and tools hold sand; the mug doesn't. */
export const holdsSand = (id) => id === 'hands' || id === 'tool';

/** Try to put slot i in your hand. Returns {ok:true} or {ok:false, reason:'handFull'|'locked'|'tooMuch'}.
 *  toolLimit: what your sand tool can carry (upgrades.carryLimit(stats, 'tool')); more sand than that in hand keeps the tool out. */
export function selectSlot(inv, i, sand, toolLimit = Infinity, sackOwned = false) {
  if (i === inv.slot) return { ok: true };
  if (!unlocked(inv, i)) return { ok: false, reason: 'locked' };
  // with the sand sack the hands' sand lives in the sack (sand.sack) and stays there: only the tool's own load (sand.carried) keeps you from switching
  const loaded = sackOwned ? held(inv) === 'tool' && sand.carried > 0 : holdsSand(held(inv)) && sand.carried > 0;
  if (!sackOwned && SLOTS[i].id === 'tool' && sand.carried > toolLimit + 1e-9) return { ok: false, reason: 'tooMuch' };
  if (loaded) return { ok: false, reason: 'handFull' };
  inv.slot = i; inv.hose = false; // (another slot puts the hose back on its reel)
  return { ok: true };
}

/** Mouse wheel: next/previous usable slot (skips locked ones), wrapping around. */
export function cycleSlot(inv, dir, sand, toolLimit = Infinity, sackOwned = false) {
  const n = SLOTS.length;
  let i = inv.slot;
  for (let k = 0; k < n; k++) {
    i = (i + (dir > 0 ? 1 : -1) + n) % n;
    if (unlocked(inv, i)) return selectSlot(inv, i, sand, toolLimit, sackOwned);
  }
  return { ok: true };
}

/** null if the action is allowed with what's in hand, else why not ('needHands' | 'needMug'). */
export function actionBlock(inv, action) {
  const h = held(inv);
  if (action === 'scoop' || action === 'throw') return holdsSand(h) ? null : 'needHands';
  if (action === 'drink' || action === 'fillMug') return h === 'mug' ? null : 'needMug';
  if (action === 'scoopSea') return h === 'pail' ? null : 'needPail'; // seawater goes in the pail, never the mug
  if (action === 'placeWall') return h === 'wall' ? null : 'needWall';
  if (action === 'pickUpWall') return h === 'pail' || h === 'pump' || h === 'hand' || h === 'can' || h === 'wall' ? null : 'needWall'; // (slot 4 with the wall placed and the pump owned reads 'wall')
  return null;
}
