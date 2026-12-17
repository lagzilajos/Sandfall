import { test, expect } from 'vitest';
import { newGunLock, gunLockToSave, gunLockFromSave, gunKeyOwned } from '../src/game/gunlock.js';
import { giveKey, unlock, unlockBlock, doorPrompt } from '../src/game/hut.js';
import { SHOP_ITEMS, shopItem, buyItem, itemState, owns } from '../src/game/shop.js';
import { newUpgrades, sanitizeUpgrades } from '../src/game/upgrades.js';
import { serialize, deserialize } from '../src/game/save.js';
import { Heightfield } from '../src/world/heightfield.js';
import { spawnState } from '../src/player/controller.js';
import { newSurvival } from '../src/game/survival.js';

test('the gun shop key is a 600 coin card in the key group, no sand', () => {
  const it = shopItem('gunKey');
  expect(it.group).toBe('key'); expect(it.price).toBe(600); expect(it.sand).toBeUndefined();
  expect(SHOP_ITEMS.filter((i) => i.group === 'key').map((i) => i.id)).toEqual(['hangarKey', 'gunKey', 'machineKey']);
});

test('buying it takes 600 coins, owns the key card and leaves the hangar key alone', () => {
  const up = newUpgrades(), w = { money: 599 };
  expect(itemState(up, w.money, shopItem('gunKey'))).toBe('poor');
  expect(buyItem(up, w, 'gunKey')).toEqual({ ok: false, reason: 'poor' });
  w.money = 650; expect(buyItem(up, w, 'gunKey').ok).toBe(true);
  expect(w.money).toBe(50); expect(up.shop.gunKey).toBe(1); expect(up.shop.hangarKey).toBeUndefined();
  expect(owns(up, shopItem('gunKey'))).toBe(true); expect(owns(up, shopItem('hangarKey'))).toBe(false);
  expect(buyItem(up, w, 'gunKey')).toEqual({ ok: false, reason: 'owned' });
});

test('the kiosk needs the key to unlock, once', () => {
  const l = newGunLock();
  expect(unlockBlock(l)).toBe('nokey'); expect(unlock(l).ok).toBe(false); expect(doorPrompt(l)).toBe('Locked');
  giveKey(l); expect(doorPrompt(l)).toBe('E — unlock');
  expect(unlock(l).ok).toBe(true); expect(l).toEqual({ key: false, unlocked: true });
  expect(unlock(l)).toEqual({ ok: false, reason: 'open' });
});

test('old saves: locked and no key, unless they already own the sand gun (then open)', () => {
  const none = newUpgrades();
  expect(gunLockFromSave(undefined, none)).toEqual({ key: false, unlocked: false });
  expect(gunLockFromSave({ key: 'yes', unlocked: 1 }, none)).toEqual({ key: false, unlocked: false });
  const gunOwner = newUpgrades(); gunOwner.shop.gun.owned = 1;
  expect(gunLockFromSave(undefined, gunOwner)).toEqual({ key: false, unlocked: true });
  expect(gunLockFromSave({ key: true, unlocked: false }, gunOwner)).toEqual({ key: false, unlocked: true });
  const bought = sanitizeUpgrades({ shop: { gunKey: 1 } }); // paid for, not used yet
  expect(bought.shop.gunKey).toBe(1); expect(gunLockFromSave(undefined, bought)).toEqual({ key: true, unlocked: false });
  expect(gunLockFromSave(gunLockToSave({ key: true, unlocked: false }), none)).toEqual({ key: true, unlocked: false });
  expect(sanitizeUpgrades({ shop: { gunKey: 'x' } }).shop.gunKey).toBeUndefined();
});

test('gunKeyOwned: carried, used, or bought', () => {
  expect(gunKeyOwned({}, { key: false, unlocked: false })).toBe(false);
  expect(gunKeyOwned({}, { key: true, unlocked: false })).toBe(true);
  expect(gunKeyOwned({}, { key: false, unlocked: true })).toBe(true);
  expect(gunKeyOwned({ shop: { gunKey: 1 } }, null)).toBe(true);
});

test('the gun shop lock survives save and load; a save without it loads locked', () => {
  const hf = new Heightfield(), p = spawnState(hf);
  const g = { heightfield: hf, player: p, sand: { pile: 0, carried: 0 }, surv: newSurvival(), upgrades: newUpgrades(), gunLock: { key: true, unlocked: false } };
  const str = serialize(g);
  expect(deserialize(str, new Heightfield()).gunLock).toEqual({ key: true, unlocked: false });
  g.gunLock = { key: false, unlocked: true };
  expect(deserialize(serialize(g), new Heightfield()).gunLock).toEqual({ key: false, unlocked: true });
  const old = JSON.parse(str); delete old.gunshop;
  expect(deserialize(JSON.stringify(old), new Heightfield()).gunLock).toEqual({ key: false, unlocked: false });
});
