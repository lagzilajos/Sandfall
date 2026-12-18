// Workbench upgrades (the skill tree). Pure rules, no DOM. For now upgrades are paid with sand delivered to the
// bench (the "bank"); money from the steam loop replaces that later.
import { PILE_RATE, CARRY_MAX, THROW_AMOUNT, THROW_RADIUS, WADE_DIST, MUG_SIPS, WALL_RADIUS, WALL_WATER, FURNACE_MAX, RESERVE_MAX, TREASURE, PUMPS, PUMP_STEPS_FOR_SALE, FUEL, HUT_KEY_PRICE, PILE_MAX, MACHINE, RADAR, lookAtStep } from '../config.js';
import { cauldronStats } from './cauldron.js';
import { newGunShop, sanitizeGunShop, gunStats } from './gun.js';

/** Each branch: levels[0] is what you start with; costs[i] buys levels[i + 1]. */
export const BRANCHES = [
  {
    id: 'crack', title: 'Hourglass crack', unit: 'sand / min',
    levels: [
      { name: 'Hairline crack', pileRate: PILE_RATE },
      // designer change 2026-12-18: every step gives more sand (was 0.25 / 0.45 / 0.75 / 1.2 / 2) and two more steps, for the boss's vortex (3000 + 6000 sand)
      { name: 'Small crack', pileRate: 0.4 },
      { name: 'Wider crack', pileRate: 0.8 },
      { name: 'Second crack', pileRate: 1.5 },
      { name: 'Split glass', pileRate: 2.5 },
      { name: 'Broken bottom', pileRate: 4 },
      { name: 'Shattered glass', pileRate: 6 },
      { name: 'Sand geyser', pileRate: 10 },
    ],
    costs: [4, 12, 30, 70, 150, 300, 600],
    value: (l) => l.pileRate,
    show: (l) => `${Math.round(l.pileRate * 60)} sand / min`,
  },
  {
    // Sand tools (design §7.3, with the carry ladder merged in, designer request): each step lets you carry more and
    // throw more. Hands throw from slot 1; from the spoon on, the tool sits in slot 3. The workbench (paid with sand)
    // goes up to the toy shovel; everything after it is bought with money in the shop (SHOP_TOOLS).
    id: 'tool', title: 'Sand tools',
    levels: [
      { name: 'One hand', glove: false, carryLook: 'one', carryMax: CARRY_MAX, tool: null, handAmount: THROW_AMOUNT, handRadius: THROW_RADIUS, toolAmount: 0, toolRadius: 0, toolCarry: 0 },
      { name: 'Both hands', glove: false, carryLook: 'both', carryMax: 4, tool: null, handAmount: 2, handRadius: 1.4, toolAmount: 0, toolRadius: 0, toolCarry: 0 },
      { name: 'Work gloves', glove: true, carryLook: 'both', carryMax: 5, tool: null, handAmount: 3, handRadius: 1.5, toolAmount: 0, toolRadius: 0, toolCarry: 0 },
      { name: 'Spoon', glove: true, carryLook: 'both', carryMax: 5, tool: 'spoon', handAmount: 3, handRadius: 1.5, toolAmount: 4, toolRadius: 1.7, toolCarry: 6 },
      { name: 'Toy shovel', glove: true, carryLook: 'both', carryMax: 5, tool: 'toyShovel', handAmount: 3, handRadius: 1.5, toolAmount: 5, toolRadius: 1.9, toolCarry: 8 },
    ],
    costs: [3, 6, 12, 25],
    value: (l) => (l.tool ? l.toolCarry : l.carryMax),
    show: (l) => `carry ${l.tool ? l.toolCarry : l.carryMax} · throw ${l.tool ? l.toolAmount : l.handAmount}`, // bare hands top out at 5 (gloves); a tool carries its own load
  },
  {
    id: 'boots', title: 'Boots', unit: 'm', station: 'closet', // the closet in the shop hut (§7.22)
    levels: [
      { name: 'Bare feet', wadeDist: WADE_DIST, speedMult: 1, swimMult: 1, bootsLook: 'bare' },
      { name: 'Sandals', wadeDist: 1.2, speedMult: 1.08, swimMult: 1.06, bootsLook: 'sandals' },
      { name: 'Rubber boots', wadeDist: 2, speedMult: 1.16, swimMult: 1.12, bootsLook: 'rubber' },
      { name: 'Wading boots', wadeDist: 3, speedMult: 1.24, swimMult: 1.18, bootsLook: 'waders' },
    ],
    costs: [5, 18, 45],
    value: (l) => l.wadeDist,
    show: (l) => `wade ${l.wadeDist} m out` + (l.speedMult > 1 ? ` · +${Math.round((l.speedMult - 1) * 100)}% speed · +${Math.round((l.swimMult - 1) * 100)}% swim` : ''),
  },
  {
    id: 'mug', title: 'Mug', unit: 'sips',
    levels: [
      { name: 'Small mug', mugSips: MUG_SIPS, mugLook: 'mug' },
      { name: 'Big mug', mugSips: 4, mugLook: 'bigMug' },
      { name: 'Water bottle', mugSips: 6, mugLook: 'bottle' },
      { name: 'Canteen', mugSips: 8, mugLook: 'canteen' },
    ],
    costs: [5, 16, 40],
    value: (l) => l.mugSips,
    show: (l) => `${l.mugSips} sips`,
  },
  {
    // The wall (design §7.5 / §7.16): an octagon placed in the water touching your land (hotbar slot 4). Level 0 = no wall.
    // The sandbag wall is sold for sand at the outside workbench so you can have one before the hut key; stone, metal and the giant octagon
    // are sold for coins at the wall bench inside the hut (§7.22). `wallMaxDepth` is the deepest water it can be placed in (metres).
    id: 'wall', title: 'Wall',
    levels: [
      { name: 'No wall', wall: null, wallRadius: 0, wallWater: 0, wallMaxDepth: 0 },
      { name: 'Sandbag wall', wall: 'sandbag', wallRadius: WALL_RADIUS, wallWater: WALL_WATER, wallMaxDepth: 1.5 },
      { name: 'Stone wall', wall: 'stone', wallRadius: 4, wallWater: 62, wallMaxDepth: 3, station: 'wallbench', currency: 'coins' },
      { name: 'Metal wall', wall: 'metal', wallRadius: 5, wallWater: 98, wallMaxDepth: 5, station: 'wallbench', currency: 'coins' },
      { name: 'Giant octagon', wall: 'giant', wallRadius: 7, wallWater: 191, wallMaxDepth: 8, station: 'wallbench', currency: 'coins' },
    ],
    costs: [20, 150, 500, 1500],
    value: (l) => l.wallRadius || 0,
    show: (l) => (l.soon ? 'coming soon' : l.wall ? `octagon ${l.wallRadius} m · ${l.wallMaxDepth} m deep` : 'nothing to place yet'),
  },
  {
    // The suit (designer change 2026-12-16, spec §7.6): sold at the closet. It slows how fast you dry out in the heat (thirstMult multiplies the thirst drain).
    id: 'suit', title: 'Suit', station: 'closet',
    levels: [
      { name: 'No suit', thirstMult: 1, suitLook: 'shirt' },
      { name: 'Light suit', thirstMult: 0.7, suitLook: 'light' },
      { name: 'Desert suit', thirstMult: 0.45, suitLook: 'desert' },
    ],
    costs: [40, 120],
    value: (l) => Math.round((1 - l.thirstMult) * 100),
    show: (l) => (l.thirstMult < 1 ? `you dry out ${Math.round((1 - l.thirstMult) * 100)}% slower` : 'just your clothes'),
  },
  {
    // The key to the shop hut's chained door (src/game/hut.js): paid from the bench's sand like the rest. Buying it puts the key in your hand
    // (main.js calls giveKey); the level stays owned after the door is unlocked.
    id: 'key', title: 'Hut key',
    levels: [
      { name: 'No key', hutKey: false },
      { name: 'Hut key', hutKey: true },
    ],
    costs: [HUT_KEY_PRICE],
    value: (l) => (l.hutKey ? 1 : 0),
    show: (l) => (l.hutKey ? 'opens the shop hut' : 'the shop hut is locked'),
  },
  {
    // The wheelbarrow (sold for coins at the hangar's work counter, only after the shop's Big sack): it replaces the sand tool in slot 3. Its tool fields override the
    // shop tool's in statsFor; you walk at `carrySlow` while it is out on land.
    id: 'barrow', title: 'Wheelbarrow', station: 'hangar', locked: (up) => barrowLocked(up),
    levels: [
      { name: 'No wheelbarrow' },
      { name: 'Wheelbarrow', tool: 'barrow', toolCarry: 60, toolAmount: 60, toolRadius: 4, carrySlow: 0.8, currency: 'coins' },
    ],
    costs: [1500],
    value: (l) => l.toolCarry || 0,
    show: (l) => (l.tool ? `carries ${l.toolCarry} · tips ${l.toolAmount} in ${l.toolRadius} m` : 'nothing to push yet'),
  },
  {
    // The machine key (hangar, coins; the id stays `machine` for old saves): the big machine stands in the hangar under a tarp from the moment the hangar opens;
    // the key takes the tarp off, then three ladders follow. Step 0 of each ladder comes with the key; the other three are bought.
    // Their numbers live in config MACHINE and are read through `machineStats`, not copied into statsFor.
    id: 'machine', title: 'Machine key', station: 'hangar', noStats: true,
    levels: [{ name: 'No key', v: 0 }, { name: 'Machine key', v: 1, currency: 'coins' }],
    costs: [MACHINE.price],
    value: (l) => l.v,
    show: (l) => (l.v ? 'the tarp is off: drive, suck sand, grab and drop' : 'the machine stays under its tarp'),
  },
  ...[['mbed', 'Bed', 'bed', ['Small bed', 'Bed 600', 'Bed 1200', 'Bed 2400'], 'sand'], ['mgrab', 'Grab', 'grab', ['Small grab', 'Grab 35', 'Grab 60', 'Pour pipe'], 'sand per grab'], ['mtank', 'Fuel tank', 'tank', ['Small tank', 'Tank 200', 'Tank 400', 'Tank 800'], 'fuel'], ['mwater', 'Water tank', 'water', ['No water tank', 'Water tank 100', 'Water tank 200', 'Water tank 400'], 'sips']].map(([id, title, key, names, unit]) => ({
    id, title: `Machine ${title.toLowerCase()}`, unit, station: 'hangar', noStats: true, locked: (up) => machineLocked(up),
    levels: names.map((name, i) => ({ name, v: MACHINE[key][i], ...(id === 'mgrab' && i === 3 ? { pipe: true } : {}), ...(i > 0 ? { currency: 'coins' } : {}) })), // (the grab column's top step is the pour pipe: no jaws, sand pours straight from the bed)
    costs: MACHINE.costs[key],
    value: (l) => l.v,
    show: (l) => (l.pipe ? 'pours sand straight from the bed' : l.v === 0 && unit === 'sips' ? 'no water tank at the back' : `${l.v} ${unit}`),
  })),
  ...[['mreach', 'Arm reach', 'reach', ['Arm 6 m', 'Arm 9 m', 'Arm 13 m', 'Arm 18 m'], 'm'], ['mspeed', 'Crane speed', 'crane', ['Crane 1 s', 'Crane 0.7 s', 'Crane 0.5 s', 'Crane 0.35 s'], 's per grab'], ['mengine', 'Engine', 'engine', ['Engine 11', 'Engine 13', 'Engine 15', 'Engine 17'], 'm/s'], ['msuck', 'Suction', 'suck', ['Suction 15', 'Suction 25', 'Suction 40', 'Suction 60'], 'sand/s'], ['mwsuck', 'Water suction', 'wsuck', ['Water suction 8', 'Water suction 14', 'Water suction 22', 'Water suction 35'], 'sips/s']].map(([id, title, key, names, unit]) => ({
    // The crane bench's five ladders (coins, hangar's second station; locked without the machine key): how far the arm reaches, how fast it grabs, the top speed, the suction and the water hose's suction.
    id, title, unit, station: 'cranebench', noStats: true, locked: (up) => machineLocked(up),
    levels: names.map((name, i) => ({ name, v: MACHINE[key][i], ...(i > 0 ? { currency: 'coins' } : {}) })),
    costs: MACHINE.costs[key],
    value: (l) => (id === 'mspeed' ? 1 / l.v : l.v), // (a shorter grab time is better)
    show: (l) => `${l.v} ${unit}`,
  })),
  {
    // The treasure radar (hangar, coins; locked without the machine key): a round screen in the machine's cab, on the driver's right. Step 1 buys it, the rest widen its range (RADAR in config.js).
    id: 'mradar', title: 'Radar', unit: 'm', station: 'hangar', noStats: true, locked: (up) => machineLocked(up),
    levels: [{ name: 'No radar', v: 0 }, ...RADAR.ranges.map((r) => ({ name: `Radar ${r} m`, v: r, currency: 'coins' }))],
    costs: RADAR.prices,
    value: (l) => l.v,
    show: (l) => (l.v ? `finds on the seabed within ${l.v} m` : 'no screen in the cab yet'),
  },
  {
    // Crawler tracks instead of wheels (hangar, coins): a separate upgrade on top of the machine; the look comes from the three ladders only.
    id: 'mtrack', title: 'Tracks', station: 'hangar', noStats: true, locked: (up) => machineLocked(up),
    levels: [{ name: 'Wheels', v: 0 }, { name: 'Tracks', v: 1, currency: 'coins' }],
    costs: [MACHINE.trackCost],
    value: (l) => l.v,
    show: (l) => (l.v ? 'crawler tracks, turns faster' : 'four big wheels'),
  },
];
/** The machine's ladders (bed, grab, fuel tank, tracks and the crane bench's four) are only sold once you own the machine. */
/** Saves from when the radar was sold in the shop: its step moves to the hangar's `mradar` ladder (the higher of the two) once the machine key is owned; until then it stays stored in `shop.radar`, untouched. */
export function carryOverShopRadar(up) {
  if ((up.shop?.radar || 0) > 0 && !machineLocked(up)) { up.levels.mradar = Math.max(up.levels.mradar || 0, up.shop.radar); up.shop.radar = 0; }
}
export function machineLocked(up) { return (up?.levels?.machine || 0) < 1; }
/** The wheelbarrow is only sold once you own the shop's last sand-tool step, the Big sack. */
export function barrowLocked(up) { return (up?.shop?.tool || 0) < SHOP_TOOLS.length; }
/** Is branch `id` locked right now (its menu card shows 'Locked' and `buy` refuses)? */
export const branchLocked = (up, id) => !!byId[id]?.locked?.(up);
/** The next steps of the sand-tool ladder, sold for money in the shop (src/game/shop.js; prices in config SHOP_PRICES).
 *  up.shop.tool says how many you own (0..4); they come after the workbench's last step, in order.
 *  Wheelbarrow, sand cannon, truck and the big machine follow later. */
