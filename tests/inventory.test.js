import { test, expect } from 'vitest';
import { newInventory, SLOTS, selectSlot, cycleSlot, held, actionBlock, unlocked, slot4, slot5 } from '../src/game/inventory.js';

const sandOf = (n) => ({ pile: 0, carried: n });

test('starts with empty hands selected; seven slots: hands, mug, tool, wall, pump, can, gun', () => {
  const inv = newInventory();
  expect(SLOTS.map((s) => s.id)).toEqual(['hands', 'mug', 'tool', 'wall', 'pump', 'can', 'gun']);
  expect(held(inv)).toBe('hands');
});
test('switching to the mug works with empty hands', () => {
  const inv = newInventory();
  expect(selectSlot(inv, 1, sandOf(0))).toEqual({ ok: true });
  expect(held(inv)).toBe('mug');
  expect(selectSlot(inv, 0, sandOf(0)).ok).toBe(true);
  expect(held(inv)).toBe('hands');
});
test('cannot take out the mug while sand is in your hand', () => {
  const inv = newInventory();
  const r = selectSlot(inv, 1, sandOf(1));
  expect(r.ok).toBe(false); expect(r.reason).toBe('handFull');
  expect(held(inv)).toBe('hands');
});
test('the tool slot is locked until you have a tool', () => {
  const inv = newInventory();
  const r = selectSlot(inv, 2, sandOf(0));
  expect(r.ok).toBe(false); expect(r.reason).toBe('locked');
  expect(held(inv)).toBe('hands');
});
test('mouse wheel cycles through usable slots and wraps', () => {
  const inv = newInventory();
  cycleSlot(inv, 1, sandOf(0)); expect(held(inv)).toBe('mug');
  cycleSlot(inv, 1, sandOf(0)); expect(held(inv)).toBe('hands'); // skips the locked slot, wraps
  cycleSlot(inv, -1, sandOf(0)); expect(held(inv)).toBe('mug');
});
test('wheel with sand in hand stays on hands', () => {
  const inv = newInventory();
  expect(cycleSlot(inv, 1, sandOf(2)).reason).toBe('handFull');
  expect(held(inv)).toBe('hands');
});
test('actions need the right thing in hand', () => {
  const inv = newInventory();
  expect(actionBlock(inv, 'scoop')).toBe(null);
  expect(actionBlock(inv, 'throw')).toBe(null);
  expect(actionBlock(inv, 'drink')).toBe('needMug');
  expect(actionBlock(inv, 'fillMug')).toBe('needMug');
  selectSlot(inv, 1, sandOf(0));
  expect(actionBlock(inv, 'scoop')).toBe('needHands');
  expect(actionBlock(inv, 'throw')).toBe('needHands');
  expect(actionBlock(inv, 'drink')).toBe(null);
  expect(actionBlock(inv, 'fillMug')).toBe(null);
});

test('with a tool: slot 3 works, it scoops and throws, and sand on it keeps it in hand', () => {
  const inv = newInventory(); inv.tool = 'shovel';
  expect(selectSlot(inv, 2, sandOf(0)).ok).toBe(true);
  expect(held(inv)).toBe('tool');
  expect(actionBlock(inv, 'scoop')).toBe(null); expect(actionBlock(inv, 'throw')).toBe(null);
  expect(selectSlot(inv, 0, sandOf(3)).reason).toBe('handFull');
  selectSlot(inv, 0, sandOf(0));
  cycleSlot(inv, -1, sandOf(0)); expect(held(inv)).toBe('tool'); // wheel now reaches slot 3
});

test('the wall slot is locked until you own the wall, then it can be held', () => {
  const inv = newInventory();
  expect(unlocked(inv, 3)).toBe(false);
  expect(selectSlot(inv, 3, sandOf(0))).toEqual({ ok: false, reason: 'locked' });
  inv.wall = 'sandbag';
  expect(selectSlot(inv, 3, sandOf(0))).toEqual({ ok: true });
  expect(held(inv)).toBe('wall');
  expect(actionBlock(inv, 'placeWall')).toBeNull();
  expect(actionBlock(inv, 'scoopSea')).toBe('needPail');
  expect(actionBlock(inv, 'throw')).toBe('needHands');
});
test('the wheel reaches the wall slot once it is unlocked; sand in hand still blocks the switch', () => {
  const inv = newInventory(); inv.wall = 'sandbag';
  cycleSlot(inv, 1, sandOf(0)); cycleSlot(inv, 1, sandOf(0)); expect(held(inv)).toBe('wall'); // mug, then the wall (the locked tool slot is skipped)
  selectSlot(inv, 0, sandOf(0));
  expect(selectSlot(inv, 3, sandOf(1)).reason).toBe('handFull');
});

