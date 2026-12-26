// The thing in the sea that pulls you under if you swim too long (designer 2026-12-24). Pure: no DOM, no rendering.
// Phases: 'idle' (nothing) → 'warn' (a shadow circles under you) → 'grab' (a tentacle pulls you under; it cannot be escaped).
import { SEAGRAB } from '../config.js';

const EPS = 1e-6; // (sums of small steps fall a hair short of the round number)
const smooth = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };

/** t: seconds of swimming; wade: seconds stood in the shallows since; grab: seconds into the grab; progress: 0..1 through the warning, then through the grab. */
export function newSeaGrab() { return { phase: 'idle', t: 0, wade: 0, grab: 0, progress: 0 }; }

/** Count one frame. `swimming`: in water too deep to stand in; `wading`: standing in the shallows (the count waits; after SEAGRAB.wadeGrace s it
 *  starts over); `safe`: in the truck, on the ferry, etc. Dry land or `safe` starts over at once.
 *  Returns this frame's events: 'warn' (the shadow appears), 'grab' (once), 'clear' (you got out during the warning). */
export function seaGrabTick(s, dt, { swimming = false, wading = false, safe = false } = {}) {
  const events = [];
  if (s.phase === 'grab') { // nothing gets you out; the caller faints you at progress 1 and starts afresh when you wake
    s.grab += dt;
    s.progress = s.grab >= SEAGRAB.grabTime - EPS ? 1 : s.grab / SEAGRAB.grabTime;
    return events;
  }
  if (!swimming && wading && !safe && s.t > 0 && (s.wade += dt) < SEAGRAB.wadeGrace - EPS) return events;
  if (!swimming || safe) {
    if (s.phase === 'warn') events.push('clear');
    s.phase = 'idle'; s.t = 0; s.wade = 0; s.progress = 0;
    return events;
  }
  s.wade = 0; s.t += dt;
  if (s.phase === 'idle' && s.t >= SEAGRAB.warnAfter - EPS) { s.phase = 'warn'; events.push('warn'); }
  if (s.phase === 'warn') {
    s.progress = Math.max(0, Math.min(1, (s.t - SEAGRAB.warnAfter) / SEAGRAB.grabAfter));
    if (s.t >= SEAGRAB.warnAfter + SEAGRAB.grabAfter - EPS) { s.phase = 'grab'; s.grab = 0; s.progress = 0; events.push('grab'); }
  }
  return events;
}

/** Metres the eye is pulled down during the grab (from the swimming eye height to well under the surface). */
export const seaGrabDip = (s) => (s.phase === 'grab' ? SEAGRAB.dip * smooth((s.progress - 0.55) / 0.45) : 0);
/** 0 clear .. SEAGRAB.dark: how much the screen darkens during the grab. */
export const seaGrabDark = (s) => (s.phase === 'grab' ? SEAGRAB.dark * smooth((s.progress - 0.45) / 0.4) : 0);
