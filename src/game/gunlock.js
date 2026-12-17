// The gun shop's lock (designer 2026-12-17; pure rules, no DOM). Same lock as the hut's and the hangar's (src/game/hut.js: giveKey / unlock / unlockBlock / doorPrompt work on
// any { key, unlocked }). The Gun shop key is sold at the shop counter (GUN_KEY_PRICE: coins only, `up.shop.gunKey` = 1 once bought); you carry it to the kiosk's padlocked
// shutter and it is used up.
//   gunLock = { key: bool (you carry the key), unlocked: bool (the shutter is up for good) }
export const newGunLock = () => ({ key: false, unlocked: false });

export function gunLockToSave(l) { return { key: !!l.key, unlocked: !!l.unlocked }; }

/** Load the lock from a save (`d`, may be missing or odd) with the loaded upgrades: only a real `true` counts. An older save that already owns the sand gun has the kiosk
 *  open (nobody is locked out of what they bought); a key you paid for but did not use yet is still in your pocket. Open wins over a carried key. */
export function gunLockFromSave(d, upgrades) {
  const l = newGunLock();
  const ownsGun = (upgrades?.shop?.gun?.owned || 0) >= 1;
  if (d?.unlocked === true || ownsGun) l.unlocked = true;
  else if (d?.key === true || (upgrades?.shop?.gunKey || 0) >= 1) l.key = true;
  return l;
}

/** Has the Gun shop key been bought (carried, or already used on the padlock)? */
export const gunKeyOwned = (up, l) => !!(l && (l.key || l.unlocked)) || (up?.shop?.gunKey || 0) >= 1;
