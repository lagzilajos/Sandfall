// Hotbar: what's in your hand. Six slots with our own drawn icons (no emoji), the selected one highlighted.
import { SLOTS } from '../game/inventory.js';
import { MUG_SIPS, PUMP_TANK, SCOOP_SIPS, HAND_SEA } from '../config.js';
import { TREASURE_ICONS } from './treasureIcons.js';

const ICONS = {
  // work glove, palm facing us, fingers up
  hands: `<svg viewBox="0 0 32 32"><path d="M9 29v-5c-2-2-4-5-4-8 0-1.6 2-1.8 3-.4l2 3V7.5a1.7 1.7 0 0 1 3.4 0V14V5.2a1.7 1.7 0 0 1 3.4 0V14V6a1.7 1.7 0 0 1 3.4 0v8.5V9a1.6 1.6 0 0 1 3.2 0v9c0 4-1.5 6-3 7.5V29z" fill="#d2ae74" stroke="#5c4123" stroke-width="1.4" stroke-linejoin="round"/><path d="M9 26.5h11.4" stroke="#5c4123" stroke-width="1.4"/></svg>`,
  // clay mug with handle
  mug: `<svg viewBox="0 0 32 32"><path d="M7 8h15l-1.4 19a2 2 0 0 1-2 1.8H10.4a2 2 0 0 1-2-1.8z" fill="#c26b43" stroke="#5a2c16" stroke-width="1.4" stroke-linejoin="round"/><path d="M21.6 12h2.4a3.2 3.2 0 0 1 0 6.4h-2.8" fill="none" stroke="#5a2c16" stroke-width="1.6"/><ellipse cx="14.5" cy="8" rx="7.5" ry="1.8" fill="#8a3f22" stroke="#5a2c16" stroke-width="1.2"/></svg>`,
  // padlock: the tool slot before you've made a tool
  wall: `<svg viewBox="0 0 32 32"><path d="M11 14v-3.5a5 5 0 0 1 10 0V14" fill="none" stroke="#e9e2d2" stroke-width="2"/><rect x="8.5" y="14" width="15" height="11" rx="2" fill="#e9e2d2"/><circle cx="16" cy="19" r="1.6" fill="#4a5a60"/></svg>`, // padlock until you own the wall
  pump: `<svg viewBox="0 0 32 32"><path d="M11 14v-3.5a5 5 0 0 1 10 0V14" fill="none" stroke="#e9e2d2" stroke-width="2"/><rect x="8.5" y="14" width="15" height="11" rx="2" fill="#e9e2d2"/><circle cx="16" cy="19" r="1.6" fill="#4a5a60"/></svg>`, // padlock until you own the hand pump
  tool: `<svg viewBox="0 0 32 32"><path d="M11 14v-3.5a5 5 0 0 1 10 0V14" fill="none" stroke="#e9e2d2" stroke-width="2"/><rect x="8.5" y="14" width="15" height="11" rx="2" fill="#e9e2d2"/><circle cx="16" cy="19" r="1.6" fill="#4a5a60"/></svg>`,
  can: `<svg viewBox="0 0 32 32"><path d="M11 14v-3.5a5 5 0 0 1 10 0V14" fill="none" stroke="#e9e2d2" stroke-width="2"/><rect x="8.5" y="14" width="15" height="11" rx="2" fill="#e9e2d2"/><circle cx="16" cy="19" r="1.6" fill="#4a5a60"/></svg>`,
  gun: `<svg viewBox="0 0 32 32"><path d="M11 14v-3.5a5 5 0 0 1 10 0V14" fill="none" stroke="#e9e2d2" stroke-width="2"/><rect x="8.5" y="14" width="15" height="11" rx="2" fill="#e9e2d2"/><circle cx="16" cy="19" r="1.6" fill="#4a5a60"/></svg>`,
};

// slot 7, once you own the sand gun: a chunky sand-coloured blaster seen from the side, a glass hopper of sand on top, a fat barrel, a pump under it and a grip
export const GUN_ICON = `<svg viewBox="0 0 32 32"><rect x="11" y="6" width="8" height="9" rx="2" fill="#e3f5fc" fill-opacity=".75" stroke="#4d8aa3" stroke-width="1.100"/><path d="M12 10.500h6v3.500a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1z" fill="#e9cf8f"/><rect x="10" y="4.500" width="10" height="2.600" rx="1" fill="#8a6a35" stroke="#5a431f" stroke-width="1"/><rect x="3" y="14" width="26" height="8" rx="2.500" fill="#d9bb78" stroke="#8a6a35" stroke-width="1.300"/><rect x="25" y="12.500" width="5" height="11" rx="1.600" fill="#b8924a" stroke="#6b4f22" stroke-width="1.100"/><rect x="11" y="21" width="9" height="4" rx="1.500" fill="#a77c3a" stroke="#6b4f22" stroke-width="1.100"/><path d="M5 22l-1 7h6l1.500-7z" fill="#b8924a" stroke="#6b4f22" stroke-width="1.200" stroke-linejoin="round"/></svg>`;

