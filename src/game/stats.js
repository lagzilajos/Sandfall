// The ending's numbers (step 7 task 4, designer 2026-12-20; end screen changed 2026-12-26): counters bumped by main.js where things happen, saved under the save key `stats`.
// Older saves have none: every counter starts at 0 then (the days, coins and play time before that save are not known).
// `days`: day / night cycles passed (the clock wrapped round to the morning); `coins`: every coin gained (not the wallet: spending doesn't lower it);
// `treasures`: finds picked up; `crabs`: crabs beaten (night crabs, the sea monster's hunters and the monster itself); `faints`: times you passed out;
// `sand`: sand put into the world (thrown, poured, dropped, auto-filled, swallowed by the vortex); `time`: seconds played (only while the game runs).
export const STAT_KEYS = ['days', 'coins', 'treasures', 'crabs', 'faints', 'sand', 'time'];
export function newStats() { return { days: 0, coins: 0, treasures: 0, crabs: 0, faints: 0, sand: 0, time: 0 }; }

/** Add `n` (> 0) to a counter. */
export function bump(stats, key, n = 1) { if (n > 0 && Number.isFinite(n) && key in stats) stats[key] += n; return stats; }
/** The clock moved from `before` to `after` seconds into the cycle: when it wrapped round (after < before) a day has passed. */
export function countDay(stats, before, after) { if (after < before) stats.days += 1; return stats; }
/** Coins gained since the last look: the wallet went from `seen` to `now`; only a rise counts. Returns the new `seen`. */
export function countCoins(stats, seen, now) { if (now > seen) stats.coins += now - seen; return now; }

/** The same for sand put into the world (`heightfield.placed`, a running total). Returns the new `seen`. */
export function countSand(stats, seen, now) { if (now > seen) stats.sand += now - seen; return now; }

const fin = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0;
export function statsToSave(s) { return { days: s.days, coins: Math.floor(s.coins), treasures: s.treasures, crabs: s.crabs, faints: s.faints || 0, sand: Math.floor(s.sand || 0), time: Math.round(s.time) }; }
/** Older saves have none (all 0); bad values become 0. */
export function statsFromSave(d) {
  const s = newStats();
  if (!d || typeof d !== 'object') return s;
  for (const k of STAT_KEYS) if (fin(d[k])) s[k] = k === 'time' ? d[k] : Math.floor(d[k]);
  return s;
}
/** "1:05:09" / "12:34" for play time in seconds. */
export function formatPlayTime(sec) {
  const t = Math.max(0, Math.floor(sec || 0)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  const p = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${p(m)}:${p(s)}` : `${m}:${p(s)}`;
}
/** The rows of the end screen: [label, value] (`area`: the land made in m²). */
export function endingRows(stats, area) {
  const n = (x) => Math.floor(x || 0).toLocaleString('en-US');
  return [
    ['Crabs defeated', n(stats.crabs)],
    ['Times you fainted', n(stats.faints)],
    ['Sand placed', `${n(stats.sand)} sand`],
    ['Land built', `${n(area)} m\u00b2`],
    ['Play time', formatPlayTime(stats.time)],
    ['Coins earned', n(stats.coins)],
  ];
}
