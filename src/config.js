// All tuning numbers live here.
export const PLANET_RADIUS = 1000; // sea-level radius, metres (400 put the horizon on the island edge)
export const GRID_N = 1280; // cells per cube-face edge (~1.23 m cells)
export const CHUNK_CELLS = 64; // cells per chunk edge (~79 m)
export const BEACH_HEIGHT = 0.3; // max height above sea level for thrown sand: level with the island's shore edge (well under the wall top)
export const LOD_FAR_DISTANCE = 120;
export const ISLAND_ANGLE = 0.04; // rad from north pole (+Y): 40 m island
// Outer edge of each ring but the last (rad from the pole; 1 rad = 1000 m): ring 0 ends 150 m out, then 310, 500, 800, 1300, 2100 m; ring 6 is the rest of the planet.
// (designer change 2026-12-26: seven rings, and close enough edges to see in the sea's colour)
export const RING_ANGLES = [0.15, 0.31, 0.5, 0.8, 1.3, 2.1];
export const EYE_HEIGHT = 1.7;
export const WALK_SPEED = 6;
export const SPRINT_SPEED = 10;
export const CARRY_MAX = 2; // bare hands: 2 sand (upgrades raise it later)
export const THROW_AMOUNT = 1; // one throw = a small bump
export const THROW_RADIUS = 1.2; // about 1-3 cells
export const THROW_RANGE = 3.5; // metres along your view (was 14; designer: a quarter of that)
export const PILE_RATE = 2 / 15; // a tiny crack: 2 sand every 15 s (hourglass upgrades speed it up)
export const PILE_MAX = 300;
// The big machine (hangar, phase 3): price, ladders (bed sand / grab sand / fuel tank; step 0 comes with the machine), the three looks and driving numbers
export const MACHINE = { price: 5000, bed: [300, 600, 1200, 2400], grab: [20, 35, 60, 100], tank: [100, 200, 400, 800], water: [0, 100, 200, 400],
  costs: { bed: [2000, 6000, 15000], grab: [2000, 6000, 15000], tank: [1500, 5000, 12000], reach: [2000, 6000, 15000], crane: [1500, 5000, 12000], engine: [2000, 6000, 15000], suck: [1500, 5000, 12000], water: [1200, 3000, 7000], wsuck: [1500, 5000, 12000] },
  // the crane bench's four ladders (hangar, coins; step 0 comes with the machine): arm reach (m), grab-and-drop time (s), top speed (m/s; reverse = speed * 5 / 11) and suction (sand/s; fuel suction = suck * 5 / 15)
  reach: [6, 9, 13, 18], crane: [1, 0.7, 0.5, 0.35], engine: [11, 13, 15, 17], suck: [15, 25, 40, 60], wsuck: [8, 14, 22, 35], hose: [0, 10, 15, 22], hoseRange: 1.8, vacuumLen: 10, vacuumReach: 3, vacuumAim: 1.3, pourReach: 2.5, pourAim: 0.9, chest: { size: 20, range: 1.8 }, sellRange: 30, // chest: the treasure chest on its shelf at the back holds `size` finds and works from `range` m (from its middle, on the ground); sellRange: the machine within this many metres of the shop hut's door sells the chest's finds at the counter too
  // vacuumLen: the sand vacuum's hose length (m; designer change 2026-12-18, on the truck's right side; E takes it, hold click at the hourglass pile sucks sand at `suck` rate), vacuumReach / vacuumAim: how far (m) from your eye and how close to the view ray (m) the pile's top must be; pourReach / pourAim: the same for the water hose's pour into the evaporator's funnel / reserve tank and the cauldron
  // wsuck: water suction (sips/s) of the hose at the water tank's reel (the crane bench's fifth column, `mwsuck`); hose: the hose's length (m) per water tank step (0 = no tank, no hose); hoseRange: metres from the reel where E takes / hangs up the hose

  looks: [{ radius: 1.5, eye: 2.77, cabRear: 0.3, post: { x: 0, z: 0.03 }, spot: { x: -2.02, z: -0.455 }, extMin: 1.37, cranePy: 3.82, eyeBack: 0.47, eyeSide: -0.1, bedGrow: [0, 0.15, 0.3, 0.45], body: { k: 1, deck: 1.27, hw: 0.95, hl: 1.4, tail: -2.64, front: 1.65, side: [1.43, 1.66], tk: 0.1, boxes: [[-0.25, -2.26, 0.35, 0.22, 1.76], [0.5, -2.16, 0.26, 0.2, 1.72], [0, -2.33, 0.7, 0.29, 1.2]], bed: [-1.94, -0.76, 0.5], cab: [0.3, 1.35, 0.85, 3.47], gear: [1.38, 2.208, 1.32] }, craneS: 0.9 }, { radius: 2.2, eye: 3.76, cabRear: 0.55, post: { x: 0, z: 0.17 }, spot: { x: -2.888, z: -0.442 }, extMin: 1.68, cranePy: 4.81, eyeBack: 0.59, eyeSide: -0.12, bedGrow: [0, 0.15, 0.3, 0.45], body: { k: 1.47, deck: 1.86, hw: 1.3, hl: 2.05, tail: -3.69, front: 2.45, side: [2.04, 2.4], tk: 0.147, boxes: [[-0.367, -3.127, 0.515, 0.323, 2.58], [0.735, -3.003, 0.382, 0.294, 2.522], [0, -3.234, 0.956, 0.426, 1.757]], bed: [-2.68, -0.79, 0.7], cab: [0.55, 1.9, 1.15, 4.46], gear: [1.968, 2.893, 1.933] }, craneS: 1.25 }, { radius: 3.2, eye: 4.76, cabRear: 0.9, post: { x: 0, z: -0.05 }, spot: { x: -4.264, z: -0.862 }, extMin: 2.09, cranePy: 5.88, eyeBack: 0.78, eyeSide: -0.146, bedGrow: [0, 0.03, 0.06, 0.09], body: { k: 2.13, deck: 2.36, hw: 2, hl: 3, tail: -5.156, front: 3.3, side: [2.98, 3.55], tk: 0.213, boxes: [[-0.532, -4.335, 0.745, 0.469, 3.404], [1.065, -4.179, 0.554, 0.426, 3.319], [0, -4.495, 1.524, 0.618, 2.211]], bed: [-3.71, -1.26, 0.9], cab: [0.9, 2.8, 1.55, 5.66], gear: [2.97, 3.716, 2.466] }, craneS: 1.8 }], // cranePy / craneS: the turret's height above the model's ground and the crane's size factor (render/machine.js builds the crane from them, game/machine.js works out how high the boom tip is); post: the crane post on the machine's model (x to the left, z forward; designer change 2026-12-17: it stands on a pedestal deck directly behind the cab, in front of the bed, on the centre line); spot: the ground at the right side, at the foot of the ladder, where you stand to climb into the crane seat (the seat sits on the pedestal to the column's right, eyeSide metres from the post, the operator facing backwards over the bed); extMin: the shortest arm reach from the post straight back for this look (keeps the grab clear of the operator's head: the grab stays hypot(eyeSide, extMin - eyeBack) from the eye); cabRear: z of the cab's rear wall (the cab can only be entered from there forwards, minus a 0.3 m slack); body.front / body.side [wheels, tracks] / -body.tail: the solid footprint you bump into (to the bumper, the widest running gear, the tail); bedGrow: the bed's growth per bed step as a share of the first step's length (designer change 2026-12-17; the giant's is capped by the hangar's back wall), see lookAtStep; eyeBack / eyeSide: the crane seat sits on the pedestal behind the column (eyeBack behind the post, eyeSide a little to the right), the bed / tail / wheels / chest are placed behind it (render/machine.js LOOKS[i].rs)
  craneExt: 3, craneExtMin: 0.7, pickTol: 0.25, craneExtSpeed: 2.4, craneYawSpeed: 0.7, craneLift: 0.3, craneLiftSpeed: 0.3, craneMoveCap: 1.45, craneLiftPitch: [0.1, 1.0], craneRise: 6, craneDrop: 2, craneDropSpeed: 1.2, craneDropStep: 0.4, craneRest: 0.1, craneCableMin: 0.35, seatRange: 1.3, lookAt: [5, 11], // craneExtMin: the arm's absolute shortest reach per unit of the crane's size (turret, column), the look's extMin / eyeBack shape it round the swing (game/machine.js extMinAt); pickTol: metres the jaws may hang above the sand and still pick; looks[i].body: the model's numbers the game needs (bed, cab, body, wheels; tests keep them equal to render/machine.js LOOKS), eyeBack: how far behind the post the operator's eye is, eyeSide: how far to the side (model x; negative = right) it is; craneDrop: the grab's default height above its resting spot (m; clamped to what the boom allows), craneDropSpeed: R / F in m/s at crane speed 1, craneDropStep: metres per mouse-wheel notch, craneRest: how high the jaws' tips rest above the ground (m), craneCableMin: shortest cable (x the crane size); lookAt: ladder steps bought (sum of the seven ladders) at which the medium and giant looks start; craneLift: the boom's lift 0..1 (default, rate per second at crane speed 1, boom pitch in rad at lift 0 and 1, tip height cap above the turret in units of the crane size)
  speed: 11, reverse: 5, turn: 1.4, trackCost: 4000, trackTurn: 1.9, burn: 1 / 30, grabFuel: 0.1, grabTime: 1, pourRate: 30, pipeRadius: 3, suckRate: 15, fuelRate: 5, waterRate: 8, unloadRate: 20, maxDepth: 0, range: 6 }; // pourRate: sand per second the pour pipe (the Machine grab column's top step, instead of the jaws) pours from the bed at crane speed 1 (x 1 / grabTime); pipeRadius: how wide that stream spreads where it lands; range: metres from the hourglass / cauldron / evaporator / open water (from the machine's edge) where hold-E works; water: sips the water tank at the back holds per step (designer change 2026-12-18: 0 / 100 / 200 / 400) (0 = none; the hangar's `mwater` column, costs.water), waterRate: sips per second the hose sucks seawater up at suction step 0 (burns fuel like sand; the crane bench's `mwsuck` ladder raises it), unloadRate: sips per second hold-E pours the tank into the evaporator (no fuel)
