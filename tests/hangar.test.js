import { test, expect } from 'vitest';
import { newHangar, hangarToSave, hangarFromSave, hangarKeyOwned } from '../src/game/hangar.js';
import { giveKey, unlock, doorPrompt } from '../src/game/hut.js';
test('the hangar starts locked; the key opens it once and is used up', () => {
  const h = newHangar(); expect(doorPrompt(h)).toBe('Locked');
  giveKey(h); expect(doorPrompt(h)).toBe('E — unlock');
  expect(unlock(h).ok).toBe(true); expect(h).toEqual({ key: false, unlocked: true }); expect(doorPrompt(h)).toBe('');
});
test('old or broken saves load the hangar locked', () => {
  expect(hangarFromSave(undefined)).toEqual({ key: false, unlocked: false });
  expect(hangarFromSave({ key: 'yes', unlocked: 1 })).toEqual({ key: false, unlocked: false });
  expect(hangarFromSave(hangarToSave({ key: true, unlocked: false }))).toEqual({ key: true, unlocked: false });
});
test('hangarKeyOwned: carried or used', () => {
  expect(hangarKeyOwned({}, { key: false, unlocked: false })).toBe(false);
  expect(hangarKeyOwned({}, { key: true, unlocked: false })).toBe(true);
  expect(hangarKeyOwned({}, { key: false, unlocked: true })).toBe(true);
});
