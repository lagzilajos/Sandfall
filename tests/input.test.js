import { test, expect } from 'vitest';
import { filterLook } from '../src/player/input.js';
const calm = { dx: 3, dy: 1 };
test('filterLook drops a sudden bogus spike', () => {
  expect(filterLook(900, 3, calm)).toEqual({ dx: 0, dy: 0 });
  expect(filterLook(2, -1400, calm)).toEqual({ dx: 0, dy: 0 });
});
test('filterLook keeps normal flicks', () => { expect(filterLook(200, -40, calm)).toEqual({ dx: 200, dy: -40 }); });
test('filterLook keeps a fast real flick that builds up', () => {
  expect(filterLook(500, 10, { dx: 420, dy: 5 })).toEqual({ dx: 500, dy: 10 });
  expect(filterLook(900, 0, { dx: 850, dy: 0 })).toEqual({ dx: 900, dy: 0 });
  expect(filterLook(350, 0, calm)).toEqual({ dx: 350, dy: 0 });
});

// ---- interactHeld: E is down right now (the machine's hold-E actions) ----
import { createInput } from '../src/player/input.js';
function fakeInput() {
  const h = {}; const doc = { addEventListener: () => {} };
  globalThis.addEventListener = (t, f) => { (h[t] ||= []).push(f); };
  globalThis.document = doc;
  const api = createInput({});
  api.keysWithoutLock = true;
  const fire = (t, e) => (h[t] || []).forEach((f) => f({ preventDefault() {}, repeat: false, ...e }));
  return { api, fire };
}
test('interactHeld is true while E is down and false after it is released', () => {
  const { api, fire } = fakeInput();
  expect(api.sample().interactHeld).toBe(false);
  fire('keydown', { code: 'KeyE' });
  const a = api.sample(); expect(a.interactHeld).toBe(true); expect(a.interact).toBe(true);
  const b = api.sample(); expect(b.interactHeld).toBe(true); expect(b.interact).toBe(false); // still held, but the one-shot press is gone
  fire('keyup', { code: 'KeyE' });
  expect(api.sample().interactHeld).toBe(false);
});
