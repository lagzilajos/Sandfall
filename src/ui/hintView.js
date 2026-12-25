// Draws the parsed hint (ui/hintParse.js): little keyboard caps (a mouse cap for clicks) with the action beside them. Hold actions get a ring round the cap that fills.
import { parseHint } from './hintParse.js';

const MOUSE = '<svg viewBox="0 0 16 20"><rect x="2" y="1.5" width="12" height="17" rx="6" fill="#fff8e6" stroke="#3a2a17" stroke-width="1.5"/><path d="M8 1.5A6 6 0 0 0 2 7.5V9h6z" fill="#e8861f" stroke="#3a2a17" stroke-width="1.5" stroke-linejoin="round"/><path d="M2 9h12M8 1.5V9" fill="none" stroke="#3a2a17" stroke-width="1.5"/></svg>';

function el(cls, text) {
  const e = document.createElement('span');
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** One key cap (styled in hud.css); the admin panel uses it too. */
export function cap(key) {
  if (key !== 'Click') return el(key.length > 1 ? 'kcap word' : 'kcap', key);
  const c = el('kcap');
  c.innerHTML = MOUSE;
  return c;
}

/** `update(text, progress)`: the DOM is rebuilt only when the string changes; `progress` 0..1 fills the first hold ring (null / undefined = just the ring's track). */
export function createHintView(root) {
  let shown = '', ring = null, filled = 0;
  return {
    update(text, progress) {
      if (text !== shown) {
        shown = text; ring = null; filled = 0;
        root.setAttribute('aria-label', text);
        root.replaceChildren(...parseHint(text).map((p) => {
          const item = el(p.warn ? 'hk warn' : 'hk');
          if (p.keys) {
            const caps = el('kcaps');
            caps.append(...p.keys.map(cap));
            if (p.hold) {
              const r = el('kring');
              r.append(caps);
              ring = ring || r;
              item.append(r, el('klabel', 'hold'));
            } else item.append(caps);
          }
          item.append(el('ktext', p.text));
          return item;
        }));
      }
      const f = Math.max(0, Math.min(1, progress || 0));
      if (ring && f !== filled) { filled = f; ring.style.setProperty('--p', f.toFixed(3)); }
    },
  };
}
