// The shop (design §7.18): things bought with money. Pure rules, no DOM.
//   Sand tools continue the workbench ladder (Shovel → Sand sack → Bucket → Big sack, in order, after the Toy shovel);
//   the pump ladder (Hand pump → Foot pump → Motor pump → Double motor pump, Giant pump) needs the sandbag wall for its first step
//   and each step the one before it; a new pump replaces the old one; the furnace has three ladders (size, speed, money) of 5 steps and a reserve water tank ladder of 4 and the fuel cauldron four (pot size, recipe, can: 3 steps; self-stirring paddle: 1),
//   each step bought in order on its own ladder and paid in coins AND sand (the workbench's bank, `up.bank`).
//   the treasure net has 3 steps (Small net, Fishing net, Big net: how many finds the bag holds, TREASURE.net), each needing the one before.
// What you own is kept in `up.shop` ({ tool: 0..4, pump: 0..5, net: 0..3, furnace: { size, speed, money, reserve } }, see upgrades.js); money is `wallet.money`.
import { SHOP_PRICES, MACHINE, HANGAR_KEY_PRICE, GUN_KEY_PRICE, FURNACE, FURNACE_MAX, RESERVE_MAX, TREASURE, PUMPS, FUEL, GUN } from '../config.js';
import { cauldronStats } from './cauldron.js';
import { SHOP_TOOLS, BRANCHES, buy } from './upgrades.js';
import { sellOne, sellAll, bagCounts, bagValue } from './treasure.js';

const LAST_BENCH_TOOL = BRANCHES.find((b) => b.id === 'tool').levels.length - 1;

