// On-screen meters: water, context hints, pass-out fade. (Mug sips and carried sand are on the hotbar.)
import './hud.css';
import { createHintView } from './hintView.js';
import { WATER_MAX, HEALTH_MAX } from '../config.js';

const FAINT_TEXT = { heat: 'You passed out from the heat…', drowned: 'You were dragged under…', crab: 'The crabs got you…', boss: 'The sea monster got you…', seagrab: 'Something pulled you under' };

export function createHud() {
  const root = document.createElement('div');
  root.id = 'hud';
  root.innerHTML = `
    <div class="scopeview"><svg viewBox="-50 -50 100 100" preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id="scVig" cx="0" cy="0" r="39" gradientUnits="userSpaceOnUse" fx="0" fy="0"><stop offset="0.93" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></radialGradient>
        <mask id="scHole"><rect x="-400" y="-400" width="800" height="800" fill="#fff"/><circle r="39" fill="#000"/></mask>
      </defs>
      <rect x="-400" y="-400" width="800" height="800" fill="#000" mask="url(#scHole)"/>
      <circle r="39" fill="url(#scVig)"/>
      <circle r="40.6" fill="none" stroke="#14171a" stroke-width="3.2"/>
      <circle class="knurl" r="42.9" fill="none" stroke="#2c3236" stroke-width="1.6" stroke-dasharray="0.7 0.55"/>
      <circle r="39.2" fill="none" stroke="#5a636a" stroke-width=".35"/>
      <circle r="38.2" fill="none" stroke="#000" stroke-width=".25" opacity=".7"/>
      <g stroke="#000" stroke-linecap="butt" fill="none">
        <path stroke-width=".18" d="M-39 0H39M0 -39V39"/>
        <path stroke-width="1.1" d="M-39 0H-14M14 0H39M0 -39V-14M0 14V39"/>
        <circle r="3.2" stroke-width=".18"/>
      </g>
    </svg></div>
    <div class="under"></div>
    <div class="cross"></div>
    <div class="gcross"></div>
    <div class="hint"></div>
    <div class="toast"></div>
    <div class="ringtoast"></div>
    <div class="planet"><div class="pbar"><i></i></div><div class="ptext"></div></div>
    <div class="planet vortex"><div class="pbar"><i></i></div><div class="ptext"></div></div>
    <div class="planet boss"><div class="pbar"><i></i></div><div class="ptext"></div></div>
    <div class="dnclock"><svg class="sunic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.6" fill="#ffd54a" stroke="#fff" stroke-width="1.4"/><path d="M12 2.2v3M12 18.8v3M2.2 12h3M18.8 12h3M5.1 5.1l2.1 2.1M16.8 16.8l2.1 2.1M18.9 5.1l-2.1 2.1M7.2 16.8l-2.1 2.1" stroke="#ffd54a" stroke-width="1.9" stroke-linecap="round"/></svg><svg class="moonic" viewBox="0 0 24 24"><path d="M19.6 14.6A8.4 8.4 0 0 1 9.4 4.4a8.4 8.4 0 1 0 10.2 10.2z" fill="#dfe8ff" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg><span class="dtext"></span></div>
    <div class="vig vig-swim"></div>
    <div class="vig vig-hurt"></div>
    <div class="vig vig-crab"></div>
    <div class="vig vig-thirst"></div>
    <div class="money"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#f7c948" stroke="#fff" stroke-width="1.5"/><circle cx="12" cy="12" r="6.6" fill="none" stroke="#c98f1a" stroke-width="1.4"/><path d="M12 8v8M9.8 10.2c0-1 1-1.6 2.2-1.6s2.2.6 2.2 1.5c0 1.9-4.4 1.2-4.4 3.2 0 .9 1 1.5 2.2 1.5s2.2-.6 2.2-1.5" fill="none" stroke="#c98f1a" stroke-width="1.3" stroke-linecap="round"/></svg><span class="n">0</span><span class="plus"></span></div>
    <div class="stack">
    <div class="panel hp">
      <div class="row"><svg class="heart" viewBox="0 0 20 18"><path d="M10 16.6C4.2 12.2 1.6 9 1.6 5.9A4.2 4.2 0 0 1 10 4.1a4.2 4.2 0 0 1 8.4 1.8c0 3.1-2.6 6.3-8.4 10.7z" fill="#ff5a5a" stroke="#fff" stroke-width="1.3" stroke-linejoin="round"/><path d="M4.6 6.4a2.4 2.4 0 0 1 2.2-2" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".8"/></svg><div class="bar"><i></i></div></div>
    </div>
    <div class="panel">
      <div class="row"><svg class="drop" viewBox="0 0 16 20"><path d="M8 1.5C6 5 2.5 8.6 2.5 12.5a5.5 5.5 0 0 0 11 0C13.5 8.6 10 5 8 1.5z" fill="#5cccff" stroke="#fff" stroke-width="1.3" stroke-linejoin="round"/><path d="M5.6 12.6a2.5 2.5 0 0 0 1.9 2.6" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".8"/></svg><div class="bar"><i></i></div></div>
    </div>
    </div>`;
  const faint = document.createElement('div');
  faint.id = 'faint';
  faint.innerHTML = '<div class="msg"></div><div class="loss"></div>';
  const faintMsg = faint.querySelector('.msg'), faintLoss = faint.querySelector('.loss');
  faintMsg.textContent = FAINT_TEXT.heat;
  document.body.append(root, faint);
  const $ = (s) => root.querySelector(s);
  const bar = $('.panel:not(.hp) .bar'), fill = $('.panel:not(.hp) .bar > i');
  const hpPanel = $('.panel.hp'), hpFill = $('.panel.hp .bar > i');
  const vigCrab = $('.vig-crab'), vigHurt = $('.vig-hurt'), vigThirst = $('.vig-thirst'), vigSwim = $('.vig-swim');
  const gcross = $('.gcross'), scopeEl = $('.scopeview'), underEl = $('.under');
  let underShown = 0;
  let scopeOn = false;
  const hint = createHintView($('.hint')), toastEl = $('.toast'), ringToastEl = $('.ringtoast');
  const planetEl = $('.planet:not(.vortex)'), planetFill = $('.planet:not(.vortex) .pbar > i'), planetText = $('.planet:not(.vortex) .ptext');
  const vortexEl = $('.planet.vortex'), vortexFill = $('.planet.vortex .pbar > i'), vortexText = $('.planet.vortex .ptext');
  let vortexShown = '';
  const bossEl = $('.planet.boss'), bossFill = $('.planet.boss .pbar > i'), bossText = $('.planet.boss .ptext');
  let bossShown = '';
  const clockEl = $('.dnclock'), clockText = $('.dnclock .dtext');
  let planetShown = '', clockShown = '';
  const fmt = (n) => String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  const moneyEl = $('.money'), moneyN = $('.money .n'), moneyPlus = $('.money .plus');
  let moneyShown = 0, popT = 0, fainted = false;
  // A finished CSS animation restarts when its element goes display:none -> shown (pause/continue hides the whole HUD).
  // So drop the trigger classes the moment each animation ends and nothing is replayed on resume.
  toastEl.addEventListener('animationend', () => toastEl.classList.remove('go'));
  ringToastEl.addEventListener('animationend', () => ringToastEl.classList.remove('go'));
  vigCrab.addEventListener('animationend', () => vigCrab.classList.remove('go'));
  moneyPlus.addEventListener('animationend', () => moneyPlus.classList.remove('go'));
  moneyEl.addEventListener('animationend', (e) => { if (e.target === moneyEl) moneyEl.classList.remove('pop'); });
  return {
    root,
    update({ surv, hintText, swimming = false, money = 0, showMoney = false, hold = null }) {
      const f = surv.water / WATER_MAX;
      fill.style.width = `${(f * 100).toFixed(1)}%`;
      bar.classList.toggle('low', f < 0.25);
      const hf = Math.max(0, Math.min(1, (surv.health ?? HEALTH_MAX) / HEALTH_MAX));
      hpPanel.classList.toggle('show', hf < 0.999);
      hpFill.style.width = `${(hf * 100).toFixed(1)}%`;
      hpPanel.querySelector('.bar').classList.toggle('low', hf < 0.3);
      vigHurt.style.opacity = hf < 0.999 ? (Math.min(0.85, (1 - hf) * 0.9)).toFixed(3) : '0';
      // thirst: a thin soft red rim that grows from 25% water to 0, pulsing below 10%; the hurt vignette is a separate layer on top, so both just add up
      const thirst = fainted || f >= 0.25 ? 0 : Math.min(1, (0.25 - Math.max(0, f)) / 0.25) * 0.6 + 0.4; // visible right at 25%, full at 0
      vigThirst.style.opacity = thirst.toFixed(3);
      vigThirst.classList.toggle('crit', !fainted && f < 0.1);
      bar.classList.toggle('crit', f < 0.1);
      vigSwim.classList.toggle('on', swimming);
      const m = Math.floor(money);
      moneyEl.classList.toggle('show', showMoney || m > 0);
      if (m !== moneyShown) {
        if (m > moneyShown) { // a little "+n" floats up and the counter bounces
          moneyPlus.textContent = `+${m - moneyShown}`; moneyPlus.classList.remove('go'); moneyEl.classList.remove('pop'); void moneyEl.offsetWidth;
          moneyPlus.classList.add('go'); moneyEl.classList.add('pop');
        }
        moneyShown = m; moneyN.textContent = String(m);
      }
      hint.update(hintText, hold);
    },
    setFaint(on, cause = 'heat', coinsLost = 0) { fainted = on; if (on) vigThirst.style.opacity = '0'; if (on) { faintMsg.textContent = FAINT_TEXT[cause] || FAINT_TEXT.heat; faintLoss.textContent = coinsLost > 0 ? `\u2212${coinsLost} coins` : ''; } faint.classList.toggle('drowned', cause === 'drowned' || cause === 'seagrab'); faint.classList.toggle('on', on); },
    /** The dark water closing over you while the sea thing pulls you down: 0 clear .. 1. */
    setUnder(a) { if (a !== underShown) { underShown = a; underEl.style.opacity = a.toFixed(3); } },
    /** A crab's bubble hit you: a short red flash round the screen edge. */
    crabHit() { vigCrab.classList.remove('go'); void vigCrab.offsetWidth; vigCrab.classList.add('go'); },
    /** Third person in the truck: the hint moves down off the truck and the centre dot goes. */
    setVehicle(on) { root.classList.toggle('vehicle', !!on); },
    /** The sand gun's crosshair circle (its size is the spread, in pixels); `radius` null hides it (gun not out, or the scope is up). */
    setGunCross(radius) {
      if (radius == null) { gcross.style.display = 'none'; return; }
      const d = Math.round(radius * 2);
      if (gcross.dataset.d !== String(d)) { gcross.dataset.d = String(d); gcross.style.width = gcross.style.height = `${d}px`; gcross.style.margin = `${-d / 2}px`; }
      gcross.style.display = 'block';
    },
    /** The scope's picture (a rifle scope seen from behind) fades in or out. */
    setScope(on) { if (scopeOn !== !!on) { scopeOn = !!on; scopeEl.classList.toggle('on', scopeOn); } },
    /** A short floating line above the hint, e.g. "+ Shell" (it fades by itself). */
    toast(text) { toastEl.textContent = text; toastEl.classList.remove('go'); void toastEl.offsetWidth; toastEl.classList.add('go'); },
    /** The planet meter (top centre): { area, name, goal } from planetProgress, or null to hide it (menus open). name null = every ring open. */
    setPlanet(p) {
      planetEl.classList.toggle('show', !!p);
      if (!p) return;
      const text = p.name ? `${p.name} \u00b7 ${fmt(p.area)} / ${fmt(p.goal)} m\u00b2` : `All rings open \u00b7 ${fmt(p.area)} m\u00b2`;
      if (text !== planetShown) { planetShown = text; planetText.textContent = text; planetFill.style.width = `${(p.name ? Math.min(1, p.area / p.goal) * 100 : 100).toFixed(1)}%`; }
    },
    /** The vortex bar near the lair (same place and look as the planet meter, which main.js hides meanwhile): { fill, goal, hole } or null to hide it.
     *  `hole`: the beaten monster's hole instead (step 7 task 4): "Monster's hole 2400 / 6000" with a sand-coloured fill. */
    setVortex(v) {
      vortexEl.classList.toggle('show', !!v);
      if (!v) return;
      vortexEl.classList.toggle('drain', v.drain !== undefined);
      const text = v.drain !== undefined ? `Drain the lair \u00b7 ${Math.floor(v.drain * 100)} %` : `Vortex \u00b7 ${fmt(v.fill)} / ${fmt(v.goal)}`;
      if (text !== vortexShown) { vortexShown = text; vortexText.textContent = text; vortexFill.style.width = `${(Math.min(1, v.drain !== undefined ? v.drain : v.fill / v.goal) * 100).toFixed(1)}%`; }
    },
    /** The sea monster's health bar (step 7 task 3; the vortex bar's place): { hp, max, phase (1..3), diving } or null to hide it. */
    setBoss(v) {
      bossEl.classList.toggle('show', !!v);
      if (!v) return;
      const text = `Sea monster \u2014 phase ${v.phase}${v.diving ? ' \u00b7 diving' : ''}`, w = `${(Math.max(0, Math.min(1, v.hp / v.max)) * 100).toFixed(1)}%`;
      if (text !== bossShown) { bossShown = text; bossText.textContent = text; }
      if (bossFill.style.width !== w) bossFill.style.width = w;
    },
    /** The day / night clock (next to the planet meter): { text: 'Night in 3:20', night } or null to hide it (menus open). */
    setClock(c) {
      clockEl.classList.toggle('show', !!c);
      if (!c) return;
      clockEl.classList.toggle('night', !!c.night);
      if (c.text !== clockShown) { clockShown = c.text; clockText.textContent = c.text; }
    },
    /** A short centred line for about 3 s, e.g. "Deep water is open!". */
    ringToast(text) { ringToastEl.textContent = text; ringToastEl.classList.remove('go'); void ringToastEl.offsetWidth; ringToastEl.classList.add('go'); },
    setVisible(on) {
      root.style.display = on ? '' : 'none';
      if (!on) { toastEl.classList.remove('go'); ringToastEl.classList.remove('go'); moneyPlus.classList.remove('go'); moneyEl.classList.remove('pop'); } // anything still animating is dropped, not replayed on resume
    },
  };
}
