// The graphics setting (designer 2026-12-24): High = everything, Low = what a weak computer can carry. Kept in the browser,
// apart from the saved game. Pure (the storage is passed in for tests).
export const GRAPHICS_KEY = 'sandfall.graphics';
export const QUALITY = {
  high: { shadows: true, clouds: true, seaDetail: true, halo: true, gradient: true, tufts: true }, // sun shadows; clouds; the sea's ripples and glitter; the glow round the sun and moon; the sky's gradient; grass tufts
  low: { shadows: false, clouds: false, seaDetail: false, halo: false, gradient: false, tufts: false },
};
export const graphicsLevel = (v) => (v === 'low' ? 'low' : 'high'); // anything else (nothing saved, rubbish) = High
export const flagsFor = (level) => QUALITY[graphicsLevel(level)];
export const nextGraphics = (level) => (graphicsLevel(level) === 'high' ? 'low' : 'high');

/** The saved level; `get` returns the storage (it may throw, or there may be none). */
export function loadGraphics(get = () => globalThis.localStorage) {
  try { return graphicsLevel(get().getItem(GRAPHICS_KEY)); } catch { return 'high'; }
}
export function saveGraphics(level, get = () => globalThis.localStorage) {
  try { get().setItem(GRAPHICS_KEY, graphicsLevel(level)); } catch { /* private window: it just isn't remembered */ }
}