/** The look `lk` (a MACHINE.looks[i]) with its bed grown to bed-upgrade `step` 0..3 (designer change 2026-12-17: the bed gets longer with each step, towards the back: `lk.bedGrow[step]` x the first step's bed length). Everything behind the bed's front
 *  wall follows it back: the bed's rear end, the body's tail, the chest and the reel on the rear deck (the jaw-floor boxes), the rear wheels (the running gear's reach). Returns `lk` itself at step 0; pure, never changes `lk`. */
export function lookAtStep(lk, step = 0) {
  const b = lk.body, g = lk.bedGrow ? lk.bedGrow[Math.max(0, Math.min(lk.bedGrow.length - 1, step | 0))] : 0, dz = g * (b.bed[1] - b.bed[0]);
  if (!(dz > 0)) return lk;
  return { ...lk, body: { ...b, bed: [b.bed[0] - dz, b.bed[1], b.bed[2]], tail: b.tail - dz, boxes: (b.boxes || []).map(([x, z, hx, hz, top]) => [x, z - dz, hx, hz, top]), gear: [b.gear[0], b.gear[1] + dz, b.gear[2]] } };
}
export const SCOOP_RANGE = 7.5; // reach the pile from outside the base ring
export const WATER_MAX = 100;
export const DRAIN_BASE = 0.8;
export const PLAYER_SAND_MULT = 1.5;
export const GRASS_MULT = 0.5; // on the island's green grass you get thirsty at half speed
export const GRASS_HEIGHT = 0.45; // natural land higher than this is grass (lower is beach)
export const SHADE_RADIUS = 8;
export const POND_OFFSET = 15;
export const POND_RADIUS = 4;
export const MUG_SIPS = 3;
export const SIP_RESTORE = 15.9; // water bar points per sip (designer: a small drink, 12 → 15 → 15.5 → 15.9; the 8-sip canteen fills the bar)
export const SPAWN_OFFSET = 11;
export const INTERACT_RANGE = 3;
export const AUTOSAVE_SECONDS = 30;
export const SAVE_KEY = 'sandfall.save.v1';
export const MAX_DT = 0.1;
export const JUMP_SPEED = 4.2; // m/s → ~0.9 m jump
export const GRAVITY = 10;
export const ADMIN_RADIUS = 20;
export const WADE_DEPTH = 0.6; // you can wade into water this shallow...
export const WADE_DIST = 0.6; // ...only this many metres past the edge of land (boots will raise it)
// Falling in and swimming (part 4)
export const SWIM_SPEED = 2.0; // m/s
export const SWIM_SPRINT = 2.8; // m/s with Shift
export const SWIM_EYE_HEIGHT = 0.25; // camera height above the water while swimming (EYE_HEIGHT when walking)
export const SWIM_BOB = 0.05; // metres the camera bobs up and down while swimming
export const SWIM_BOB_HZ = 0.5;
export const SHALLOW_DEPTH = 1.2; // water shallower than this (ground deeper than WADE_DEPTH) you stand in instead of swimming
export const SHALLOW_SPEED = 2.2; // m/s walking on the sea floor in shallow water
// The thing in the sea (designer 2026-12-24): swim without a break for warnAfter s and a shadow circles under you; grabAfter s later a tentacle pulls you under.
export const SEAGRAB = {
  warnAfter: 3, grabAfter: 3, // s of swimming before the warning, then before the grab (designer 2026-12-24)
  wadeGrace: 2, // s of standing in the shallows before the count starts over (a bumpy sea floor must not keep resetting it, designer change 2026-12-26)
  grabTime: 1.2, // s the grab lasts before you pass out
  dip: 1.15, dark: 0.93, // m the eye is pulled down; how dark the screen gets (0..1)
  warnText: 'Something is circling below\u2026',
};
export const DEATH_MONEY_LOSS = 0.25; // fraction of your coins (floored) you lose when you pass out
export const HEALTH_MAX = 100;
export const HEALTH_REGEN = 15; // health per second on land (water costs no health, designer change 2026-12-26: the thing in the sea is the danger)
// Wall and draining (money loop, slice A)
export const WALL_RADIUS = 3.2; // octagon circumradius, metres (vertex distance from the centre)
export const WALL_WATER = 40; // sips of seawater a sandbag enclosure holds (one scoop = one mug of sips)
export const WALL_DEPTH_REF = 0.5; // m: a wall whose inside averages this deep holds WALL_WATER; the water is in proportion to the mean depth (0.25 m → half, 1 m → 2x, 2 m → 4x; designer change 2026-12-17: shallower holds less)
export const WALL_MIN_WATER = 3; // sips: even a nearly dry wall holds this much
export const WALL_TOP = 0.6; // top of the wall above sea level; you can walk on it
export const WALL_THICKNESS = 0.7; // width of the walkable top / the bags, metres
export const WALL_AHEAD = 0.6; // the ghost's nearest corner is this far in front of you
export const WALL_TOUCH = 1.5; // the outline must be this close to dry land (or walkable ground) to count as touching
export const WALL_DRY_MARGIN = 0.02; // m: once the water surface drawn inside is within this of the lowest ground inside (or below it), the wall counts as drained
export const WALL_DRY_SHARE = 0.03; // share of the inside: once at most this much of it is still under water (a puddle too small to see), the wall counts as drained
export const WALL_DRY_CHECK = 0.2; // s between those checks while the wall holds water
export const WALL_PICKUP_RANGE = 3; // E picks the wall up from this close to its outline
export const LADDER_SPEED = 2; // m/s you climb a wall's ladder (up or down)
export const LADDER_REACH = 0.6; // m: from the wall's inner face, how close you must be (in the pit) to grab the ladder
export const LADDER_WIDTH = 0.5; // m between the two rails
export const LADDER_RUNG = 0.3; // m between rungs
export const LADDER_RAIL_TOP = 0.3; // m the rails stand above the wall top (handrails)
export const LADDER_OFFSET = 0.1; // m the ladder stands off the wall's inner face, into the pit (clear of the bags' bumps)
export const LADDER_HOLD = 0.3; // m from the inner face where you hang on the ladder
export const LADDER_FACE_COS = 0.5; // you must face the wall within 60 degrees (cos) to climb
// Evaporator and money (money loop, slice B)
export const EVAP_TANK = 30; // sips the boiling tank holds
export const EVAP_RATE = 0.5; // sips boiled per second
export const MONEY_PER_SIP = 1; // coins for each boiled sip
export const EVAP_RANGE = 2.8; // metres from the evaporator's centre where F pours
export const EVAP_OFFLINE_MAX = 12 * 3600; // seconds of boiling that still counts while the game was closed
// Shop and hand pump (money loop, slice C)
export const GUNSHOP_RANGE = 1.4; // metres from the spot in front of the gun shop's counter where E opens the gun shop
export const SHOP_RANGE = 1.45; // metres from the spot in front of the shop counter (inside the hut) where E opens the shop; you must be inside the hut
export const WALLBENCH_RANGE = 1.1; // metres from the spot in front of the wall bench (inside the hut) where E opens its menu
export const CLOSET_RANGE = 0.95; // metres from the spot in front of the closet (inside the hut) where E opens its menu
export const GUN_KEY_PRICE = { coins: 600 }; // the Gun shop key, sold at the shop counter: coins only (opens the gun shop's padlocked shutter, then it is used up)
export const HANGAR_KEY_PRICE = { coins: 2500, sand: 500 }; // the Hangar key, sold in the shop: coins AND banked sand (opens the hangar's padlock, then it is used up)
export const HUT_KEY_PRICE = 60; // sand from the workbench's bank: the Hut key opens the shop hut's chained door
export const HANGAR_DOOR_RANGE = 2.5; // metres from the spot just outside the hangar's wide door where the locked door prompt works
export const CRANEBENCH_RANGE = 2.2; // metres from the spot in front of the crane bench (inside the hangar) where E opens its menu
export const HANGAR_MENU_RANGE = 1.4; // metres from the spot in front of the hangar's work counter (inside) where E opens its menu
export const HUT_DOOR_RANGE = 1.7; // metres from the spot just outside the door where the locked door prompt works
// the treasure radar (hangar, 4 steps: the first buys it; needs the machine key): a round screen in the machine's cab, on the driver's right, that shows the finds on the seabed
// around the machine. `ranges` (m) and `prices` (coins) per step; `blips` = most dots drawn (the most valuable in range); `redraw` = seconds between screen redraws;
// `colors` = dot colour by coin value (the highest `from` that is <= the value wins); `sweep` = seconds per turn of the sweep line
export const RADAR = {
  ranges: [15, 30, 60, 120], prices: [800, 1500, 4000, 10000], blips: 25, redraw: 0.1, sweep: 3,
  colors: [{ from: 0, color: '#b9a48a' }, { from: 15, color: '#6ee07a' }, { from: 50, color: '#4aa8ff' }, { from: 200, color: '#d66bff' }, { from: 500, color: '#ffd24a' }],
};
export const SHOP_PRICES = { shovel: 40, sack: 90, bucket: 180, bigsack: 400, pump: 50 }; // coins (the treasure net's prices are in TREASURE.net)
export const PUMP_RANGE = 2; // metres: stand this close to a placed hand pump to work it (hold click) or pick it up (E)
export const PUMP_PLACE_REACH = 5; // metres: the pump can be put on the wall top this far from where you stand
// The pump ladder (design §7.20): owned step = upgrades.shop.pump (0 = none, 1..5). Each step replaces the one before it.
//   kind: how it works ('hand' lever, 'foot' pedal, 'motor' burns fuel); rate: sips per second; tank: sips the water sack holds;
//   fuel: fuel the motor's tank holds (motors only); look: which model (placed, ghost, carried, icons) it has;
//   back / fwd: how far its parts reach along the wall top behind / ahead of its foot (metres; the whole footprint must be on the wall top);
//   soon: (optional) in the data but not for sale yet; none right now, the Giant pump is for sale.
export const PUMPS = [
  { id: 'pump', name: 'Hand pump', kind: 'hand', look: 'hand', price: 50, rate: 2.5, tank: 20, back: 0.9, fwd: 0.6 },
  { id: 'foot', name: 'Foot pump', kind: 'foot', look: 'foot', price: 120, rate: 5, tank: 40, back: 0.9, fwd: 0.65 },
  { id: 'motor', name: 'Motor pump', kind: 'motor', look: 'motor', price: 320, rate: 8, tank: 80, fuel: 10, back: 0.85, fwd: 0.7 },
  { id: 'motor2', name: 'Double motor pump', kind: 'motor', look: 'motor2', price: 750, rate: 16, tank: 160, fuel: 20, back: 0.85, fwd: 0.78 },
  { id: 'giant', name: 'Giant pump', kind: 'motor', look: 'motor2', price: 1800, rate: 40, tank: 400, fuel: 40, back: 0.85, fwd: 0.78 },
];
export const PUMP_STEPS_FOR_SALE = PUMPS.filter((p) => !p.soon).length; // how many steps can be bought (5)
export const PUMP_FUEL = { sipsPerFuel: 16 }; // motors: 1 fuel (made in the cauldron, §7.21) is burnt per 16 sips pumped; the tank size is PUMPS[..].fuel (10 motor, 20 double)
// The fuel cauldron (design §7.21): sand + drinking water + seawater, stirred, make fuel for the motor pumps.
export const FUEL = {
  recipe: { sand: 5, drink: 1, sea: 5 }, // level 0 of the Recipe ladder (sandPer10 / drinkPer10 / seaPer10 below); sand (units), drinking water (mug sips), seawater (sips) for one batch
  batch: 10, // fuel one batch makes
  stirTime: 3, // seconds of holding click at the cauldron to stir a complete batch
  canMax: 10, // fuel the jerrycan holds
  range: 2.0, // metres from the cauldron's centre where F / E / click work
  // the four cauldron upgrades (shop column "Cauldron", §7.21): level 0 = what you start with (recipe / batch / canMax above)
  batchSteps: [10, 20, 40, 80], // Pot size: fuel per batch (drink 1 and sea 5 per 10 fuel scale with it)
  sandPer10: [5, 4, 3, 2], // Recipe: sand per 10 fuel
  seaPer10: [5, 4, 3, 2], // Recipe: seawater (sips) per 10 fuel
  drinkPer10: [1, 0.75, 0.5, 0.5], // Recipe: drinking water (mug sips) per 10 fuel (a batch's share is rounded to whole sips, at least 1)
  canSteps: [10, 20, 40, 80], // Fuel can: how much the jerrycan holds
  scaleSteps: [1, 1.15, 1.3, 1.45], // Pot size: how much bigger the cauldron model (and its collision circle) is
  // [coins, sand banked at the workbench] per step, each ladder in order
  upgrades: {
    size: [[150, 20], [400, 50], [1000, 100]],
    recipe: [[120, 15], [300, 40], [700, 80]],
    can: [[80, 10], [200, 30], [500, 60]],
    stir: [[250, 40]], // self-stirring paddle: stirs by itself once everything is in
  },
};
export const PUMP_RATE = PUMPS[0].rate; // sips pumped per second with the hand pump (step 1)
export const PUMP_TANK = PUMPS[0].tank; // sips the hand pump's water sack holds (step 1)
// Scoop pail (comes free with the wall): one scoop of seawater from inside the wall
export const SCOOP_SIPS = 4; // the pail holds exactly one scoop
export const HAND_SEA = 1; // sips of seawater your two cupped hands hold (slot 1, no sand in them): the way to the cauldron's sea once the pump has retired the pail
// The furnace: three separate ladders of 5 steps each (shop, column "Furnace"). Level 0 of each is what you start with. Every step
// costs coins AND sand (the sand banked at the workbench, `upgrades.bank`) and needs the step before it on the same ladder.
export const FURNACE = {
  size: [30, 45, 60, 90, 120, 160], // sips the boiling tank holds
  speed: [0.5, 0.8, 1.2, 1.8, 2.6, 3.5], // sips boiled per second
  money: [1, 1.5, 2, 3, 4, 6], // coins paid per boiled sip
  // [coins, sand] for steps 1..5 (the same on every ladder)
  prices: [[60, 10], [150, 25], [350, 50], [800, 90], [1800, 150]],
  // the reserve water tank (4th ladder, 4 steps): you start with none; sips it holds at each step, and what each step costs [coins, sand]
  reserve: [0, 100, 200, 400, 800],
  reservePrices: [[100, 15], [250, 35], [600, 70], [1400, 120]],
  feedRate: 10, // sips per second the reserve tank tops the pot up with (while the pot has room)
};
export const FURNACE_MAX = 5;
export const RESERVE_MAX = FURNACE.reserve.length - 1; // 4
export const HOPPER_RANGE = 2.2; // metres from the hopper (the funnel beside the pot) where F pours
// Treasure on the drained seabed, and the trophy shelf (§7.19)
export const TREASURE = {
  // rarity tiers: one colour each (the admin glow, the shop's card borders). legendary is the sunken crown.
  tiers: {
    common: { name: 'Common', color: '#e8eef2' },
    uncommon: { name: 'Uncommon', color: '#6ee07a' },
    rare: { name: 'Rare', color: '#4aa8ff' },
    epic: { name: 'Epic', color: '#d66bff' },
    legendary: { name: 'Legendary', color: '#ffd24a' },
  },
  // the eight kinds: rarity tier, sell value (coins), base roll weight, how much deeper floors change that weight
  // (weight = base * max(0.05, 1 + depthBoost * f), f = 0 at a shallow floor .. 1 at `depthFull` metres deep) and `minF`: the depth factor
  // below which the kind never turns up at all. Past f = 1 (3 m) the weights keep rising at `deep.kindScale` of the usual pace (see `weightF`).
  kinds: [
    { id: 'shell', name: 'Shell', rarity: 'common', value: 5, weight: 40, depthBoost: -0.7, minF: 0 },
    { id: 'bottle', name: 'Bottle with a note', rarity: 'common', value: 8, weight: 30, depthBoost: -0.5, minF: 0 },
    { id: 'coins', name: 'Old coins', rarity: 'uncommon', value: 20, weight: 8, depthBoost: 2, minF: 0.2 },
    { id: 'compass', name: 'Compass', rarity: 'uncommon', value: 35, weight: 5, depthBoost: 3, minF: 0.25 },
    { id: 'anchor', name: 'Anchor', rarity: 'rare', value: 60, weight: 2, depthBoost: 6, minF: 0.45 },
    { id: 'chest', name: 'Treasure chest', rarity: 'rare', value: 120, weight: 1.2, depthBoost: 8, minF: 0.5 },
    { id: 'idol', name: 'Golden idol', rarity: 'epic', value: 250, weight: 0.4, depthBoost: 10, minF: 0.7 },
    // legendary, deep water only: minF 1.6 = 6 m of water (never shallower); about 1 crown per 20 drained walls from 6 m down
    { id: 'crown', name: 'Sunken crown', rarity: 'legendary', value: 600, weight: 2.2, depthBoost: 0, minF: 1.6 },
  ],
  // The seabed here runs 0.5 m deep at the island's edge, 3 m deep 700 m out and 10 m at 1500 m (src/world/seabed.js); walls reach the first
  // few hundred metres, so a floor 3 m deep or more counts as "deep". f = (depth - depthMin) / (depthFull - depthMin).
  depthMin: 0.6, // metres of water (the wall's `floor`) and shallower: f = 0
  depthFull: 1.4, // metres: f = 1 (designer: good loot closer to the island; the sea there is ~1.4 m deep about 300 m out)
  // the deep band: f goes on past 1, reaching `fMax` = 2 at `depthMax` 3 m (about 700 m out, and stays there deeper): f = 1 + (depth - 1.4) / (3 - 1.4)
  deep: { depthMax: 3, fMax: 2, kindScale: 0.6 }, // kindScale: past f = 1 the kinds' depthBoost works at this share of its pace
  // chance of 0, 1, 2, 3, 4 finds at f = countF (0 shallow, 0.5 middle, 1 = 3 m deep, 2 = 8 m deep and more), blended between neighbours
  // (averages 0.44, 1.1, 2.0 and 2.65 finds per wall-sized area)
  countF: [0, 0.5, 1, 2],
  countAt: [[0.62, 0.32, 0.06, 0, 0], [0.25, 0.40, 0.35, 0, 0], [0, 0.30, 0.40, 0.30, 0], [0, 0.10, 0.35, 0.35, 0.20]],
  // The treasure lies on the whole seabed from the start (generated lazily, the same every time): the world is cut into coarse cells of
  // `cellCells` x `cellCells` grid cells (20 cells = about 25 m) and each cell scatters its finds from `seed` + its id, keeping only seabed
  // spots (never natural land). Density per m2 = the per-wall expectation of `countAt` for that seabed depth / the wall's inside area.
  world: {
    seed: 'sandfall-treasure-1',
    cellCells: 20, // grid cells (GRID_N / cellCells must be whole) per coarse cell edge
    genRadius: 150, // metres around you that are generated
    dropRadius: 300, // coarse cells further than this from you are forgotten (they come back identical)
    cellsPerFrame: 3, // at most this many coarse cells are generated per frame (no hitch)
    reveal: 0.5, // metres: a find fades into view over the last 0.5 m of water above it (hidden deeper than that)
    shallowDepth: 1.2, // metres: a find under no more than this much water (open sea or a wall that still holds water) shows faintly...
    shallowAlpha: 0.5, // ...at most this opaque (right under the surface), fading to 0 at shallowDepth; no glint, cannot be picked up
    slack: 0.05, // metres: with the water at most this far above a find it counts as exposed and can be picked up
    drawDist: 90, // revealed finds are drawn up to this far
    maxModels: 14, // at most this many find models (the nearest) are drawn at once
  },
  spacing: 0.8, // finds are at least this far apart (metres)
  pickupRange: 2, // metres from your feet to the find
  pickupDot: 0.3, // and it must be within about 72 degrees of where you face (finds closer than 0.8 m always count)
  // the treasure net (shop): how many finds the bag holds. Level 0 is what you start with; step n costs its `price` (coins)
  bagStart: 1,
  net: [{ name: 'Small net', capacity: 3, price: 30 }, { name: 'Fishing net', capacity: 6, price: 80 }, { name: 'Big net', capacity: 10, price: 160 }],
  shelfRange: 1.35, // metres from the spot in front of the trophy shelf (inside the hut): E there puts your new finds on display
};

