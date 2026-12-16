// Day and night (spec §7.9): pure logic. The clock is `{ t }`, seconds into the cycle: t = 0 is the morning (full day), the day lasts `day` s, then the
// night `night` s. The first `fade` s of the night are dusk and the last `fade` s are dawn (sky blends); `isNight` is true through all of it.
// Crabs and the sand gun ask `isNight(clock)` / `nightFactor(clock)` (0 = day .. 1 = full night).
import { DAYNIGHT as DN } from '../config.js';

export const cycleLength = () => DN.day + DN.night;
export const newClock = () => ({ t: 0 });

/** Move the clock on by `dt` seconds (wraps round the cycle). The caller only does this while the game is running. */
export function tickClock(clock, dt) {
  if (!(dt > 0)) return clock;
  clock.t = (clock.t + dt) % cycleLength();
  return clock;
}

const smooth = (x) => x * x * (3 - 2 * x);
/** 0 in the day, ramps to 1 over the dusk, 1 through the deep night, ramps back to 0 over the dawn. */
export function nightFactor(clock) {
  const t = clock.t;
  if (t < DN.day) return 0;
  const into = t - DN.day, left = cycleLength() - t;
  if (into < DN.fade) return smooth(into / DN.fade);
  if (left < DN.fade) return smooth(left / DN.fade);
  return 1;
}
/** True from the start of dusk to the end of dawn. */
export const isNight = (clock) => clock.t >= DN.day;
/** 'day' | 'dusk' | 'night' | 'dawn'. */
export function phase(clock) {
  const t = clock.t;
  if (t < DN.day) return 'day';
  if (t - DN.day < DN.fade) return 'dusk';
  if (cycleLength() - t <= DN.fade) return 'dawn';
  return 'night';
}
/** What the HUD clock says: { label: 'Night' | 'Dawn', seconds } = the next change (night comes in `seconds` by day, dawn at night). */
export function nextChange(clock) {
  return isNight(clock) ? { label: 'Dawn', seconds: cycleLength() - clock.t } : { label: 'Night', seconds: DN.day - clock.t };
}
/** "3:20" (rounded up to a whole second). */
export function formatCountdown(seconds) {
  const s = Math.max(0, Math.ceil(seconds - 1e-9));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
/** "Night in 3:20" by day, "Dawn in 1:05" at night. */
export function clockText(clock) { const n = nextChange(clock); return `${n.label} in ${formatCountdown(n.seconds)}`; }

/** The sun's angle round the sky (radians; sin > 0 = above the horizon): from `lo` above the horizon at the morning clock 0 it climbs over the day and sets
 *  half way through the dusk, runs under the ground all night and comes up again half way through the dawn (to `lo` by the morning). */
export function sunAngle(clock) {
  const t = clock.t, lo = 0.2, total = cycleLength(), set = DN.day + DN.fade / 2, rise = total - DN.fade / 2;
  if (t < set) return lo + (Math.PI - lo) * (t / set);
  if (t < rise) return Math.PI + Math.PI * ((t - set) / (rise - set));
  return 2 * Math.PI + lo * ((t - rise) / (total - rise));
}

/** Admin: jump to the start of dusk (by day) or back to the morning (at night). */
export function adminJump(clock) { clock.t = isNight(clock) ? 0 : DN.day; return clock; }

export const clockToSave = (c) => ({ t: c.t });
/** Older saves have none (or a broken one): morning. */
export function clockFromSave(d) {
  const t = d && typeof d.t === 'number' && Number.isFinite(d.t) ? d.t : 0;
  return { t: ((t % cycleLength()) + cycleLength()) % cycleLength() };
}