export const SHOP_TOOLS = [
      { name: 'Shovel', glove: true, carryLook: 'both', carryMax: 5, tool: 'shovel', handAmount: 3, handRadius: 1.5, toolAmount: 8, toolRadius: 2.3, toolCarry: 10 },
      { name: 'Sand sack', glove: true, carryLook: 'sack', carryMax: 20, tool: 'shovel', handAmount: 3, handRadius: 1.5, toolAmount: 8, toolRadius: 2.3, toolCarry: 10 },
      { name: 'Bucket', glove: true, carryLook: 'sack', carryMax: 20, tool: 'bucket', handAmount: 3, handRadius: 1.5, toolAmount: 12, toolRadius: 2.8, toolCarry: 24 },
      { name: 'Big sack', glove: true, carryLook: 'bigsack', carryMax: 30, tool: 'bucket', handAmount: 3, handRadius: 1.5, toolAmount: 12, toolRadius: 2.8, toolCarry: 24 },
];

const byId = Object.fromEntries(BRANCHES.map((b) => [b.id, b]));

/** The stations that sell upgrades, each with its own menu (all pay from the one sand bank that F fills at the outside workbench):
 *  the workbench outside the hut, and the wall bench and the closet inside it (§7.22). `columns` are branch ids, in order. */
export const STATIONS = {
  bench: { title: 'Workbench', columns: ['crack', 'tool', 'mug', 'wall'] }, // the Hut key is a small buy row at the bottom of this menu (skillTree.js), not a column
  wallbench: { title: 'Wall bench', columns: ['wall'] },
  closet: { title: 'Closet', columns: ['boots', 'suit'] },
  hangar: { title: 'Hangar', columns: ['barrow', 'mbed', 'mgrab', 'mtank', 'mwater', 'mradar', 'mtrack'] },
  cranebench: { title: 'Crane bench', columns: ['mreach', 'mspeed', 'mengine', 'msuck', 'mwsuck'] }, // the bench with the crane arm and the engine, inside the hangar
};
/** Which station sells level `i` of branch `b`: the level's own `station`, else the branch's, else the workbench. */
export const levelStation = (b, i) => b.levels[i]?.station || b.station || 'bench';
/** The level indices of branch `id` that a station shows (e.g. the wall: 0..1 at the workbench, 2..4 at the wall bench). */
export function stationLevels(id, station) {
  const b = byId[id];
  return b.levels.map((_, i) => i).filter((i) => levelStation(b, i) === station);
}
/** What level `i` of branch `id` is paid with: 'coins' (the wallet) or the default 'sand' (the bank). */
export const levelCurrency = (id, i) => byId[id].levels[i]?.currency || 'sand';
/** The highest level of a branch that actually works (the `soon` cards after it can't be bought). */
export const maxLevel = (b) => { let m = b.levels.length - 1; while (m > 0 && b.levels[m].soon) m--; return m; };