// the suction swirl at a pump hose's intake end (design §7.20): a turning spiral ring on the water with a few hopping droplets
export const SWIRL = { radius: 0.35, spin: 2.4, fade: 0.4, drops: 8, inner: 0.55, innerSpin: 1.8, ripple: 1.2, alpha: 0.6 }; // radius m, spin rad/s, fade s (in and out), foam flecks per swirl, inner layer size (x radius), inner layer spin (x spin), ripple period s, spiral arm opacity

/** Planet meter (designer change 2026-12-16): land made by the player (m², whole planet) that opens the next ring (goals[0] opens ring 1, ...). */
export const PLANET = { goals: [1500, 6000, 20000, 50000, 120000, 300000], names: ['Shallows', 'Deep water', 'Very deep', 'The Abyss', 'The Trench', 'The Deep Plain', 'The Far Sea'] };
// Water stations (spec §7.8; designer 2026-12-16): fixed outlines in every open ring; build with sand, upgrade with coins; the only job is refilling your mug.
// spots: [metres from the pole, compass angle] per ring (phis kept off the hut / hangar / evaporator line so the work yard view stays clear).
export const WATER_STATIONS = {
  radius: 2.6, // the sand disc (and the outline ring) round a spot
  range: 4, // E / F work within this many metres of a spot's centre
  hideDist: 400, // outlines and models farther than this from the camera are hidden
  offlineMax: 12 * 3600, // seconds of refilling that still count while the game was closed
  buildSand: [60, 150, 300, 600], // sand from the bank, by ring
  levels: [
    { name: 'Water barrel', hold: 6, every: 20, price: 0 },
    { name: 'Water station', hold: 20, every: 8, price: 300 },
    { name: 'Big station', hold: 60, every: 3, price: 1200 },
  ],
  spots: [
    [[70, 1.9], [95, 5.2], [130, 2.7], [170, 4.5], [230, 1.2], [300, 5.8]],
    [[760, 0.9], [900, 3.1], [1100, 5.3], [1350, 2.0]],
    [[1650, 4.0], [1900, 1.4], [2200, 5.6]],
    [[2500, 2.6], [2800, 0.2]],
  ],
};

