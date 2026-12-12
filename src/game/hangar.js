// The hangar's lock (pure rules, no DOM). Same lock as the shop hut's (src/game/hut.js: giveKey / unlock / unlockBlock / doorPrompt work on any
// { key, unlocked }). The Hangar key is sold in the shop (HANGAR_KEY_PRICE: coins + banked sand, `up.shop.hangarKey` = 1 once bought),
// you carry it to the hangar's padlock and it is used up.
//   hangar = { key: bool (you carry the key), unlocked: bool (the hangar is open for good) }
export const newHangar = () => ({ key: false, unlocked: false });

export function hangarToSave(h) { return { key: !!h.key, unlocked: !!h.unlocked }; }

/** Load the lock from a save (`d`, may be missing or odd): anything but a real `true` loads locked with no key. Open wins over a carried key. */
export function hangarFromSave(d) {
  const h = newHangar();
  if (d?.unlocked === true) h.unlocked = true;
  else if (d?.key === true) h.key = true;
  return h;
}

/** Has the Hangar key been bought (carried, or already used on the padlock)? */
export const hangarKeyOwned = (up, hangar) => !!(hangar && (hangar.key || hangar.unlocked)) || (up?.shop?.hangarKey || 0) >= 1;