export function newUpgrades() {
  // shop: what was bought with money. tool = shop tool steps owned (0..4, see SHOP_TOOLS); pump = the pump you own (0 none, 1 hand pump, 2 foot pump, 3 motor pump, 4 double motor pump, 5 giant pump);
  // net = treasure net steps owned (0..3, TREASURE.net in config.js: how many finds the bag holds); radar = LEGACY: the radar used to be sold in the shop; a save that owns it keeps its step here until the machine key is owned, then it moves to the hangar's `mradar` ladder; furnace = the evaporator ladders you own { size, speed, money, reserve }, the first three 0..5 and the reserve water tank 0..4 (FURNACE in config.js); cauldron = the four fuel cauldron ladders { size, recipe, can: 0..3, stir: 0..1 } (FUEL.upgrades)
  return { bank: 0, levels: Object.fromEntries(BRANCHES.map((b) => [b.id, 0])), shop: { tool: 0, pump: 0, net: 0, radar: 0, furnace: { size: 0, speed: 0, money: 0, reserve: 0 }, cauldron: { size: 0, recipe: 0, can: 0, stir: 0 }, gun: newGunShop() } }; // (shop.hangarKey = 1 appears once the Hangar key is bought: shop group 'key')
}

/** The numbers the game uses, from the current levels. */
export function statsFor(up) {
  const s = {};
  for (const b of BRANCHES) {
    if (b.noStats) continue; // the machine's ladders are read through machineStats
    const lvl = b.levels[Math.min(up.levels[b.id] || 0, b.levels.length - 1)];
    for (const [k, v] of Object.entries(lvl)) if (k !== 'name' && k !== 'soon' && k !== 'station' && k !== 'currency') s[k] = v;
  }
  const st = up.shop?.tool || 0;
  if (st > 0) for (const [k, v] of Object.entries(SHOP_TOOLS[Math.min(st, SHOP_TOOLS.length) - 1])) if (k !== 'name') s[k] = v; // the shop's steps look and work like the last workbench step, but more
  if ((up.levels?.barrow || 0) >= 1) for (const [k, v] of Object.entries(byId.barrow.levels[1])) if (k !== 'name' && k !== 'currency' && k !== 'station') s[k] = v; // the wheelbarrow replaces the shop tool's sand-tool fields (the sack stays)
  s.pumpStep = Math.max(0, Math.min(PUMPS.length, up.shop?.pump || 0)); // which pump of the ladder you own (0 = none)
  s.pump = s.pumpStep >= 1;
  s.cauldronOn = s.pumpStep >= 3; // the fuel cauldron stands in the work yard only once you own the motor pump (§7.21)
  s.netLevel = Math.max(0, Math.min(TREASURE.net.length, up.shop?.net || 0));
  s.radarRange = machineLocked(up) ? 0 : RADAR.ranges[Math.min(up.levels?.mradar || 0, RADAR.ranges.length) - 1] || 0; // metres the machine's radar reaches (0 = none)
  s.bagMax = s.netLevel > 0 ? TREASURE.net[s.netLevel - 1].capacity : TREASURE.bagStart; // how many treasure finds you can carry
  s.furnace = { size: up.shop?.furnace?.size || 0, speed: up.shop?.furnace?.speed || 0, money: up.shop?.furnace?.money || 0, reserve: up.shop?.furnace?.reserve || 0 };
  s.cauldronLevels = { size: 0, recipe: 0, can: 0, stir: 0, ...up.shop?.cauldron };
  s.gun = gunStats(up.shop?.gun); // { owned, magMax, zoom, hasScope, spread, interval, dmg, speed }: the sand gun
  s.cauldron = cauldronStats(up.shop?.cauldron); // { batch, recipe, canMax, auto, scale }: what the fuel cauldron does now
  s.machine = machineStats(up);
  s.pileMax = pileMax(up);
  return s;
}