/** Day and night (spec §7.9; designer 2026-12-16): one cycle = `day` s of day then `night` s of night, in seconds. Dusk and dawn are `fade` s blends at the ends of the night
 *  (dusk right after the day, dawn right before the next one). A new game starts at morning (clock 0). */
export const DAYNIGHT = { day: 600, night: 180, fade: 25 };

/** Night crabs (spec §7.9; designer 2026-12-16): they come out of the sea at night, wash ONE small patch of player-made land each (never more) and go back out; near you
 *  they stop and shoot slow bubbles (designer change 2026-12-16). Tiers = the ring they spawn in (small .. huge); `maxAlive` is by the ring the PLAYER is in. */
export const CRABS = {
  spawnMin: 60, spawnMax: 110, // m from the player: where in the sea a crab appears
  every: 15, firstDelay: 4, // s between spawns while it is night (the first comes `firstDelay` s into the night)
  maxAlive: [4, 5, 6, 7],
  bands: [0.70, 1.57, 2.44], // rad from the pole: where the next size of crab starts (their own bands, not the planet's rings)
  tiers: [ // by the ring of the spawn point
    { name: 'small', hp: 3, speed: 1.6, scale: 0.8 },
    { name: 'medium', hp: 6, speed: 2.0, scale: 1.0 },
    { name: 'big', hp: 12, speed: 2.2, scale: 1.35 },
    { name: 'huge', hp: 20, speed: 2.4, scale: 1.8 },
  ],
  targetRange: 120, // m: the nearest player-made land within this is the goal (none: the home island's shore)
  scanStep: 2.6, // m between the samples of the target search (a ring at a time, nearest first)
  retarget: 3, // s between searches while a crab has no player land to go to
  reach: 1.4, // m from the target land: the crab stops and washes
  washTime: 4, washRadius: 2, // s the crab stands washing; m radius of the patch of player-made land that goes back to seabed (once per crab)
  stationSafe: 3.6, // m round a built water station's centre: never washed (its sand disc is 2.6 m; a cell's centre can sit up to a cell outside)
  leaveDist: 20, // m from land (and under water): a crab that has washed (or that dawn sent home) despawns there
  leaveMax: 70, // s: a leaving crab that is stuck is removed after this
  farAway: 260, // m from the player: farther crabs are removed (they would only walk for ever)
  roamStep: 6, // s on one way round the home island's shore before the crab turns round
  bodyRadius: 0.5, // m: the crab's solid circle against palms, the hut and walls
  maxBubbles: 64, // (the sea monster's bubbles share the pool, step 7)
  bubbleRange: 8, bubbleEvery: 2, bubbleSpeed: 6, bubbleLife: 2.5, bubbleHit: 0.9, // m from the player / s / m/s / s / m (hit radius round you)
  bubbleDamage: 12, regenPause: 3, // health per hit; s the health regen on land waits after one
  hurtFlash: 0.2, // s a crab shows white after hitCrab
  deadTime: 0.6, // s the beaten crab takes to tip over and vanish
};

