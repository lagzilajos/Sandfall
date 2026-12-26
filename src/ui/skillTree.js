// The upgrade screens (skill tree): the workbench outside the hut, the wall bench and the closet inside it. One column per upgrade branch the
// station sells, bottom to top. Owned levels are filled, the next one can be bought with the sand in the one shared bank (what you put in at the
// workbench), later ones are shown greyed out; steps that aren't built yet say "soon" and can't be bought.
import { BRANCHES, STATIONS, nextCost, stationLevels, levelCurrency, branchLocked } from '../game/upgrades.js';
import { COIN } from './shop.js';

const ICONS = {
  // cracked hourglass
  crack: `<svg viewBox="0 0 32 32"><path d="M8 4h16M8 28h16" stroke="#6b4524" stroke-width="2.4" stroke-linecap="round"/><path d="M10 5c0 6 5 8 5 11s-5 5-5 11h12c0-6-5-8-5-11s5-5 5-11z" fill="#dff3f7" stroke="#5c7d86" stroke-width="1.4"/><path d="M12 26c1-3 3-4 4-6 1 2 3 3 4 6z" fill="#f1c96f"/><path d="M19 7l-2 3 2 1-2 3" fill="none" stroke="#2c4a52" stroke-width="1.2"/></svg>`,
  // sack of sand
  carry: `<svg viewBox="0 0 32 32"><path d="M12 9c-4 4-7 9-7 13 0 4 3 6 11 6s11-2 11-6c0-4-3-9-7-13z" fill="#c9a36a" stroke="#5c4123" stroke-width="1.4" stroke-linejoin="round"/><path d="M11 6l3 3h4l3-3" fill="none" stroke="#5c4123" stroke-width="1.6"/><path d="M12 9h8" stroke="#5c4123" stroke-width="2"/></svg>`,
  // shovel: the sand-tool ladder
  tool: `<svg viewBox="0 0 32 32"><path d="M5 28L18 15" stroke="#a8743f" stroke-width="2.8" stroke-linecap="round"/><path d="M3 27l3 3M3.5 30.5l3-3" stroke="#6b4524" stroke-width="2" stroke-linecap="round"/><path d="M16 13l6-6c2-2 6-2 7 1s-1 5-3 7l-6 6z" fill="#c4ccd1" stroke="#5f6a70" stroke-width="1.3" stroke-linejoin="round"/><circle cx="24" cy="9" r="2.4" fill="#e9cf8f"/></svg>`,
  // rubber boot
  boots: `<svg viewBox="0 0 32 32"><path d="M10 4h9v15l7 3c2 1 2 3 2 5v1H8V24c0-2 2-4 2-6z" fill="#e0b13a" stroke="#5a4313" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 25h20" stroke="#5a4313" stroke-width="1.4"/><path d="M10 8h9" stroke="#5a4313" stroke-width="1.2"/></svg>`,
  // a stack of sandbags
  wall: `<svg viewBox="0 0 32 32"><g stroke="#5c4123" stroke-width="1.3" stroke-linejoin="round"><path d="M3 24c0-3 2-4.500 6-4.500h5c4 0 6 1.500 6 4.500v2c0 1.600-2 2.500-6 2.500H9c-4 0-6-.9-6-2.500z" fill="#c9a36a"/><path d="M15 24c0-3 2-4.500 6-4.500h2c4 0 6 1.500 6 4.500v2c0 1.600-2 2.500-6 2.500h-2c-4 0-6-.9-6-2.500z" fill="#b8925a"/><path d="M7 15.500c0-3 2-4.500 6-4.500h4c4 0 6 1.500 6 4.500v2c0 1.600-2 2.500-6 2.500h-4c-4 0-6-.9-6-2.500z" fill="#d6b27a"/><path d="M11 7c0-2.500 2-3.500 5-3.500s5 1 5 3.500v1.500c0 1.400-2 2.200-5 2.200s-5-.8-5-2.200z" fill="#c9a36a"/></g></svg>`,
  mug: `<svg viewBox="0 0 32 32"><path d="M7 8h15l-1.4 19a2 2 0 0 1-2 1.8H10.4a2 2 0 0 1-2-1.8z" fill="#c26b43" stroke="#5a2c16" stroke-width="1.4" stroke-linejoin="round"/><path d="M21.6 12h2.4a3.2 3.2 0 0 1 0 6.4h-2.8" fill="none" stroke="#5a2c16" stroke-width="1.6"/><ellipse cx="14.5" cy="8" rx="7.5" ry="1.8" fill="#6cc6ea" stroke="#5a2c16" stroke-width="1.2"/></svg>`,
  // a wetsuit: a torso with short arms and legs
  suit: `<svg viewBox="0 0 32 32"><path d="M11 4h10l6 5-3 5-3-2v16h-4l-1-8-1 8H9V12l-3 2-3-5z" fill="#35557a" stroke="#1b2d44" stroke-width="1.4" stroke-linejoin="round"/><path d="M13 4c1 3 5 3 6 0" fill="none" stroke="#1b2d44" stroke-width="1.3"/><path d="M16 8v8" stroke="#9fd3e6" stroke-width="1.3"/></svg>`,
  // a brass key: ring bow, shaft, teeth
  key: `<svg viewBox="0 0 32 32"><g stroke="#6b4a12" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"><circle cx="10" cy="10" r="6.200" fill="#e0b13a"/><circle cx="10" cy="10" r="2.400" fill="#a8774a"/><path d="M14.500 14.500L27 27" fill="none" stroke-width="4.600" stroke="#6b4a12"/><path d="M14.500 14.500L27 27" fill="none" stroke-width="2.600" stroke="#e0b13a"/><path d="M21 21l3-3M25 25l3-3" fill="none" stroke-width="2.600"/></g></svg>`,
  // a one-wheeled barrow with a heap of sand
  barrow: `<svg viewBox="0 0 32 32"><path d="M4 11l5 11h13l4-11z" fill="#3f8f6a" stroke="#1f4f3a" stroke-width="1.4" stroke-linejoin="round"/><path d="M5 11c4-4 16-4 21 0z" fill="#e9cf8f" stroke="#8a6a35" stroke-width="1.2" stroke-linejoin="round"/><path d="M22 20l8 3M22 22l6 4" stroke="#a8743f" stroke-width="2.4" stroke-linecap="round"/><circle cx="8" cy="25" r="4.200" fill="#2c3033" stroke="#15181a" stroke-width="1.2"/><circle cx="8" cy="25" r="1.400" fill="#9aa5ac"/><path d="M8 25l5-3" stroke="#15181a" stroke-width="1.6"/></svg>`,
  mbed: `<svg viewBox="0 0 32 32"><path d="M4 12h24l-3 14H7z" fill="#8a8f94" stroke="#3d4145" stroke-width="1.4" stroke-linejoin="round"/><path d="M6 12c4-5 16-5 20 0z" fill="#e9cf8f" stroke="#8a6a35" stroke-width="1.2" stroke-linejoin="round"/></svg>`,
  mgrab: `<svg viewBox="0 0 32 32"><path d="M16 3v10" stroke="#5f6a70" stroke-width="2.4" stroke-linecap="round"/><path d="M16 13c-6 0-9 5-10 11M16 13c6 0 9 5 10 11" fill="none" stroke="#5f6a70" stroke-width="3" stroke-linecap="round"/><path d="M8 26h5M19 26h5" stroke="#3d4145" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  mtank: `<svg viewBox="0 0 32 32"><path d="M8 8h13v20H8z" fill="#c8402f" stroke="#5a1a12" stroke-width="1.4" stroke-linejoin="round"/><path d="M21 12h4l2 3v5" fill="none" stroke="#5a1a12" stroke-width="1.6"/><path d="M11 5h6v3h-6z" fill="#3d4145"/><path d="M13 16c2 2 4 4 0 8-4-4-2-6 0-8z" fill="#ffe08a" stroke="#5a1a12" stroke-width="1"/></svg>`,
  // the water tank: a flat blue-grey box with a filler cap, a level gauge and a drop of water
  mwater: `<svg viewBox="0 0 32 32"><rect x="3" y="15" width="26" height="11" rx="2" fill="#7f95a6" stroke="#35495a" stroke-width="1.4"/><rect x="6" y="18" width="3" height="5" rx="1" fill="#cfeffc" stroke="#35495a" stroke-width="1"/><rect x="21" y="12" width="5" height="3" fill="#3d4145"/><path d="M12 3c3 4 5 6 5 8.500a5 5 0 0 1-10 0C7 9 9 7 12 3z" fill="#4aa8ff" stroke="#1d4f7a" stroke-width="1.2" stroke-linejoin="round"/></svg>`,
  // the crane bench: a crane arm reaching out with a measuring tick, a stopwatch, an engine block with a piston, a suction hose
  mreach: `<svg viewBox="0 0 32 32"><path d="M6 27V14l16-9" fill="none" stroke="#5f6a70" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M22 5v10" stroke="#3d4145" stroke-width="1.6"/><path d="M19 15h6l-1.500 5h-3z" fill="#f0a028" stroke="#5a4313" stroke-width="1.2" stroke-linejoin="round"/><path d="M4 27h10" stroke="#3d4145" stroke-width="3" stroke-linecap="round"/><path d="M9 29h18M25 27v4M17 27v4" stroke="#8a6a35" stroke-width="1.2"/></svg>`,
  mspeed: `<svg viewBox="0 0 32 32"><circle cx="16" cy="18" r="10" fill="#eef1f3" stroke="#3d4145" stroke-width="1.6"/><path d="M13 4h6M16 4v4" stroke="#3d4145" stroke-width="2" stroke-linecap="round"/><path d="M16 18V11M16 18l5 3" stroke="#c8402f" stroke-width="2" stroke-linecap="round"/><circle cx="16" cy="18" r="1.400" fill="#3d4145"/></svg>`,
  mengine: `<svg viewBox="0 0 32 32"><path d="M6 12h18v14H6z" fill="#8a8f94" stroke="#3d4145" stroke-width="1.4" stroke-linejoin="round"/><path d="M9 12V8h4v4M16 12V8h4v4" fill="#c8402f" stroke="#5a1a12" stroke-width="1.2" stroke-linejoin="round"/><path d="M24 17h4M24 21h4" stroke="#3d4145" stroke-width="2.200" stroke-linecap="round"/><path d="M4 26h22" stroke="#3d4145" stroke-width="2" stroke-linecap="round"/><circle cx="15" cy="19" r="3" fill="#f0a028" stroke="#5a4313" stroke-width="1.200"/></svg>`,
  msuck: `<svg viewBox="0 0 32 32"><path d="M5 6c8 0 9 6 9 10s1 8 9 8" fill="none" stroke="#5f6a70" stroke-width="4" stroke-linecap="round"/><path d="M22 20l7 4-7 4z" fill="#3d4145"/><path d="M3 5h4M3 9h4" stroke="#f1d79a" stroke-width="2" stroke-linecap="round"/><circle cx="26" cy="9" r="1.400" fill="#f1d79a"/><circle cx="21" cy="6" r="1.200" fill="#f1d79a"/><circle cx="28" cy="14" r="1.200" fill="#f1d79a"/></svg>`,
  // water suction: a hose coil with a nozzle dipping into waves, blue drops drawn in
  mwsuck: `<svg viewBox="0 0 32 32"><circle cx="10" cy="11" r="6" fill="none" stroke="#3d4145" stroke-width="3"/><circle cx="10" cy="11" r="2" fill="#8a8f94"/><path d="M16 11h6c3 0 4 3 4 6v5" fill="none" stroke="#3d4145" stroke-width="3" stroke-linecap="round"/><path d="M23 22h6l-1.500 4h-3z" fill="#8a8f94" stroke="#3d4145" stroke-width="1.200" stroke-linejoin="round"/><path d="M3 29c3-2 5 2 8 0s5 2 8 0 5 2 9 0" fill="none" stroke="#4aa8ff" stroke-width="1.800" stroke-linecap="round"/><path d="M26 7c1.500 2 2.500 3 2.500 4.500a2.500 2.500 0 0 1-5 0C23.500 10 24.500 9 26 7z" fill="#4aa8ff"/></svg>`,
  // the radar: a round green screen with rings, a sweep line and a few coloured dots on a dark case with an aerial
  mradar: `<svg viewBox="0 0 32 32"><rect x="5" y="5" width="22" height="25" rx="3" fill="#3b4a52" stroke="#1d2428" stroke-width="1.300"/><path d="M21 5l3-4" stroke="#1d2428" stroke-width="1.800" stroke-linecap="round"/><circle cx="16" cy="15" r="9.500" fill="#0f3a2a" stroke="#e08a2e" stroke-width="1.500"/><circle cx="16" cy="15" r="6" fill="none" stroke="#50eb96" stroke-opacity=".55" stroke-width=".9"/><circle cx="16" cy="15" r="3" fill="none" stroke="#50eb96" stroke-opacity=".55" stroke-width=".9"/><path d="M16 15L22 9" stroke="#6effaa" stroke-width="1.400" stroke-linecap="round"/><circle cx="12" cy="11.500" r="1.300" fill="#ffd24a"/><circle cx="19.500" cy="19" r="1.100" fill="#4aa8ff"/><circle cx="12.500" cy="19.500" r=".9" fill="#6ee07a"/><circle cx="9" cy="27" r="1.200" fill="#d9473a"/><circle cx="13" cy="27" r="1.200" fill="#f1c24a"/></svg>`,
  mtrack: `<svg viewBox="0 0 32 32"><rect x="3" y="14" width="26" height="12" rx="6" fill="#2c3033" stroke="#15181a" stroke-width="1.3"/><circle cx="9" cy="20" r="3" fill="#9aa1a8"/><circle cx="16" cy="20" r="2.4" fill="#9aa1a8"/><circle cx="23" cy="20" r="3" fill="#9aa1a8"/><path d="M6 14v-4h20v4" fill="#f0a028" stroke="#5a4313" stroke-width="1.2" stroke-linejoin="round"/></svg>`,
};
const GRAIN = `<svg class="grain" viewBox="0 0 16 16"><path d="M2 13c2-6 4-9 6-9s4 3 6 9z" fill="#f1d79a" stroke="#8a6a35" stroke-width="1.2" stroke-linejoin="round"/></svg>`;