/** The big machine's numbers from the levels: bed / grab / tank from their ladders, reach / crane time / speed / suction from the crane bench's ladders, the look from how many steps you bought in total (seven ladders). */
export function machineStats(up) {
  const lv = up?.levels || {}, owned = (lv.machine || 0) >= 1;
  const step = (id) => Math.max(0, Math.min(3, lv[id] || 0));
  const water = step('mwater'), bed = step('mbed'), grab = step('mgrab'), tank = step('mtank'), reach = step('mreach'), crane = step('mspeed'), engine = step('mengine'), suck = step('msuck'), wsuck = step('mwsuck');
  const sum = bed + grab + tank + reach + crane + engine + suck;
  const look = sum < MACHINE.lookAt[0] ? 0 : sum < MACHINE.lookAt[1] ? 1 : 2;
  const pipe = grab >= 3, g = pipe ? 0 : MACHINE.grab[grab], tracks = (lv.mtrack || 0) >= 1, speed = MACHINE.engine[engine], suckRate = MACHINE.suck[suck];
  return { owned, covered: !owned, look, tracks, turn: tracks ? MACHINE.trackTurn : MACHINE.turn, bedMax: MACHINE.bed[bed], grab: g, pipe, fuelMax: MACHINE.tank[tank], waterMax: MACHINE.water[water], waterStep: water, hoseLen: MACHINE.hose[water], waterRate: MACHINE.wsuck[wsuck], ...lookAtStep(MACHINE.looks[look], bed), bedStep: bed, dropRadius: pipe ? MACHINE.pipeRadius : 3 + 2 * (g - 20) / 80,
    reach: MACHINE.reach[reach], grabTime: MACHINE.crane[crane], pourRate: MACHINE.pourRate / MACHINE.crane[crane], speed, reverse: speed * MACHINE.reverse / MACHINE.speed, suckRate, fuelRate: suckRate * MACHINE.fuelRate / MACHINE.suckRate };
}
/** How high the hourglass pile can grow: PILE_MAX, or the machine's bed size once you own the machine and it is bigger. */
export function pileMax(up) { const m = machineStats(up); return m.owned ? Math.max(PILE_MAX, m.bedMax) : PILE_MAX; }