/** Punching crabs (designer 2026-12-17): with slot 1 (bare hands, no sand in them) a click with a crab close in front of you hits it. `range`: m from you to the crab's edge; `cone`: degrees
 *  either side of where you look; `dmg` hit points; `push` m the crab is shoved away; `cooldown` s between punches. Works with or without the gun, on land or wading; not swimming, not in the cab. */
export const PUNCH = { range: 1.8, cone: 45, dmg: 1, push: 2.5, cooldown: 0.5 };

/** The sand gun (spec §7.9; designer 2026-12-16): bought at the shop counter (slot 7), shoots sand balls at the night crabs. Every mod is a ladder bought in order with coins;
 *  `mag` / `scope` / `acc` / `rate` / `power` hold the value at each step (index 0 = the gun as bought), `*Prices` the price of step 1.. . */
export const GUN = {
  price: 200, // designer change 2026-12-17: half the first price (was 400)
  mag: [6, 10, 16, 24], magPrices: [250, 700, 1800], // balls the magazine holds
  scope: [1, 1.5, 2.5], scopePrices: [300, 900], // zoom (hold the right mouse button); 1 = no scope
  acc: [4, 2, 0.8, 0.3], accPrices: [250, 800, 2000], // spread in degrees (a ball goes anywhere inside this cone); designer 2026-12-17: a fourth step, 0.3°
  rate: [0.6, 0.4, 0.3, 0.25], ratePrices: [300, 900, 2000], // seconds between shots (the brief gave three prices but three values: 0.3 is the step added in between)
  burstRefund: [0, 800, 3300], // the Burst mod was removed (designer 2026-12-17): an old save gets back what it paid (step 1: 800, steps 1+2: 800 + 2500)
  powerDmg: [1, 2, 3, 4], powerSpeed: [50, 65, 85, 110], powerPrices: [400, 1200, 3000], // designer 2026-12-17: the Power mod: damage per ball and muzzle speed (m/s) by step; a faster ball flies flatter (designer 2026-12-17: all speeds up and gravity halved: the balls fly straighter)
  speed: 50, gravity: 4.9, life: 3, // m/s (the start speed = powerSpeed[0]), m/s², s
  damage: 1, push: 1.5, // crab damage per ball (= powerDmg[0]); metres the crab is pushed away from you
  ballRadius: 0.08, // m: the ball's own size in the hit test (added to the crab's)
  maxBalls: 48, maxPuffs: 12, // pools
  reach: 0.55, hitHeight: 0.3, minCentre: 0.25, // crab hit sphere: radius = (reach x scale + ballRadius), centre hitHeight x scale above its feet, but never lower than minCentre x scale above the sea surface (a crab wading deep is mostly under water but can still be shot)
  kick: 0.18, reloadTime: 0.9, // s: recoil and reload animations
  zoomLerp: 12, // how fast the view zooms in and out
  sensZoom: true, // look speed shrinks with the zoom
};
/** The boss's lair (step 7, designer 2026-12-18): a natural atoll on the far side of the planet, `angle` rad from the pole toward compass `phi` (not the exact antipode, where frames
 *  built from +Y are singular). `vortexR`: the deep pit (the whirlpool) in its middle; `rimIn`..`rimOut`: the ring of beach (metres from its centre); `wakeFill`: sand that wakes
 *  the boss. */
