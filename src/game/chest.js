// The treasure chest on the machine's rear deck (designer change 2026-12-17). Pure rules, no DOM: the chest's finds are `machine.chest` (an array of find kinds, like your bag, at most `MACHINE.chest.size`; saved with the machine).
// On foot behind the machine within `MACHINE.chest.range` of the chest: with finds in your bag E stores as many as fit, with an empty bag E takes the chest's finds back (as many as the bag holds). With the machine parked near the shop hut's door
// the counter sells the chest's finds too (`chestSellable`). The picture is render/machine.js, the wiring is main.js.
import { MACHINE } from '../config.js';
import { valueOf } from './treasure.js';
import { groundDistance } from '../world/landmarks.js';

/** How many finds the chest can still take. */
export const chestRoom = (m) => Math.max(0, MACHINE.chest.size - (m.chest ? m.chest.length : 0));

/** What E at the chest does right now: `{ kind: 'store', n }` (the bag has finds and there is room), `{ kind: 'take', n }` (the bag is empty and the chest has finds; `n` = how many fit in the bag, `bagMax` its size), or null (nothing to do:
 *  both empty, the chest is full, or the bag is full while it holds finds - then it stores). Pure. */
export function chestAction(t, m, bagMax) {
  const have = t.bag.length, inChest = m.chest ? m.chest.length : 0;
  if (have > 0) { const n = Math.min(have, chestRoom(m)); return n > 0 ? { kind: 'store', n } : null; }
  if (inChest > 0) { const n = Math.min(inChest, Math.max(0, bagMax - have)); return n > 0 ? { kind: 'take', n } : null; }
  return null;
}

/** Move as many finds as fit from your bag into the chest (the newest first). Returns how many moved. */
export function storeFinds(t, m) {
  if (!m.chest) m.chest = [];
  let n = 0;
  while (t.bag.length > 0 && m.chest.length < MACHINE.chest.size) { m.chest.push(t.bag.pop()); n++; }
  return n;
}

/** Move as many finds as fit from the chest into your (empty) bag of size `bagMax`. Returns how many moved; nothing happens while your bag holds anything (E stores then). */
export function takeFinds(t, m, bagMax) {
  if (!m.chest || t.bag.length > 0) return 0;
  let n = 0;
  while (m.chest.length > 0 && t.bag.length < bagMax) { t.bag.push(m.chest.pop()); n++; }
  return n;
}

/** The coins the chest's finds are worth at the counter. */
export const chestValue = (m) => (m.chest || []).reduce((s, k) => s + valueOf(k), 0);

/** Can the counter sell the chest's finds now: the machine is placed, within `MACHINE.sellRange` m of the shop hut's door (unit direction `doorDir`). */
export const chestSellable = (m, doorDir) => !!(m.placed && groundDistance(m.pos, doorDir) <= MACHINE.sellRange);

/** Sell everything in the chest at the counter (the caller checked `chestSellable`): the coins go to `wallet.money`. Returns { ok, coins }. */
export function sellChest(m, wallet) {
  const coins = chestValue(m);
  if (!(m.chest && m.chest.length > 0)) return { ok: false, coins: 0 };
  m.chest.length = 0; wallet.money += coins;
  return { ok: true, coins };
}

/** The chest's finds as [{ kind, count }] (for the shop's list). */
export function chestCounts(m) {
  const c = new Map(); for (const k of m.chest || []) c.set(k, (c.get(k) || 0) + 1);
  return [...c].map(([kind, count]) => ({ kind, count }));
}