/** Everything on the shelf, in display order. `group` is the row it is shown in. */
export const SHOP_ITEMS = [
  { id: 'shovel', group: 'tool', step: 1, name: 'Shovel', price: SHOP_PRICES.shovel, icon: 'shovel', info: SHOP_TOOLS[0] },
  { id: 'sack', group: 'tool', step: 2, name: 'Sand sack', price: SHOP_PRICES.sack, icon: 'sack', info: SHOP_TOOLS[1] },
  { id: 'bucket', group: 'tool', step: 3, name: 'Bucket', price: SHOP_PRICES.bucket, icon: 'bucket', info: SHOP_TOOLS[2] },
  { id: 'bigsack', group: 'tool', step: 4, name: 'Big sack', price: SHOP_PRICES.bigsack, icon: 'bigsack', info: SHOP_TOOLS[3] },
];
PUMPS.forEach((p, i) => SHOP_ITEMS.push({ id: p.id, group: 'pump', step: i + 1, name: p.name, price: i === 0 ? SHOP_PRICES.pump : p.price, icon: p.look === 'hand' ? 'pump' : p.look, info: null, soon: !!p.soon, pump: p }));
TREASURE.net.forEach((n, i) => SHOP_ITEMS.push({ id: 'net' + (i + 1), group: 'net', step: i + 1, name: n.name, price: n.price, icon: 'net', stat: `carry ${n.capacity} finds` }));
// the Hangar key (group 'key', one step, coins AND banked sand): `up.shop.hangarKey` = 1 once bought; main.js then puts the key in your pocket
SHOP_ITEMS.push({ id: 'hangarKey', group: 'key', step: 1, name: 'Hangar key', price: HANGAR_KEY_PRICE.coins, sand: HANGAR_KEY_PRICE.sand, icon: 'hangarKey', stat: 'opens the hangar', flag: 'hangarKey' });
// the Gun shop key (group 'key', coins only): `up.shop.gunKey` = 1 once bought; main.js then puts the key in your pocket
SHOP_ITEMS.push({ id: 'gunKey', group: 'key', step: 1, name: 'Gun shop key', price: GUN_KEY_PRICE.coins, icon: 'hangarKey', stat: 'opens the gun shop', flag: 'gunKey' });
// the Truck key (designer change 2026-12-17: also sold here, coins, needs the Hangar key first): it is the SAME key as the hangar bench's `machine` step (`up.levels.machine`), bought through the same `buy` path
SHOP_ITEMS.push({ id: 'machineKey', group: 'key', step: 1, name: 'Truck key', price: MACHINE.price, icon: 'hangarKey', stat: 'unlocks the truck', needs: 'needs the Hangar key', flag: 'machineKey' });
// the sand gun (group 'gun'; `ladder` is owned | mag | scope | acc | rate | power): ids gun, mag1..3, scope1..2, acc1..3, rate1..3, power1..3. The gun costs coins and needs nothing; every mod needs the gun and the step before it.
const GUN_LADDERS = [
  { ladder: 'mag', id: 'mag', name: 'Magazine', prices: GUN.magPrices, stat: (i) => `${GUN.mag[i]} balls` },
  { ladder: 'scope', id: 'scope', name: 'Scope', prices: GUN.scopePrices, stat: (i) => `${GUN.scope[i]}x zoom` },
  { ladder: 'acc', id: 'acc', name: 'Accuracy', prices: GUN.accPrices, stat: (i) => `spread ${GUN.acc[i]}\u00b0` },
  { ladder: 'rate', id: 'rate', name: 'Fire rate', prices: GUN.ratePrices, stat: (i) => `a shot every ${GUN.rate[i]} s` },
  { ladder: 'power', id: 'power', name: 'Power', prices: GUN.powerPrices, stat: (i) => `${GUN.powerDmg[i]} dmg \u00b7 ${GUN.powerSpeed[i]} m/s` },
];
/** The gun shop's cards (designer 2026-12-17: the sand gun moved out of the shop counter into its own kiosk; same prices, same save `up.shop.gun`). */
export const GUN_SHOP_ITEMS = [];
GUN_SHOP_ITEMS.push({ id: 'gun', group: 'gun', ladder: 'owned', step: 1, name: 'Sand gun', price: GUN.price, icon: 'gun', stat: 'shoots sand balls at crabs' });
for (const l of GUN_LADDERS) l.prices.forEach((price, i) => GUN_SHOP_ITEMS.push({ id: l.id + (i + 1), group: 'gun', ladder: l.ladder, step: i + 1, name: l.name, price, icon: 'gun_' + l.ladder, stat: l.stat(i + 1) }));
/** What a gun ladder gives at a level (0 = the gun as bought), as the text on a card. */
export const gunText = (ladder, level) => GUN_LADDERS.find((l) => l.ladder === ladder).stat(level);
// the furnace: ids size1..size5, speed1..speed5, money1..money5 (group 'furnace', `ladder` says which)
const LADDER_NAME = { size: 'Pot size', speed: 'Fire speed', money: 'Coin rate', reserve: 'Water tank' };
const LADDER_STAT = { reserve: (v) => (v ? `holds ${v}` : 'none'), size: (v) => `tank ${v}`, speed: (v) => `${v} ${v === 1 ? 'sip' : 'sips'} / s`, money: (v) => `${v} ${v === 1 ? 'coin' : 'coins'} a sip` };
for (const ladder of ['size', 'speed', 'money']) {
  for (let step = 1; step <= FURNACE_MAX; step++) {
    const [price, sand] = FURNACE.prices[step - 1];
    SHOP_ITEMS.push({ id: ladder + step, group: 'furnace', ladder, step, name: `${LADDER_NAME[ladder]} ${step}`, price, sand, icon: ladder, stat: LADDER_STAT[ladder](FURNACE[ladder][step]) });
  }
}
// the reserve water tank (4th furnace ladder, 4 steps, none to start with): ids tank1..tank4, `ladder` is 'reserve'
for (let step = 1; step <= RESERVE_MAX; step++) {
  const [price, sand] = FURNACE.reservePrices[step - 1];
  SHOP_ITEMS.push({ id: 'tank' + step, group: 'furnace', ladder: 'reserve', step, name: `${LADDER_NAME.reserve} ${step}`, price, sand, icon: 'reserve', stat: LADDER_STAT.reserve(FURNACE.reserve[step]) });
}
// the fuel cauldron (§7.21): ids pot1..3, recipe1..3, can1..3, paddle1 (group 'cauldron'; `ladder` is size | recipe | can | stir)
const CA_NAME = { size: 'Bigger pot', recipe: 'Better recipe', can: 'Bigger can', stir: 'Self-stirring paddle' };
const CA_ID = { size: 'pot', recipe: 'recipe', can: 'can', stir: 'paddle' };
const CA_STAT = {
  size: (s) => `${s.batch} fuel a batch`, recipe: (s, n) => `per 10: sand ${FUEL.sandPer10[n]} · sea ${FUEL.seaPer10[n]} · drink ${FUEL.drinkPer10[n]}`, // (the config's per-10 numbers; a bigger pot rounds the water to whole sips)
  can: (s) => `can holds ${s.canMax}`, stir: (s) => (s.auto ? 'stirs by itself' : 'you stir by hand'),
};
for (const ladder of Object.keys(CA_ID)) {
  FUEL.upgrades[ladder].forEach(([price, sand], i) => {
    const step = i + 1;
    SHOP_ITEMS.push({ id: CA_ID[ladder] + step, group: 'cauldron', ladder, step, name: ladder === 'stir' ? CA_NAME[ladder] : `${CA_NAME[ladder]} ${step}`, price, sand, icon: 'ca_' + ladder, stat: CA_STAT[ladder](cauldronStats({ [ladder]: step }), step) });
  });
}
/** What a cauldron ladder gives at a level (0 = the start), as the text on a card. */
export const cauldronText = (ladder, level) => CA_STAT[ladder](cauldronStats({ [ladder]: level }), level);
/** What the four ladders give at a level, as the text on a card. */
export const furnaceText = (ladder, level) => LADDER_STAT[ladder](FURNACE[ladder][level]);
export const shopItem = (id) => SHOP_ITEMS.find((i) => i.id === id) || GUN_SHOP_ITEMS.find((i) => i.id === id) || null;