test('slot 4 is always the wall, placed or not, with or without the pump', () => {
  const inv = newInventory(); inv.wall = 'sandbag';
  selectSlot(inv, 3, sandOf(0));
  expect(slot4(inv)).toBe('wall'); expect(held(inv)).toBe('wall');
  inv.wallPlaced = true; expect(held(inv)).toBe('wall');
  inv.pump = true; expect(held(inv)).toBe('wall');
  expect(actionBlock(inv, 'pickUpWall')).toBeNull();
});
test('slot 5 is the bailing scoop as soon as you own the wall, locked before that', () => {
  const inv = newInventory();
  expect(unlocked(inv, 4)).toBe(false);
  expect(selectSlot(inv, 4, sandOf(0))).toEqual({ ok: false, reason: 'locked' });
  inv.wall = 'sandbag';
  expect(unlocked(inv, 4)).toBe(true);
  expect(selectSlot(inv, 4, sandOf(0))).toEqual({ ok: true });
  expect(slot5(inv)).toBe('pail'); expect(held(inv)).toBe('pail'); // even before the wall is placed
  expect(actionBlock(inv, 'scoopSea')).toBeNull();
  expect(actionBlock(inv, 'pickUpWall')).toBeNull();
});
test('slot 5 becomes the pump once owned (pump while carried, free hand once placed); the scoop is gone', () => {
  const inv = newInventory(); inv.wall = 'sandbag';
  selectSlot(inv, 4, sandOf(0));
  inv.pump = true;
  expect(held(inv)).toBe('pump'); // no wall placed: you can still hold it
  expect(actionBlock(inv, 'scoopSea')).toBe('needPail');
  inv.wallPlaced = true; inv.pumpPlaced = true;
  expect(slot5(inv)).toBe('hand'); expect(held(inv)).toBe('hand');
  expect(actionBlock(inv, 'pickUpWall')).toBeNull();
  expect(actionBlock(inv, 'throw')).toBe('needHands');
});
test('the wheel passes through slots 4 and 5 once the wall is owned', () => {
  const inv = newInventory(); inv.wall = 'sandbag';
  cycleSlot(inv, -1, sandOf(0)); expect(inv.slot).toBe(4);
  cycleSlot(inv, -1, sandOf(0)); expect(inv.slot).toBe(3);
  inv.pump = true; inv.slot = 0;
  cycleSlot(inv, -1, sandOf(0)); expect(inv.slot).toBe(4);
  cycleSlot(inv, 1, sandOf(0)); expect(inv.slot).toBe(0);
});
test('with the sand sack the sack keeps its sand when you switch away; a loaded tool still blocks', () => {
  const inv = newInventory(); inv.wall = 'sandbag'; inv.tool = 'shovel';
  const sand = { pile: 0, carried: 0, sack: 15 };
  expect(selectSlot(inv, 1, sand, 10, true)).toEqual({ ok: true }); // mug out, sack still full
  expect(selectSlot(inv, 2, sand, 10, true)).toEqual({ ok: true }); // the tool has its own (empty) load
  expect(sand.sack).toBe(15);
  sand.carried = 4;
  expect(selectSlot(inv, 0, sand, 10, true)).toEqual({ ok: false, reason: 'handFull' }); // sand on the shovel: you would spill it
  sand.carried = 0; expect(selectSlot(inv, 0, sand, 10, true).ok).toBe(true);
  // without the sack the single-pool rule is unchanged
  expect(selectSlot(inv, 1, { carried: 3 }, 10, false).reason).toBe('handFull');
});
test('the sand tool is refused while you hold more sand than it can carry', () => {
  const inv = newInventory(); inv.tool = 'shovel';
  expect(selectSlot(inv, 2, sandOf(15), 10)).toEqual({ ok: false, reason: 'tooMuch' });
  expect(cycleSlot(inv, -1, sandOf(0), 10).ok).toBe(true);
  expect(held(inv)).toBe('tool');
});