export const LAIR = { angle: 2.95, phi: 3.5, vortexR: 14, rimIn: 18, rimOut: 45, wakeFill: 3000 };
/** Pumping the beaten monster's lair dry (designer change 2026-12-26). `total`: the water inside the ring, in the truck hose's sips: 7.5 min with the first water
 *  suction step (8 /s), under 2 min with the last (35 /s); a carried pump drains at its own rate. `reach`: how far you can aim at the water (m, over the barricade);
 *  `shipRange`: E boards the spaceship this close to the pit's centre. */
export const LAIR_DRAIN = { total: 3600, reach: 24, shipRange: 4.5 };
/** The ending (designer change 2026-12-26): the spaceship's lift-off (render/liftoff.js). Seconds: the hatch shuts by `hatch`, the engines glow until `ignite`, then it
 *  climbs `top` m by `time`. While it plays (and during "Finish the ring") the fog is pushed out to `fog` [near, far] and the camera's far plane to `far`. */
export const ENDING = { time: 7.5, hatch: 1.4, ignite: 2.3, top: 900, fog: [1600, 4200], far: 4200 };
/** The ferry (step 7): a jetty with a moored boat and a truck pad on a hidden rock islet out at sea (designer 2026-12-20: not on the home island, you have to find it) and on the lair atoll; E at the boarding spot (once The Abyss is open) rides to the other one.
 *  islet: the rock islet (`dist` m from the pole toward compass `phi`, `r` m radius of its land; its dock is built toward `bearing` in the islet's own frame, away from home, see world/landmarks.js isletPoint) / lair: the atoll's dock (`bearing` in the atoll's own compass, lairPoint);
 *  pad: the truck pad's centre and radius (m from the island centre); deck: the jetty's land and sea ends (m from the island centre), half width and top height above the sea;
 *  hideDist: the islet's dock, boat, sign and rocks are only drawn within this many metres of the camera (nothing marks the islet);
 *  board: metres from the deck's sea end where you board, range: E works this close to it; ride: seconds of the trip; truckRange: the truck within this of the pad's centre goes along. */