/** Cost of the next level of a branch, or null if it's maxed. */
export function nextCost(up, id) {
  const b = byId[id], l = up.levels[id];
  return l < b.costs.length ? b.costs[l] : null;
}

/** Buy the next level of a branch with banked sand (the one shared bank, whichever station you stand at), or for coins from `wallet` when the level's currency is 'coins'. `station` (optional) is the station whose menu was used:
 *  a level sold at another station is refused. Returns {ok} or {ok:false, reason:'max'|'locked'|'soon'|'station'|'poor'}. */
export function buy(up, id, station = null, wallet = null) {
  const cost = nextCost(up, id);
  if (cost === null) return { ok: false, reason: 'max' };
  if (branchLocked(up, id)) return { ok: false, reason: 'locked' };
  const b = byId[id], next = b.levels[up.levels[id] + 1];
  if (station && levelStation(b, up.levels[id] + 1) !== station) return { ok: false, reason: 'station' };
  if (next?.soon) return { ok: false, reason: 'soon' }; // not built yet
  if (levelCurrency(id, up.levels[id] + 1) === 'coins') { // coin levels are paid from the wallet
    if (!wallet || wallet.money + 1e-9 < cost) return { ok: false, reason: 'poor' };
    wallet.money = Math.max(0, wallet.money - cost);
    up.levels[id]++;
    if (id === 'machine') carryOverShopRadar(up); // (a radar bought in the shop before the machine key joins the hangar's radar now)
    return { ok: true };
  }
  if (up.bank + 1e-9 < cost) return { ok: false, reason: 'poor' };
  up.bank = Math.max(0, up.bank - cost);
  up.levels[id]++;
  return { ok: true };
}

