// The Detail distance setting (designer 2026-12-25): how far from the camera the costly little things are drawn. High graphics
// decides whether they exist at all; this only says how far. Kept in the browser, like the graphics setting. Pure.
export const DETAIL_KEY = 'sandfall.detail';
export const DETAIL_STEPS = [10, 25, 50, 100]; // metres
export const DETAIL_DEFAULT = 50;
export const TUFT_CAP = 40; // metres: the home island's grass is all within this of anyone standing on it
export const SHADOW_HALF = { min: 12, max: 50 }; // metres each way the sun's shadows reach

export const detailDistance = (v) => (DETAIL_STEPS.includes(Number(v)) ? Number(v) : DETAIL_DEFAULT);
export const nextDetail = (m) => DETAIL_STEPS[(DETAIL_STEPS.indexOf(detailDistance(m)) + 1) % DETAIL_STEPS.length];

/** Every feature's number for the distance `m` under the graphics flags `q` (game/quality.js). 0 = off. */
export function detailFor(m, q) {
  const d = detailDistance(m);
  return {
    tuftRange: q.tufts ? Math.min(d, TUFT_CAP) : 0,
    seaFar: q.seaDetail ? d : 0, // ripples, glitter and foam
    shadowHalf: Math.max(SHADOW_HALF.min, Math.min(SHADOW_HALF.max, d)),
    clouds: !q.clouds ? 0 : d >= 100 ? 1 : d >= 50 ? 0.5 : 0, // the share of the clouds drawn
    swayFar: q.tufts ? d : 0, // the palms' sway (the tufts' own ends with their range)
    puffFar: q.tufts ? d : Infinity, // steam, smoke and swirls (Low graphics leaves them as they are: they say what is working)
  };
}

export function loadDetail(get = () => globalThis.localStorage) {
  try { return detailDistance(get().getItem(DETAIL_KEY)); } catch { return DETAIL_DEFAULT; }
}
export function saveDetail(m, get = () => globalThis.localStorage) {
  try { get().setItem(DETAIL_KEY, String(detailDistance(m))); } catch { /* private window: it just isn't remembered */ }
}