export const FERRY = { islet: { dist: 450, phi: 3.0, r: 9, bearing: 3.0 }, lair: { bearing: 0.6 }, pad: { islet: 3, lair: 36, radius: 6 }, deck: { islet: [9.6, 25], lair: [42.6, 58], half: 1.1, top: 0.7 },
  board: 1.2, range: 3, ride: 8, roll: 3.4, barge: { deck: 0.45, rope: 3.2 }, truckRange: 6, hideDist: 150 };

/** The barricade round the lair's pit (step 7 task 3, designer 2026-12-18): 8 straight segments forming an octagon on the beach just outside the pit,
 *  each covering 45°. Corners at `radius` m from the atoll's centre (the middles at radius·cos 22.5° ≈ 18.2 m: the brief's 16–17 m is still under the
 *  sea on the pit's slope, so the ring sits where the beach starts). E within `range` m of a slot builds / upgrades / repairs it.
 *  Tier 1 costs sand (from what you carry, then the truck's bed when it is parked within `truckRange` m); tiers 2–3 cost coins. Repair: half the tier's price. */
export const BARRICADE = {
  segments: 8, radius: 19.7, range: 3, truckRange: 8, thick: 0.45, // thick: half the solid width (the player / crabs / truck)
  tiers: [
    { id: 'sandbag', name: 'Sandbag barricade', sand: 40, coins: 0, hp: 60 },
    { id: 'stone', name: 'Stone barricade', sand: 0, coins: 150, hp: 150 },
    { id: 'metal', name: 'Metal barricade', sand: 0, coins: 500, hp: 400 },
  ],
};