// bare hand (before the work glove) and the bigger things to drink from
const HAND_BARE = `<svg viewBox="0 0 32 32"><path d="M9 29v-5c-2-2-4-5-4-8 0-1.6 2-1.8 3-.4l2 3V7.5a1.7 1.7 0 0 1 3.4 0V14V5.2a1.7 1.7 0 0 1 3.4 0V14V6a1.7 1.7 0 0 1 3.4 0v8.5V9a1.6 1.6 0 0 1 3.2 0v9c0 4-1.5 6-3 7.5V29z" fill="#e8b98f" stroke="#7a4f30" stroke-width="1.4" stroke-linejoin="round"/><path d="M8.6 26.5h12.2v2.8H8.6z" fill="#4a87b5"/></svg>`;
const MUG_ICONS = {
  bigMug: `<svg viewBox="0 0 32 32"><path d="M5 6h17l-1 20a2.4 2.4 0 0 1-2.4 2.2H8.4A2.4 2.4 0 0 1 6 26z" fill="#3d7fc1" stroke="#1d4a78" stroke-width="1.4" stroke-linejoin="round"/><path d="M21.6 10h3a3.8 3.8 0 0 1 0 7.6h-3.4" fill="none" stroke="#1d4a78" stroke-width="1.8"/><ellipse cx="13.5" cy="6" rx="8.5" ry="2" fill="#6cc6ea" stroke="#f2f4f5" stroke-width="1.4"/></svg>`,
  bottle: `<svg viewBox="0 0 32 32"><path d="M13 3h6v3h-6z" fill="#d9473a"/><path d="M13.5 6h5v3l3 3v15a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2V12l3-3z" fill="#e3f5fc" stroke="#4d8aa3" stroke-width="1.3" stroke-linejoin="round"/><path d="M10.6 17h10.8v10a1.6 1.6 0 0 1-1.6 1.6h-7.6a1.6 1.6 0 0 1-1.6-1.6z" fill="#6cc6ea"/><path d="M10.6 14h10.8v4H10.6z" fill="#3d7fc1"/></svg>`,
  canteen: `<svg viewBox="0 0 32 32"><path d="M14 3h4v4h-4z" fill="#b9c2c8" stroke="#5f6a70" stroke-width="1"/><circle cx="16" cy="18" r="10.5" fill="#7d8a4c" stroke="#4a5428" stroke-width="1.4"/><circle cx="16" cy="18" r="7.5" fill="none" stroke="#9aa767" stroke-width="1.2" stroke-dasharray="2 2"/><path d="M26 15c3 0 3 6 0 6" fill="none" stroke="#6e5232" stroke-width="1.8"/></svg>`,
};
// carry counter: what you carry sand in
export const CARRY_ICONS = {
  one: ICONS_HAND(), both: `<svg viewBox="0 0 32 32"><g transform="translate(-4 2) scale(.8)">${ICONS_HAND_PATH()}</g><g transform="translate(36 2) scale(-.8 .8)">${ICONS_HAND_PATH()}</g></svg>`,
  pockets: `<svg viewBox="0 0 32 32"><path d="M5 5h22v13c0 6-5 10-11 10S5 24 5 18z" fill="#4f6f8f" stroke="#26394c" stroke-width="1.4" stroke-linejoin="round"/><path d="M5 10h22" stroke="#26394c" stroke-width="1.4" stroke-dasharray="2 1.6"/><path d="M11 14h10" stroke="#e9cf8f" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  pouch: `<svg viewBox="0 0 32 32"><path d="M13 7h6l-1 4c5 2 8 6 8 10 0 5-4 8-10 8S6 26 6 21c0-4 3-8 8-10z" fill="#8a5432" stroke="#4d2c16" stroke-width="1.4" stroke-linejoin="round"/><path d="M12 10.5h8" stroke="#6e5232" stroke-width="2"/><path d="M11 6l2-3M21 6l-2-3" stroke="#6e5232" stroke-width="1.5"/></svg>`,
  sack: `<svg viewBox="0 0 32 32"><path d="M12 9c-4 4-7 9-7 13 0 4 3 6 11 6s11-2 11-6c0-4-3-9-7-13z" fill="#c9a36a" stroke="#5c4123" stroke-width="1.4" stroke-linejoin="round"/><path d="M11 6l3 3h4l3-3" fill="none" stroke="#5c4123" stroke-width="1.6"/><path d="M12 9h8" stroke="#5c4123" stroke-width="2"/><rect x="17" y="17" width="5" height="5" fill="#a9864f" transform="rotate(12 19 19)"/></svg>`,
  bigsack: `<svg viewBox="0 0 32 32"><path d="M10 5h12v2l3 2c1 4 1 12 0 17-1 2-4 3-9 3s-8-1-9-3c-1-5-1-13 0-17l3-2z" fill="#5f6b4a" stroke="#2c3320" stroke-width="1.4" stroke-linejoin="round"/><path d="M11 5c0-3 10-3 10 0" fill="none" stroke="#6e4326" stroke-width="2" stroke-linecap="round"/><path d="M6.500 14h19" stroke="#6e4326" stroke-width="2.600"/><rect x="14" y="12.200" width="4.400" height="3.800" rx=".6" fill="#d9b24c" stroke="#7a5a14" stroke-width="1"/><path d="M10 21c2 1 10 1 12 0" fill="none" stroke="#2c3320" stroke-width="1" opacity=".6"/></svg>`,
};
function ICONS_HAND_PATH() { return '<path d="M9 29v-5c-2-2-4-5-4-8 0-1.6 2-1.8 3-.4l2 3V7.5a1.7 1.7 0 0 1 3.4 0V14V5.2a1.7 1.7 0 0 1 3.4 0V14V6a1.7 1.7 0 0 1 3.4 0v8.5V9a1.6 1.6 0 0 1 3.2 0v9c0 4-1.5 6-3 7.5V29z" fill="#d2ae74" stroke="#5c4123" stroke-width="1.6" stroke-linejoin="round"/>'; }
function ICONS_HAND() { return `<svg viewBox="0 0 32 32">${ICONS_HAND_PATH()}</svg>`; }

// the hand pump for slot 5 while you carry it: a cast-iron pump (barrel, head, curved spout) with a red lever handle and a canvas sack under the spout
export const PUMP_ICON = `<svg viewBox="0 0 32 32"><path d="M6 6.500L21 11" stroke="#8e2a22" stroke-width="3" stroke-linecap="round"/><path d="M6 6.500L21 11" stroke="#d1473b" stroke-width="1.600" stroke-linecap="round"/><rect x="4" y="4.500" width="4" height="4" rx="1.500" fill="#a8743f" stroke="#5c3a1c" stroke-width="1" transform="rotate(16 6 6.500)"/><path d="M19 9.500h5.600v3H19z" fill="#4a5258" stroke="#1d2226" stroke-width="1.200" stroke-linejoin="round"/><path d="M19.800 12.500h3.800l1 11.500h-5.800z" fill="#4c555c" stroke="#1d2226" stroke-width="1.300" stroke-linejoin="round"/><path d="M14.400 15.500h5.800v3h-5.800zM13 15.500c-1 0-1.600.6-1.600 1.600v1.800" fill="none" stroke="#1d2226" stroke-width="1.200"/><path d="M20 15.800h-6.400c-1.600 0-2.400.9-2.400 2.200v2.200" fill="none" stroke="#4c555c" stroke-width="3" stroke-linecap="round"/><path d="M20 15.800h-6.400c-1.600 0-2.400.9-2.400 2.200v2.200" fill="none" stroke="#1d2226" stroke-width=".8" stroke-linecap="round" opacity=".6"/><rect x="17.500" y="23.500" width="9.500" height="3" rx="1.200" fill="#2a3035" stroke="#1d2226" stroke-width="1"/><path d="M5 30c0-4 2.200-6.600 6.400-6.600S18 26 18 30c0 .5-.6.800-1.400.800H6.400C5.600 30.800 5 30.500 5 30z" fill="#d6c99f" stroke="#7a6a3e" stroke-width="1.200" stroke-linejoin="round"/><path d="M9.800 23.400h3.200" stroke="#7a6a3e" stroke-width="1.800" stroke-linecap="round"/></svg>`;
// the foot pump (slot 5 while you carry it): a wooden base, a dark accordion bellows under a big tilted pedal, a brass spout over the sack
export const FOOT_PUMP_ICON = `<svg viewBox="0 0 32 32"><rect x="19" y="27.500" width="12.500" height="2.800" rx=".8" fill="#b98349" stroke="#5c3a1c" stroke-width="1"/><rect x="21" y="25.200" width="8.500" height="2.400" rx="1" fill="#2a2c2e" stroke="#0e0f10" stroke-width=".8"/><rect x="22.200" y="22.800" width="6.200" height="2.400" rx="1" fill="#3a3d40" stroke="#0e0f10" stroke-width=".8"/><rect x="21" y="20.400" width="8.500" height="2.400" rx="1" fill="#2a2c2e" stroke="#0e0f10" stroke-width=".8"/><path d="M11 15.500L29 9.500l2 3.600-18.200 6.400z" fill="#b98349" stroke="#5c3a1c" stroke-width="1.200" stroke-linejoin="round"/><path d="M17 16.200l9.500-3.200 1 1.800-9.500 3.200z" fill="#2a2c2e"/><circle cx="11.800" cy="17.500" r="1.600" fill="#d3a845" stroke="#7a5a1a" stroke-width=".8"/><path d="M12 19.500v2.800" stroke="#4c555c" stroke-width="2.600" stroke-linecap="round"/><path d="M5 30c0-4 2.200-6.600 6.400-6.600S18 26 18 30c0 .5-.6.800-1.400.800H6.400C5.600 30.800 5 30.500 5 30z" fill="#d6c99f" stroke="#7a6a3e" stroke-width="1.200" stroke-linejoin="round"/><path d="M9.800 23.400h3.200" stroke="#7a6a3e" stroke-width="1.800" stroke-linecap="round"/></svg>`;
// the motor pump: an orange engine on a frame with a flywheel, a sand hopper on top, an exhaust pipe with a puff of smoke, the sack beside it
export const MOTOR_PUMP_ICON = `<svg viewBox="0 0 32 32"><rect x="17" y="27.200" width="14.500" height="2.800" rx=".8" fill="#343d43" stroke="#14171a" stroke-width="1"/><rect x="19" y="14.500" width="11.500" height="12.700" rx="1.800" fill="#e8742a" stroke="#8c3a10" stroke-width="1.300"/><rect x="21" y="11.600" width="7.500" height="3" rx=".8" fill="#b4511a" stroke="#6a2a0a" stroke-width=".9"/><path d="M17.600 4.200h6.800l-1.400 6.200h-4z" fill="#d8e8ee" fill-opacity=".85" stroke="#4a5258" stroke-width="1.100" stroke-linejoin="round"/><path d="M18.800 6.600h4.400l-.9 3.600h-2.600z" fill="#e2c47d"/><rect x="27.200" y="4.800" width="2.200" height="7.200" rx=".8" fill="#4a5258" stroke="#14171a" stroke-width=".8"/><circle cx="28.600" cy="3" r="2" fill="#b9bec2" fill-opacity=".85"/><circle cx="25" cy="3" r="1.300" fill="#b9bec2" fill-opacity=".55"/><circle cx="24.800" cy="21" r="4.600" fill="#343d43" stroke="#14171a" stroke-width="1"/><path d="M20.800 19l8 4M20.800 23l8-4" stroke="#aab4ba" stroke-width="1.500" stroke-linecap="round"/><circle cx="24.800" cy="21" r="1.200" fill="#d3a845"/><path d="M19 19.500h-4.500v4" fill="none" stroke="#5d6a73" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 30c0-4 2.200-6.600 6.400-6.600S18 26 18 30c0 .5-.6.800-1.400.800H6.400C5.600 30.800 5 30.500 5 30z" fill="#d6c99f" stroke="#7a6a3e" stroke-width="1.200" stroke-linejoin="round"/><path d="M9.800 23.400h3.200" stroke="#7a6a3e" stroke-width="1.800" stroke-linecap="round"/></svg>`;
// the double motor pump: two orange engines side by side on one frame, a flywheel each, two exhaust pipes with smoke, one shared amber fuel tank on top
const DOUBLE_ENGINE = (x) => `<rect x="${x}" y="14.500" width="11.500" height="12.500" rx="1.800" fill="#e8742a" stroke="#8c3a10" stroke-width="1.200"/><rect x="${x + 1.500}" y="12" width="8.500" height="2.800" rx=".8" fill="#b4511a" stroke="#6a2a0a" stroke-width=".8"/><circle cx="${x + 5.700}" cy="21.500" r="3.600" fill="#343d43" stroke="#14171a" stroke-width=".9"/><path d="M${x + 3.500} 20l4.400 3M${x + 3.500} 23l4.400-3" stroke="#aab4ba" stroke-width="1.300" stroke-linecap="round"/><circle cx="${x + 5.700}" cy="21.500" r="1" fill="#d3a845"/>`;
export const DOUBLE_PUMP_ICON = `<svg viewBox="0 0 32 32"><rect x="1" y="27" width="30" height="3" rx=".8" fill="#343d43" stroke="#14171a" stroke-width="1"/>${DOUBLE_ENGINE(2)}${DOUBLE_ENGINE(18.500)}<rect x="9" y="5.500" width="14" height="7" rx="1.500" fill="#d8e8ee" fill-opacity=".85" stroke="#4a5258" stroke-width="1.100"/><rect x="10.200" y="8" width="11.600" height="3.800" rx=".8" fill="#c9780f"/><rect x="3.500" y="6" width="2" height="6.500" fill="#4a5258"/><rect x="26.500" y="6" width="2" height="6.500" fill="#4a5258"/><circle cx="4.500" cy="3.600" r="2" fill="#b9bec2" fill-opacity=".85"/><circle cx="27.500" cy="3.600" r="2" fill="#b9bec2" fill-opacity=".85"/></svg>`;
export const PUMP_ICONS = { hand: PUMP_ICON, foot: FOOT_PUMP_ICON, motor: MOTOR_PUMP_ICON, motor2: DOUBLE_PUMP_ICON };
// the bailing scoop for slot 5 (until you own the pump): a big grey tin jug with a pouring lip and a side handle (the clay mug in slot 2 is small, brown and round)
export const PAIL_ICON = `<svg viewBox="0 0 32 32"><path d="M23 9.500c5-1 7.500 1.500 7.500 6s-3 7.500-8 7.500" fill="none" stroke="#4a5258" stroke-width="3" stroke-linecap="round"/><path d="M23 9.500c5-1 7.500 1.500 7.500 6s-3 7.500-8 7.500" fill="none" stroke="#b4bcc2" stroke-width="1.300" stroke-linecap="round"/><path d="M2 6.500l4.200 2.500L6 9.500h16l.7 17.200a2 2 0 0 1-2 2.100H8.300a2 2 0 0 1-2-2.100z" fill="#b4bcc2" stroke="#4a5258" stroke-width="1.400" stroke-linejoin="round"/><path d="M6.300 14.500h16.400M6.600 22h15.800" stroke="#7e888f" stroke-width="1.200"/><path d="M8.500 11v14" stroke="#e9eef1" stroke-width="1.600" stroke-linecap="round" opacity=".7"/><ellipse cx="14" cy="9.500" rx="8" ry="2" fill="#76927f" stroke="#4a5258" stroke-width="1.300"/></svg>`;

// slot 6, once you own the motor pump: the fuel can, a red jerrycan with the X pressing, a handle on top and a spout cap (its fuel shows as the amber bar)
export const CAN_ICON = `<svg viewBox="0 0 32 32"><path d="M9 9.500V6.500a1.500 1.500 0 0 1 1.500-1.500h7a1.500 1.500 0 0 1 1.500 1.500V9.500" fill="none" stroke="#7d2116" stroke-width="2.200"/><path d="M19.500 9l5-3.500" stroke="#7d2116" stroke-width="3" stroke-linecap="round"/><rect x="22.500" y="3" width="4.500" height="3.200" rx=".8" fill="#e6b23a" stroke="#7d2116" stroke-width="1" transform="rotate(35 24 4.500)"/><rect x="5" y="9" width="21" height="19" rx="2.200" fill="#cf3b2a" stroke="#7d2116" stroke-width="1.400"/><path d="M8.500 12.500l14 12M22.500 12.500l-14 12" stroke="#8e2a1e" stroke-width="1.500" stroke-linecap="round"/><rect x="7" y="11" width="17" height="15" rx="1.200" fill="none" stroke="#e8705e" stroke-width=".9"/></svg>`;

// slot 5 once the pump stands on the wall: your free hand (no pail), a red pump lever above it; the pump's sack shows as the bar
export const FREE_HAND_ICON = `<svg viewBox="0 0 32 32"><path d="M5 5.500L25 9" stroke="#8e2a22" stroke-width="3.200" stroke-linecap="round"/><path d="M5 5.500L25 9" stroke="#d1473b" stroke-width="1.700" stroke-linecap="round"/><g transform="translate(5.500 7) scale(.78)">${ICONS_HAND_PATH()}</g></svg>`;
// ... and for the foot and motor pumps the same free hand under a little wooden pedal / orange engine instead of the lever
export const FREE_HAND_ICONS = { hand: FREE_HAND_ICON,
  foot: `<svg viewBox="0 0 32 32"><path d="M3.500 8.500L26 3.500l1.800 3.600-22.400 5z" fill="#b98349" stroke="#5c3a1c" stroke-width="1.100" stroke-linejoin="round"/><rect x="10" y="9.600" width="9" height="3" rx="1" fill="#2a2c2e"/><g transform="translate(5.500 7) scale(.78)">${ICONS_HAND_PATH()}</g></svg>`,
  motor: `<svg viewBox="0 0 32 32"><rect x="6" y="3.500" width="13" height="7" rx="1.500" fill="#e8742a" stroke="#8c3a10" stroke-width="1"/><circle cx="23.500" cy="7" r="3.600" fill="#343d43" stroke="#14171a" stroke-width=".8"/><path d="M21.500 5.500l4 3M21.500 8.500l4-3" stroke="#aab4ba" stroke-width="1"/><rect x="8" y="1" width="2" height="3" fill="#4a5258"/><g transform="translate(5.500 7) scale(.78)">${ICONS_HAND_PATH()}</g></svg>`,
  motor2: `<svg viewBox="0 0 32 32"><rect x="2.500" y="3.500" width="10" height="7" rx="1.500" fill="#e8742a" stroke="#8c3a10" stroke-width="1"/><rect x="14.500" y="3.500" width="10" height="7" rx="1.500" fill="#e8742a" stroke="#8c3a10" stroke-width="1"/><circle cx="8" cy="7.500" r="2.600" fill="#343d43" stroke="#14171a" stroke-width=".7"/><circle cx="20" cy="7.500" r="2.600" fill="#343d43" stroke="#14171a" stroke-width=".7"/><rect x="4" y="1" width="2" height="3" fill="#4a5258"/><rect x="16.500" y="1" width="2" height="3" fill="#4a5258"/><rect x="25.500" y="3" width="4.500" height="4.500" rx="1" fill="#c9780f" stroke="#4a5258" stroke-width=".9"/><g transform="translate(5.500 7) scale(.78)">${ICONS_HAND_PATH()}</g></svg>`,
};

// the sandbag wall for slot 4: a short run of stacked burlap bags
const SANDBAG_ICON = `<svg viewBox="0 0 32 32"><g stroke="#5c4123" stroke-width="1.3" stroke-linejoin="round"><path d="M3 24c0-3 2-4.5 6-4.5h5c4 0 6 1.500 6 4.500v2c0 1.600-2 2.500-6 2.500H9c-4 0-6-.9-6-2.500z" fill="#c9a36a"/><path d="M15 24c0-3 2-4.500 6-4.500h2c4 0 6 1.500 6 4.500v2c0 1.600-2 2.500-6 2.500h-2c-4 0-6-.9-6-2.500z" fill="#b8925a"/><path d="M7 15.500c0-3 2-4.500 6-4.500h4c4 0 6 1.500 6 4.500v2c0 1.600-2 2.500-6 2.500h-4c-4 0-6-.9-6-2.500z" fill="#d6b27a"/><path d="M11 7c0-2.500 2-3.500 5-3.500s5 1 5 3.500v1.500c0 1.400-2 2.200-5 2.200s-5-.8-5-2.200z" fill="#c9a36a"/></g></svg>`;

// the other walls: a pile of rough grey stones, a ridged grey sheet leaning with rust patches, a concrete block with a dark steel band
const WALL_ICONS = { sandbag: SANDBAG_ICON,
  stone: `<svg viewBox="0 0 32 32"><g stroke="#3d3b38" stroke-width="1.3" stroke-linejoin="round"><path d="M2.500 27l1-7 5-2.500 5 1.500 1 8z" fill="#8d8a84"/><path d="M14.500 28l-1-8 5-2.500 6 1 3.500 3-1 6.500z" fill="#a09d96"/><path d="M6 17l1.500-6 5-2 5 1.500 1 6-5 1.500z" fill="#98958e"/><path d="M13 9l2-5.500 5-.5 3.500 3.500-1 5-6 .5z" fill="#aeaba4"/></g><path d="M6.500 20l3-1M18 19l4 1M10.500 11l3 1" stroke="#625f5a" stroke-width="1" stroke-linecap="round"/></svg>`,
  metal: `<svg viewBox="0 0 32 32"><path d="M3 9l4-3 22 4v15l-4 4-22-4z" fill="#6c7378" stroke="#2c3033" stroke-width="1.300" stroke-linejoin="round"/><path d="M3 9l22 5v15M3 9v15" fill="none" stroke="#2c3033" stroke-width="1"/><g stroke="#aab2b7" stroke-width="1.500" stroke-linecap="round"><path d="M5 13l19 4.200M5 17l19 4.200M5 21l19 4.200"/></g><g stroke="#4a5055" stroke-width="1.500" stroke-linecap="round"><path d="M5 15l19 4.200M5 19l19 4.200"/></g><path d="M20 22l5-1.500v4l-3 1.500z" fill="#8a5a3a" fill-opacity=".8"/><circle cx="6.500" cy="10.500" r="1" fill="#2c3033"/></svg>`,
  giant: `<svg viewBox="0 0 32 32"><path d="M2 12l5-5h23v15l-5 5H2z" fill="#b9b2a6" stroke="#4a463f" stroke-width="1.400" stroke-linejoin="round"/><path d="M2 12h23l5-5M25 12v15" fill="none" stroke="#4a463f" stroke-width="1.200" stroke-linejoin="round"/><path d="M2 16.500h23l5-5v5l-5 5H2z" fill="#4f585d" stroke="#232a2e" stroke-width="1.100" stroke-linejoin="round"/><path d="M5 20.500l-1 .2M21 23l-1 .2" stroke="#b9b2a6" stroke-width="1.500"/><path d="M5 9.500h14" stroke="#e0dacf" stroke-width="1.300" stroke-linecap="round" opacity=".7"/></svg>`,
};

// sand tools for slot 3
export const TOOL_ICONS = {
  spoon: `<svg viewBox="0 0 32 32"><path d="M8 26L19 13" stroke="#9aa5ac" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="22.5" cy="9.5" rx="5" ry="6.5" transform="rotate(42 22.5 9.5)" fill="#c9d1d6" stroke="#5f6a70" stroke-width="1.3"/><ellipse cx="22.8" cy="9.2" rx="2.6" ry="3.6" transform="rotate(42 22.8 9.2)" fill="#e9cf8f"/></svg>`,
  toyShovel: `<svg viewBox="0 0 32 32"><path d="M6 27L17 15" stroke="#e5483b" stroke-width="3.2" stroke-linecap="round"/><path d="M15 12l7-7 6 6-7 7z" fill="#2f8fdc" stroke="#174e7a" stroke-width="1.3" stroke-linejoin="round"/><path d="M14.5 15.5l3-3 2 2-3 3z" fill="#f5c933"/></svg>`,
  shovel: `<svg viewBox="0 0 32 32"><path d="M5 28L18 15" stroke="#a8743f" stroke-width="2.8" stroke-linecap="round"/><path d="M3 27l3 3M3.5 30.5l3-3" stroke="#6b4524" stroke-width="2" stroke-linecap="round"/><path d="M16 13l6-6c2-2 6-2 7 1s-1 5-3 7l-6 6z" fill="#c4ccd1" stroke="#5f6a70" stroke-width="1.3" stroke-linejoin="round"/></svg>`,
  bucket: `<svg viewBox="0 0 32 32"><path d="M8 13c0-9 16-9 16 0" fill="none" stroke="#8d969c" stroke-width="1.6"/><path d="M6 12h20l-2.4 15a2 2 0 0 1-2 1.7H10.4a2 2 0 0 1-2-1.7z" fill="#3f9b6a" stroke="#1f5a3a" stroke-width="1.4" stroke-linejoin="round"/><ellipse cx="16" cy="12" rx="10" ry="2.2" fill="#e9cf8f" stroke="#1f5a3a" stroke-width="1.2"/></svg>`,
  barrow: `<svg viewBox="0 0 32 32"><path d="M4 11l5 11h13l4-11z" fill="#3f8f6a" stroke="#1f4f3a" stroke-width="1.4" stroke-linejoin="round"/><path d="M5 11c4-4 16-4 21 0z" fill="#e9cf8f" stroke="#8a6a35" stroke-width="1.2" stroke-linejoin="round"/><path d="M22 20l8 3M22 22l6 4" stroke="#a8743f" stroke-width="2.4" stroke-linecap="round"/><circle cx="8" cy="25" r="4.2" fill="#2c3033" stroke="#15181a" stroke-width="1.2"/><circle cx="8" cy="25" r="1.4" fill="#9aa5ac"/></svg>`,
};

export function createHotbar() {
  const el = document.createElement('div');
  el.id = 'hotbar';
  el.innerHTML = `<style>
    #hotbar { position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%); display: flex; gap: 8px; z-index: 5;
      font-family: "Trebuchet MS", system-ui, sans-serif; pointer-events: none; }
    #hotbar .slot { position: relative; width: 58px; height: 58px; border-radius: 10px; background: rgba(30,45,50,.55);
      border: 2px solid rgba(255,255,255,.18); display: grid; place-items: center; transition: transform .12s, border-color .12s; }
    #hotbar .slot svg { width: 36px; height: 36px; }
    #hotbar .slot .icon { display: grid; place-items: center; }
    /* the two counters sit outside the slot row (absolute), so the six slots stay centred on screen: sand on the left, treasure on the right */
    #hotbar .carry, #hotbar .treas { position: absolute; top: 50%; transform: translateY(-50%); white-space: nowrap; display: flex; align-items: center; gap: 4px; padding: 4px 9px 4px 5px;
      border-radius: 10px; background: rgba(30,45,50,.55); color: #fff; font-weight: 700; font-size: 14px; text-shadow: 0 1px 2px #000; }
    #hotbar .carry { right: 100%; margin-right: 14px; } #hotbar .treas { left: 100%; margin-left: 14px; }
    #hotbar .carry svg, #hotbar .treas svg { width: 28px; height: 28px; }
    #hotbar .treas.full .n { color: #ffd24a; }
    #hotbar .slot.sel { border-color: #ffe08a; transform: translateY(-4px); background: rgba(30,45,50,.72); }
    #hotbar .slot.locked { opacity: .5; }
    #hotbar .slot.placed .icon { opacity: .35; filter: grayscale(.6); }
    #hotbar .gcount { position: absolute; right: 5px; bottom: 3px; font-size: 13px; font-weight: 700; color: #fff; text-shadow: 0 1px 2px #000; display: none; }
    #hotbar .gcount.empty { color: #ff9a8a; }
    #hotbar .key { position: absolute; left: 5px; top: 2px; font-size: 11px; color: rgba(255,255,255,.75); }
    #hotbar .count { position: absolute; right: 6px; bottom: 3px; font-size: 13px; font-weight: 700; color: #fff; text-shadow: 0 1px 2px #000; }
    /* one dot per sip, never touching the slot border: at most 4 to a row (6 and 8 sips wrap into two rows of 3 and 4) and centred */
    #hotbar .sips { position: absolute; left: 50%; bottom: 5px; transform: translateX(-50%); display: grid; grid-template-columns: repeat(var(--cols, 3), 5px); gap: 2px 3px; }
    #hotbar .sips b { width: 5px; height: 5px; border-radius: 50%; background: rgba(255,255,255,.25); }
    #hotbar .sips b.full { background: #6cc6ea; }
    #hotbar .sips.salt b.full { background: #8aa592; }
    #hotbar .slot.rows2 .icon { transform: translateY(-6px); }
    #hotbar .slot.rows2 svg { width: 32px; height: 32px; }
    #hotbar .pumpbar { position: absolute; left: 8px; right: 8px; bottom: 4px; height: 6px; border-radius: 3px; background: rgba(255,255,255,.22); overflow: hidden; display: none; }
    #hotbar .pumpbar i { display: block; height: 100%; width: 0; background: #3f9fc9; }
    #hotbar .fuelbar { position: absolute; left: 8px; right: 8px; bottom: 12px; height: 3px; border-radius: 2px; background: rgba(255,255,255,.22); overflow: hidden; display: none; }
    #hotbar .fuelbar i { display: block; height: 100%; width: 0; background: #f0a020; }
    /* the fuel can (slot 6): its fuel as the amber bar and the number */
    #hotbar .canfuel { position: absolute; top: 2px; right: 4px; display: none; color: #ffd27a; font-size: 11px; font-weight: 700; text-shadow: 0 1px 2px #000, 0 0 3px #000; }
    #hotbar .slot.canout .canfuel { display: block; }
    #hotbar .slot.canout .fuelbar { bottom: 5px; height: 6px; }
    #hotbar .slot.haspump .pumpbar { display: block; }
    #hotbar .slot.hasfuel .fuelbar { display: block; }
    #hotbar.shake .slot.sel { animation: hb-shake .3s; }
    @keyframes hb-shake { 25% { transform: translate(-3px,-4px); } 75% { transform: translate(3px,-4px); } }
  </style>` + SLOTS.map((s) => `<div class="slot ${s.id === 'tool' || s.id === 'wall' || s.id === 'pump' || s.id === 'can' || s.id === 'gun' ? 'locked' : ''}" data-id="${s.id}"><span class="key">${s.key}</span><span class="icon">${ICONS[s.id]}</span>${
    s.id === 'gun' ? '<span class="gcount"></span>' : s.id === 'hands' ? `<span class="count"></span><span class="sips salt handsips" style="display:none">${'<b></b>'.repeat(HAND_SEA)}</span>` : s.id === 'tool' ? '<span class="count"></span>' : s.id === 'pump' ? `<span class="sips salt pailsips" style="display:none">${'<b></b>'.repeat(SCOOP_SIPS)}</span><span class="pumpbar"><i></i></span><span class="fuelbar"><i></i></span>` : s.id === 'can' ? '<span class="fuelbar"><i></i></span><span class="canfuel"></span>' : s.id === 'mug' ? `<span class="sips mugsips">${'<b></b>'.repeat(MUG_SIPS)}</span>` : ''}</div>`).join('');
  document.body.append(el);
  const slots = [...el.querySelectorAll('.slot')];
  const counts = [...el.querySelectorAll('.count')], sipBox = el.querySelector('.mugsips'), pailBox = el.querySelector('.pailsips'), handBox = el.querySelector('.handsips');
  const toolSlot = el.querySelector('[data-id="tool"]'), wallSlot = el.querySelector('[data-id="wall"]'), pumpSlot = el.querySelector('[data-id="pump"]'), canSlot = el.querySelector('[data-id="can"]'), gunSlot = el.querySelector('[data-id="gun"]'), gunBadge = gunSlot.querySelector('.gcount');
  const handSlot = el.querySelector('[data-id="hands"] .icon'), mugSlot = el.querySelector('[data-id="mug"] .icon'), mugSlotEl = el.querySelector('[data-id="mug"]');
  // carry counter, left of the slots: what you carry sand in, and how full it is
  const carryBox = document.createElement('div');
  carryBox.className = 'carry'; carryBox.innerHTML = '<span class="icon"></span><span class="n"></span>';
  el.prepend(carryBox);
  // treasure counter, right of the slots: finds in your bag / what the net holds
  const treasBox = document.createElement('div');
  treasBox.className = 'treas'; treasBox.innerHTML = `<span class="icon">${TREASURE_ICONS.chest}</span><span class="n"></span>`;
  el.append(treasBox);
  let gunShown = null, canShown = null, toolShown = null, wallShown = null, pumpShown = null, gloveShown = null, mugShown = null, carryShown = null;
  let sips = [...sipBox.querySelectorAll('b')];
  const pailDots = [...pailBox.querySelectorAll('b')], handDots = [...handBox.querySelectorAll('b')];
  /** Rows of dots: one row up to 5 sips, two rows beyond (never wider than 4 dots, so there is a clear margin to the slot border). */
  const cols = (n) => (n > 5 ? Math.ceil(n / 2) : n);
  /** A dot per sip; a half-drunk sip shows as a fainter dot. */
  const fillDots = (list, amount) => list.forEach((b, i) => {
    const part = Math.max(0, Math.min(1, amount - i));
    b.classList.toggle('full', part > 0);
    b.style.opacity = part > 0 && part < 1 ? String(0.35 + 0.65 * part) : '';
  });
  sipBox.style.setProperty('--cols', String(cols(MUG_SIPS)));
  let shakeTimer = 0;
  return {
    update({ slot, carried, mugSips, wall = null, wallPlaced = false, pump = false, pumpKind = 'hand', pumpPlaced = false, sackSips = 0, sackMax = PUMP_TANK, fuel = -1, fuelMax = 10, can = 0, canMax = 10, motor = false, pailSips = 0, handSips = 0, sack = 0, sackOwned = false, toolLoad = 0, mugMax = MUG_SIPS, tool = null, toolOut = false, glove = true, mug = 'mug', carry = 'one', carryMax = 2, bag = 0, bagMax = 1, gun = false, gunAmmo = 0, gunMag = 6 }) {
      treasBox.querySelector('.n').textContent = `${bag} / ${bagMax}`; treasBox.classList.toggle('full', bag >= bagMax);
      if (glove !== gloveShown) { gloveShown = glove; handSlot.innerHTML = glove ? ICONS.hands : HAND_BARE; }
      if (mug !== mugShown) { mugShown = mug; mugSlot.innerHTML = MUG_ICONS[mug] || ICONS.mug; }
      // the counter only ever shows the SACK once you own it (sack sand / sack max, whatever is in your hand); the tool's load is the badge on slot 3.
      // Without the sack it is the single hands pool (hands icon, carried / limit).
      if (carry !== carryShown) { carryShown = carry; carryBox.querySelector('.icon').innerHTML = CARRY_ICONS[carry]; }
      carryBox.querySelector('.n').textContent = `${Math.floor((sackOwned ? sack : carried) + 1e-6)} / ${carryMax}`;
      if (tool !== toolShown) {
        // padlock until you own a tool, then that tool's picture
        toolShown = tool;
        toolSlot.querySelector('.icon').innerHTML = tool ? TOOL_ICONS[tool] : ICONS.tool;
        toolSlot.classList.toggle('locked', !tool);
      }
      // slot 4: padlock until you buy the wall, then the sandbag wall (dimmed once it stands).
      // Slot 5: unlocked with the wall: the bailing scoop (its scoop as dots) until you own the hand pump, then the pump while you carry it
      // and your free hand once it stands on the wall (its sack as a bar either way).
      const wallLook = !wall ? 'lock' : (wallPlaced ? 'placed:' : 'wall:') + wall;
      if (wallLook !== wallShown) {
        wallShown = wallLook;
        wallSlot.querySelector('.icon').innerHTML = wallLook === 'lock' ? ICONS.wall : WALL_ICONS[wall] || SANDBAG_ICON;
        wallSlot.classList.toggle('locked', !wall);
        wallSlot.classList.toggle('placed', wallLook.startsWith('placed'));
      }
      const pumpLook = pump ? (pumpPlaced ? 'hand' : 'pump') : wall ? 'pail' : 'lock', pumpKey = pumpLook + (pumpLook === 'pump' || pumpLook === 'hand' ? pumpKind : '');
      if (pumpKey !== pumpShown) {
        pumpShown = pumpKey;
        pumpSlot.querySelector('.icon').innerHTML = pumpLook === 'lock' ? ICONS.pump : pumpLook === 'hand' ? FREE_HAND_ICONS[pumpKind] || FREE_HAND_ICON : pumpLook === 'pail' ? PAIL_ICON : PUMP_ICONS[pumpKind] || PUMP_ICON;
        pumpSlot.classList.toggle('locked', pumpLook === 'lock');
        pumpSlot.classList.toggle('haspump', !!pump);
        pailBox.style.display = pumpLook === 'pail' ? '' : 'none';
      }
      if (pumpLook === 'pail') fillDots(pailDots, pailSips);
      handBox.style.display = handSips > 0 ? '' : 'none'; fillDots(handDots, handSips); // seawater cupped in your hands
      if (pump) pumpSlot.querySelector('.pumpbar i').style.width = `${Math.max(0, Math.min(1, sackSips / sackMax)) * 100}%`;
      // a motor pump carried shows its own fuel as a thin amber bar over the sack bar
      pumpSlot.classList.toggle('hasfuel', pump && fuel >= 0);
      if (pump && fuel >= 0) pumpSlot.querySelector('.fuelbar i').style.width = `${Math.max(0, Math.min(1, fuel / fuelMax)) * 100}%`;
      // slot 6: padlock until you own the motor pump, then the fuel can with its fuel as the amber bar and the number
      const canLook = motor ? 'can' : 'lock';
      if (canLook !== canShown) {
        canShown = canLook;
        canSlot.querySelector('.icon').innerHTML = motor ? CAN_ICON : ICONS.can;
        canSlot.classList.toggle('locked', !motor);
        canSlot.classList.toggle('hasfuel', motor); canSlot.classList.toggle('canout', motor);
      }
      if (motor) {
        canSlot.querySelector('.fuelbar i').style.width = `${Math.max(0, Math.min(1, can / canMax)) * 100}%`;
        canSlot.querySelector('.canfuel').textContent = String(Math.round(can * 10) / 10);
      }
      // slot 7: padlock until you own the sand gun, then the gun with its balls left in the magazine as the badge (8/10)
      if (gun !== gunShown) { gunShown = gun; gunSlot.querySelector('.icon').innerHTML = gun ? GUN_ICON : ICONS.gun; gunSlot.classList.toggle('locked', !gun); gunBadge.style.display = gun ? 'block' : 'none'; }
      if (gun) { gunBadge.textContent = `${gunAmmo}/${gunMag}`; gunBadge.classList.toggle('empty', gunAmmo < 1); }
      slots.forEach((s, i) => s.classList.toggle('sel', i === slot));
      const c = Math.floor(carried + 1e-6);
      // the sand count shows on whatever is holding the sand (the selected hands or tool slot)
      // with the sand sack each store keeps its own badge: slot 1 shows the sack's sand (even with something else out), slot 3 the tool's load
      const badge = (n) => (n > 1e-6 ? String(Math.max(1, Math.floor(n + 1e-6))) : '');
      counts.forEach((el) => {
        const i = slots.indexOf(el.parentElement);
        el.textContent = sackOwned ? (i === 0 ? badge(sack) : i === 2 ? badge(toolLoad) : '') : (carried > 0 && i === slot ? String(Math.max(1, c)) : '');
      });
      if (sips.length !== mugMax) {
        sipBox.innerHTML = '<b></b>'.repeat(mugMax); sips = [...sipBox.querySelectorAll('b')];
        sipBox.style.setProperty('--cols', String(cols(mugMax))); mugSlotEl.classList.toggle('rows2', mugMax > 5);
      }
      fillDots(sips, mugSips);
    },
    /** Little shake of the selected slot when a switch is refused. */
    shake() {
      el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
      clearTimeout(shakeTimer); shakeTimer = setTimeout(() => el.classList.remove('shake'), 320);
    },
    setVisible(on) { el.style.display = on ? '' : 'none'; },
  };
}
