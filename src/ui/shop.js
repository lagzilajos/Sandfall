// The shop screen (design §7.18), styled like the workbench skill tree: wooden board, one column per ladder, cards with
// drawn icons, a coin price and a Buy button. A card is greyed with a padlock when the step before it (or the wall) is missing,
// shows "Owned" once bought. No instructions: the cards say it all.
import { SHOP_ITEMS, GUN_SHOP_ITEMS, itemState, priceParts, cauldronStands, furnaceText, cauldronText, gunText, bagCounts, bagValue } from '../game/shop.js';
import { chestValue } from '../game/chest.js';
import { kindOf } from '../game/treasure.js';
import { TREASURE_ICONS } from './treasureIcons.js';
import { BRANCHES } from '../game/upgrades.js';
import { TOOL_ICONS, CARRY_ICONS, GUN_ICON, PUMP_ICON, FOOT_PUMP_ICON, MOTOR_PUMP_ICON, DOUBLE_PUMP_ICON } from './hotbar.js';
import { TREASURE } from '../config.js';

export const COIN = `<svg class="coin" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#f7c948" stroke="#fff" stroke-width="1.5"/><circle cx="12" cy="12" r="6.6" fill="none" stroke="#c98f1a" stroke-width="1.4"/><path d="M12 8v8M9.8 10.2c0-1 1-1.6 2.2-1.6s2.2.6 2.2 1.5c0 1.9-4.4 1.2-4.4 3.2 0 .9 1 1.5 2.2 1.5s2.2-.6 2.2-1.5" fill="none" stroke="#c98f1a" stroke-width="1.3" stroke-linecap="round"/></svg>`;
const LOCK = `<svg class="lock" viewBox="0 0 32 32"><path d="M11 14v-3.5a5 5 0 0 1 10 0V14" fill="none" stroke="#e9e2d2" stroke-width="2.4"/><rect x="8.500" y="14" width="15" height="11" rx="2" fill="#e9e2d2"/><circle cx="16" cy="19" r="1.800" fill="#4a5a60"/></svg>`;
const TICK = `<svg class="tick" viewBox="0 0 16 16"><path d="M3 8.500l3.300 3.300L13 4.800" fill="none" stroke="#3a2a10" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
// the furnace ladders: a cauldron (size), a flame (speed), a coin (coins per sip); and a sand heap for the sand price
const POT = `<svg viewBox="0 0 32 32"><path d="M6 12h20c1 9-3 15-10 15S5 21 6 12z" fill="#33383d" stroke="#14171a" stroke-width="1.300" stroke-linejoin="round"/><ellipse cx="16" cy="12" rx="10" ry="2.500" fill="#4d5a61" stroke="#14171a" stroke-width="1.200"/><path d="M8 29l3-4M24 29l-3-4M16 29v-3" stroke="#8a5a30" stroke-width="2" stroke-linecap="round"/></svg>`;
const FLAMEI = `<svg viewBox="0 0 32 32"><path d="M16 3c1 6 8 9 8 17a8 8 0 0 1-16 0c0-4 2-6 4-8 0 3 1 4 2.500 4C15 12 14 8 16 3z" fill="#ff9a2a" stroke="#d65a10" stroke-width="1.300" stroke-linejoin="round"/><path d="M16 17c1 3 4 4 4 8a4 4 0 0 1-8 0c0-2 1-3 2-4z" fill="#ffe27a"/></svg>`;
const COINI = `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="#f7c948" stroke="#8a6a1a" stroke-width="1.500"/><circle cx="16" cy="16" r="8" fill="none" stroke="#c98f1a" stroke-width="1.500"/><path d="M16 10v12M12.500 13c0-1.500 1.500-2 3.500-2s3.500.800 3.500 2.200c0 2.800-7 1.600-7 4.400 0 1.400 1.500 2.200 3.500 2.200s3.500-.800 3.500-2.200" fill="none" stroke="#c98f1a" stroke-width="1.600" stroke-linecap="round"/></svg>`;
const SAND = `<svg class="sand" viewBox="0 0 16 16"><path d="M1.500 14c1-4 3.500-8 6.500-8s5.500 4 6.500 8z" fill="#e9cf8f" stroke="#a8884a" stroke-width="1.200" stroke-linejoin="round"/></svg>`;
// the treasure net: a round hoop with a woven bag hanging under it and a wooden handle
const NETI = `<svg viewBox="0 0 32 32"><path d="M15 15L26 29" stroke="#8a5a30" stroke-width="3" stroke-linecap="round"/><path d="M6 10c0 11 4 17 8 17s8-6 8-17z" fill="#e6d3a0" fill-opacity=".35" stroke="#a8884a" stroke-width="1.200" stroke-linejoin="round"/><path d="M8 14h12M9 19h10M11 24h6M10 10l2 16M14 10v17M18 10l-2 16" fill="none" stroke="#a8884a" stroke-width="1"/><ellipse cx="14" cy="10" rx="9" ry="3.200" fill="none" stroke="#8a5a30" stroke-width="2.200"/></svg>`;
// the cauldron ladders: a bigger pot with arrows, a recipe scroll (sand heap with an arrow), a red jerrycan, a paddle with a circular arrow
const CA_SIZE = `<svg viewBox="0 0 32 32"><path d="M3 15h14c.8 7-2 12-7 12S2.200 22 3 15z" fill="#33383d" stroke="#14171a" stroke-width="1.200" stroke-linejoin="round"/><ellipse cx="10" cy="15" rx="7" ry="2" fill="#4d5a61" stroke="#14171a" stroke-width="1"/><path d="M17 22h11M24 18l4 4-4 4" fill="none" stroke="#f7c948" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/><path d="M22 12V4M19 7l3-3 3 3" fill="none" stroke="#f7c948" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CA_RECIPE = `<svg viewBox="0 0 32 32"><path d="M6 4h17a2 2 0 0 1 2 2v19a3 3 0 0 0 3 3H10a4 4 0 0 1-4-4z" fill="#f1e2b8" stroke="#8a6a3a" stroke-width="1.300" stroke-linejoin="round"/><path d="M6 24a3 3 0 0 0 3 3" fill="none" stroke="#8a6a3a" stroke-width="1.300"/><path d="M10 11h11M10 15h8" stroke="#a8884a" stroke-width="1.400" stroke-linecap="round"/><path d="M9 25c1-3 2.500-5 4.500-5s3.500 2 4.500 5z" fill="#e9cf8f" stroke="#a8884a" stroke-width="1"/><path d="M20 22h6M24 19l3 3-3 3" fill="none" stroke="#3a7a3a" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CA_CAN = `<svg viewBox="0 0 32 32"><path d="M7 9h14l4 4v15H7z" fill="#c23a26" stroke="#5e1a10" stroke-width="1.400" stroke-linejoin="round"/><path d="M10 9V5h8v4M18 5l6-1" fill="none" stroke="#5e1a10" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"/><path d="M11 14h8M11 22h10" stroke="#e8715c" stroke-width="1.600" stroke-linecap="round"/><path d="M15 15l-3 6h5l-2 5" fill="none" stroke="#ffe27a" stroke-width="1.500" stroke-linejoin="round"/><path d="M26 17v10" stroke="#5e1a10" stroke-width="1.600" stroke-linecap="round"/></svg>`;
const CA_STIR = `<svg viewBox="0 0 32 32"><path d="M20 3L12 25" stroke="#b98a50" stroke-width="3" stroke-linecap="round"/><path d="M8 22l7 3-1.500 5-7-3z" fill="#b98a50" stroke="#7c5528" stroke-width="1.200" stroke-linejoin="round"/><path d="M26 14a8 8 0 1 1-4-6.500" fill="none" stroke="#6ecb8a" stroke-width="2.200" stroke-linecap="round"/><path d="M23.500 4.500l-2 4 4.500.500" fill="none" stroke="#6ecb8a" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const TANKI = `<svg viewBox="0 0 32 32"><rect x="5" y="9" width="17" height="19" rx="2.500" fill="#9aa7ae" stroke="#33404a" stroke-width="1.300"/><ellipse cx="13.500" cy="9" rx="8.500" ry="2.500" fill="#b9c4ca" stroke="#33404a" stroke-width="1.200"/><path d="M5 14h17M5 23h17" stroke="#4d5a61" stroke-width="1.600"/><rect x="24" y="8" width="4" height="19" rx="2" fill="#dff2fa" stroke="#4d5a61" stroke-width="1.200"/><rect x="25" y="16" width="2" height="10" rx="1" fill="#3c97e6"/><path d="M22 27h-3" stroke="#4d5a61" stroke-width="1.500"/></svg>`;
const KEYI = `<svg viewBox="0 0 32 32"><circle cx="10" cy="12" r="6" fill="#d9b04a" stroke="#7a5a14" stroke-width="1.400"/><circle cx="10" cy="12" r="2.200" fill="#7a5a14"/><path d="M15 15l12 12M22 22l3-3M25 25l3-3" fill="none" stroke="#7a5a14" stroke-width="3.400" stroke-linecap="round"/><path d="M15 15l12 12M22 22l3-3M25 25l3-3" fill="none" stroke="#d9b04a" stroke-width="1.600" stroke-linecap="round"/></svg>`;
// the gun's mods: a magazine of balls, a scope tube, a target with a tight ring, a stopwatch, a splash burst
const G_MAG = `<svg viewBox="0 0 32 32"><rect x="9" y="3" width="14" height="26" rx="3" fill="#e3f5fc" fill-opacity=".75" stroke="#4d8aa3" stroke-width="1.400"/><circle cx="16" cy="9" r="3.200" fill="#e9cf8f" stroke="#a8884a" stroke-width="1"/><circle cx="16" cy="16" r="3.200" fill="#e9cf8f" stroke="#a8884a" stroke-width="1"/><circle cx="16" cy="23" r="3.200" fill="#e9cf8f" stroke="#a8884a" stroke-width="1"/></svg>`;
const G_SCOPE = `<svg viewBox="0 0 32 32"><rect x="3" y="11" width="26" height="10" rx="4" fill="#5a636a" stroke="#22282c" stroke-width="1.300"/><rect x="2" y="9" width="8" height="14" rx="3" fill="#3a4147" stroke="#22282c" stroke-width="1.200"/><circle cx="6" cy="16" r="2.200" fill="#8fd3f0"/><path d="M14 16h12M20 11v10" stroke="#aab4ba" stroke-width="1" /></svg>`;
const G_ACC = `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="#f4ead2" stroke="#8a5a30" stroke-width="1.400"/><circle cx="16" cy="16" r="8" fill="#d9473a"/><circle cx="16" cy="16" r="4.500" fill="#f4ead2"/><circle cx="16" cy="16" r="2" fill="#d9473a"/><path d="M16 1v7M16 24v7M1 16h7M24 16h7" stroke="#3a2a10" stroke-width="1.300" stroke-linecap="round"/></svg>`;
const G_RATE = `<svg viewBox="0 0 32 32"><circle cx="16" cy="18" r="11" fill="#f4ead2" stroke="#5a431f" stroke-width="1.500"/><rect x="13" y="2.500" width="6" height="4" rx="1" fill="#b8924a" stroke="#5a431f" stroke-width="1"/><path d="M16 18V10M16 18l6 3" stroke="#3a2a10" stroke-width="2" stroke-linecap="round"/><path d="M26 8l3-2M6 8L3 6" stroke="#5a431f" stroke-width="1.600" stroke-linecap="round"/></svg>`;
const G_BURST = `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="4" fill="#e9cf8f" stroke="#a8884a" stroke-width="1.100"/><circle cx="6" cy="9" r="2.800" fill="#e9cf8f" stroke="#a8884a" stroke-width="1"/><circle cx="26" cy="9" r="2.800" fill="#e9cf8f" stroke="#a8884a" stroke-width="1"/><circle cx="16" cy="27" r="2.800" fill="#e9cf8f" stroke="#a8884a" stroke-width="1"/><path d="M16 11V5M12 13L8 10M20 13l4-3M16 21v3" stroke="#f7c948" stroke-width="1.800" stroke-linecap="round"/><circle cx="16" cy="16" r="9.500" fill="none" stroke="#f7c948" stroke-width="1.100" stroke-dasharray="2 2.500"/></svg>`;
const G_POWER = `<svg viewBox="0 0 32 32"><path d="M18.500 3L7 18h8l-2.500 11L25 12h-8z" fill="#f7c948" stroke="#a8742a" stroke-width="1.300" stroke-linejoin="round"/><path d="M17 7l-6 9" stroke="#fff3b0" stroke-width="1.200" stroke-linecap="round"/></svg>`;
const ICONS = { gun: GUN_ICON, gun_power: G_POWER, gun_mag: G_MAG, gun_scope: G_SCOPE, gun_acc: G_ACC, gun_rate: G_RATE, gun_burst: G_BURST, hangarKey: KEYI, reserve: TANKI, ca_size: CA_SIZE, ca_recipe: CA_RECIPE, ca_can: CA_CAN, ca_stir: CA_STIR, net: NETI, shovel: TOOL_ICONS.shovel, sack: CARRY_ICONS.sack, bigsack: CARRY_ICONS.bigsack, bucket: TOOL_ICONS.bucket, pump: PUMP_ICON, foot: FOOT_PUMP_ICON, motor: MOTOR_PUMP_ICON, motor2: DOUBLE_PUMP_ICON, toyShovel: TOOL_ICONS.toyShovel, size: POT, speed: FLAMEI, money: COINI };
const HANDS_ICON = `<svg viewBox="0 0 32 32"><path d="M8 26V13a2 2 0 0 1 4 0v-3a2 2 0 0 1 4 0v-1a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v10c0 4-3 6-7 6h-3c-3 0-6-2-6-6z" fill="#e2b088" stroke="#8a5a38" stroke-width="1.400" stroke-linejoin="round"/></svg>`;
const MUG_ICON = `<svg viewBox="0 0 32 32"><path d="M7 8h15l-1.400 19a2 2 0 0 1-2 1.800H10.400a2 2 0 0 1-2-1.800z" fill="#c26b43" stroke="#5a2c16" stroke-width="1.400" stroke-linejoin="round"/><path d="M21.600 12h2.400a3.200 3.200 0 0 1 0 6.400h-2.800" fill="none" stroke="#5a2c16" stroke-width="1.600"/><ellipse cx="14.500" cy="8" rx="7.500" ry="1.800" fill="#8a3f22" stroke="#5a2c16" stroke-width="1.200"/></svg>`;

const stat = (item) => (item.group === 'furnace' || item.group === 'cauldron' || item.group === 'net' || item.group === 'key' || item.group === 'gun' ? item.stat : item.info ? `carry ${item.id === 'sack' || item.id === 'bigsack' ? item.info.carryMax : item.info.toolCarry} · throw ${item.info.toolAmount}` : `${item.pump.rate} sips / s · sack ${item.pump.tank}${item.pump.kind === 'motor' ? ` · burns fuel · tank ${item.pump.fuel}` : ''}`);
// each part of the price is its own span, so the part you can't pay is coloured on its own (.missing, toggled in place by sync)
const priceRow = (item, miss = { coins: false, sand: false }) => `<span class="price"><span class="pc${miss.coins ? ' missing' : ''}">${COIN}${item.price}</span>${item.sand ? `<span class="sandp${miss.sand ? ' missing' : ''}">${SAND}${item.sand}</span>` : ''}</span>`;

export function createShopScreen({ onBuy, onClose, onSell, onSellAll, onSellChest = () => {} }) {
  const el = document.createElement('div');
  el.id = 'shopscreen';
  el.innerHTML = `<style>
    #shopscreen { position: fixed; inset: 0; display: none; place-items: center; z-index: 9; background: rgba(25,35,30,.45);
      font-family: "Trebuchet MS", system-ui, sans-serif; color: #fff; }
    #shopscreen .board { background: linear-gradient(180deg, #a8774a, #8a5d34); border: 4px solid #5e3c1e; border-radius: 16px;
      padding: 0 22px 16px; box-shadow: 0 14px 50px rgba(0,0,0,.35); max-width: min(960px, 96vw); max-height: 94vh; overflow: auto; }
    #shopscreen .awning { height: 26px; margin: 0 -22px 14px; background: repeating-linear-gradient(90deg, #d9473a 0 34px, #f4ead2 34px 68px);
      border-radius: 10px 10px 0 0; box-shadow: 0 4px 0 rgba(0,0,0,.18); }
    #shopscreen header { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 12px; }
    #shopscreen h2 { margin: 0; font-size: 26px; text-shadow: 0 2px 3px rgba(0,0,0,.35); }
    #shopscreen .purse { display: flex; align-items: center; gap: 6px; font-size: 20px; font-weight: 700; background: rgba(0,0,0,.22); padding: 6px 12px; border-radius: 10px; }
    #shopscreen .coin { width: 20px; height: 20px; }
    #shopscreen .cols { display: grid; grid-template-columns: repeat(3, minmax(190px, 1fr)); gap: 12px; }
    #shopscreen .col { background: rgba(0,0,0,.18); border-radius: 12px; padding: 10px 8px; display: flex; flex-direction: column; align-items: center; }
    #shopscreen .col h3 { margin: 4px 0 8px; font-size: 16px; }
    #shopscreen .nodes { display: flex; flex-direction: column-reverse; gap: 6px; width: 100%; }
    #shopscreen .nodes.row { flex-direction: row; flex-wrap: wrap; justify-content: center; }
    #shopscreen .nodes.row > .card { flex: 1 1 150px; max-width: 200px; }
    #shopscreen .card { position: relative; display: grid; grid-template-columns: 44px 1fr; align-items: center; column-gap: 8px; border-radius: 9px;
      padding: 6px 8px; font-size: 13px; text-align: left; color: #fff; font-family: inherit; background: rgba(255,255,255,.08); border: 2px solid transparent; }
    #shopscreen .card > svg.ic { width: 40px; height: 40px; grid-row: 1 / span 3; }
    #shopscreen .card b { font-size: 14px; }
    #shopscreen .card .st { font-size: 12px; opacity: .85; }
    #shopscreen .price { display: flex; align-items: center; gap: 4px; font-weight: 700; font-size: 14px; margin-top: 2px; }
    #shopscreen .price .coin { width: 15px; height: 15px; }
    #shopscreen .card.owned { background: #e8c27a; color: #3a2a10; }
    #shopscreen .card.owned .st { opacity: .75; }
    #shopscreen .card .tick { width: 15px; height: 15px; margin-left: 2px; }
    #shopscreen .card.base { background: rgba(255,255,255,.05); opacity: .8; }
    #shopscreen .card.locked { opacity: .45; }
    #shopscreen .card.locked .ic { filter: grayscale(.9); }
    #shopscreen .card .lock { position: absolute; right: 7px; top: 7px; width: 18px; height: 18px; }
    #shopscreen button.card { cursor: pointer; border-color: #ffe08a; background: rgba(255,224,138,.18); }
    #shopscreen button.card:hover { background: rgba(255,224,138,.32); }
    #shopscreen button.card.poor { border-color: rgba(255,255,255,.3); background: rgba(255,255,255,.08); cursor: not-allowed; }
    #shopscreen .price .pc { display: inline-flex; align-items: center; gap: 4px; }
    #shopscreen .price .missing { color: #ffb38a; }
    #shopscreen button.card.bought { animation: sh-pop .4s; }
    #shopscreen footer { display: flex; justify-content: flex-end; margin-top: 14px; }
    #shopscreen .close { font-family: inherit; font-weight: 700; font-size: 15px; color: #3a2a10; background: #ffe08a; border: none; border-radius: 9px; padding: 8px 16px; cursor: pointer; }
    #shopscreen.shake .purse { animation: sh-shake .3s; }
    @keyframes sh-shake { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
    @keyframes sh-pop { 40% { transform: scale(1.06); } }
        #shopscreen .col.wide { grid-column: 1 / -1; }
    #shopscreen .ladders { display: grid; grid-template-columns: repeat(3, minmax(170px, 1fr)); gap: 10px; width: 100%; }
    #shopscreen .ladders.five { grid-template-columns: repeat(6, minmax(110px, 1fr)); }
    #shopscreen .gunrow { display: flex; flex-direction: column; gap: 10px; width: 100%; } #shopscreen .gunrow > .nodes { max-width: 300px; margin: 0 auto; width: 100%; }
    #shopscreen .ladders.four { grid-template-columns: repeat(4, minmax(150px, 1fr)); }
    #shopscreen .ladders h4 { margin: 0 0 6px; font-size: 14px; text-align: center; opacity: .9; }
    #shopscreen .sandp { display: inline-flex; align-items: center; gap: 3px; margin-left: 8px; }
    #shopscreen .sand { width: 14px; height: 14px; }
    #shopscreen .treasure .head { display: flex; align-items: center; justify-content: space-between; width: 100%; gap: 12px; margin-bottom: 8px; }
    #shopscreen .treasure h3 { margin: 0; }
    #shopscreen .trows { display: grid; grid-template-columns: repeat(2, minmax(210px, 1fr)); gap: 6px; width: 100%; }
    #shopscreen .trow { display: grid; grid-template-columns: 40px 1fr auto; align-items: center; column-gap: 8px; background: rgba(255,255,255,.08); border-radius: 9px; padding: 5px 8px; font-size: 13px; }
    #shopscreen .trow svg.ic { width: 36px; height: 36px; grid-row: 1 / span 2; }
    #shopscreen .trow b { font-size: 14px; grid-column: 2; }
    #shopscreen .trow .st { grid-column: 2; }
    #shopscreen button.sell { grid-column: 3; }
    #shopscreen .trow .st { font-size: 12px; opacity: .85; display: flex; align-items: center; gap: 4px; }
    #shopscreen .trow .st .coin { width: 13px; height: 13px; }
    #shopscreen .trow { box-shadow: inset 0 0 0 2px var(--tier, transparent); }
    #shopscreen button.sell { grid-row: 1 / span 2; font-family: inherit; font-weight: 700; font-size: 13px; color: #3a2a10; background: #ffe08a; border: none; border-radius: 8px; padding: 6px 12px; cursor: pointer; }
    #shopscreen button.sell:hover { background: #ffd052; }
    #shopscreen button.sellall { font-family: inherit; font-weight: 700; font-size: 14px; color: #3a2a10; background: #ffe08a; border: none; border-radius: 8px; padding: 6px 14px; cursor: pointer; display: flex; align-items: center; gap: 5px; }
    #shopscreen button.sellall .coin { width: 15px; height: 15px; }
    @media (max-width: 760px) { #shopscreen .trows { grid-template-columns: 1fr; } }
    @media (max-width: 760px) { #shopscreen .ladders, #shopscreen .ladders.four, #shopscreen .ladders.five { grid-template-columns: 1fr; } }
    @media (max-width: 800px) { #shopscreen .cols { grid-template-columns: repeat(2, minmax(190px, 1fr)); } }
    @media (max-width: 520px) { #shopscreen .cols { grid-template-columns: 1fr; } }
  </style>
  <div class="board">
    <div class="awning"></div>
    <header><h2 class="ttl">Shop</h2><div class="purse">${COIN}<span class="n">0</span><span class="sandp">${SAND}<span class="sn">0</span></span></div></header>
    <div class="cols"></div>
    <footer><button class="close">Close (E)</button></footer>
  </div>`;
  document.body.append(el);
  const cols = el.querySelector('.cols'), purse = el.querySelector('.purse .n'), sandN = el.querySelector('.purse .sn');
  el.querySelector('.close').onclick = () => onClose();
  let up = null, wallet = null, bought = null, treasure = null, chestOf = null, lastKey = '', lastShape = '', mode = 'shop'; // mode: 'shop' (the counter in the hut) or 'gun' (the gun shop kiosk)
  const ttl = el.querySelector('.ttl'), awning = el.querySelector('.awning'), allItems = [...SHOP_ITEMS, ...GUN_SHOP_ITEMS];
  const bagKey = () => (treasure ? treasure.bag.join(',') : '') + '|' + (chestOf && chestOf.chest ? chestOf.chest.join(',') : ''); // (the machine's chest counts while the machine is parked near the hut: it sells too)
  // what the markup depends on apart from the money: which cards are owned / locked / soon / a button (and whether the cauldron shows)
  const shape = () => `${cauldronStands(up)}|${allItems.map((i) => { const st = itemState(up, wallet.money, i); return st === 'poor' || st === 'ready' ? 'b' : st[0]; }).join('')}`;
  const setPurse = () => { purse.textContent = String(Math.floor(wallet.money + 1e-6)); sandN.textContent = String(Math.floor((up.bank || 0) + 1e-6)); };

  const card = (item) => {
    const st = itemState(up, wallet.money, item), body = `${`<svg class="ic" viewBox="0 0 32 32">${ICONS[item.icon].replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`}<b>${item.name}</b><span class="st">${stat(item)}</span>`;
    if (st === 'owned') return `<div class="card owned">${body}<span class="price">${TICK}</span></div>`;
    if (st === 'soon') return `<div class="card locked soon">${body}<span class="price">soon</span>${LOCK}</div>`;
    if (st === 'locked') return `<div class="card locked">${body}${priceRow(item)}${LOCK}</div>`;
    return `<button class="card ${st === 'poor' ? 'poor' : ''} ${bought === item.id ? 'bought' : ''}" data-id="${item.id}">${body}${priceRow(item, priceParts(up, wallet.money, item))}</button>`;
  };
  // the card for a step you already have (the workbench's last tool, the mug): context at the bottom of the ladder
  const base = (name, key, icon, text) => `<div class="card base"><svg class="ic" viewBox="0 0 32 32">${icon.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg><b>${name}</b><span class="st">${text}</span></div>`;
  function render() {
    setPurse();
    const last = BRANCHES.find((b) => b.id === 'tool').levels.at(-1);
    const GUNCOL = `<div class="col wide"><h3>Sand gun</h3><div class="gunrow"><div class="nodes">${GUN_SHOP_ITEMS.filter((i) => i.group === 'gun' && i.ladder === 'owned').map(card).join('')}</div><div class="ladders five">${['mag', 'scope', 'acc', 'rate', 'burst', 'power'].map((l) => `<div><h4>${{ mag: 'Magazine', scope: 'Scope', acc: 'Accuracy', rate: 'Fire rate', burst: 'Burst', power: 'Power' }[l]}</h4><div class="nodes">${base('Start', l, ICONS['gun_' + l], l === 'scope' ? 'no scope' : l === 'burst' ? 'one ball a shot' : gunText(l, 0))}${GUN_SHOP_ITEMS.filter((i) => i.group === 'gun' && i.ladder === l).map(card).join('')}</div></div>`).join('')}</div></div></div>`;
    if (mode === 'gun') { cols.innerHTML = GUNCOL.replace('<h3>Sand gun</h3>', ''); cols.querySelectorAll('button.card').forEach((b) => { b.onclick = () => onBuy(b.dataset.id); }); bought = null; lastKey = bagKey(); lastShape = shape(); return; }
    cols.innerHTML = `<div class="col"><h3>Sand tools</h3><div class="nodes">${base(last.name, 'toy', ICONS.toyShovel, 'from the workbench')}${SHOP_ITEMS.filter((i) => i.group === 'tool').map(card).join('')}</div></div>
      <div class="col"><h3>Pump</h3><div class="nodes">${base('Mug', 'mug', MUG_ICON, 'your start')}${SHOP_ITEMS.filter((i) => i.group === 'pump').map(card).join('')}</div></div>
      <div class="col"><h3>Net</h3><div class="nodes">${base('Bare hands', 'net', HANDS_ICON, `carry ${TREASURE.bagStart} find`)}${SHOP_ITEMS.filter((i) => i.group === 'net').map(card).join('')}</div></div>
      <div class="col wide"><h3>Furnace</h3><div class="ladders four">${['size', 'speed', 'money', 'reserve'].map((l) => `<div><h4>${{ size: 'Pot size', speed: 'Fire speed', money: 'Coins per sip', reserve: 'Water tank' }[l]}</h4><div class="nodes">${base(l === 'reserve' ? 'No tank' : 'Start', l, ICONS[l], furnaceText(l, 0))}${SHOP_ITEMS.filter((i) => i.group === 'furnace' && i.ladder === l).map(card).join('')}</div></div>`).join('')}</div></div>
      <div class="col wide"><h3>Keys</h3><div class="nodes row">${SHOP_ITEMS.filter((i) => i.group === 'key').map(card).join('')}</div></div>
      ${cauldronStands(up) ? `<div class="col wide"><h3>Cauldron</h3><div class="ladders four">${['size', 'recipe', 'can', 'stir'].map((l) => `<div><h4>${{ size: 'Pot size', recipe: 'Recipe', can: 'Fuel can', stir: 'Paddle' }[l]}</h4><div class="nodes">${base('Start', l, ICONS['ca_' + l], cauldronText(l, 0))}${SHOP_ITEMS.filter((i) => i.group === 'cauldron' && i.ladder === l).map(card).join('')}</div></div>`).join('')}</div></div>` : ''}`;
    // the treasure you carry: one row per kind (with how many), a Sell button each and Sell all
    const counts = treasure ? bagCounts(treasure) : [], chestN = chestOf && chestOf.chest ? chestOf.chest.length : 0; // designer change 2026-12-17: the finds in the machine's chest sell here too when it is parked within 30 m of the hut's door
    if (counts.length || chestN) {
      const rows = counts.map(({ kind, count }) => { const k = kindOf(kind); return `<div class="trow" style="--tier:${TREASURE.tiers[k.rarity]?.color || 'transparent'}"><svg class="ic" viewBox="0 0 32 32">${TREASURE_ICONS[kind].replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg><b>${k.name}${count > 1 ? ` \u00d7${count}` : ''}</b><span class="st">${COIN}${k.value}${count > 1 ? ' each' : ''}</span><button class="sell" data-kind="${kind}">Sell</button></div>`; }).join('');
      cols.insertAdjacentHTML('afterbegin', `<div class="col wide treasure"><div class="head"><h3>Treasure</h3>${counts.length ? `<button class="sellall">Sell all ${COIN}${bagValue(treasure)}</button>` : ''}${chestN ? `<button class="sellall sellchest">Sell chest (${chestN}) ${COIN}${chestValue(chestOf)}</button>` : ''}</div><div class="trows">${rows}</div></div>`);
      cols.querySelectorAll('button.sell').forEach((b) => { b.onclick = () => onSell(b.dataset.kind); });
      cols.querySelector('button.sellall:not(.sellchest)')?.addEventListener('click', () => onSellAll());
      cols.querySelector('button.sellchest')?.addEventListener('click', () => onSellChest());
    }
    cols.querySelectorAll('button.card').forEach((b) => { b.onclick = () => onBuy(b.dataset.id); });
    bought = null;
    lastKey = bagKey(); lastShape = shape();
  }
  return {
    get open() { return el.style.display !== 'none' && el.style.display !== ''; },
    show(upgrades, w, t = null, kind = 'shop', chest = null) { up = upgrades; wallet = w; treasure = t; chestOf = chest; mode = kind; ttl.textContent = kind === 'gun' ? 'Gun shop' : 'Shop'; el.style.display = 'grid'; render(); },
    /** Redraw (after selling). */
    refresh() { render(); },
    /** Per frame while open. The cards are never rebuilt just because coins came in (a click would be lost: the button under the cursor would be
     *  replaced between mouse down and up): the purse and the cards' poor / buyable look are updated in place. Only a change of the bag or of
     *  which cards are owned / locked / buttons redraws. */
    sync() {
      if (bagKey() !== lastKey || shape() !== lastShape) { render(); return; }
      setPurse();
      cols.querySelectorAll('button.card[data-id]').forEach((b) => {
        const item = allItems.find((i) => i.id === b.dataset.id);
        b.classList.toggle('poor', itemState(up, wallet.money, item) === 'poor');
        const miss = priceParts(up, wallet.money, item);
        b.querySelector('.pc')?.classList.toggle('missing', miss.coins);
        b.querySelector('.sandp')?.classList.toggle('missing', miss.sand);
      });
    },
    hide() { el.style.display = 'none'; },
    /** After a buy attempt: redraw (the new card pops), or shake the purse when you can't pay. */
    result(r, id) {
      if (r.ok) bought = id; else if (r.reason === 'poor') { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
      render();
    },
  };
}