/** How many steps of an item's ladder you own. */
export function ownedSteps(up, item) {
  if (item.group === 'furnace' || item.group === 'cauldron' || item.group === 'gun') return up.shop?.[item.group]?.[item.ladder] || 0;
  if (item.id === 'machineKey') return up.levels?.machine || 0; // bought here or at the hangar bench: the same state
  if (item.group === 'key') return up.shop?.[item.flag] || 0;
  return up.shop?.[item.group] || 0;
}
export function owns(up, item) { return ownedSteps(up, item) >= item.step; }

/** The fuel cauldron stands in the work yard (and its shop section shows) once you own the motor pump, pump step 3. */
export const cauldronStands = (up) => (up.shop?.pump || 0) >= 3;

/** Can this be bought yet? true when the step before it is owned. */
export function unlocked(up, item) {
  if (item.id === 'machineKey') return !!up.shop?.hangarKey; // the truck key needs the Hangar key first
  if (item.group === 'key') return true; // always on the shelf
  if (item.group === 'tool') return item.step === 1 ? up.levels.tool >= LAST_BENCH_TOOL : (up.shop?.tool || 0) >= item.step - 1;
  if (item.group === 'gun') return item.ladder === 'owned' || (!!up.shop?.gun?.owned && ownedSteps(up, item) >= item.step - 1); // the mods need the gun and each the step before it
  if (item.group === 'cauldron' && !cauldronStands(up)) return false; // the cauldron's upgrades exist only once it stands (the motor pump)
  if (item.group === 'furnace' || item.group === 'cauldron' || item.group === 'net') return ownedSteps(up, item) >= item.step - 1; // each step needs the one before on its own ladder
  return item.step === 1 ? up.levels.wall >= 1 : ownedSteps(up, item) >= item.step - 1 && up.levels.wall >= 1; // the first pump needs the sandbag wall, each next one the pump before it
}

/** 'owned' | 'soon' (in the data, not for sale yet) | 'locked' | 'poor' | 'ready' ('poor': not enough coins, or for the furnace not enough banked sand) */
export function itemState(up, money, item) {
  if (owns(up, item)) return 'owned';
  if (item.soon) return 'soon';
  if (!unlocked(up, item)) return 'locked';
  if (money + 1e-9 < item.price || (item.sand && (up.bank || 0) + 1e-9 < item.sand)) return 'poor';
  return 'ready';
}

/** Which parts of an item's price you can't pay yet: `{ coins, sand }`, true = missing (sand is always false for items with no sand price). */
export function priceParts(up, money, item) {
  return { coins: money + 1e-9 < item.price, sand: !!item.sand && (up.bank || 0) + 1e-9 < item.sand };
}

/** Buy by id with wallet.money (and, for the furnace, sand from up.bank). Returns {ok:true} or {ok:false, reason:'unknown'|'owned'|'soon'|'locked'|'poor'}. */
export function buyItem(up, wallet, id) {
  const item = shopItem(id);
  if (!item) return { ok: false, reason: 'unknown' };
  const st = itemState(up, wallet.money, item);
  if (st !== 'ready') return { ok: false, reason: st };
  if (item.id === 'machineKey') { const r = buy(up, 'machine', 'hangar', wallet); return r.ok ? { ok: true } : { ok: false, reason: r.reason === 'max' ? 'owned' : r.reason }; } // exactly the hangar bench's purchase (pays, levels.machine = 1, carries the shop radar over)
  wallet.money -= item.price;
  if (item.sand) up.bank = Math.max(0, up.bank - item.sand);
  if (item.group === 'furnace' || item.group === 'cauldron' || item.group === 'gun') { if (!up.shop[item.group]) up.shop[item.group] = {}; up.shop[item.group][item.ladder] = item.step; } else if (item.group === 'key') up.shop[item.flag] = 1; else up.shop[item.group] = item.step;
  return { ok: true };
}

// ---- selling treasure (design §7.19): finds in the bag turn into coins at their value ----
export { bagCounts, bagValue };
/** Sell one find of a kind from the bag. Returns {ok:true, coins} or {ok:false}. */
export function sellFind(treasure, wallet, kind) { const coins = sellOne(treasure, wallet, kind); return coins > 0 ? { ok: true, coins } : { ok: false }; }
/** Sell everything in the bag. Returns {ok:true, coins} or {ok:false} when the bag is empty. */
export function sellEverything(treasure, wallet) { const coins = sellAll(treasure, wallet); return coins > 0 ? { ok: true, coins } : { ok: false }; }