export function createSkillTree({ onBuy, onClose, keyOffer = () => false, onFinish = () => {}, finishOffer = () => null }) {
  const el = document.createElement('div');
  el.id = 'skilltree';
  el.innerHTML = `<style>
    #skilltree { position: fixed; inset: 0; display: none; place-items: center; z-index: 9; background: rgba(25,35,30,.45);
      font-family: "Trebuchet MS", system-ui, sans-serif; color: #fff; }
    #skilltree .board { background: linear-gradient(180deg, #a8774a, #8a5d34); border: 4px solid #5e3c1e; border-radius: 16px;
      padding: 18px 22px 16px; box-shadow: 0 14px 50px rgba(0,0,0,.35); max-width: min(1060px, 97vw); max-height: 94vh; overflow: auto; }
    #skilltree header { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 12px; }
    #skilltree h2 { margin: 0; font-size: 26px; text-shadow: 0 2px 3px rgba(0,0,0,.35); }
    #skilltree .bank { display: flex; align-items: center; gap: 6px; font-size: 20px; font-weight: 700; background: rgba(0,0,0,.22);
      padding: 6px 12px; border-radius: 10px; }
    #skilltree .grain { width: 18px; height: 18px; }
    #skilltree .coin { width: 18px; height: 18px; }
    #skilltree .bank.coins { display: none; }
    #skilltree.wallbench .bank.coins, #skilltree.hangar .bank.coins, #skilltree.cranebench .bank.coins { display: flex; }
    #skilltree .heads { display: flex; gap: 8px; }
    #skilltree .cost .coin { width: 13px; height: 13px; }
    #skilltree .msg { min-height: 16px; margin: -6px 0 6px; color: #fff3c4; font-size: 15px; }
    #skilltree .cols { display: grid; grid-template-columns: repeat(var(--n, 5), minmax(122px, 1fr)); gap: 12px; }
    #skilltree .col { background: rgba(0,0,0,.18); border-radius: 12px; padding: 10px 8px; display: flex; flex-direction: column; align-items: center; }
    #skilltree .col h3 { margin: 4px 0 2px; font-size: 16px; }
    #skilltree .col .now { font-size: 12px; opacity: .85; margin-bottom: 8px; text-align: center; }
    #skilltree .col > svg { width: 40px; height: 40px; }
    #skilltree .nodes { display: flex; flex-direction: column-reverse; gap: 6px; width: 100%; }
    #skilltree .node { position: relative; border-radius: 9px; padding: 6px 8px; font-size: 13px; background: rgba(255,255,255,.08);
      border: 2px solid transparent; text-align: left; color: #fff; font-family: inherit; }
    #skilltree .node b { display: block; font-size: 13px; }
    #skilltree .node span { font-size: 12px; opacity: .85; }
    #skilltree .node.owned { background: #e8c27a; color: #3a2a10; }
    #skilltree .node.owned span { opacity: .75; }
    #skilltree .node.later { opacity: .45; }
    #skilltree .node.soon { opacity: .5; border-style: dashed; border-color: rgba(255,255,255,.35); }
    #skilltree .node.soon i { font-style: normal; font-weight: 700; font-size: 12px; color: #ffe08a; }
    #skilltree button.node { cursor: pointer; border-color: #ffe08a; background: rgba(255,224,138,.18); }
    #skilltree button.node:hover { background: rgba(255,224,138,.32); }
    #skilltree button.node.poor { border-color: rgba(255,255,255,.3); background: rgba(255,255,255,.08); cursor: not-allowed; }
    #skilltree .cost { display: flex; align-items: center; gap: 3px; margin-top: 3px; font-weight: 700; font-size: 13px; }
    #skilltree .cost .grain { width: 13px; height: 13px; }
    #skilltree .cost.missing { color: #ffb38a; }
    #skilltree .keyrow { display: grid; grid-template-columns: 36px 1fr auto auto; align-items: center; column-gap: 10px; margin-top: 8px; max-width: 420px;
      background: rgba(0,0,0,.18); border-radius: 9px; padding: 5px 10px; font-size: 13px; }
    #skilltree .keyrow svg { width: 32px; height: 32px; }
    #skilltree .keyrow small { display: block; font-size: 12px; opacity: .85; }
    #skilltree .keyrow .cost { margin: 0; }
    #skilltree .finishrow { grid-template-columns: 1fr auto auto; align-items: center; column-gap: 12px; margin: 0 0 8px; background: rgba(255,224,138,.16); border: 2px solid rgba(255,224,138,.45); border-radius: 10px; padding: 6px 12px; font-size: 14px; }
    #skilltree .finishrow small { display: block; font-size: 12px; opacity: .85; }
    #skilltree button.buy { font-family: inherit; font-weight: 700; font-size: 13px; color: #3a2a10; background: #ffe08a; border: none; border-radius: 8px; padding: 6px 12px; cursor: pointer; }
    #skilltree button.buy:hover { background: #ffd052; }
    #skilltree button.buy:disabled { background: rgba(255,255,255,.18); color: #ffd9c2; cursor: not-allowed; }
    #skilltree footer { display: flex; justify-content: space-between; align-items: center; margin-top: 8px; font-size: 13px; opacity: .9; gap: 12px; }
    #skilltree .close { font-family: inherit; font-weight: 700; font-size: 15px; color: #3a2a10; background: #ffe08a; border: none;
      border-radius: 9px; padding: 8px 16px; cursor: pointer; }
    #skilltree.shake .bank { animation: st-shake .3s; }
    /* (designer change 2026-12-24) the menus fit a 720 p screen: the footer with "Back to work" stays at the board's bottom while the rest scrolls,
       and on a low screen the rows close up */
    #skilltree footer { position: sticky; bottom: -16px; z-index: 1; margin: 8px -22px -16px; padding: 8px 22px 12px; background: #8c5f36; }
    @media (max-height: 760px) {
      #skilltree .board { padding-top: 10px; max-height: calc(100vh - 16px); }
      #skilltree header { margin-bottom: 4px; }
      #skilltree h2 { font-size: 22px; }
      #skilltree .msg { margin: -4px 0 2px; }
      #skilltree .col { padding: 6px 7px; }
      #skilltree .col h3 { margin: 2px 0 1px; font-size: 15px; }
      #skilltree .col > svg { width: 30px; height: 30px; }
      #skilltree .col .now { margin-bottom: 5px; }
      #skilltree .nodes { gap: 4px; }
      #skilltree .node { padding: 3px 7px; line-height: 1.15; }
      #skilltree .cost { margin-top: 1px; }
      #skilltree .keyrow { margin-top: 5px; padding: 2px 10px; }
      #skilltree .finishrow { margin-bottom: 4px; padding: 1px 10px; font-size: 13px; }
      #skilltree .finishrow small { display: inline; margin-left: 8px; font-size: 11px; }
      #skilltree .finishrow .cost { margin: 0; }
      #skilltree .finishrow button.buy { padding: 3px 12px; }
      #skilltree .finishrow ~ .keyrow { margin-top: 3px; padding: 0 10px; }
      #skilltree footer { margin-top: 4px; padding-top: 5px; padding-bottom: 8px; }
    }
    @keyframes st-shake { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
  </style>
  <div class="board">
    <header><h2>Workbench</h2><div class="heads"><div class="bank coins">${COIN}<span class="cn">0</span>&nbsp;coins</div><div class="bank sand">${GRAIN}<span class="n">0</span>&nbsp;sand</div></div></header>
    <div class="msg"></div>
    <div class="finishrow" style="display:none"><div><b></b><small></small></div><div class="cost"></div><button class="buy"></button></div>
    <div class="cols"></div>
    <div class="keyrow" style="display:none"></div>
    <footer><span class="hint">Bring sand here to pay for upgrades: press F at the bench to put in the sand you're holding.</span>
      <button class="close">Back to work (E)</button></footer>
  </div>`;
  document.body.append(el);
  const cols = el.querySelector('.cols'), bankN = el.querySelector('.bank .n'), coinN = el.querySelector('.bank .cn'), msg = el.querySelector('.msg'), keyRow = el.querySelector('.keyrow');
  const finishRow = el.querySelector('.finishrow'), finishBuy = finishRow.querySelector('button'), finishCost = finishRow.querySelector('.cost');
  finishBuy.onclick = () => onFinish();
  el.querySelector('.close').onclick = () => onClose();
  let up = null, wallet = null, msgTimer = 0, station = 'bench';
  const title = el.querySelector('h2'), hint = el.querySelector('.hint');

  /** The "Finish <ring>" row at the top of the workbench (designer 2026-12-26); finishOffer() is null when there is nothing to finish. */
  function renderFinish() {
    const f = station === 'bench' ? finishOffer() : null;
    finishRow.style.display = f ? 'grid' : 'none';
    if (!f) return;
    const short = Math.max(0, Math.ceil(f.cost - f.have - 1e-6)), poor = f.room && short > 0;
    const set = (node, html) => { if (node.innerHTML !== html) node.innerHTML = html; }; // (only on a change: a click under the cursor would be lost)
    set(finishRow.querySelector('b'), `Finish ${f.name}`);
    set(finishRow.querySelector('small'), f.room ? `${Math.ceil(f.left)} m² left · paid from truck bed, pile, then bench` : 'No room to build — clear a path');
    set(finishCost, f.room ? `${GRAIN}${Math.ceil(f.cost)}` : '');
    finishCost.classList.toggle('missing', poor);
    finishBuy.disabled = !f.room || poor;
    set(finishBuy, !f.room ? 'No room' : poor ? `Need ${short} more sand` : 'Finish');
  }

  function render() {
    renderFinish();
    bankN.textContent = String(Math.floor(up.bank + 1e-6));
    coinN.textContent = String(Math.floor((wallet?.money || 0) + 1e-6));
    el.classList.toggle('wallbench', station === 'wallbench');
    el.classList.toggle('hangar', station === 'hangar');
    el.classList.toggle('cranebench', station === 'cranebench');
    const branches = STATIONS[station].columns.map((id) => BRANCHES.find((b) => b.id === id));
    cols.style.setProperty('--n', String(branches.length));
    cols.innerHTML = branches.map((b) => {
      const lvl = up.levels[b.id], cost = nextCost(up, b.id), locked = branchLocked(up, b.id), idx = stationLevels(b.id, station);
      const nodes = idx.map((i) => {
        const l = b.levels[i], body = `<b>${l.name}</b><span>${b.show(l)}</span>`;
        if (i <= lvl) return `<div class="node owned">${body}</div>`;
        const icon = (n) => (levelCurrency(b.id, n) === 'coins' ? COIN : GRAIN), have = (n) => (levelCurrency(b.id, n) === 'coins' ? wallet?.money || 0 : up.bank);
        const price = `<div class="cost">${icon(i)}${b.costs[i - 1]}</div>`;
        if (l.soon) return `<div class="node soon"><b>${l.name}</b>${price}<i>Soon</i></div>`;
        if (i === lvl + 1 && locked) return `<div class="node soon locked"><b>${l.name}</b>${price}<i>Locked</i></div>`; // not sold yet (the wheelbarrow before the Big sack)
        if (i === lvl + 1) {
          const poor = have(i) + 1e-9 < cost;
          return `<button class="node ${poor ? 'poor' : ''}" data-b="${b.id}">${body}<div class="cost${poor ? ' missing' : ''}">${icon(i)}${cost}</div></button>`;
        }
        return `<div class="node later">${body}${price}</div>`;
      }).join('');
      const owned = idx.filter((i) => i <= lvl).length;
      const now = locked ? 'Locked' : cost === null ? '&#10003; Fully upgraded' : owned === idx.length ? '&#10003; All bought here' : b.levels[lvl + 1].soon ? 'Coming soon' : `Level ${owned + 1} of ${idx.length}`;
      return `<div class="col">${b.id === 'machine' ? ICONS.key : ICONS[b.id]}<h3>${b.title}</h3><div class="now">${now}</div><div class="nodes">${nodes}</div></div>`;
    }).join('');
    const truck = station === 'hangar' && truckKeyOffer();
    const offer = (station === 'bench' && keyOffer()) || truck;
    keyRow.style.display = offer ? 'grid' : 'none';
    if (truck) { // the Truck key: a key row under the hangar's columns (coins; owned = the row goes away)
      const kc = nextCost(up, 'machine'), poor = (wallet?.money || 0) + 1e-9 < kc;
      keyRow.className = `keyrow ${poor ? 'poor' : ''}`;
      keyRow.innerHTML = `${ICONS.key}<div><b>Truck key</b><small>unlocks the truck</small></div><div class="cost${poor ? ' missing' : ''}">${COIN}${kc}</div><button class="buy" ${poor ? 'disabled' : ''}>${poor ? `need ${kc}` : 'Buy'}</button>`;
      keyRow.querySelector('button').onclick = () => onBuy('machine');
    } else if (offer) {
      const kc = nextCost(up, 'key'), poor = up.bank + 1e-9 < kc;
      keyRow.className = `keyrow ${poor ? 'poor' : ''}`;
      keyRow.innerHTML = `${ICONS.key}<div><b>Hut key</b><small>opens the shop hut</small></div><div class="cost${poor ? ' missing' : ''}">${GRAIN}${kc}</div><button class="buy" ${poor ? 'disabled' : ''}>${poor ? `need ${kc}` : 'Buy'}</button>`;
      keyRow.querySelector('button').onclick = () => onBuy('key');
    }
    cols.querySelectorAll('button.node').forEach((btn) => { btn.onclick = () => onBuy(btn.dataset.b); });
    lastShape = shape();
  }
  const truckKeyOffer = () => (up?.levels?.machine || 0) < 1;
  // what render() depends on apart from the numbers: the levels, the station and whether the key row shows
  const shape = () => `${station}|${BRANCHES.map((b) => up.levels[b.id] + (branchLocked(up, b.id) ? 'L' : '')).join(',')}|${station === 'bench' && keyOffer()}|${station === 'hangar' && truckKeyOffer()}`;
  let lastShape = '';
  const haveFor = (id, n) => (levelCurrency(id, n) === 'coins' ? wallet?.money || 0 : up.bank);
  function say(text) {
    msg.textContent = text; clearTimeout(msgTimer);
    msgTimer = setTimeout(() => { msg.textContent = ''; }, 2500);
  }

  return {
    get open() { return el.style.display !== 'none' && el.style.display !== ''; },
    /** Which station's menu is up ('bench', 'wallbench' or 'closet'). */
    get station() { return station; },
    show(upgrades, which = 'bench', w = null) {
      up = upgrades; wallet = w; station = which; el.style.display = 'grid';
      title.textContent = STATIONS[station].title;
      hint.textContent = station === 'bench' ? "Bring sand here to pay for upgrades: press F at the bench to put in the sand you're holding." : station === 'wallbench' ? 'Walls are paid for with coins; sand upgrades use the workbench outside.' : station === 'hangar' || station === 'cranebench' ? '' : 'Paid with the sand in the workbench outside.';
      render();
      say(station === 'bench' && up.bank < 3 ? 'Scoop sand at the hourglass, bring it here and press F to put it in.' : '');
    },
    /** Per frame while open: the header numbers and each buy button's poor / missing look are updated in place (never rebuilt, a click under the
     *  cursor would be lost); only a change of owned levels (or the key row) redraws. */
    sync() {
      if (!this.open) return;
      if (shape() !== lastShape) { render(); return; }
      renderFinish();
      bankN.textContent = String(Math.floor(up.bank + 1e-6));
      coinN.textContent = String(Math.floor((wallet?.money || 0) + 1e-6));
      cols.querySelectorAll('button.node[data-b]').forEach((btn) => {
        const id = btn.dataset.b, poor = haveFor(id, up.levels[id] + 1) + 1e-9 < nextCost(up, id);
        btn.classList.toggle('poor', poor); btn.querySelector('.cost')?.classList.toggle('missing', poor);
      });
      if (keyRow.style.display !== 'none') {
        const truck = station === 'hangar', kc = nextCost(up, truck ? 'machine' : 'key'), poor = (truck ? wallet?.money || 0 : up.bank) + 1e-9 < kc, buy = keyRow.querySelector('button');
        keyRow.classList.toggle('poor', poor); keyRow.querySelector('.cost')?.classList.toggle('missing', poor);
        buy.disabled = poor; buy.textContent = poor ? `need ${kc}` : 'Buy';
      }
    },
    hide() { el.style.display = 'none'; },
    /** After a buy attempt: redraw, or shake the bank when there isn't enough sand. */
    result(r, id) {
      if (r.ok) { const b = BRANCHES.find((x) => x.id === id), l = b.levels[up.levels[id]]; say(id === 'key' ? 'Hut key: it is in your hand.' : `${b.title === l.name ? l.name : `${b.title}: ${l.name}`}!${l.tool ? ' Press 3 to hold it.' : ''}`); }
      else if (r.reason === 'soon') say('Not built yet.');
      else if (r.reason === 'locked') say('Locked.');
      else if (r.reason === 'poor') { say(levelCurrency(id, up.levels[id] + 1) === 'coins' ? 'Not enough coins yet.' : 'Not enough sand in the bench yet.'); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
      render();
    },
  };
}