/** Put all the sand in your hand into the bench. Returns how much was deposited. */
export function deposit(up, sand, key = 'carried') {
  const n = sand[key] || 0;
  up.bank += n;
  sand[key] = 0;
  return n;
}

/** Validate/repair loaded data: unknown branches dropped, levels clamped, bank non-negative. */
export function sanitizeUpgrades(d) {
  const up = newUpgrades();
  if (!d || typeof d !== 'object') return up;
  if (Number.isFinite(d.bank) && d.bank > 0) up.bank = d.bank;
  // the first version had a 'throw' ladder (pinch → big scoop): carry its level over to the tool ladder
  if (d.levels && d.levels.tool === undefined && Number.isInteger(d.levels.throw)) d = { ...d, levels: { ...d.levels, tool: d.levels.throw } };
  // saves from before Carry was merged into Sand tools: move the tool to its new step and refund the carry upgrades
  if (d.levels && d.levels.carry !== undefined) {
    const OLD_TOOL = [0, 2, 3, 4, 5, 7], OLD_CARRY_COSTS = [3, 10, 25, 60];
    const t = Number.isInteger(d.levels.tool) ? OLD_TOOL[Math.max(0, Math.min(5, d.levels.tool))] : 0;
    const c = Number.isInteger(d.levels.carry) ? Math.max(0, Math.min(4, d.levels.carry)) : 0;
    const refund = OLD_CARRY_COSTS.slice(0, c).reduce((a, b) => a + b, 0);
    const levels = { ...d.levels, tool: t }; delete levels.carry;
    up.bank += refund;
    d = { ...d, levels };
  }
  // the shovel, sand sack and bucket moved from the workbench to the (money) shop: refund their sand
  if (d.levels && Number.isInteger(d.levels.tool) && d.levels.tool > 4) {
    const OLD_COSTS = [3, 6, 12, 25, 45, 80, 150];
    up.bank += OLD_COSTS.slice(4, Math.min(7, d.levels.tool)).reduce((x, y) => x + y, 0);
  }
  for (const b of BRANCHES) {
    const l = d.levels?.[b.id];
    if (Number.isInteger(l)) up.levels[b.id] = Math.max(0, Math.min(maxLevel(b), l));
  }
  // bought in the shop (older saves have none); the shop tools only count on top of the last workbench step, the pump only with the wall
  if (d.shop && typeof d.shop === 'object') {
    const t = d.shop.tool;
    if (Number.isInteger(t) && up.levels.tool === BRANCHES.find((b) => b.id === 'tool').levels.length - 1) up.shop.tool = Math.max(0, Math.min(SHOP_TOOLS.length, t));
    if (Number.isInteger(d.shop.pump) && d.shop.pump >= 1 && up.levels.wall >= 1) up.shop.pump = Math.min(PUMP_STEPS_FOR_SALE, d.shop.pump); // (old saves: 1 = the hand pump)
    if (Number.isInteger(d.shop.gunKey) && d.shop.gunKey >= 1) up.shop.gunKey = 1; // the Gun shop key: 0..1 (older saves: none)
    if (Number.isInteger(d.shop.hangarKey) && d.shop.hangarKey >= 1) up.shop.hangarKey = 1; // the Hangar key: 0..1 (older saves: none)
    if (Number.isInteger(d.shop.net)) up.shop.net = Math.max(0, Math.min(TREASURE.net.length, d.shop.net)); // (older saves: no net)
    if (Number.isInteger(d.shop.radar)) up.shop.radar = Math.max(0, Math.min(RADAR.ranges.length, d.shop.radar)); // the old shop radar: 0..4, carried over to the hangar's radar below once the machine key is owned
    if (d.shop.furnace && typeof d.shop.furnace === 'object') { // (an older single-number furnace is ignored)
      for (const k of ['size', 'speed', 'money']) if (Number.isInteger(d.shop.furnace[k])) up.shop.furnace[k] = Math.max(0, Math.min(FURNACE_MAX, d.shop.furnace[k]));
      if (Number.isInteger(d.shop.furnace.reserve)) up.shop.furnace.reserve = Math.max(0, Math.min(RESERVE_MAX, d.shop.furnace.reserve)); // the reserve water tank: 0..4 (older saves: none)
    }
    up.shop.gun = sanitizeGunShop(d.shop.gun); // the sand gun and its mods (older saves: none)
    if (d.shop.cauldron && typeof d.shop.cauldron === 'object') { // (older saves: all zero)
      for (const k of Object.keys(up.shop.cauldron)) if (Number.isInteger(d.shop.cauldron[k])) up.shop.cauldron[k] = Math.max(0, Math.min(FUEL.upgrades[k].length, d.shop.cauldron[k]));
    }
  }
  if (up.levels.machine < 1) up.levels.mbed = up.levels.mgrab = up.levels.mtank = up.levels.mwater = up.levels.mtrack = up.levels.mradar = up.levels.mreach = up.levels.mspeed = up.levels.mengine = up.levels.msuck = up.levels.mwsuck = 0; // the machine's ladders only count on top of the machine
  carryOverShopRadar(up);
  if (up.levels.barrow >= 1 && barrowLocked(up)) up.levels.barrow = 0; // the wheelbarrow only counts on top of the Big sack
  return up;
}

/** How much sand you can hold right now: the sand tool in hand carries only what the tool itself holds (a sack doesn't add to it;
 *  the bucket is a container, so it holds its own 24); with your hands (or anything else) it is carryMax (the sack's 20, the big sack's 30 once you own it, whatever tool you buy after). */
export function carryLimit(stats, holding) {
  return holding === 'tool' ? stats.toolCarry : stats.carryMax;
}

/** Do you own the sand sack (shop tool step 2+)? Then it is its own store: slot 1 scoops into and throws from the sack
 *  (`sand.sack`, up to carryMax), the tool in slot 3 has its own load (`sand.carried`, up to toolCarry), and you can swap
 *  to the mug, wall or pump with sand in the sack. Without it there is a single pool (`sand.carried`). */
export const hasSack = (stats) => stats.carryLook === 'sack' || stats.carryLook === 'bigsack';
/** Which pool of `sand` the held item uses: 'sack' (slot 1 and every non-tool slot, once you own the sack) or 'carried'. */
export function poolKey(stats, holding) {
  return hasSack(stats) && holding !== 'tool' ? 'sack' : 'carried';
}
