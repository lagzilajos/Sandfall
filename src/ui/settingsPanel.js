// The Settings panel (designer 2026-12-26), shown by ui/menu.js in place of its card: one row per setting, applied at once.
import { RANGES, presetOf } from '../game/settings.js';
import { cap } from './hintView.js';

const SLIDERS = [
  ['viewDistance', 'View distance', (v) => `${v} m`, 'How far the world is drawn'],
  ['detail', 'Detail distance', (v) => `${v} m`, 'Grass, sea ripples, shadows, clouds, sway, steam'],
  ['renderScale', 'Render scale', (v) => `${v} %`, 'Lower is faster and blurrier'],
  ['fov', 'Field of view', (v) => `${v}°`],
  ['sensitivity', 'Mouse sensitivity', (v) => `${v.toFixed(1)}×`],
];
const SWITCHES = [
  ['shadows', 'Shadows'], ['clouds', 'Clouds', 'None under 25 m of detail distance'], ['tufts', 'Grass tufts'],
  ['seaDetail', 'Sea ripples & glitter'], ['sway', 'Palm & grass sway'],
];
const EXTRA = [['invertY', 'Invert mouse Y'], ['showFps', 'Show FPS']];

const CSS = `
#menu .settings { box-sizing: border-box; width: min(500px, calc(100vw - 24px)); max-height: calc(100vh - 24px); display: flex; flex-direction: column; padding: 14px 20px; border-radius: 18px; color: #fff8e6; background: rgba(48,33,20,.8); border: 1px solid rgba(240,210,138,.35); box-shadow: 0 10px 40px rgba(0,0,0,.25); }
#menu .settings[hidden] { display: none; }
#menu .settings h2 { margin: 0 0 6px; font-size: 24px; text-align: center; }
#menu .settings .rows { overflow-y: auto; min-height: 0; }
#menu .settings .row { display: grid; grid-template-columns: 168px 1fr 62px; align-items: center; gap: 10px; min-height: 33px; font-size: 15px; }
#menu .settings .row + .row { border-top: 1px solid rgba(240,210,138,.14); }
#menu .settings .row > span:nth-child(2):not(.presets) { display: flex; }
#menu .settings .val { text-align: right; font-weight: 700; color: #ffe08a; font-variant-numeric: tabular-nums; }
#menu .settings input[type=range] { width: 100%; margin: 0; accent-color: #ffc94a; cursor: pointer; }
#menu .settings input[type=checkbox] { appearance: none; position: relative; width: 44px; height: 22px; margin: 0; border-radius: 999px; background: rgba(255,255,255,.2); cursor: pointer; }
#menu .settings input[type=checkbox]::after { content: ''; position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%; background: #fff8e6; transition: left .12s; }
#menu .settings input[type=checkbox]:checked { background: #e8a62f; }
#menu .settings input[type=checkbox]:checked::after { left: 25px; }
#menu .settings .presets { display: flex; gap: 6px; }
#menu .settings button { display: flex; align-items: center; justify-content: center; gap: 8px; width: auto; margin: 0; }
#menu .settings .presets button { flex: 1; padding: 3px; font-size: 14px; color: #fff8e6; background: rgba(255,233,180,.16); }
#menu .settings .presets button.on { color: #3a2a10; background: #ffe08a; }
#menu .settings .foot { display: flex; justify-content: space-between; gap: 10px; margin-top: 10px; }
#menu .settings .foot button { padding: 7px 18px; font-size: 16px; }
#menu .settings .kcap { display: flex; align-items: center; height: 20px; padding: 0 6px 1px; border-radius: 6px; background: linear-gradient(#fffaea, #f3e2b8); border: 1px solid #d9b56a; border-bottom: 3px solid #a9813f; color: #3a2a17; font-size: 11px; font-weight: 700; }
`;

/** `get()` the settings, `set(patch)`, `preset(level)`, `reset()` change and return them; `onBack` closes the panel. */
export function createSettingsPanel({ get, set, preset, reset, onBack }) {
  const el = document.createElement('div');
  el.className = 'settings'; el.hidden = true;
  const toggle = ([k, label, tip]) => `<label class="row" title="${tip || ''}"><span>${label}</span><span><input type="checkbox" data-s="${k}"></span><span class="val" data-v="${k}"></span></label>`;
  el.innerHTML = `<style>${CSS}</style><h2>Settings</h2><div class="rows">
    ${SLIDERS.map(([k, label, , tip]) => `<label class="row" title="${tip || ''}"><span>${label}</span><input type="range" data-s="${k}" min="${RANGES[k].min}" max="${RANGES[k].max}" step="${RANGES[k].step}"><span class="val" data-v="${k}"></span></label>`).join('')}
    <div class="row" title="Sets the five switches below"><span>Graphics preset</span><span class="presets"><button data-p="high">High</button><button data-p="low">Low</button></span><span class="val" data-v="graphics"></span></div>
    ${SWITCHES.map(toggle).join('')}${EXTRA.map(toggle).join('')}
    </div><div class="foot"><button data-a="back">Back</button><button data-a="defaults">Reset to default</button></div>`;
  const q = (sel) => el.querySelector(sel);
  q('[data-a="back"]').append(cap('Esc'));
  const show = () => {
    const s = get(), level = presetOf(s);
    for (const [k, , fmt] of SLIDERS) { q(`[data-s="${k}"]`).value = s[k]; q(`[data-v="${k}"]`).textContent = fmt(s[k]); }
    for (const [k] of [...SWITCHES, ...EXTRA]) { q(`[data-s="${k}"]`).checked = s[k]; q(`[data-v="${k}"]`).textContent = s[k] ? 'On' : 'Off'; }
    q('[data-v="graphics"]').textContent = { high: 'High', low: 'Low', custom: 'Custom' }[level];
    for (const b of el.querySelectorAll('[data-p]')) b.classList.toggle('on', b.dataset.p === level);
  };
  el.addEventListener('input', (e) => {
    const t = e.target, k = t.dataset.s;
    if (k) { set({ [k]: t.type === 'checkbox' ? t.checked : Number(t.value) }); show(); }
  });
  for (const b of el.querySelectorAll('[data-p]')) b.onclick = () => { preset(b.dataset.p); show(); };
  q('[data-a="defaults"]').onclick = () => { reset(); show(); };
  q('[data-a="back"]').onclick = () => onBack();
  return {
    el,
    show() { show(); el.hidden = false; },
    hide() { el.hidden = true; },
    get open() { return !el.hidden; },
  };
}
