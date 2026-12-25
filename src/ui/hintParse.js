// The HUD hint strings ("E — take hose", "Hold click — stir", "E — get in · F — pour fuel", "Ring locked") turned into pieces to draw. Pure, no DOM.
const KEY = '(?:Space|Shift|Enter|Esc|Tab|[Cc]lick|[A-Z]|[0-9])';
const KEYED = new RegExp(`^([Hh]old )?(${KEY}(?:/${KEY})*) — (.+)$`);
// Lines that say no: shown with a soft warning tint. Only the clear refusals; anything else is plain information.
const WARN = /^(Ring locked|Locked|Too far|Out of reach|Hose too short|Opens with .+|Needs the .+|Can't .+|Bag full.*|No (fuel|water tank|water here|room for sand there)|(Tank|Bed|Cauldron|Evaporator|Grab) (is )?full|(Pot|Bed|Pile|Water tank|Station) empty|Nothing in the grab|Only inside a wall|Not on the machine|Lower the grab into the sand|Swing over the bed)$/;

/** `text` → [{ keys: ['E'] | ['W', 'S'] | ['Click'], hold, text } | { keys: null, hold: false, text, warn }].
 *  Parts are joined by " · "; a part without a key belongs to the piece before it ("F — upgrade · 300 coins"). */
export function parseHint(text) {
  const out = [];
  if (!text) return out;
  for (const part of text.split(' · ')) {
    const m = KEYED.exec(part), last = out[out.length - 1];
    if (m) out.push({ keys: m[2].split('/').map((k) => (k === 'click' ? 'Click' : k)), hold: !!m[1], text: m[3] });
    else if (last) last.text += ` · ${part}`;
    else out.push({ keys: null, hold: false, text: part, warn: WARN.test(part) });
  }
  return out;
}
