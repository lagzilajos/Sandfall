// Every player setting (designer 2026-12-26: "let me set the view distance somewhere, and other things too"), kept in the browser
// under one key, apart from the saved game. Pure (the storage is passed in for tests).
import { GRAPHICS_KEY, QUALITY, graphicsLevel } from './quality.js';
import { DETAIL_KEY, DETAIL_DEFAULT } from './detail.js';

export const SETTINGS_KEY = 'sandfall.settings';
/** The sliders. viewDistance: where the daytime haze ends and the world stops being drawn (620 = the look the game always had);
 *  renderScale: percent of the screen's own resolution. */
export const RANGES = {
  viewDistance: { min: 300, max: 1500, step: 10, def: 620 },
  detail: { min: 10, max: 100, step: 1, def: DETAIL_DEFAULT },
  fov: { min: 60, max: 100, step: 1, def: 70 },
  sensitivity: { min: 0.2, max: 3, step: 0.1, def: 1 },
  renderScale: { min: 50, max: 100, step: 5, def: 100 },
};
export const TOGGLES = ['shadows', 'clouds', 'tufts', 'seaDetail', 'sway']; // what a graphics preset sets

const presetToggles = (level) => Object.fromEntries(TOGGLES.map((k) => [k, QUALITY[graphicsLevel(level)][k]]));
export const DEFAULTS = Object.freeze({
  ...Object.fromEntries(Object.entries(RANGES).map(([k, r]) => [k, r.def])),
  graphics: 'high', ...presetToggles('high'), invertY: false, showFps: false,
  truckCam: 'third', // the truck's camera: 'third' person or the 'cab' view (C in the truck)
});

function number(v, { min, max, step, def }) {
  if (v === null || v === undefined || v === '' || typeof v === 'boolean' || !Number.isFinite(Number(v))) return def;
  const n = Math.max(min, Math.min(max, Math.round(Number(v) / step) * step));
  return Math.round(n * 100) / 100;
}

/** The preset the toggles match ('high' / 'low'), or 'custom'. */
export const presetOf = (s) => ['high', 'low'].find((l) => TOGGLES.every((k) => s[k] === QUALITY[l][k])) || 'custom';

/** A complete, legal settings object from anything. `graphics` is the preset last matched: it still decides the things without a
 *  toggle of their own (the sky's gradient and glow, how far the steam and swirls show). */
export function validate(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const base = graphicsLevel(r.graphics);
  const s = { graphics: base };
  for (const [k, range] of Object.entries(RANGES)) s[k] = number(r[k], range);
  for (const k of TOGGLES) s[k] = typeof r[k] === 'boolean' ? r[k] : QUALITY[base][k];
  s.invertY = r.invertY === true;
  s.showFps = r.showFps === true;
  s.truckCam = r.truckCam === 'cab' ? 'cab' : 'third';
  const match = presetOf(s);
  if (match !== 'custom') s.graphics = match;
  return s;
}

/** Choosing a preset sets its toggles; everything else stays. */
export const applyPreset = (s, level) => validate({ ...s, graphics: graphicsLevel(level), ...presetToggles(level) });

/** What the game draws with: the toggles, and the preset's say on the rest (the shape of game/quality.js's flags). */
export const flagsOf = (s) => ({ ...QUALITY[graphicsLevel(s.graphics)], ...Object.fromEntries(TOGGLES.map((k) => [k, s[k]])) });

/** The saved settings; before the Settings screen there were only the Graphics and Detail keys, which are taken over. */
export function loadSettings(get = () => globalThis.localStorage) {
  try {
    const store = get(), text = store.getItem(SETTINGS_KEY);
    if (text !== null && text !== undefined) {
      try { return validate(JSON.parse(text)); } catch { /* rubbish: fall back on the old keys */ }
    }
    return validate({ graphics: store.getItem(GRAPHICS_KEY), detail: store.getItem(DETAIL_KEY) });
  } catch { return validate(); }
}
export function saveSettings(s, get = () => globalThis.localStorage) {
  try {
    const store = get();
    store.setItem(SETTINGS_KEY, JSON.stringify(s));
    store.setItem(GRAPHICS_KEY, s.graphics); store.setItem(DETAIL_KEY, String(s.detail)); // (the old keys stay in step)
  } catch { /* private window: it just isn't remembered */ }
}
