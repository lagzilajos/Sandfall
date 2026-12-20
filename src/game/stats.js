// The ending's numbers (step 7 task 4, designer 2026-12-20): counters bumped by main.js where things happen, saved under the save key `stats`.
// Older saves have none: every counter starts at 0 then (the days, coins and play time before that save are not known).
// `days`: day / night cycles passed (the clock wrapped round to the morning); `coins`: every coin gained (not the wallet: spending doesn't lower it);
// `treasures`: finds picked up; `crabs`: crabs beaten (night crabs and the sea monster's hunters); `time`: seconds played (only while the game runs).
export const STAT_KEYS = ['days', 'coins', 'treasures', 'crabs', 'time'];
export function newStats() { return { days: 0, coins: 0, treasures: 0, crabs: 0, time: 0 }; }

/** Add `n` (> 0) to a counter. */
export function bump(stats, key, n = 1) { if (n > 0 && Number.isFinite(n) && key in stats) stats[key] += n; return stats; }
/** The clock moved from `before` to `after` seconds into the cycle: when it wrapped round (after < before) a day has passed. */
export function countDay(stats, before, after) { if (after < before) stats.days += 1; return stats; }
/** Coins gained since the last look: the wallet went from `seen` to `now`; only a rise counts. Returns the new `seen`. */
export function countCoins(stats, seen, now) { if (now > seen) stats.coins += now - seen; return now; }

const fin = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0;
export function statsToSave(s) { return { days: s.days, coins: Math.floor(s.coins), treasures: s.treasures, crabs: s.crabs, time: Math.round(s.time) }; }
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
/** The rows of the ending screen: [label, value] (`area`: the land made in m², `bossBeaten`: the lair's stage is past the fight). */
export function endingRows(stats, area, bossBeaten) {
  const n = (x) => Math.floor(x).toLocaleString('en-US');
  return [
    ['Days played', n(stats.days + 1)],
    ['Land made', `${n(area)} m\u00b2`],
    ['Coins earned', n(stats.coins)],
    ['Treasures found', n(stats.treasures)],
    ['Crabs beaten', n(stats.crabs)],
    ['Sea monster', bossBeaten ? 'Beaten' : 'Still out there'],
    ['Play time', formatPlayTime(stats.time)],
  ];
}