/** The sea monster (step 7 task 3, designer 2026-12-18): it lives in the lair's pit. HP 900 in 3 phases of 300; eyes take ×3; between phases it dives
 *  for `diveTime` s (untouchable). Before the fight it stays under until the barricade ring is complete or `surfaceAfter` s pass. While a barricade
 *  segment is missing or broken it heals `heal` HP/s (never above its phase's start) and swipes through the gap. */
export const BOSS = {
  hp: 900, phaseHp: 300, eyeMult: 3, diveTime: 3, riseTime: 2.5, dieTime: 4.5, surfaceAfter: 60, heal: 2, flash: 0.15, turn: 0.8, punchDmg: 1,
  slamDmg: 15, // barricade HP a claw slam takes
  bubbleWallDmg: 2, // barricade HP one of its bubbles takes when it bursts on a standing segment (designer change 2026-12-26: they cannot pass it)
  swipeEvery: 3.5, swipeDmg: 20, swipeRange: 8, // through a gap: health off you within swipeRange m of the gap's outside
  groundDmg: 25, groundRange: 6, groundTele: 1, // phase 3's ground slam: within groundRange m outside the pit's edge, after a groundTele s glow
  bubbleDamage: 15, bubbleSpeed: 4.2, bubbleLife: 8.5, bubbleHit: 1.15, bubbleStart: 7, // its bubbles: health a hit, m/s, s, m (hit radius round you), m from the centre where they leave it
  ringN: 12, spiralN: 14, spiralGap: 0.1, spiralTurn: 0.45, // bubbles in a ring; the spiral stream: bubbles, s between them, radians turned each
  maxHunters: 8, crabTier: 2, crabSpawnR: 21.5, // big crabs that crawl out over the barricade and hunt you (at most maxHunters out at once), appearing crabSpawnR m from the centre
  phases: [ // ring: s between bubble rings (rings: how many at once); spiral: s between spiral streams; crabs every crabEvery s; slam: s between claw slams on the barricade; ground: s between ground slams
    { ring: 6, rings: 1, spiral: 0, crabs: 2, crabEvery: 20, slam: 8, ground: 0, eyesMove: false },
    { ring: 4.5, rings: 2, spiral: 0, crabs: 3, crabEvery: 15, slam: 4, ground: 0, eyesMove: true },
    { ring: 0, rings: 0, spiral: 3, crabs: 4, crabEvery: 12, slam: 4, ground: 9, eyesMove: true },
  ],
};

// Sun shadows round the player (render/shadows.js): half = half the box's side (m), map = texels a side, dist = the light's distance from it (m),
// turnStep = the light's direction moves in steps of this angle (rad), bias / normalBias against shadow acne,
// minCaster: meshes with a smaller bounding radius (m) cast none.
export const SHADOW = { half: 35, map: 1024, dist: 100, turnStep: 0.006, minCaster: 0.14, bias: -0.0004, normalBias: 0.04 };

/** "Finish the ring" at the workbench (designer 2026-12-26; game/autofill.js, render/autofillShow.js): the game builds the land still missing from
 *  the next ring's goal with your own sand. margin: cells built past the goal. The show, in seconds: `out` (the camera rises), `sweep` (the streak
 *  builds the land, whatever its size), `hold`, `back`. height: the camera's height above the island in metres (more for a wider fill);
 *  bands: the streak's passes; rise: seconds one cell takes to come up. */
export const AUTOFILL = { margin: 1, out: 1.8, sweep: 6.5, hold: 0.5, back: 1.6, height: [150, 500], bands: 6, rise: 0.35 };
