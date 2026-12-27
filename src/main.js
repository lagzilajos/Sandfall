import * as THREE from 'three';
import { Heightfield } from './world/heightfield.js';
import { TerrainChunks } from './render/terrainChunks.js';
import { createScenery } from './render/scenery.js';
import { MAX_DT, RADAR, FERRY } from './config.js';
import { radarBlips } from './game/radar.js';
import { spawnState, stepPlayer, cameraFromPlayer, settleInWater } from './player/controller.js';
import { createInput } from './player/input.js';
import { newSandState, tickPile, putBack, scoop, throwTarget, throwSand, canBuildAt, buildBlockAt, wallThrow, distanceToHourglass, pileShape } from './game/sand.js';
import { createHourglass } from './render/hourglass.js';
import { createProps } from './render/props.js';
import { createGrassTufts } from './render/grassTufts.js';
import { createThrowFx } from './render/throwFx.js';
import { PLANET_RADIUS, SCOOP_RANGE, WATER_MAX, THROW_RADIUS, EYE_HEIGHT, SWIM_EYE_HEIGHT, SWIM_BOB, SWIM_BOB_HZ } from './config.js';
import { newSurvival, survivalContext, tickSurvival, slurp, usePond, nearPond, respawn, loseCoins } from './game/survival.js';
import { createHud } from './ui/hud.js';
import { createHotbar } from './ui/hotbar.js';
import { createHands, BAG_REACH } from './render/hands.js';
import { createLegs } from './render/legs.js';
import { newInventory, selectSlot, cycleSlot, held, actionBlock, holdsSand } from './game/inventory.js';
import { createAdminOverlay } from './render/adminOverlay.js';
import { createAdminPanel } from './ui/adminPanel.js';
import { createAdminLogin } from './ui/adminLogin.js';
import { createUnlock } from './game/adminAuth.js';
import { createCullView } from './render/cullView.js';
import { CULL_DIST, routeCullKey, zoomCull } from './game/cullview.js';
import { classifyPoint, newAdminLayers, routeNumberKey } from './game/admin.js';
import { newTreasure, createField, findInReach, pickUp, bagFull, findPoint, shelfPut, shelfTake, shelfPutKind, heldFind, kindOf, placeFinds, seeded } from './game/treasure.js';
import { sellFind, sellEverything } from './game/shop.js';
import { chestAction, storeFinds, takeFinds, chestSellable, sellChest } from './game/chest.js';
import { createTreasureView } from './render/treasure.js';
import { createShelf } from './render/shelf.js';
import { createMenu } from './ui/menu.js';
import { createWorkbench } from './render/workbench.js';
import { createBenchLabel } from './ui/benchLabel.js';
import { createEvaporator } from './render/evaporator.js';
import { createEvapLabel } from './ui/evapLabel.js';
import { newEvaporator, tickEvaporator, isBoiling, catchUp, evapStats } from './game/evaporator.js';
import { createSkillTree } from './ui/skillTree.js';
import { newUpgrades, statsFor, buy, deposit, carryLimit, hasSack, poolKey } from './game/upgrades.js';
import { HOURGLASS_DIR, WORKBENCH_DIR, EVAPORATOR_DIR, SHOP_DIR, WALLBENCH_DIR, CLOSET_DIR, CAULDRON_DIR, EVAP_TANK_DIR, HUT_DOOR_DIR, HUT, hutLocal, insideHut, HANGAR, HANGAR_DOOR_DIR, HANGAR_MENU_DIR, CRANEBENCH_DIR, GUNSHOP_STAND_DIR, hangarLocal, hangarPoint, insideHangar, groundDistance } from './world/landmarks.js';
import { createHut } from './render/hut.js';
import { createGunShop } from './render/gunshop.js';
import { createHangar } from './render/hangar.js';
import { createMachineView } from './render/machine.js';
import { createMirrors } from './render/mirrors.js';
import { createHoseLine } from './render/hoseLine.js';
import { CHASE, newChase, resetChase, orbit, chaseEye, toggleCrane } from './game/truckcam.js';
import { newHose, activeLength, takeBlock as hoseTakeBlock, hoseReach, suckHint as hoseSuckHint, surfaceHit, groundDist, aimDist, vacAim, pourHint } from './game/hose.js';
import { createMachineBar } from './ui/machineBar.js';
import { newHangar } from './game/hangar.js';
import { newGunLock } from './game/gunlock.js';
import { newMachine, ensureParked, canEnterMachine, driveMachine, exitSpot, clearWalk, steerCrane, parkCrane, postDir, clampCraneDrop, craneTarget, machineBox, entryKind, suckSand, suckFuel, suckWater, unloadWater, pourIntoCauldron, suckTarget, aimRingAllowed, pourCan, grabBlock, startGrab, finishGrab, pickBlock, pickSand, pourBlock, pourSand, returnLoad, jawFloor, overBed, inSuckRange, tapHold } from './game/machine.js';
import { newHut, giveKey, keyOffer, unlock, doorPrompt } from './game/hut.js';
import { createShopScreen } from './ui/shop.js';
import { buyItem } from './game/shop.js';
import { newPump, pumpSpot, placeBlock, placePump, pickUpPump, pumpBlock, pumpTick, pumpPourBlock, pourPump, nearPump, setPumpStep, pumpSpec, isMotor, fuelMax, addFuel, fuelBlock } from './game/pump.js';
import { newPail, scoopBlock, scoopSeawater, pourBlock as pailPourBlock, pourPail } from './game/pail.js';
import { newHandSea, aimedAtOpenSea, scoopHandSea, scoopHandBlock, spillHandSea } from './game/handwater.js';
import { newCauldron, seaAvailable, pourIn, pourBlock as cauldronPourBlock, stirBlock, stirTick, autoStirTick, syncCauldron, takeBlock, takeFuel, fuelPumpFromCauldron, cauldronHint } from './game/cauldron.js';
import { createCauldron } from './render/cauldron.js';
import { setObstacleRadius, setObstacleEnabled, setMachineObstacle, OBSTACLES, JETTY_OBSTACLES, HUT_DOOR_ID, HANGAR_DOOR_ID, TARP_ID } from './world/collision.js';
import { DOCKS, dockAt, ferryBlock, ferryHint, truckOnPad, rideTarget, ridePhase, seaPoint, adminFerryStop, bargeSize, rollPlan, rollPose } from './game/ferry.js';
import { createFerryView } from './render/ferry.js';
import { newSeaGrab, seaGrabTick, seaGrabDip, seaGrabDark } from './game/seagrab.js';
import { createSeaGrabView } from './render/seagrab.js';
import { SEAGRAB } from './config.js';
import { newLair, addLairSand, lairSink, vortexTakes, nearLair, wakeSpot, nearBarrel, barrelFill } from './game/lair.js';
import { createVortexView } from './render/vortex.js';
import { tickBoss, hitBoss, punchBoss, faintReset, hurtPlayer, fighting, phaseTop, targetable, GROUND_R } from './game/boss.js';
import { slotAt, useSlot, hint as barricadeHint, damage as damageSegment, standing, builtCount, buildAll, segMid, SEGMENTS, MID_R } from './game/barricade.js';
import { bossBeaten } from './game/lair.js';
import { drainLair, drainFraction, isDry, shipThere, nearShip, lairAim, syncLairPit, pitFilled, GATE_SEGMENT } from './game/drain.js';
import { createLairDrainView } from './render/lairDrain.js';
import { createSpaceship } from './render/spaceship.js';
import { createStorybook, storyOnStart } from './ui/storybook.js';
import { liftPose } from './render/liftoff.js';
import { createEndingScreen } from './ui/ending.js';
import { newStats, bump, countDay, countCoins, countSand, endingRows } from './game/stats.js';
import { landArea } from './game/planet.js';
import { ENDING } from './config.js';
import { launchBubble, hunterCount, releaseHunters, aliveCount } from './game/crabs.js';
import { createBossView } from './render/boss.js';
import { createBarricadeView } from './render/barricade.js';
import { barricadeId } from './world/collision.js';
import { lairPoint, LAIR_DIR } from './world/landmarks.js';
import { LAIR, LAIR_DRAIN } from './config.js';
import { createPumpStation } from './render/pumpStation.js';
import { saveGame, loadGame, hasSave, clearSave } from './game/save.js';
import { MACHINE } from './config.js';
import { AUTOSAVE_SECONDS, ISLAND_ANGLE, BEACH_HEIGHT, SAVE_KEY } from './config.js';
import { CELL_COUNT, cellToDir } from './world/cubeSphere.js';
import { angleFromPole } from './world/seabed.js';
import { makeWall, ghostCentre, rotFacing, checkPlacement, REASON_LABEL, aimedAtInnerWater, distanceToOutline, pickupBlock, fillBand, waterFor, settleDry, level as wallLevel } from './game/wall.js';
import { newPlanet, trackLand, recount, updatePlanet, ringLocked, planetProgress } from './game/planet.js';
import { planFill, spendOrder } from './game/autofill.js';
import { createAutofillShow } from './render/autofillShow.js';
import { newStations, SPOTS as STATION_SPOTS, nearestSpot, isBuilt as stationBuilt, levelOf as stationLevel, buildStation, upgradeStation, fillMug as stationFillMug, tickStations, spec as stationSpec, catchUp as catchUpStations, stationHint } from './game/stations.js';
import { createStationsView } from './render/stations.js';
import { PLANET } from './config.js';
import { newCrabs, clearCrabs, tickCrabs, spawnCrab, hitCrab, nearestCrab } from './game/crabs.js';
import { createCrabsView } from './render/crabs.js';
import { newPunch, tickPunch, punch, punchTarget } from './game/punch.js';
import { newGun, clearBalls, capAmmo, reload as gunReload, fire as gunFire, tickBalls, zoomFor, crossRadius, liveBalls } from './game/gun.js';
import { createGunBalls } from './render/gunBalls.js';
import { GUN } from './config.js';
import { newClock, tickClock, nightFactor, isNight, clockText, adminJump } from './game/daynight.js';
import { createWallView } from './render/wall.js';
import { createWaterLook } from './render/waterLook.js';
import { markShadows } from './render/shadows.js';
import { RANGES, DEFAULTS, validate, applyPreset, presetOf, flagsOf, loadSettings, saveSettings } from './game/settings.js';
import { detailFor } from './game/detail.js';
import { view as detailView } from './render/detailRange.js';
import { createWallGauge } from './render/wallGauge.js';
import { createWallMarker } from './render/wallMarker.js';
import { SHELF_DIR } from './world/landmarks.js';
import { BOSS, BARRICADE, PUNCH } from './config.js';
import { TREASURE, WALL_PICKUP_RANGE, WALL_DRY_CHECK, EVAP_RANGE, HOPPER_RANGE, SHOP_RANGE, WALLBENCH_RANGE, CLOSET_RANGE, HUT_DOOR_RANGE, HANGAR_DOOR_RANGE, HANGAR_MENU_RANGE, CRANEBENCH_RANGE, GUNSHOP_RANGE, SCOOP_SIPS, PUMP_PLACE_REACH, FUEL } from './config.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; // (the graphics setting switches the sun's castShadow)
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 1500);
const scenery = createScenery(scene);

const heightfield = new Heightfield();
const planet = newPlanet(); trackLand(planet, heightfield); // the planet meter: land made (counted once, then followed by the heightfield's change events) and the rings open
const terrain = new TerrainChunks(scene, heightfield);
const waterLook = createWaterLook(heightfield); waterLook.apply(scenery.water.material); // ripples, depth colour, foam, glitter (before the wall view, which adds its own patch)
const wallView = createWallView(scene, scenery.water, heightfield); scenery.waterMats.push(wallView.waterMat);
const clock = newClock(); // the day / night clock (spec §7.9): runs only while playing, saved; a new game starts in the morning
const wallGauge = createWallGauge(scene); // the water pie over the placed wall

const input = createInput(canvas);
const player = spawnState(heightfield);
const sand = newSandState();
const hourglass = createHourglass(scene, heightfield.groundHeight({ x: 0, y: 1, z: 0 }));
const props = createProps(scene, heightfield);
const tufts = createGrassTufts(scene, heightfield);
const throwFx = createThrowFx(scene);
const surv = newSurvival();
const hud = createHud();
const hotbar = createHotbar();
const hands = createHands();
const legs = createLegs(scene);
const inv = newInventory();
const gun = newGun(); // the sand gun's magazine and the balls in flight (spec §7.9); the ammo is saved
let zoomNow = 1, gunAiming = false, gunHintT = 0; // zoomNow: the scope's current zoom (1 = none); gunHintT: seconds the 'R — reload' hint stays after a click on an empty magazine
// Refused actions just shake the hotbar (no text hints).
function refuse() { hotbar.shake(); }
/** Throw the sand you carry at `target` (the unit direction under the ring): the sand lands, the projectile flies, the hand flicks. */
function throwSandNow(target) {
  const land = target.clone().multiplyScalar(PLANET_RADIUS + Math.max(0, heightfield.groundHeight(target)));
  const { used } = throwSand(sand, target, heightfield, ...throwPower(), heightfield.wall, poolNow(), vortexSink);
  if (used > 0) { throwFx.launch(camera.position.clone().addScaledVector(_view, 0.6), land); hands.throwFlick(); }
}
/** E at a water station spot: build the barrel there (sand from the bank), or fill the mug from a built one. */
function stationE(spot) {
  if (!stationBuilt(stations, spot)) {
    const r = buildStation(stations, planet, upgrades, heightfield, spot);
    if (r.ok) { hands.throwFlick(); syncStationSolids(); save(); } else { if (r.reason === 'poor') hud.toast('Not enough sand'); refuse(); }
    return;
  }
  const b = actionBlock(inv, 'fillMug');
  if (b) { hud.toast('Take out your mug'); refuse(b); return; }
  const r = stationFillMug(stations, spot, surv, stats.mugSips);
  if (r.ok) { hands.scoopWater(); save(); } else { hud.toast(r.reason === 'empty' ? 'Station empty' : 'Your mug is full'); refuse(); }
}
/** E at the lair dock's water barrel: it never runs dry, E fills the mug you hold (step 7: the far side is thirsty work). */
function barrelE() {
  const b = actionBlock(inv, 'fillMug');
  if (b) { hud.toast('Take out your mug'); refuse(b); return; }
  if (barrelFill(surv, stats.mugSips).ok) { hands.scoopWater(); save(); } else { hud.toast('Your mug is full'); refuse(); }
}
/** checkPlacement plus the planet's rule: no wall in a ring that is still closed (reason 'ring'). */
function checkWall(c, rot) {
  if (ringLocked(planet, c)) return { valid: false, reason: 'ring', wall: makeWall(c, rot, { radius: stats.wallRadius, kind: stats.wall }), deepest: NaN }; // (said first: it is the reason that matters out there)
  return checkPlacement(heightfield, c, rot, stats.wallRadius, stats.wallMaxDepth, stats.wall);
}
let gunCrossR = null; // the sand gun's crosshair circle for this frame (pixels, or null)
let faintCharged = false, faintLoss = 0, faintTimer = 0, wallTimer = 0, ghostCheck = null;
const adminOverlay = createAdminOverlay(scene, heightfield);
const adminPanel = createAdminPanel({ onLogout: () => logoutAdmin() });
let adminOn = false;
const adminUnlock = createUnlock(); // logged in to the admin view (this tab only)
const adminLogin = createAdminLogin({ onDone: (ok) => adminLoginDone(ok) });
let menuOpenBeforeLogin = false;
let cullOn = false, cullView = null, cullDist = CULL_DIST; // admin mode's culling view (V): built when first switched on
const adminLayers = newAdminLayers(); // admin mode: number keys 1.. toggle these (1 grid, 2 treasure glow)
const treasure = newTreasure(); // loose finds, your treasure bag, the shelf, the ids of the seabed finds you took (design §7.19)
let radarT = 0, radarN = 0; const radarBlipsOut = [], radarLists = [null, null]; // the treasure radar's dots (reused) and the lists they come from
const field = createField(); // the treasure that lies on the seabed around you (generated as you walk, the same every time)
const treasureView = createTreasureView(scene, heightfield);
function applyAdminLayers() { adminOverlay.setVisible(adminOn && adminLayers.grid); treasureView.setGlows(adminOn && adminLayers.treasure); }
// Ring showing where thrown sand will land.
const marker = new THREE.Mesh(new THREE.RingGeometry(THROW_RADIUS * 0.75, THROW_RADIUS, 32), new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
marker.renderOrder = 2;
scene.add(marker);
const wallMarker = createWallMarker(scene); // the octagon shown instead of the ring when aiming into a drained wall
const _Y = new THREE.Vector3(0, 0, 1);

// --- workbench and upgrades ---
const BENCH_RANGE = 2.6; // metres from the bench's centre where E opens it
const upgrades = newUpgrades();
let stats = statsFor(upgrades);
let furnaceReady = false; // the evaporator is created further down; applyStats() runs once before that
/** Recompute the upgraded numbers and push them to the parts of the game that use them. */
/** The pump you own: its step (a new one replaces the old where it stands, the sack's water kept), its model and the look in your hand. */
function syncPump() {
  if (stats.pumpStep >= 1) setPumpStep(pump, stats.pumpStep);
  inv.motor = !!stats.cauldronOn; pumpStation.setStep(pump.step); hands.setPumpKind(pumpSpec(pump).look);
}
/** The cauldron's upgrades: its size (model and solid circle) and a pot that now asks for more forgets its stirring progress. */
function syncCauldronView() {
  syncCauldron(cauldron, stats.cauldron); cauldronView.setScale(stats.cauldron.scale, stats.cauldron.auto); setObstacleRadius(CAULDRON_DIR, 0.75 * stats.cauldron.scale);
  cauldronView.group.visible = !!stats.cauldronOn; setObstacleEnabled(CAULDRON_DIR, !!stats.cauldronOn); // it only stands in the yard once you own the motor pump
}
function applyStats() {
  stats = statsFor(upgrades);
  heightfield.wadeDist = stats.wadeDist; player.speedMult = stats.speedMult ?? 1; player.swimMult = stats.swimMult ?? 1;
  inv.tool = stats.tool; hands.setTool(stats.tool);
  inv.gun = stats.gun.owned; capAmmo(gun, stats.gun); // slot 7 opens with the sand gun; a smaller magazine never holds more
  inv.wall = stats.wall; inv.pump = !!stats.pump && !!stats.wall; inv.motor = !!stats.cauldronOn; // slot 6 (the fuel can) opens with the motor pump
  if (furnaceReady) { syncFurnace(); syncPump(); syncCauldronView(); ensureMachine(); syncMachine(); }
  hands.setCanLevel(stats.cauldronLevels?.can || 0);
  hands.setLook({ glove: stats.glove, carry: stats.carryLook, mug: stats.mugLook, suit: stats.suitLook }); // what you bought shows on you
  legs.setLook(stats.bootsLook); legs.setNet(stats.netLevel);
  if (!inv.tool && held(inv) === 'tool') { inv.slot = 0; hands.setHeld('hands'); }
  if (!inv.wall && inv.slot === 3) { inv.slot = 0; hands.setHeld('hands'); }
  if (!inv.pump && !inv.wall && inv.slot === 4) { inv.slot = 0; hands.setHeld('hands'); }
  if (!inv.motor && inv.slot === 5) { inv.slot = 0; hands.setHeld('hands'); }
  if (!inv.gun && inv.slot === 6) { inv.slot = 0; hands.setHeld('hands'); }
  settlePools();
}
/** Keep the two sand pools legal: with the sack, sand loose in the hands (bought it mid-carry, older save) goes into the sack; each pool is capped. */
function settlePools() {
  if (hasSack(stats) && held(inv) !== 'tool' && sand.carried > 0) { sand.sack = (sand.sack || 0) + sand.carried; sand.carried = 0; }
  if (hasSack(stats)) {
    sand.sack = Math.min(sand.sack || 0, stats.carryMax);
    sand.carried = Math.min(sand.carried, stats.toolCarry);
  } else { sand.carried += sand.sack || 0; sand.sack = 0; sand.carried = Math.min(sand.carried, carryLimit(stats, held(inv))); }
}
applyStats();
/** The sand pool of what's in your hand (see upgrades.poolKey) and how much it holds. */
const poolNow = () => poolKey(stats, held(inv));
const poolAmount = () => sand[poolNow()] || 0;
/** What is held in the hands for the sand-holding animations: the held pool, but only when something that holds sand is out. */
const handSand = () => (holdsSand(held(inv)) ? poolAmount() : 0);
/** [sand per throw, spread radius] for what's in your hand: the tool in slot 3, or your (gloved) hands. */
const throwPower = () => (held(inv) === 'tool' ? [stats.toolAmount, stats.toolRadius] : [stats.handAmount, stats.handRadius]);
const workbench = createWorkbench(scene, heightfield);
const benchLabel = createBenchLabel();
const _benchPt = new THREE.Vector3(), _keyFrom = new THREE.Vector3();
/** Float the sand counter over the table (only `show`n when playing near it); projected with the world camera. */
function updateBenchLabel(show) {
  let sx = null, sy = null;
  if (show) {
    camera.updateMatrixWorld();
    workbench.labelAnchor(_benchPt).project(camera);
    if (_benchPt.z > -1 && _benchPt.z < 1) { sx = (_benchPt.x * 0.5 + 0.5) * window.innerWidth; sy = (-_benchPt.y * 0.5 + 0.5) * window.innerHeight; }
  }
  benchLabel.update(show, upgrades.bank, sx, sy);
}
// --- evaporator and money ---
const evap = newEvaporator();
const wallet = { money: 0 };
const stations = newStations(); // the water stations built so far (outlines in every open ring: built with sand, upgraded with coins, they refill your mug)
const stationsView = createStationsView(scene, heightfield);
const crabs = newCrabs(); // the night crabs (spec §7.9): never saved, a load starts with none
const crabsView = createCrabsView(scene, heightfield);
const gunBalls = createGunBalls(scene);
const ferryView = createFerryView(scene, heightfield); // the ferry docks on the home island and the lair atoll, the boats, the ride's fade (step 7)
const seaGrabView = createSeaGrabView(scene), seaGrab = newSeaGrab(); // the thing in the sea that pulls a long swimmer under (never saved)
/** Forget the swim so far and put the shadow and tentacle away (waking, the ferry, the ending). */
function resetSeaGrab() { Object.assign(seaGrab, newSeaGrab()); seaGrabView.hide(); hud.setUnder(0); }
const ferry = { riding: false, t: 0, from: null, target: null, truck: false, arrived: false }; // the ride in progress (never saved: a ride is 8 s)
const lair = newLair(); // the boss's lair on the far-side atoll (step 7): sand into the vortex wakes the boss
const vortexView = createVortexView(scene, scenery.water.material); // the whirlpool in the atoll's pit
let shakeT = 0, vortexSplashT = 0; const _shake = new THREE.Vector3(), _vSplash = new THREE.Vector3();
/** Sand landed in the vortex (hands, the pour pipe, a grab drop or the admin key): the glints flare, a small splash (not every pour step), and when it is full: the rumble and "Something is waking up…". */
function onVortexTake(taken, woke, dir) {
  bump(tally, 'sand', taken);
  vortexView.feed(taken);
  if (dir && vortexSplashT <= 0) { vortexSplashT = 0.3; throwFx.splash(_vSplash.copy(dir).multiplyScalar(PLANET_RADIUS + 0.15)); }
  if (woke) { shakeT = 1.8; vortexView.rumble(1.8); hud.ringToast('Something is waking up\u2026'); save(); }
}
const bossView = createBossView(scene, scenery.water.material); // the sea monster in the pit, its claws and eyes, the ground slam's glow, the dry hole once it is beaten (step 7 task 3)
const barricadeView = createBarricadeView(scene, heightfield); // the 8 barricade segments round the pit (and the ghosts of empty slots)
/** The barricade segments that stand are solid (player, crabs, truck); missing or broken ones are not. */
function ringUp() { return lair.stage !== 'done' || !pitFilled(heightfield); } // (an old save's filled pit has no ring)
function syncBarricadeSolids() { const up = ringUp(), dry = isDry(lair); for (let i = 0; i < SEGMENTS; i++) setObstacleEnabled(barricadeId(i), up && standing(lair.barricade, i) && !(dry && i === GATE_SEGMENT)); } // (once the lair is dry one side opens as a gate)
/** The lair changed (the win, the last drop, a load): the ring keeps the sea out, its ground and solids follow. */
function syncLair() {
  if ((lair.stage === 'drain' || lair.stage === 'done') && !pitFilled(heightfield)) buildAll(lair.barricade);
  syncLairPit(heightfield, lair); syncBarricadeSolids();
  setObstacleEnabled(SHIP_ID, shipThere(lair));
}
const lairWaterMat = new THREE.MeshPhongMaterial({ color: '#38bde6' }); // the water still inside the ring: the sea's look and tint
waterLook.apply(lairWaterMat); lairWaterMat.defines = { SEA_INSIDE: '' }; scenery.waterMats.push(lairWaterMat);
const drainView = createLairDrainView(scene, heightfield, scenery.water.material, lairWaterMat);
const spaceship = createSpaceship(scene, scenery.water.material);
const SHIP_ID = 'spaceship';
OBSTACLES.push({ kind: 'circle', id: SHIP_ID, dir: LAIR_DIR, radius: 2.3, top: -Infinity });
// --- the ending (designer change 2026-12-26): board the ship in the dry lair, it lifts off (render/liftoff.js), then the end screen (ui/ending.js) ---
const tally = newStats(); // the ending's counters (game/stats.js), saved as `stats`
let sandSeen = 0; // heightfield.placed when sand was last counted
let moneySeen = 0; // the wallet when coins were last counted (coins earned = every rise)
const fly = { on: false, t: 0, skip: false, pose: { pos: new THREE.Vector3(), look: new THREE.Vector3(), up: new THREE.Vector3() } };
let endingOpen = false;
/** E at the ship: you fly home. The ship is gone for good (stage 'done'). */
function boardShip() {
  if (!shipThere(lair)) return;
  lair.stage = 'done'; syncLair(); save(); startEnding();
}
/** The lift-off starts (also admin key 0): input off, HUD hidden, the far plane pushed out (the fog in renderAll). The player stays where they stood. */
function startEnding() {
  if (fly.on || endingOpen) return;
  fly.on = true; fly.t = 0; fly.skip = false;
  dropHose(); marker.visible = false; wallMarker.mesh.visible = false; wallView.setGhost(null); ghostCheck = null;
  gunAiming = false; updateZoom(1, false); hud.setGunCross(null); hud.setScope(false);
  camera.far = ENDING.far; camera.updateProjectionMatrix(); terrain.setViewScale(1); // (the ending keeps its own far plane and haze, whatever the View distance)
}
/** One frame of the lift-off (Esc / Space skip to its end). */
function flyFrame(dt, inp) {
  fly.t += dt;
  if ((inp.jump && fly.t > 0.6) || fly.skip) fly.t = ENDING.time; // (a Space still held from before doesn't skip it at once)
  const p = liftPose(Math.min(ENDING.time, fly.t), fly.pose);
  camera.position.copy(p.pos); camera.up.copy(p.up); camera.lookAt(p.look);
  endingScreen.setSpace((fly.t - (ENDING.time - 1.6)) / 1.6);
  if (fly.t >= ENDING.time) endFly();
}
/** The ship is gone: the camera goes back to the player (where they stood), the far plane back; then the end screen. */
function endFly() {
  fly.on = false; fly.skip = false;
  applyView(); camera.up.set(0, 1, 0);
  syncCamera();
  openEnding();
}
/** The end screen's New game: wipe the save and start over with the storybook. */
function newGameAgain() {
  resetting = true; clearSave();
  try { sessionStorage.setItem(NEW_GAME_FLAG, '1'); } catch { /* storage unavailable */ }
  location.reload();
}
const endingScreen = createEndingScreen({ onClose: () => closeEnding(), onNewGame: () => newGameAgain() });
function openEnding() {
  endingOpen = true; input.menuOpen = true;
  endingScreen.show(endingRows(tally, landArea(planet)));
  if (document.pointerLockElement) document.exitPointerLock(); // free the cursor for the button
}
function closeEnding() {
  if (!endingOpen) return;
  endingOpen = false; endingScreen.hide(); input.menuOpen = false; input.requestLock();
}
const BOSS_NEAR = 150;
const _gunLair = { get boss() { return lair.stage === 'boss' ? lair.boss : null; } }; // (the sand gun's balls test the monster and the barricade near the atoll) // m from the atoll's centre: the monster acts (and its bar shows) while you are this close
const _bDir = new THREE.Vector3(), _bFwd = new THREE.Vector3(), _bEye = new THREE.Vector3(), _bossRng = Math.random;
const BOSS_BUBBLE = { speed: BOSS.bubbleSpeed, dmg: BOSS.bubbleDamage, life: BOSS.bubbleLife, hitR: BOSS.bubbleHit, big: true };
/** One step of the sea monster's fight (lair stage 'boss', you on the atoll): its attacks become bubbles, crabs, barricade damage and hurt. */
function bossFrame(dt) {
  const b = lair.boss, bar = lair.barricade, near = nearLair(player.pos, BOSS_NEAR);
  if (lair.stage !== 'boss' || !near || ferry.riding) return;
  const ev = tickBoss(b, dt, { bar, playerPos: player.pos, near: !surv.passedOut, rng: _bossRng });
  for (const a of ev.bubbles) { // from just outside its body, outward
    _bDir.copy(lairPoint(BOSS.bubbleStart, a)); _bFwd.copy(lairPoint(BOSS.bubbleStart + 1, a)).sub(_bDir);
    launchBubble(crabs, _bDir, _bFwd, BOSS_BUBBLE);
  }
  for (const a of ev.crabs) if (hunterCount(crabs) < BOSS.maxHunters && aliveCount(crabs) < 12) spawnCrab(crabs, lairPoint(BOSS.crabSpawnR, a), BOSS.crabTier, { hunt: true });
  if (ev.slam >= 0) { if (damageSegment(bar, ev.slam, BOSS.slamDmg)) { syncBarricadeSolids(); hud.toast('A barricade broke!'); } shakeT = Math.max(shakeT, 0.4); throwFx.splash(_bDir.copy(segMid(ev.slam)).multiplyScalar(PLANET_RADIUS + 1.4)); }
  const exposedNow = !inCab && !surv.passedOut;
  if (ev.swipeHit >= 0 && exposedNow && groundDistance(player.pos, segMid(ev.swipeHit, MID_R + 1)) <= BOSS.swipeRange && groundDistance(player.pos, LAIR_DIR) > MID_R - 0.5) { if (hurtPlayer(surv, BOSS.swipeDmg)) hud.crabHit(); }
  if (ev.groundTele) { shakeT = Math.max(shakeT, 1.0); }
  if (ev.groundHit) { shakeT = Math.max(shakeT, 0.6); if (exposedNow && groundDistance(player.pos, LAIR_DIR) <= GROUND_R && hurtPlayer(surv, BOSS.groundDmg)) hud.crabHit(); }
  if (ev.surfaced) { shakeT = Math.max(shakeT, 2.0); hud.ringToast('The sea monster rises!'); }
  if (ev.dive) { barricadeView.shake(BOSS.diveTime); shakeT = Math.max(shakeT, 1.2); hud.ringToast(`Phase ${b.phase + 1}: it is angry!`); save(); }
  if (ev.dying) { shakeT = Math.max(shakeT, 2.5); }
  if (ev.died) { bossBeaten(lair); bump(tally, 'crabs'); syncLair(); releaseHunters(crabs); hud.ringToast('The sea monster is beaten! Drain its lair.'); save(); }
}
let barricadeSlot = -1; // the barricade slot you stand at this frame (-1: none)
/** E at a barricade slot: build sandbags (sand you carry, then the truck's bed when it is parked within BARRICADE.truckRange m), or upgrade / repair with coins. */
function barricadeE(i) {
  const truck = machine.placed && !inCab && groundDistance(player.pos, machine.pos) <= BARRICADE.truckRange ? machine : null;
  const r = useSlot(lair.barricade, i, { wallet, sand, keys: [poolNow(), poolNow() === 'sack' ? 'carried' : 'sack'], machine: truck });
  if (r.ok) { syncBarricadeSolids(); hands.throwFlick(); hud.toast(BARRICADE.tiers[r.tier - 1].name + (r.kind === 'repair' ? ' repaired' : '')); save(); }
  else { if (r.reason === 'poor') hud.toast(r.kind === 'build' || (r.kind === 'repair' && r.tier === 1) ? 'Not enough sand (carried or in the truck nearby)' : 'Not enough coins'); refuse(); }
}
const vortexSink = lairSink(lair, onVortexTake); // where thrown / poured / dropped sand lands in the vortex it goes into lair.fill (game/sand.js throwSand)
/** The last drop is out: the ship is there, the gate opens. */
function lairDry() { syncLair(); hud.ringToast('There it is \u2014 your ship!'); save(); }
const _lairHit = new THREE.Vector3();
const _bargeAt = new THREE.Vector3(), _fPos = new THREE.Vector3(), _fHead = new THREE.Vector3(), _fSide = new THREE.Vector3(), _fLook = new THREE.Vector3();
const crabCtx = { hf: heightfield, clock, playerPos: null, surv: null, stations, inCab: false, bar: null }; // (filled each frame: no allocation)
for (const sp of STATION_SPOTS) OBSTACLES.push({ kind: 'circle', dir: sp.dir, radius: 0.6, top: -Infinity }); // solid once built
const STATION_SOLID = [0, 0.6, 1.0, 1.45]; // by level, metres
/** Keep each station's solid circle in step with what is built. */
function syncStationSolids() { for (const sp of STATION_SPOTS) { const l = stationLevel(stations, sp); setObstacleRadius(sp.dir, STATION_SOLID[l] || 0.6); setObstacleEnabled(sp.dir, l > 0); } }
const pump = newPump(); // the hand pump: its water sack, and where it stands on the wall (null while you carry it)
const pail = newPail(); // the scoop pail: seawater from inside the wall
const handSea = newHandSea(); // seawater cupped in your hands (slot 1, transient)
const cauldron = newCauldron(); // the fuel cauldron's pot and your fuel can (design §7.21)
const hut = newHut(); // the shop hut's lock: whether you carry its key and whether its door is open for good
const machine = newMachine(); // the big machine's state (bought in the hangar)
const gunLock = newGunLock(); // the gun shop's lock: whether you carry its key and whether its shutter is up for good
const hangar = newHangar(); // the hangar's lock : whether you carry its key and whether it is open for good
let bagReachT = 0; // seconds left of the hand's reach into the sand bag at your hip before the throw leaves (designer 2026-12-18)
const punchState = newPunch(); // the punch's cooldown
const hutView = createHut(scene, heightfield);
const hangarView = createHangar(scene, heightfield);
const gunshopView = createGunShop(scene, heightfield);
const machineView = createMachineView(scene, heightfield, hangarView.tarp);
const mirrors = createMirrors(renderer, scene, machineView); // the truck's live side mirrors
let mirrorsOn = true; // (the graphics setting)
const machineBar = createMachineBar(); // bed / grab / fuel, shown instead of the hotbar while you sit in the cab
// --- the big machine in the world: standing in the hangar, getting in and out, driving from the cab ---
let inCab = false, craneMode = false, cabYaw = 0, cabPitch = 0, cabHint = ''; // craneMode: Q in the truck works the crane; cabYaw / cabPitch: where you look in the cab view, relative to the machine's heading
const chase = newChase(), _eye = new THREE.Vector3(), _chaseLook = new THREE.Vector3(), _camAim = new THREE.Vector3(), _camUpv = new THREE.Vector3(), _camFwd = new THREE.Vector3(), _camM = new THREE.Matrix4(), _post = new THREE.Vector3(), _hl = { x: 0, z: 0 }; // the truck's third-person camera
let craneHoming = false; // the arm is on its way home (driving)
const radarDisc = document.createElement('div'); radarDisc.id = 'radardisc';
radarDisc.style.cssText = 'position:fixed;right:18px;bottom:18px;width:176px;height:176px;border-radius:50%;overflow:hidden;display:none;pointer-events:none;z-index:5;box-shadow:0 4px 14px rgba(0,0,0,.35)';
{ const c = machineView.radarCanvas(); c.style.cssText = 'display:block;width:100%;height:100%'; radarDisc.append(c); document.body.append(radarDisc); }
const thirdPerson = () => inCab && (craneMode || settings.truckCam === 'third');
const _cabPos = new THREE.Vector3(), _cabFwd = new THREE.Vector3(), _cabRight = new THREE.Vector3(), _cabM = new THREE.Matrix4(), _cabQ = new THREE.Quaternion(), _AXIS_X = new THREE.Vector3(1, 0, 0);
const _exit = new THREE.Vector3(), _mDoor = new THREE.Vector3(), _savePos = new THREE.Vector3(), _saveLast = new THREE.Vector3();
const _palmTo = new THREE.Vector3();
const _noDrive = { moved: false, reason: undefined }, _cabHud = { surv: null, hintText: '', swimming: false, money: 0, showMoney: false }; // reused every frame in the cab
const POUR_STEP = 0.1, _pourFail = new THREE.Vector3(); let pouring = false, pourRefused = false, pourAcc = 0; // pouring: the pour pipe's stream runs this frame; pourRefused: this press was already refused (one note and shake per press)
let cabNote = '', cabNoteT = 0; // a short message that stays for a moment ("Can't get out here")
const _mvArgs = { bedFill: 0, grab: null, hose: null, driving: 0, crane: null, pipe: false, pour: null }, _pourArg = { to: new THREE.Vector3() }, _barArgs = { bed: 0, bedMax: 1, grab: 0, fuel: 0, fuelMax: 1, water: 0, waterMax: 0 };
const _hose = { at: new THREE.Vector3(), kind: 'sand' }, _grab = { t: 0, kind: 1, frac: 0, to: new THREE.Vector3() }; // reused every frame (machineView.update)
const _grabTarget = new THREE.Vector3(), _aim = new THREE.Vector3(), _aimCap = new THREE.Vector3(), _craneArg = { yaw: 0, ext: 3, lift: 0.3, drop: 2, floor: 0, load: 0, at: new THREE.Vector3() }; // _craneArg: the arm's state for the model (at = the ground point under the grab)
let chestLidWant = false; // the treasure chest's lid: open while its prompt is up (set by the on-foot code each frame)
const _chestPt = new THREE.Vector3();
const hose = newHose(), hoseLine = createHoseLine(scene, heightfield); // the water hose: its end in your hand (hose.out) and the line lying on the ground from the reel
const _hoseArg = { on: false, start: new THREE.Vector3(), grip: new THREE.Vector3(), hip: new THREE.Vector3(), eye: new THREE.Vector3(), fwd: new THREE.Vector3(), right: new THREE.Vector3(), tip: new THREE.Vector3(), aim: false, len: 10, sucking: false }, _reelPt = new THREE.Vector3(), _vacPt = new THREE.Vector3(), _aimPt = new THREE.Vector3(), _reelDir = new THREE.Vector3(), _hRight = new THREE.Vector3(), _hUp = new THREE.Vector3(), _hitPt = new THREE.Vector3();
let hosePour = null, hoseShort = false, hoseAtEnd = false, hoseSucking = false, hoseAim = false, hoseRefused = false, hoseSwirl = false; // hoseShort: further from the reel than the hose is long; hoseAtEnd: close to that; hoseSucking: the machine sucks through the hose this frame; hoseRefused: this hold was already refused (one shake)
const E_HOLD = 0.25; // seconds of E that turn a tap into a hold
const _eHold = { t: 0, wait: false }; // E in a suck range: a tap gets out, a hold sucks (game/machine.js tapHold)
let wasSucking = false, sucking = false, suckRefused = false, grabKind = 0, grabFall = false; const _fallFrom = new THREE.Vector3(); // grabKind: the grab's animation (1 = pick, -1 = drop, 0 = none); sucking: the hose is out this frame; suckRefused: the refusal for this hold was already shown
const MACHINE_POUR_RANGE = 3; // metres from the machine's edge where F pours the jerrycan into its tank
let _machineObs = null;
/** What the truck bumps into: every solid thing, and the ferry jetties (built on first use, after main has added the stations' circles; the obstacles inside are shared, so switching one on or off still counts). */
const machineObstacles = () => _machineObs || (_machineObs = OBSTACLES.concat(JETTY_OBSTACLES));
/** Keep the machine's picture, look and solid circle in step with its state (the circle is off while you drive it). */
function syncMachine() {
  const ms = stats.machine;
  machineView.group.visible = machine.placed;
  if (!machine.placed) { setMachineObstacle(machine.pos, ms.radius, false); return; }
  machineView.setLook(ms.look, ms.tracks, ms.bedStep); machineView.setGauges(ms.fuelMax > 0 ? machine.fuel / ms.fuelMax : 0, ms.waterMax > 0 ? machine.water / ms.waterMax : 0); machineView.setPose(machine.pos, machine.heading); machineView.setCovered(ms.covered); machineView.setWater(ms.waterMax > 0, ms.waterMax > 0 ? machine.water / ms.waterMax : 0, ms.waterStep); // (the key bought: the tarp slides off)
  setMachineObstacle(machine.pos, ms.radius, !inCab, machineBox(machine, ms));
}
/** The hangar is open (or you own the machine key) but the machine stands nowhere: it goes into the hangar facing the door, under its tarp unless you own the key. */
function ensureMachine() { if (ensureParked(machine, stats.machine, hangarPoint(0, 0), HANGAR_DOOR_DIR, hangar.unlocked)) { syncMachine(); save(); } }
function putPlayerAt(dir) {
  _cabFwd.copy(player.forward).addScaledVector(dir, -player.forward.dot(dir));
  if (_cabFwd.lengthSq() < 1e-8) _cabFwd.copy(machine.heading);
  player.forward.copy(_cabFwd).normalize();
  player.pos.copy(dir).multiplyScalar(PLANET_RADIUS + Math.max(0, heightfield.groundHeight(dir)));
}
/** The hose runs back onto its reel by itself (you walked off with it, or got into the truck). */
function returnHose() { hoseLine.rewind(); dropHose(); hud.toast('Hose back on the reel'); }
/** Put the hose back on its reel (it is never carried into the cab, the sea, another slot or a saved game). */
function dropHose() { if (hose.out || inv.hose) { hose.out = false; inv.hose = false; hands.setHoseSucking(false); hands.setHeld(held(inv)); } hose.kind = 'water'; hosePour = null; hoseSucking = false; hoseRefused = false; hoseShort = hoseAtEnd = false; }
function enterCab() {
  inCab = true; craneMode = false; cabYaw = 0; cabPitch = 0; cabHint = ''; resetChase(chase);
  _eHold.t = 0; _eHold.wait = true; sucking = false; suckRefused = false; // the E that got you in is not a tap
  if (hose.out) returnHose(); else dropHose(); // (the hose goes back on its reel when you get in)
  spillHandSea(handSea); marker.visible = false; wallMarker.mesh.visible = false; wallView.setGhost(null); ghostCheck = null; wallTimer = 0;
  player.swimming = false; player.inWater = null; player.grounded = true; player.vy = 0;
  syncMachine();
}
/** Climb out: next to the door (the machine's right side) when that is free, else the other side, else behind (see exitSpot). */
function leaveCab(force = false) {
  if (!exitSpot(machine, heightfield, stats.machine, OBSTACLES, _exit)) { // every spot is in the sea or behind a wall
    if (!force) { cabNote = "Can't get out here"; cabNoteT = 1.6; return false; }
    _exit.copy(machine.pos); // passing out / loading a save: you leave anyway
  }
  inCab = false; craneMode = false; cabHint = ''; sucking = false; marker.visible = false;
  putPlayerAt(_exit); player.pitch = 0; player.lastSafe.copy(player.pos);
  syncMachine(); // the circle is solid again
  return true;
}
/** Put the camera at `_eye`, looking at `_camAim`, the planet's up as up. */
function lookFromEye() {
  camera.position.copy(_eye);
  camera.quaternion.setFromRotationMatrix(_camM.lookAt(_eye, _camAim, _camUpv.copy(_eye).normalize()));
}
/** Inside the hangar the camera stays between its walls and under its roof. */
function keepInHangar() {
  if (!insideHangar(machine.pos)) return;
  hangarLocal(_eye, _hl);
  const mx = HANGAR.hw - 0.7, mz = HANGAR.hd - 0.7, x = Math.max(-mx, Math.min(mx, _hl.x)), z = Math.max(-mz, _hl.z), r = _eye.length();
  const max = PLANET_RADIUS + Math.max(0, heightfield.groundHeight(machine.pos)) + HANGAR.wallH - 0.6;
  if (x !== _hl.x || z !== _hl.z) _eye.copy(hangarPoint(x, z)).multiplyScalar(r);
  if (r > max) _eye.multiplyScalar(max / r);
}
/** The third-person camera behind and above the truck (or, in crane mode, behind the crane looking at the ring). */
function chaseView(dt, ms) {
  const up = machine.pos;
  if (craneMode) {
    postDir(machine, ms, _post); craneTarget(machine, ms, _aimCap);
    _camFwd.copy(_aimCap).addScaledVector(_post, -_aimCap.dot(_post)).normalize(); // from the post towards the ring
    _post.multiplyScalar(PLANET_RADIUS + Math.max(0, heightfield.groundHeight(_post)));
    const s = ms.craneS;
    chaseEye(chase, _post, _camFwd, 5.5 + 2.5 * s, 4.5 + 2.8 * s, dt, groundOf, _eye, _chaseLook);
    _camAim.copy(_post).addScaledVector(chase.fwd, machine.crane.ext * 0.65).addScaledVector(up, 1);
  } else {
    const k = CHASE[ms.look | 0] || CHASE[0];
    chaseEye(chase, machineView.group.position, machine.heading, k.back, k.height, dt, groundOf, _eye, _chaseLook);
    _camAim.copy(up).multiplyScalar(chase.h + 1.6).addScaledVector(_chaseLook, k.ahead);
  }
  keepInHangar();
  player.forward.copy(_chaseLook).addScaledVector(up, -_chaseLook.dot(up)).normalize(); player.pitch = 0;
  lookFromEye();
}
/** Q: the crane takes over from the wheel, or gives it back. */
function setCraneMode(on) {
  craneMode = on; craneHoming = false; resetChase(chase); cabYaw = 0; cabPitch = 0; cabNoteT = 0; sucking = false; marker.visible = false;
  if (on) { chase.yaw = 0.5; } // (a three-quarter view: the boom does not hide the ring)
  else if (pouring) { pouring = false; _mvArgs.pour = null; save(); }
}
/** One frame in crane mode: the mouse orbits, W / S / A / D / Space / Shift move the arm, R / F or the wheel raise and lower the grab, the ring shows where the grab hangs; a click
 *  with empty jaws picks the sand up from the bed (ring over the bed's sand, jaws down at it), a click with a load lets it go (into the bed over it, else onto the ground at the ring); E gets out. */
function craneFrame(inp, dt, ms) {
  orbit(chase, inp.lookDX || 0, inp.lookDY || 0, dt);
  if (inp.interact && leaveCab()) { save(); return; } // (the arm's new spot goes into the save)
  steerCrane(machine, inp, dt, ms); // (nothing moves while a grab runs; the grab's hang is clamped to what the boom's tip allows)
  sucking = false; _mvArgs.driving = 0; _mvArgs.hose = null; cabHint = '';
  syncMachine();
  putPlayerAt(machine.pos); player.lastSafe.copy(player.pos);
  chaseView(dt, ms);
  // the ring under the grab: empty jaws: yellow over the bed when a click would pick, red otherwise; with a load: white where it can go (into the bed, or on the ground), red where it can't
  craneTarget(machine, ms, _aimCap);
  if (ms.pipe) { pipeFrame(inp, dt, ms); cabTail(dt, ms); return; }
  const loaded = machine.grabLoad > 0, over = overBed(machine, ms), floor = jawFloor(machine, ms);
  const why = loaded ? grabBlock(machine, heightfield, _aimCap, ms, heightfield.wall, vortexSink) : pickBlock(machine, ms);
  marker.visible = true;
  marker.scale.setScalar((loaded && !over ? ms.dropRadius : 0.5 * ms.craneS) / THROW_RADIUS); // (over the bed, or with empty jaws, the ring is just the jaws' size)
  marker.material.color.set(why === 'busy' || why === null ? (loaded ? '#fff3c4' : '#ffd23a') : '#ff5a4a');
  marker.position.copy(_aimCap).multiplyScalar(PLANET_RADIUS + (floor > 0 ? heightfield.groundHeight(machine.pos) + floor : Math.max(0, heightfield.groundHeight(_aimCap))) + 0.08);
  marker.quaternion.setFromUnitVectors(_Y, _aimCap);
  if (inp.throw) {
    if (why === null) {
      if (loaded) { _grabTarget.copy(_aimCap); startGrab(machine, ms); grabKind = -1; _grab.frac = machine.grabLoad / ms.grab; }
      else { _grab.frac = pickSand(machine, ms) / ms.grab; grabKind = 1; save(); }
    } else if (why !== 'busy') {
      machineBar.shake();
      cabNote = why === 'nofuel' ? 'No fuel' : why === 'empty' ? (loaded ? 'Nothing in the grab' : 'Bed empty') : why === 'high' ? 'Lower the grab into the sand' : why === 'away' ? 'Swing over the bed' : why === 'loaded' ? 'Grab is full' : why === 'full' ? 'Bed full' : why === 'machine' ? 'Not on the machine' : BUILD_NOTES[why] || "Can't drop there"; cabNoteT = 1.4;
    }
  }
  cabTail(dt, ms);
}
/** Why the ground at the ring won't take sand (game/sand.js buildBlockAt), in words. */
const BUILD_NOTES = { ring: 'Ring locked — the darker sea is not open yet', wall: 'Drain the wall first', pit: 'The pit swallows it' };
const FULL_NOTE = 'Already full there — move the arm';
/** Crane mode with the pour pipe (the ring is already at `_aimCap`): the ring shows where the stream lands (yellow = it can pour, red = it can't); HOLD the left button to pour from the bed at the pour rate until the
 *  bed is empty or you let go; a red ring pours nothing (one note and shake per press). */
function pipeFrame(inp, dt, ms) {
  const why = pourBlock(machine, heightfield, _aimCap, ms, heightfield.wall, vortexSink), floor = jawFloor(machine, ms);
  marker.visible = true;
  marker.scale.setScalar(ms.dropRadius / THROW_RADIUS);
  marker.material.color.set(why === null ? (inp.fireHeld ? '#fff3c4' : '#ffd23a') : '#ff5a4a');
  marker.position.copy(_aimCap).multiplyScalar(PLANET_RADIUS + (floor > 0 ? heightfield.groundHeight(machine.pos) + floor : Math.max(0, heightfield.groundHeight(_aimCap))) + 0.08);
  marker.quaternion.setFromUnitVectors(_Y, _aimCap);
  const held = !!inp.fireHeld, was = pouring;
  pouring = false;
  if (!held) { pourRefused = false; pourAcc = 0; }
  else if (pourRefused && _aimCap.dot(_pourFail) < 1 - 1e-7) pourRefused = false; // (the ring moved on: try again)
  if (held && !pourRefused) {
    if (why === null) {
      pouring = true; pourAcc += dt; _pourArg.to.copy(_aimCap).multiplyScalar(PLANET_RADIUS + Math.max(0, heightfield.groundHeight(_aimCap)));
      if (pourAcc >= POUR_STEP) { // (the sand lands in steps of a tenth of a second: the heightfield's landing work is not done every frame)
        const used = pourSand(machine, heightfield, _aimCap, ms, pourAcc, heightfield.wall, vortexSink); pourAcc = 0;
        if (used <= 0) { pouring = false; pourRefused = true; _pourFail.copy(_aimCap); machineBar.shake(); cabNote = FULL_NOTE; cabNoteT = 1.6; }
      }
    } else { pourRefused = true; _pourFail.copy(_aimCap); machineBar.shake(); cabNote = why === 'empty' ? 'Bed empty' : why === 'machine' ? 'Not on the machine' : why === 'reach' ? 'Out of reach' : BUILD_NOTES[why] || "Can't pour there"; cabNoteT = 1.4; }
  }
  _mvArgs.pour = pouring ? _pourArg : null;
  if (was && !pouring) save(); // (the bed's new level goes into the save when the stream stops)
}
/** One frame in the driver's seat: look around, drive, the player follows the machine, the camera is behind the truck (C: at the cab eye). Q hands over to the crane. */
function cabFrame(inp, dt) {
  const ms = stats.machine;
  if (inp.craneKey) { const next = toggleCrane(craneMode, ms.owned, machine.grabT > 0); if (next !== craneMode) setCraneMode(next); }
  if (craneMode) { craneFrame(inp, dt, ms); return; }
  if (inp.camKey) { settings = { ...settings, truckCam: settings.truckCam === 'third' ? 'cab' : 'third' }; saveSettings(settings); cabYaw = 0; cabPitch = 0; resetChase(chase); }
  const third = settings.truckCam === 'third';
  if (third) orbit(chase, inp.lookDX || 0, inp.lookDY || 0, dt, !!(inp.moveX || inp.moveZ));
  else { cabYaw = Math.max(-2.4, Math.min(2.4, cabYaw + (inp.lookDX || 0))); cabPitch = Math.max(-1.2, Math.min(1.2, cabPitch - (inp.lookDY || 0))); }
  if (inp.moveX || inp.moveZ) craneHoming = true; // (any throttle: the arm goes home)
  // E: outside the cauldron's suck range a press gets you out; inside, a tap does and a hold sucks its fuel (designer change 2026-12-18: the hourglass's sand is the sand vacuum's job on foot, the truck's water is poured with the water hose)
  const potIn = stats.cauldronOn && inSuckRange(machine, ms, CAULDRON_DIR);
  const spot = suckTarget(Infinity, potIn ? groundDistance(machine.pos, CAULDRON_DIR) : Infinity);
  let hold = null;
  if (spot) hold = tapHold(_eHold, inp.interactHeld, dt, E_HOLD); else { _eHold.t = 0; if (!inp.interactHeld) _eHold.wait = false; }
  if (spot ? hold === 'tap' : inp.interact) { if (leaveCab()) return; }
  const r = hold === 'hold' ? _noDrive : driveMachine(machine, inp, dt, heightfield, ms, machineObstacles()); // (holding E to suck: the machine stands still, so nothing burns twice)
  _mvArgs.driving = r.moved ? (inp.moveZ > 0 ? 8 : -8) : (inp.moveX && ms.tracks && machine.fuel > 0 ? 4 : 0);
  cabHint = r.reason === 'nofuel' && (inp.moveX || inp.moveZ) ? 'No fuel' : '';
  let suckHint = spot === 'fuel' ? 'Hold E — suck fuel' : '';
  sucking = false;
  if (hold === 'hold') {
    const s = suckFuel(machine, cauldron, dt, ms);
    if (s.ok) { sucking = true; suckRefused = false; }
    else {
      suckHint = s.reason === 'full' ? 'Tank full' : 'Pot empty';
      if (!suckRefused) { suckRefused = true; machineBar.shake(); }
    }
    if (sucking) { // the hose reaches for the pot
      _hose.kind = 'oil';
      _hose.at.copy(CAULDRON_DIR).multiplyScalar(PLANET_RADIUS + Math.max(0, heightfield.groundHeight(CAULDRON_DIR)) + 0.95);
    }
  } else suckRefused = false;
  if (suckHint && !cabHint) cabHint = suckHint;
  _mvArgs.hose = sucking ? _hose : null;
  if (sucking) _mvArgs.driving = 0;
  if (wasSucking && !sucking) save(); // the suck stopped (released, or the bed / tank / pile ran out): one save, not one a second
  wasSucking = sucking;
  syncMachine();
  putPlayerAt(machine.pos); player.lastSafe.copy(player.pos);
  if (third) { chaseView(dt, ms); cabTail(dt, ms); return; }
  player.pitch = cabPitch;
  machineView.cabWorld(_cabPos);
  _cabFwd.copy(machine.heading).applyAxisAngle(machine.pos, -cabYaw); player.forward.copy(_cabFwd);
  _cabRight.crossVectors(_cabFwd, machine.pos).normalize();
  _cabM.makeBasis(_cabRight, machine.pos, _cabFwd.negate());
  camera.quaternion.setFromRotationMatrix(_cabM).multiply(_cabQ.setFromAxisAngle(_AXIS_X, cabPitch));
  camera.position.copy(_cabPos); // straight from the model's cab eye (going through player.pos + EYE_HEIGHT would sit ~0.8 m too low)
  cabTail(dt, ms);
}
const CRANE_HINT = 'E — get out · Q — drive · W/S — arm · A/D — swing · Space/Shift — boom · R/F — cable · Click — grab/drop', CRANE_HINT_PIPE = 'E — get out · Q — drive · W/S — arm · A/D — swing · Space/Shift — boom · R/F — spout · Hold click — pour';
const DRIVE_HINT = 'E — get out · Q — crane · C — cab view', CAB_HINT = 'E — get out · Q — crane · C — outside view';
/** Driving's and crane mode's shared end of the frame: the machine bar and the hint (in the machine you don't get thirsty). */
function cabTail(dt, ms) {
  _barArgs.bed = machine.bed; _barArgs.bedMax = ms.bedMax; _barArgs.grab = ms.grab; _barArgs.load = machine.grabLoad; _barArgs.pour = ms.pipe ? ms.pourRate : 0; _barArgs.fuel = machine.fuel; _barArgs.fuelMax = ms.fuelMax; _barArgs.water = machine.water; _barArgs.waterMax = ms.waterMax;
  machineBar.update(_barArgs);
  if (cabNoteT > 0) cabNoteT -= dt;
  _cabHud.hold = Math.min(1, _eHold.t / E_HOLD); // the ring round a "Hold E" cap
  _cabHud.surv = surv; _cabHud.hintText = cabHint || (cabNoteT > 0 ? cabNote : craneMode ? (stats.machine.pipe ? CRANE_HINT_PIPE : CRANE_HINT) : settings.truckCam === 'third' ? DRIVE_HINT : CAB_HINT); _cabHud.money = wallet.money; _cabHud.showMoney = evap.used;
  hud.update(_cabHud);
}
const shelf = createShelf(hutView.group); // the trophy shelf stands inside the hut (§7.22)
const pumpStation = createPumpStation(scene, heightfield);
const cauldronView = createCauldron(scene, heightfield);
const evaporator = createEvaporator(scene, heightfield);
/** The furnace ladder you own (shop): the evaporator's rate, coins per sip and tank size, and its look. */
function syncFurnace() { evap.levels = { ...stats.furnace }; evaporator.setLevels(evap.levels); setObstacleEnabled(EVAP_TANK_DIR, evap.levels.reserve > 0); } // (the reserve tank is solid only once bought)
furnaceReady = true; syncFurnace(); syncPump(); syncCauldronView(); ensureMachine();
const evapLabel = createEvapLabel();
const _evapPt = new THREE.Vector3(), _hopperPt = new THREE.Vector3(), _tankPt = new THREE.Vector3(), _pourPt = new THREE.Vector3();
/** Where the water leaves your hand (a point just ahead of and below the camera), for the pour stream. */
const handPoint = (out) => camera.localToWorld(out.set(0.15, -0.25, -0.9));
/** Float the tank level over the evaporator (only `show`n when playing near it). */
function updateEvapLabel(show) {
  let sx = null, sy = null;
  if (show) {
    camera.updateMatrixWorld();
    evaporator.labelAnchor(_evapPt).project(camera);
    if (_evapPt.z > -1 && _evapPt.z < 1) { sx = (_evapPt.x * 0.5 + 0.5) * window.innerWidth; sy = (-_evapPt.y * 0.5 + 0.5) * window.innerHeight; }
  }
  evapLabel.update(false, evap.tank, evapStats(evap).tank, sx, sy); // hidden (designer 2026-12-17: the floating tank label over the evaporator is gone; the pot's own gauge shows the level)
}
/** The tank boils all the time, at the workbench too (but not while paused: the frame loop skips it). */
function tickBoiling(dt) { wallet.money += tickEvaporator(evap, dt); evaporator.update(dt, isBoiling(evap)); const st = evapStats(evap); evaporator.setFill(evap.tank / st.tank, st.reserve ? evap.reserve / st.reserve : 0); }
let benchNear = false, evapNear = false, hutDoorBlocked = true, hangarDoorBlocked = true, tarpBlocked = false;
let benchOpen = false, shopOpen = false;
const skillTree = createSkillTree({
  onBuy(id) {
    const r = buy(upgrades, id, skillTree.station, wallet); // the menu you opened only sells its own steps; the sand is the one shared bank
    if (r.ok) { if (id === 'key') giveKey(hut); applyStats(); save(); }
    skillTree.result(r, id);
  },
  keyOffer: () => keyOffer(upgrades, hut),
  onClose: () => closeBench(),
  onFinish: () => startFill(),
  finishOffer: () => {
    const next = planetProgress(planet);
    if (!fillPlan || !next.name) return null;
    return { name: next.name, left: Math.max(0, next.goal - next.area), cost: fillPlan.total, room: fillPlan.ok, have: machine.bed + sand.pile + upgrades.bank };
  },
});
// --- "Finish the ring" (designer 2026-12-26; game/autofill.js, render/autofillShow.js) ---
const fillShow = createAutofillShow(scene, heightfield);
let fillPlan = null, fillSkip = false, fillT = 0; // fillPlan: worked out when the workbench menu opens
/** The row's button: plan again, pay (bed, then pile, then bank), then the show. Nothing is spent when there is no room or not enough sand. */
function startFill() {
  fillPlan = planFill(heightfield, planet);
  if (!fillPlan || !fillPlan.ok || fillShow.on) return;
  const paid = spendOrder(fillPlan.total, { bed: machine.bed, pile: sand.pile, bank: upgrades.bank });
  if (!paid) return;
  bump(tally, 'sand', fillPlan.total);
  machine.bed -= paid.bed; sand.pile -= paid.pile; upgrades.bank = Math.max(0, upgrades.bank - paid.bank);
  closeBench();
  dropHose(); marker.visible = false; wallMarker.mesh.visible = false; wallView.setGhost(null); ghostCheck = null;
  gunAiming = false; updateZoom(1, false); hud.setGunCross(null); hud.setScope(false); resetSeaGrab(); clearBalls(gun); gunBalls.update(gun); crabsView.clear();
  syncCamera(0);
  fillShow.start(fillPlan, camera, player.pos); fillSkip = false; fillT = 0; fillPlan = null;
  camera.far = ENDING.far; camera.updateProjectionMatrix(); terrain.setViewScale(1); // (seen from high up: the ending's far plane and haze)
}
/** One frame of the show: input is off (Esc / Space skip to the end), time, thirst and the crabs stand still. Saved at the end. */
function fillFrame(dt, inp) {
  fillT += dt;
  terrain.lodFar = 300; // (the island in full detail from above, so the new land shows cell by cell)
  if (!fillShow.update(dt, camera, fillSkip || (inp.jump && fillT > 0.6))) return;
  fillSkip = false; applyView(); syncCamera(0); save();
}
/** Open a station's menu: 'bench' (the workbench outside), 'wallbench' or 'closet' (inside the hut), 'hangar' or 'cranebench' (inside the hangar). */
function openBench(station = 'bench') {
  fillPlan = station === 'bench' ? planFill(heightfield, planet) : null;
  benchOpen = true; input.menuOpen = true; skillTree.show(upgrades, station, wallet); hutView.setClosetOpen(station === 'closet');
  if (document.pointerLockElement) document.exitPointerLock(); // free the cursor to click upgrades
}
function closeBench() {
  benchOpen = false; input.menuOpen = false; skillTree.hide(); hutView.setClosetOpen(false); input.requestLock(); // relocks when closed by a click; after E the game asks for a click
}

// --- the shop ---
const shopScreen = createShopScreen({
  onBuy(id) {
    const r = buyItem(upgrades, wallet, id);
    if (r.ok) { if (id === 'hangarKey') giveKey(hangar); if (id === 'gunKey') giveKey(gunLock); applyStats(); save(); }
    shopScreen.result(r, id);
  },
  onSell(kind) { if (sellFind(treasure, wallet, kind).ok) save(); shopScreen.refresh(); },
  onSellAll() { if (sellEverything(treasure, wallet).ok) save(); shopScreen.refresh(); },
  onSellChest() { if (chestSellable(machine, HUT_DOOR_DIR) && sellChest(machine, wallet).ok) save(); shopScreen.refresh(); },
  onClose: () => closeShop(),
});
function openShop(kind = 'shop') {
  shopOpen = true; input.menuOpen = true; shopScreen.show(upgrades, wallet, treasure, kind, kind === 'shop' && chestSellable(machine, HUT_DOOR_DIR) ? machine : null); // kind 'gun': the gun shop kiosk's menu
  if (document.pointerLockElement) document.exitPointerLock(); // free the cursor to click the cards
}
function closeShop() {
  shopOpen = false; input.menuOpen = false; shopScreen.hide(); input.requestLock();
}

// --- menu, pause, saving ---
const params = new URLSearchParams(location.search);
let playing = params.has('autoplay'); // test scripts skip the menu
let resetting = false, saveTimer = 0;
const game = { gun, heightfield, player, sand, surv, upgrades, evap, wallet, pump, pail, treasure, cauldron, hut, hangar, gunLock, machine, planet, stations, clock, lair, tally };
if (params.has('debugFill')) {
  // Performance test: turn a wide ring of sea around the island into land.
  resetting = true; // never save this debug world
  const d = { x: 0, y: 0, z: 0 }, list = [];
  for (let i = 0; i < CELL_COUNT; i++) {
    const a = angleFromPole(cellToDir(i, d));
    if (a > ISLAND_ANGLE && a < 0.25 && heightfield.seabed(i) < 0) { heightfield.setHeight(i, BEACH_HEIGHT, true); list.push(i); }
  }
  heightfield.emit(list);
}
// Only save once a game is actually running (Continue / New game pressed). Saving from the title menu would write
// the fresh, not-yet-loaded world over the player's real save (e.g. reloading the page at the menu).
let gameStarted = playing;
const save = () => {
  if (!gameStarted || resetting || fillShow.on) return; // (mid-"Finish the ring": the last save stands, with the sand unspent; it is saved at the end)
  if (!inCab) { saveGame(game); return; }
  // sitting in the cab: the save has you standing next to the machine
  if (!exitSpot(machine, heightfield, stats.machine, OBSTACLES, _exit)) _exit.copy(machine.pos);
  _savePos.copy(player.pos); _saveLast.copy(player.lastSafe);
  putPlayerAt(_exit); player.lastSafe.copy(player.pos);
  saveGame(game);
  player.pos.copy(_savePos); player.lastSafe.copy(_saveLast);
};
function applyLoaded(l) {
  dropHose(); // (the hose is never saved as taken: after a load it hangs on its reel)
  if (inCab) leaveCab(true); // every load starts on foot
  craneHoming = false; grabKind = 0; grabFall = false; // (a grab in progress belongs to the machine that was replaced)
  player.pos.copy(l.player.pos); player.forward.copy(l.player.forward); player.pitch = l.player.pitch;
  player.lastSafe.copy(l.player.lastSafe); player.swimming = false; player.inWater = null; player.grounded = true; player.vy = 0; // never load into the water
  Object.assign(sand, l.sand); Object.assign(surv, l.surv); Object.assign(upgrades, l.upgrades);
  Object.assign(evap, l.evap); Object.assign(pump, l.pump); Object.assign(pail, l.pail); spillHandSea(handSea); Object.assign(cauldron, l.cauldron); Object.assign(treasure, l.treasure); Object.assign(hut, l.hut); Object.assign(hangar, l.hangar); Object.assign(gunLock, l.gunLock); Object.assign(machine, l.machine); wallet.money = l.money; moneySeen = l.money; // (coins the furnace made while you were away count as earned)
  Object.assign(tally, l.tally); // (older saves: every counter at 0)
  sandSeen = heightfield.placed || 0;
  shelf.sync(treasure.shelf);
  recount(planet, heightfield); planet.open = l.planet.open; updatePlanet(planet); // (old saves: the rings the land already earned are open, with no toast)
  Object.assign(clock, l.clock); // (older saves: morning)
  Object.assign(lair, l.lair); // (older saves: a fresh vortex, no barricade)
  syncLair();
  clearBalls(gun); gun.ammo = l.gun.ammo; // (the ammo is saved, the balls in flight are not)
  clearCrabs(crabs); crabsView.clear(); surv.regenPause = 0; // (crabs are not saved)
  stations.built = l.stations.built; stationsView.reset(); syncStationSolids();
  if (!gameStarted) catchUpStations(stations, l.stationsAt); // (they kept refilling while the page was closed)
  hutView.setUnlocked(hut.unlocked);
  hangarView.setUnlocked(hangar.unlocked);
  gunshopView.setUnlocked(gunLock.unlocked);
  applyStats(); // (caps the ammo to the magazine you own) also sets the evaporator's level from the furnace steps you own, before it boils for the time you were away
  machineView.setCovered(stats.machine.covered, true); // a loaded game shows the tarp or not at once (no sliding)
  // It kept boiling while the page was closed, but not while you sat in the menu of this same page (the game was frozen).
  if (!gameStarted) wallet.money += catchUp(evap, l.evapAt);
  wallView.sync(heightfield.wall); // deserialize already put the saved wall (or none) in the heightfield
  pumpStation.setPlaced(heightfield.wall, pump.placed);
  settlePools(); // older saves allowed more / had one pool
  surv.mugSips = Math.min(surv.mugSips, stats.mugSips);
}
// --- the ferry (step 7): E at a jetty's boarding spot, once The Abyss is open, rides you (and the truck parked on the pad) to the other dock ---
/** Stand at `target`'s dock (rideTarget's result): on the boarding spot facing the land, on foot and dry; with `withTruck` the truck goes to its pad, facing the land (its load stays). */
function arriveAt(target, withTruck) {
  if (inCab) leaveCab(true);
  dropHose(); spillHandSea(handSea); resetSeaGrab();
  player.pos.copy(target.stand).multiplyScalar(PLANET_RADIUS + Math.max(0, heightfield.groundHeight(target.stand)));
  player.forward.copy(target.facing); player.pitch = 0; player.lastSafe.copy(player.pos);
  player.swimming = false; player.inWater = null; player.grounded = true; player.vy = 0; player.climbing = false;
  if (withTruck && machine.placed) { machine.pos.copy(target.pad); machine.heading.copy(target.truckHeading); syncMachine(); }
  clearCrabs(crabs); crabsView.clear(); clearBalls(gun);
  marker.visible = false; wallMarker.mesh.visible = false; wallView.setGhost(null); ghostCheck = null;
  eyeH = EYE_HEIGHT; syncCamera();
}
/** E at a dock: before The Abyss opens nothing happens; then the ride starts. */
function ferryE(dock) {
  if (ferryBlock(planet.open)) { refuse(); return; }
  ferry.riding = true; ferry.t = 0; ferry.from = dock; ferry.target = rideTarget(dock); ferry.arrived = false;
  ferry.truck = machine.placed && !inCab && truckOnPad(machine.pos, dock.pad); // (nobody can be in it: you are standing on the jetty)
  dropHose(); spillHandSea(handSea); marker.visible = false; wallMarker.mesh.visible = false; wallView.setGhost(null); ghostCheck = null;
  gunAiming = false; updateZoom(1, false); hud.setGunCross(null); hud.setScope(false);
}
/** One frame of the ride (FERRY.ride s): input is ignored, nothing hurts and you don't get thirsty; the world keeps going (the pile, the boiling). Returns true while it runs. */
function ferryFrame(dt) {
  ferry.t += dt;
  const ph = ridePhase(ferry.t, ferry.truck);
  if ((ph.view === 'to' || ph.view === 'roll') && !ferry.arrived) { ferry.arrived = true; arriveAt(ferry.target, ferry.truck); ferryView.setRide(null); camera.up.set(0, 1, 0); }
  if (ph.view === 'sea') {
    seaPoint(ferry.from, ferry.target.dock, ph.sea, _fPos, _fHead);
    ferryView.setRide(_fPos, _fHead);
    const size = bargeSize(stats.machine.body, stats.machine.tracks), barge = ferryView.setTow(_fPos, _fHead, size); // the barge behind, the truck on its deck
    if (ferry.truck) rideTruck(dt, barge.localToWorld(_bargeAt.set(0, 0, size.originAt)), _fHead, FERRY.barge.deck, 0);
    _fSide.crossVectors(_fPos, _fHead);
    camera.position.copy(_fPos).multiplyScalar(PLANET_RADIUS + 6.5 + size.len * 0.3).addScaledVector(_fHead, -15 - size.len * 0.6).addScaledVector(_fSide, 8 + size.len * 0.7);
    camera.up.copy(_fPos); camera.lookAt(_fLook.copy(_fPos).multiplyScalar(PLANET_RADIUS + 1.2).addScaledVector(_fHead, -size.len * 0.45));
  } else if (ph.view === 'roll') { // at the other dock: the truck rolls off the barge and up the beach beside the jetty
    const dock = ferry.target.dock, size = bargeSize(stats.machine.body, stats.machine.tracks), heightAt = (d) => heightfield.baseGroundHeight(d);
    const plan = rollPlan(dock, size, heightAt), pose = rollPose(dock, plan, ph.roll, heightAt), inland = _fHead.copy(dock.axis).negate();
    ferryView.setRide(null);
    ferryView.moorBarge(dock.local(plan.centre, plan.across), inland, size, FERRY.barge.deck - Math.max(-0.25, heightAt(dock.local(plan.shore - 2, plan.across))));
    rideTruck(dt, dock.local(pose.along, plan.across), inland, pose.h, ph.roll > 0.1 && ph.roll < 0.95 ? 8 : 0);
    const mid = (plan.from + plan.to) / 2;
    _fPos.copy(dock.local(mid + 3, plan.across - 9 - size.len)); camera.up.copy(_fPos);
    camera.position.copy(_fPos).multiplyScalar(PLANET_RADIUS + 3.5 + size.len * 0.6); camera.lookAt(_fLook.copy(dock.local(mid, plan.across)).multiplyScalar(PLANET_RADIUS + 1));
  } else { ferryView.hideBarge(); if (ferry.arrived && ferry.truck) { syncMachine(); camera.up.set(0, 1, 0); } syncCamera(dt); }
  ferryView.setFade(ph.fade);
  if (ph.done) { ferry.riding = false; ferryView.setFade(0); ferryView.hideBarge(); hud.toast(ferry.target.dock.id === 'lair' ? 'The lair atoll' : 'The rock islet'); save(); }
  return ferry.riding;
}
/** The truck's picture during a ride (on the barge or rolling off): at `at` (any length), facing `heading`, its origin `h` m above the sea. */
function rideTruck(dt, at, heading, h, driving) {
  machineView.setPose(at, heading); const g = machineView.group; g.position.setLength(PLANET_RADIUS + h); g.updateMatrixWorld(true);
  _mvArgs.driving = driving; _mvArgs.hose = null; _mvArgs.grab = null; _mvArgs.pour = null; _mvArgs.bedFill = machine.bed / Math.max(1, stats.machine.bedMax); machineView.update(dt, _mvArgs);
}
// --- the settings (ui/settingsPanel.js, game/settings.js): each applies at once ---
let settings = loadSettings();
let seaFar = 0, seaOn = null, baseFov = DEFAULTS.fov;
const fpsTag = document.createElement('div'); fpsTag.id = 'fps'; document.body.append(fpsTag); // (Show FPS)
/** The View distance: the camera's far plane, the haze and how far the detailed ground reaches. */
function applyView() {
  const m = settings.viewDistance;
  scenery.setView(m);
  if (fly.on) return; // the ending has its own far plane
  camera.far = m; camera.updateProjectionMatrix();
  terrain.setViewScale(m / RANGES.viewDistance.def);
}
function applySettings() {
  const q = flagsOf(settings), d = detailFor(settings.detail, q);
  scenery.setQuality(q, d); tufts.setEnabled(q.tufts); tufts.setRange(d.tuftRange); tufts.setSway(q.sway);
  if (q.seaDetail !== seaOn) { seaOn = q.seaDetail; waterLook.setDetail(seaOn, scenery.waterMats); } // (it recompiles the water)
  mirrorsOn = q.mirrors; seaFar = d.seaFar; props.palms.setSwayFar(d.swayFar); detailView.far = d.puffFar;
  applyView();
  baseFov = settings.fov; updateZoom(0, gunAiming);
  input.sensitivity = settings.sensitivity; input.invertY = settings.invertY;
  fpsTag.style.display = settings.showFps ? 'block' : 'none';
  const ratio = Math.min(devicePixelRatio, 2) * settings.renderScale / 100;
  if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
}
applySettings();
function changeSettings(next) { settings = next; saveSettings(settings); applySettings(); return settings; }
const book = createStorybook();
const NEW_GAME_FLAG = 'sandfall.newgame'; // set across the reload that wipes the old save
const menu = createMenu({
  hasSave,
  settings: {
    get: () => settings,
    set: (patch) => changeSettings(validate({ ...settings, ...patch })),
    preset: (level) => changeSettings(applyPreset(settings, level)),
    reset: () => changeSettings(validate(DEFAULTS)),
  },
  onContinue() {
    const l = loadGame(heightfield);
    if (l) applyLoaded(l);
    else {
      // Couldn't read the save: keep a copy before the fresh game overwrites it.
      try { localStorage.setItem(SAVE_KEY + '.backup', localStorage.getItem(SAVE_KEY)); } catch { /* storage unavailable */ }
      alert('Your save could not be loaded, so a new game starts. A backup copy of the old save was kept.');
    }
    if (storyOnStart(!!l)) startNew(); else start();
  },
  onNew() {
    if (hasSave()) { newGameAgain(); return; }
    startNew();
  },
  onStory: () => book.show(),
  onResume: () => start(),
  onMainMenu: () => save(), // the world stays in memory; Continue reloads it from the save
});
let pausedAt = 0;
function start() { gameStarted = true; menu.hide(); input.requestLock(); playing = true; input.keysWithoutLock = true; }
/** A new game: the storybook first, then play. */
function startNew() {
  gameStarted = true; menu.hide();
  book.show(() => start());
}
function pause() {
  playing = false; input.keysWithoutLock = false; pausedAt = performance.now(); save(); menu.show();
  if (document.pointerLockElement) document.exitPointerLock(); // free the cursor for the menu
}
input.onLockChange((locked) => { if (!locked && fillShow.on) { fillSkip = true; return; } if (!locked && fly.on) { fly.skip = true; return; } if (!locked && playing && !benchOpen && !shopOpen && !endingOpen && !book.open && !adminLogin.open) pause(); }); // (Esc during the lift-off skips it)
// Esc in the pause menu continues. The browser won't re-capture the mouse from a key press,
// so the game runs with the keyboard and asks for a click to look around.
// (Ignore an Esc right after pausing: some browsers also deliver the Esc that released the mouse.)
input.onEscape(() => {
  if (menu.settingsOpen) { menu.closeSettings(); return; }
  if (fillShow.on) { fillSkip = true; return; }
  if (fly.on) { fly.skip = true; return; }
  if (endingOpen) { closeEnding(); return; }
  if (performance.now() - pausedAt < 400) return;
  if (benchOpen) { closeBench(); return; }
  if (shopOpen) { closeShop(); return; }
  if (menu.paused) start(); else if (playing) pause();
});
if (playing) menu.hide();
else { let fresh = false; try { fresh = sessionStorage.getItem(NEW_GAME_FLAG) === '1'; sessionStorage.removeItem(NEW_GAME_FLAG); } catch { /* storage unavailable */ } if (fresh) startNew(); }
canvas.addEventListener('click', () => { if (!input.locked && playing) input.requestLock(); });
addEventListener('beforeunload', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
let readySent = false;
function signalReady() { if (!readySent) { readySent = true; window.__sandfallReady?.(); } } // hides the loading screen
const _view = new THREE.Vector3();
const groundOf = (d) => heightfield.groundHeight(d); // where the wall top really is (pump placement)
const seaGroundOf = (d) => (heightfield.pit && heightfield.pit(d) !== null ? 0 : heightfield.groundHeight(d)); // (the dry lair lies below sea level, but there is no sea in it)
const _findPt = { x: 0, y: 0, z: 0 }, _hv = new THREE.Vector3();
/** A world point as the hands scene sees it (its camera has a narrower view), put 0.45 m in front of the eye: where a picked-up find starts its flight. */
function handsSpace(p) {
  camera.updateMatrixWorld(); _hv.set(p.x, p.y, p.z); camera.worldToLocal(_hv);
  const k = Math.tan(27.5 * Math.PI / 180) / Math.tan(baseFov * Math.PI / 360) * 0.45 / Math.max(0.2, -_hv.z);
  return new THREE.Vector3(_hv.x * k, _hv.y * k, -0.45);
}
let slurpTimer = 0;
/** Test scripts: drop loose finds of these kinds on the floor inside the placed wall. */
function debugFinds(kinds) {
  const w = heightfield.wall; if (!w) return [];
  const fs = placeFinds(w, kinds, seeded('debug' + Math.random()), 'd' + treasure.finds.length + ':' + Date.now());
  treasure.finds.push(...fs); return fs;
}
const debug = { mirrors, fillShow, startFill, seaGrab, seaGrabView, drainView, spaceship, boardShip, syncLair, lairDry, book, startNew, fly, startEnding, endFly, endingScreen, openEnding, closeEnding, tally, endingOpen: () => endingOpen, lairPoint, lair, bossView, barricadeView, barricadeE, syncBarricadeSolids, vortexView, onVortexTake, barrelE, ferry, ferryE, ferryDocks: DOCKS, arriveAt, rideTarget, ferryView, gunLock, gun, gunBalls, crabs, spawnCrab, hitCrab, nearestCrab, crabsView, scenery, clock, isNight: () => isNight(clock), nightFactor: () => nightFactor(clock), planet, stations, hose: _hose, hoseState: hose, dropHose, machineView, machine, machineBar, cab: () => inCab, crane: () => craneMode, chase, truckCam: () => settings.truckCam, look: (y, p) => { cabYaw = y; cabPitch = p; chase.yaw = y; chase.pitch = -p; chase.idle = -1e9; },  hangar, hangarView, input, marker, skillTree, openBench, hut, hutView, handSea, cauldron, cauldronView, treasure, treasureView, field, shelf, hands, debugFinds, adminLayers, legs, applyStats, evap, evaporator, wallet, pump, pail, pumpStation, openShop, closeShop, gunshopView, wallView, wallGauge, inv, throwFx, camera, player, heightfield, sand, surv, upgrades, autoWalk: false, queue: [] }; // queue: scripted inputs for test scripts
// The console handle holds every cheat: always there on the dev server, in the built game only after the admin login.
function exposeDebug() { if (import.meta.env.DEV || adminUnlock.on) window.__debug = debug; else delete window.__debug; }
exposeDebug();
// The performance check's hook (scripts/perf-check.mjs): it can only make the player walk, and only with ?autoplay.
if (new URLSearchParams(location.search).has('autoplay')) window.__test = { set autoWalk(v) { debug.autoWalk = !!v; }, get autoWalk() { return debug.autoWalk; } };

function setAdmin(on) { adminOn = on; applyAdminLayers(); adminPanel.setVisible(on); }
/** F3: toggles the admin view once logged in, else asks for the login first. */
function pressAdmin() {
  if (adminUnlock.on) { setAdmin(!adminOn); return; }
  if (fly.on || fillShow.on || endingOpen || book.open) return; // (freeing the mouse would skip them)
  menuOpenBeforeLogin = input.menuOpen; input.menuOpen = true;
  adminLogin.show();
  if (document.pointerLockElement) document.exitPointerLock(); // free the cursor for the dialog
}
function adminLoginDone(ok) {
  input.menuOpen = menuOpenBeforeLogin;
  if (ok) { adminUnlock.set(true); exposeDebug(); setAdmin(true); }
  if (playing && !input.menuOpen) input.requestLock(); // (refused after Esc: the next key or click captures the mouse again)
}
function logoutAdmin() { adminUnlock.set(false); exposeDebug(); setAdmin(false); }

let eyeH = EYE_HEIGHT, swimClock = 0, stompDepth = 0; // stompDepth: 0..1, how far the foot pump's pedal is pressed (the eye dips a little)
const _camUp = new THREE.Vector3();
/** Camera at the player's eye: it sinks to just above the water when swimming and bobs gently there. */
function syncCamera(dt = 1) {
  const goal = player.swimming ? SWIM_EYE_HEIGHT : EYE_HEIGHT;
  eyeH += (goal - eyeH) * Math.min(1, dt * (player.swimming ? 9 : 6));
  let eye = eyeH;
  if (player.swimming) { swimClock += dt; eye += Math.sin(swimClock * Math.PI * 2 * SWIM_BOB_HZ) * SWIM_BOB; }
  eye -= 0.03 * stompDepth + seaGrabDip(seaGrab);
  const c = cameraFromPlayer(player, undefined, eye);
  camera.position.copy(c.position);
  camera.quaternion.copy(c.quaternion);
}
syncCamera();

const _gMuz = new THREE.Vector3(), _gRight = new THREE.Vector3(), _gUp = new THREE.Vector3(), _gFrom = new THREE.Vector3(), _gPuff = new THREE.Vector3(), _gView = new THREE.Vector3(), _gLocalUp = new THREE.Vector3();
/** The scope: ease the camera's field of view toward the zoom (hold the right mouse button with the scope on the gun in your hand). */
function updateZoom(dt, aiming) {
  const goal = aiming ? zoomFor(stats.gun, true) : 1;
  zoomNow += (goal - zoomNow) * Math.min(1, dt * GUN.zoomLerp);
  if (Math.abs(zoomNow - goal) < 0.002) zoomNow = goal;
  const fov = 2 * Math.atan(Math.tan(baseFov * Math.PI / 360) / zoomNow) * 180 / Math.PI;
  if (Math.abs(camera.fov - fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); }
}
/** One frame with the sand gun in hand and on foot: R reloads, a click (or the held button) fires at the gun's rate. Returns the crosshair circle's radius in pixels (null: hidden). */
function gunFrame(inp, swimming) {
  const st = stats.gun;
  if (inp.reload) {
    const r = gunReload(gun, st, sand, player.pos, hasSack(stats) ? ['sack', 'carried'] : ['carried']);
    if (r.ok) { hands.gunReload(); hud.toast(`Reloaded ${gun.ammo}/${st.magMax}`); save(); } else { hud.toast(r.reason === 'full' ? 'Magazine full' : 'No sand to reload with'); refuse(); }
  }
  if (inp.fireHeld && !swimming) {
    const r = gunFire(gun, st, { inCab, swimming }, _gMuz.copy(camera.position).addScaledVector(_view, 0.7).addScaledVector(_gRight.set(1, 0, 0).applyQuaternion(camera.quaternion), gunAiming ? 0 : 0.12).addScaledVector(_gUp.set(0, 1, 0).applyQuaternion(camera.quaternion), gunAiming ? 0 : -0.1), _view, _gLocalUp.copy(player.pos).normalize());
    if (r.ok) hands.gunShot();
    else if (r.reason === 'empty' && inp.throw) { refuse(); gunHintT = 2.5; }
  }
  return gunAiming ? null : crossRadius(st, baseFov, 1, innerHeight);
}
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  hands.resize(w / h);
}
addEventListener('resize', resize);
resize();

// World first, then the first-person hands in their own scene on top (depth cleared so they never clip).
renderer.info.autoReset = false;
let shadowSweep = 0;
const _nightSeen = { nf: -1 };
function renderAll(withHands) {
  const fc = debug.freeCam; if (fc) { camera.position.copy(fc.p); camera.up.copy(fc.up); camera.lookAt(fc.t); withHands = false; } // (test scripts: a free camera for overview screenshots)
  scenery.update(clock, camera.position, camera.quaternion, performance.now() / 1000);
  detailView.eye.copy(camera.position);
  waterLook.setEye(camera.position); waterLook.setRings(planet.open); waterLook.setFar(fly.on ? seaFar * 100 : seaFar); // (the ending's fly-around looks at the sea from far up)
  waterLook.update(renderer, performance.now() / 1000);
  if (inCab && !craneMode && settings.truckCam === 'third') props.palms.clearView(camera.position, _palmTo.copy(machine.pos).multiplyScalar(PLANET_RADIUS + Math.max(0, heightfield.groundHeight(machine.pos)) + 1.5));
  else props.palms.clearView();
  props.palms.update(performance.now() / 1000, camera.position); tufts.update(camera.position, performance.now() / 1000);
  if (fillShow.on) { scene.fog.near = ENDING.fog[0]; scene.fog.far = ENDING.fog[1]; }
  if (fly.on) { const k = Math.min(1, fly.t / 1.5); scene.fog.near += (ENDING.fog[0] - scene.fog.near) * k; scene.fog.far += (ENDING.fog[1] - scene.fog.far) * k; } // the ending's fly-around sees across the planet (scenery sets the fog back every frame)
  const nf = nightFactor(clock); // the little night lights follow the sky (only when it changed)
  if (nf !== _nightSeen.nf) { _nightSeen.nf = nf; hutView.setNight(nf); hangarView.setNight(nf); gunshopView.setNight(nf); stationsView.setNight(nf); evaporator.setNight(nf); machineView.setNight(nf); vortexView.setNight(nf); bossView.setNight(nf); }
  if (scenery.sun.castShadow && shadowSweep-- <= 0) { markShadows(scene); shadowSweep = 20; } // (new things, e.g. a placed wall, join within a third of a second)
  const overview = cullOn && !fc && !fly.on && !fillShow.on && !ferry.riding; // (not over the ride's or the ending's own cameras)
  mirrors.update(camera, mirrorsOn && inCab && !thirdPerson() && !fc && !overview && !surv.passedOut); // (their own small renders, before the frame and out of its draw counts)
  renderer.info.reset();
  const shaking = shakeT > 0 && !fc;
  if (shaking) { const k = 0.09 * Math.min(1, shakeT); _shake.set((Math.random() - 0.5) * k, (Math.random() - 0.5) * k, (Math.random() - 0.5) * k); camera.position.add(_shake); } // the boss wakes: a short rumble
  if (overview) (cullView || (cullView = createCullView())).render(renderer, scene, camera, player, heightfield, settings.detail, cullDist);
  else renderer.render(scene, camera);
  if (shaking) camera.position.sub(_shake);
  if (!withHands || overview) return;
  renderer.autoClear = false;
  renderer.clearDepth();
  renderer.render(hands.scene, hands.camera);
  renderer.autoClear = true;
}

/** The self-stirring paddle's work, every frame the game runs (near you or not; a paused game never gets here, so menu time is not caught up). */
let autoStirring = false, handStirring = false; // handStirring: you held the click at the pot last frame
function tickCauldron(dt) {
  const r = autoStirTick(cauldron, dt, stats.cauldron); autoStirring = r.active;
  if (r.done) save();
  // the pot's picture follows its contents every frame, also while you sit in the truck sucking its fuel (designer change 2026-12-26)
  cauldronView.setState(cauldron, stats.cauldron); cauldronView.update(dt, handStirring || autoStirring); handStirring = false;
}
/** Water you can no longer see counts as gone: a few times a second, a wall whose drawn surface is down at its lowest ground is emptied. */
let wallDryTimer = 0;
function tickWallDry(dt) {
  const wall = heightfield.wall;
  if (!wall || wall.water <= 1e-6) { wallDryTimer = 0; return; }
  wallDryTimer -= dt;
  if (wallDryTimer > 0) return;
  wallDryTimer = WALL_DRY_CHECK;
  if (settleDry(heightfield, wall)) { wallView.setWater(wall); save(); }
}
/** A motor pump's work, every frame the game runs: it pumps while it has fuel, a dry wall or a full sack stops it. */
function tickPump(dt) {
  const wall = heightfield.wall;
  if (!isMotor(pump)) { pump.running = false; return; }
  if (pumpTick(pump, wall, dt) > 0) wallView.setWater(wall);
}
/** Which sand pool goes into the cauldron: the one you hold, else the other one. */
function cauldronSources() { return { sand, sandKey: fuelPool(), surv, pail, pump, handSea, seaFrom: held(inv) === 'hands' && handSea.sips > 0 ? 'hands' : inv.pump ? (pump.placed ? null : 'pump') : 'pail' }; }
function fuelPool() { const a = poolNow(), b = a === 'sack' ? 'carried' : 'sack'; return (sand[a] || 0) > 0 || !((sand[b] || 0) > 0) ? a : b; }
const pumpStroke = { on: false, lever: 0 };
/** The placed pump's picture (handle, pedal, engine, smoke, sack, hose) and what it asks of the hand and the camera. */
function updatePumpView(dt, pumping) {
  pumpStation.update(dt, { w: heightfield.wall, sackSips: pump.sack, sackMax: pumpSpec(pump).tank, pumping, running: pump.running, fuel: fuelMax(pump) ? pump.fuel / fuelMax(pump) : 0 });
  const st = pumpStation.stroke(); pumpStroke.on = st.on; pumpStroke.lever = st.lever; stompDepth = st.stomp;
}
/** The hotbar from the current state: slots, counts, icons. Also runs while the shop or workbench is open, so what you buy shows at once. */
function updateHotbar() {
  hotbar.update({ slot: inv.slot, bag: treasure.bag.length, bagMax: stats.bagMax, carried: poolAmount(), sack: sand.sack || 0, sackOwned: hasSack(stats), toolLoad: sand.carried, mugSips: surv.mugSips, wall: heightfield.wall ? heightfield.wall.kind : stats.wall, wallPlaced: !!heightfield.wall, pump: inv.pump, pumpKind: pumpSpec(pump).look, pumpPlaced: inv.pumpPlaced, sackSips: pump.sack, sackMax: pumpSpec(pump).tank, fuel: isMotor(pump) ? pump.fuel : -1, fuelMax: fuelMax(pump) || 10, motor: inv.motor, can: cauldron.can, canMax: stats.cauldron.canMax, pailSips: pail.sips, handSips: handSea.sips, gun: inv.gun, gunAmmo: gun.ammo, gunMag: stats.gun.magMax, mugMax: stats.mugSips, tool: stats.tool, toolOut: held(inv) === 'tool',
    glove: stats.glove, mug: stats.mugLook, carry: stats.carryLook, carryMax: hasSack(stats) ? stats.carryMax : carryLimit(stats, held(inv)) });
}
let last = performance.now(), fpsAcc = 0, fpsN = 0;
let tagMs = 0, tagN = 0; // the corner fps readout: frames over half a second (also while paused)
window.__stats = { fps: 0, drawCalls: 0, chunksVisible: 0 };
function frame(now) {
  const dt = Math.max(0, Math.min((now - last) / 1000, MAX_DT)); // the first frame stamp can be older than the boot time
  if (adminOn) adminPanel.tick(now - last); // (the true frame time, before the clamp)
  tagMs += Math.max(0, now - last); tagN++;
  if (tagMs >= 500) { if (settings.showFps) fpsTag.textContent = `${Math.round((tagN * 1000) / tagMs)} fps`; tagMs = tagN = 0; }
  last = now;
  const inp = input.sample();
  if (debug.queue.length) Object.assign(inp, debug.queue.shift());
  if (debug.autoWalk) { inp.moveZ = 1; inp.sprint = true; inp.lookDX = 0.08 * dt; }
  if (seaGrab.phase === 'grab') Object.assign(inp, { moveX: 0, moveZ: 0, sprint: false, jump: false, lookDX: 0, lookDY: 0, interact: false, interactHeld: false, deposit: false, throw: false, fireHeld: false, aimHeld: false, reload: false, slot: -1, slotDelta: 0 }); // held: nothing you press does anything
  hud.setVisible(playing && !fly.on && !endingOpen && !fillShow.on && !book.open);
  heightfield.openRings = planet.open; // (sand only builds in open rings)
  if (!fillShow.on && updatePlanet(planet)) { hud.ringToast(`${PLANET.names[planet.open - 1]} is open!`); save(); }
  { const near = nearLair(player.pos) && !ferry.riding, atLair = lair.stage === 'vortex' && near, atBoss = lair.stage === 'boss' && near, atDrain = lair.stage === 'drain' && !isDry(lair) && near; // near the lair the vortex bar (then the sea monster's health, then the draining) takes the planet meter's place
    hud.setPlanet(benchOpen || shopOpen || atLair || atBoss || atDrain ? null : planetProgress(planet));
    hud.setVortex(benchOpen || shopOpen || !(atLair || atDrain) ? null : atDrain ? { drain: drainFraction(lair) } : { fill: lair.fill, goal: LAIR.wakeFill });
    hud.setBoss(benchOpen || shopOpen || !atBoss ? null : { hp: lair.boss.hp, max: BOSS.hp, phase: lair.boss.phase + 1, diving: lair.boss.state === 'dive' }); }
  hud.setClock(benchOpen || shopOpen ? null : { text: clockText(clock), night: isNight(clock) });
  stationsView.update(playing ? dt : 0, camera.position, planet.open, stations);
  if (playing) tickStations(stations, dt);
  if (inp.admin) pressAdmin();
  if (inp.logout && adminOn) logoutAdmin();
  cullOn = routeCullKey(adminOn, cullOn, inp.cull);
  if (cullOn && !benchOpen && !shopOpen) { cullDist = zoomCull(cullDist, inp.slotDelta); inp.slotDelta = 0; inp.wheel = 0; } // (the wheel zooms the debug camera)
  { const r = routeNumberKey(adminOn, adminLayers, inp.slot); inp.slot = r.slot; if (r.toggled) applyAdminLayers();
    if (r.gift && (ferry.riding || fly.on || endingOpen || fillShow.on)) r.gift = null; // (not mid-ride, nor during the ending)
    if (r.gift) { if (r.gift.id === 'time') { adminJump(clock); hud.toast(isNight(clock) ? 'Dusk' : 'Morning'); } else if (r.gift.id === 'ferry') { const stop = adminFerryStop(player.pos); if (stop === 'home') { const sp = spawnState(heightfield); arriveAt({ stand: sp.pos.clone().normalize(), facing: sp.forward.clone(), pad: sp.pos.clone().normalize(), truckHeading: sp.forward.clone() }, false); } else arriveAt(rideTarget(stop === 'islet' ? DOCKS.lair : DOCKS.islet), false); hud.toast(stop === 'home' ? 'Home' : stop === 'islet' ? 'Islet dock' : 'Lair dock'); } else if (r.gift.id === 'ending') { startEnding(); } else if (r.gift.id === 'vortex' && (lair.stage === 'drain' || lair.stage === 'done')) { if (drainLair(lair, r.gift.drain * LAIR_DRAIN.total).finished) lairDry(); hud.toast(isDry(lair) ? 'The lair is dry' : `Lair drained ${Math.floor(drainFraction(lair) * 100)} %`); } else if (r.gift.id === 'vortex') { const v = addLairSand(lair, r.gift.amount); if (v.taken > 0) onVortexTake(v.taken, v.woke, null); hud.toast(lair.stage === 'vortex' ? `Vortex ${Math.floor(lair.fill)} / ${LAIR.wakeFill}` : 'Vortex full'); } else if (r.gift.id === 'bossdmg') { const b = lair.boss; if (lair.stage === 'boss' && targetable(b)) hitBoss(b, null, r.gift.amount); hud.toast(lair.stage !== 'boss' ? 'No sea monster' : targetable(b) ? `Sea monster ${Math.ceil(b.hp)} / ${BOSS.hp}` : 'It is not up'); } else if (r.gift.id === 'barricade') { buildAll(lair.barricade); syncBarricadeSolids(); hud.toast('Barricade built'); } else if (r.gift.id === 'coins') { wallet.money += r.gift.amount; moneySeen += r.gift.amount; /* (admin coins are not earned) */ } else upgrades.bank = (upgrades.bank || 0) + r.gift.amount; if (!['time', 'ferry', 'vortex', 'bossdmg', 'barricade', 'ending'].includes(r.gift.id)) hud.toast(r.gift.name); save(); } } // admin: 3 = coins, 4 = sand, 5 = time, 6 = ferry jump // admin mode: the number keys toggle layers, not hotbar slots
  if (adminOn) {
    adminPanel.stats({ drawCalls: window.__stats.drawCalls, triangles: renderer.info.render.triangles, chunks: window.__stats.chunksVisible, graphics: presetOf(settings), detail: settings.detail, view: settings.viewDistance, scale: settings.renderScale });
    if (adminLayers.grid) adminOverlay.update(dt, player.pos);
    const cell = heightfield.cellAt(player.pos);
    adminPanel.update({ pos: player.pos, ground: heightfield.groundHeight(player.pos), grounded: player.grounded, swimming: player.swimming, health: surv.health, cell,
      cellHeight: heightfield.height(cell), cls: classifyPoint(heightfield, player.pos), pile: sand.pile, pileRate: stats.pileRate,
      carried: sand.carried, water: surv.water, evapTank: evap.tank, evapCap: evapStats(evap).tank, evapReserve: evap.reserve, evapReserveCap: evapStats(evap).reserve, money: Math.floor(wallet.money),
      wall: heightfield.wall, wallLevel: heightfield.wall ? wallLevel(heightfield.wall) : 0, layers: adminLayers, cull: cullOn, treasure, nearFinds: field.list.length });
  }
  const cinematic = fly.on || endingOpen || fillShow.on; // (the ending: no hotbar, no HUD)
  hotbar.setVisible(playing && !inCab && !ferry.riding && !cinematic); machineBar.setVisible(playing && inCab && !ferry.riding && !cinematic);
  if (!playing || cinematic || ferry.riding || benchOpen || shopOpen) radarDisc.style.display = 'none';
  workbench.update(upgrades.bank);
  if (!playing || book.open || adminLogin.open) {
    // Paused / title menu / the storybook / the admin login: the world is a frozen picture (nothing advances: no boiling, no pile, no animation).
    updateBenchLabel(false); updateEvapLabel(false);
    terrain.update(camera);
    if (!menu.title && !book.open) renderAll(false); // the title menu's picture and the book cover the canvas completely
    signalReady(); requestAnimationFrame(frame); return;
  }
  if (fillShow.on) { // "Finish the ring": the world holds still while the land comes up
    updateBenchLabel(false); updateEvapLabel(false);
    fillFrame(dt, inp);
    terrain.update(camera, 8); renderAll(false);
    signalReady(); requestAnimationFrame(frame); return;
  }
  { const before = clock.t; tickClock(clock, dt); countDay(tally, before, clock.t); } tally.time += dt; moneySeen = countCoins(tally, moneySeen, wallet.money); sandSeen = countSand(tally, sandSeen, heightfield.placed || 0); // the ending's counters: a day passes when the clock wraps to the morning; play time; coins gained
  // (tickClock only here: not on the title menu or while paused; the workbench and shop screens below keep it running like the pile)
  hutView.update(dt); hangarView.update(dt); gunshopView.update(dt);
  { const blocked = hutView.doorBlocked(); if (blocked !== hutDoorBlocked) { hutDoorBlocked = blocked; setObstacleEnabled(HUT_DOOR_ID, blocked); } }
  { const blocked = hangarView.doorBlocked(); if (blocked !== hangarDoorBlocked) { hangarDoorBlocked = blocked; setObstacleEnabled(HANGAR_DOOR_ID, blocked); } }
  { const solid = machineView.tarpSolid(); if (solid !== tarpBlocked) { tarpBlocked = solid; setObstacleEnabled(TARP_ID, solid); } } // the hanging tarp curtains are a wall
  tickBoiling(dt); tickPunch(punchState, dt);
  tickCauldron(dt); tickPump(dt); tickWallDry(dt); // a motor pump runs by itself (also while the shop or the workbench is open); a paused game never gets here
  if (benchOpen || shopOpen) {
    updateBenchLabel(false); updateEvapLabel(false);
    // At the workbench: the world keeps going (the pile grows) but you don't move and don't get thirsty.
    tickPile(sand, dt, stats.pileRate, stats.pileMax);
    if (inp.interact) { if (benchOpen) closeBench(); else closeShop(); }
    // the screens sit on a see-through board: keep the money counter and the hotbar live (and the shop's own purse, which the furnace feeds)
    hud.update({ surv, hintText: '', swimming: false, money: wallet.money, showMoney: evap.used });
    inv.wallPlaced = !!heightfield.wall; inv.pumpPlaced = !!pump.placed; updateHotbar();
    updatePumpView(dt, false); machineView.tickTarp(dt); // (the key just bought: the tarp slides off behind the see-through menu)
    if (shopOpen) shopScreen.sync(); else skillTree.sync();
    hourglass.update(dt, sand.pile, upgrades.levels.crack, camera); terrain.update(camera); renderAll(false);
    signalReady(); requestAnimationFrame(frame); return;
  }
  ferryView.update(dt, camera.position, fly.on); // the moored boats bob; the islet's dock is drawn only up close (and during the fly-around)
  vortexView.update(dt, camera.position, lair); bossView.update(dt, lair, camera.position); drainView.update(dt, lair, camera.position); spaceship.update(dt, shipThere(lair) || fly.on, fly.on ? fly.t : null); vortexSplashT = Math.max(0, vortexSplashT - dt); shakeT = Math.max(0, shakeT - dt);
  if (fly.on || endingOpen) { // the ending: the fly-around (input off but Esc / Space skip it), then its screen over the world (Keep playing closes it)
    resetSeaGrab();
    tickPile(sand, dt, stats.pileRate, stats.pileMax);
    if (fly.on) flyFrame(dt, inp); else if (inp.interact) closeEnding();
    updateBenchLabel(false); updateEvapLabel(false);
    hourglass.update(dt, sand.pile, upgrades.levels.crack, camera); throwFx.update(dt);
    terrain.update(camera); renderAll(false);
    signalReady(); requestAnimationFrame(frame); return;
  }
  if (ferry.riding) {
    resetSeaGrab();
    tickPile(sand, dt, stats.pileRate, stats.pileMax);
    ferryFrame(dt);
    hud.update({ surv, hintText: '', swimming: false, money: wallet.money, showMoney: evap.used });
    hourglass.update(dt, sand.pile, upgrades.levels.crack, camera); throwFx.update(dt);
    legs.update(dt, { player, moving: false, sprint: false, swimming: false });
    terrain.update(camera); renderAll(false);
    signalReady(); requestAnimationFrame(frame); return;
  }
  benchNear = false; evapNear = false;
  let pumping = false; // working the placed hand pump's handle this frame
  saveTimer += dt;
  if (saveTimer > AUTOSAVE_SECONDS) { saveTimer = 0; save(); }
  tickPile(sand, dt, stats.pileRate, stats.pileMax);
  field.update(player.pos); // the seabed's treasure around you is generated a few cells per frame (design §7.19)
  if (surv.passedOut) {
    dropHose();
    if (surv.faintCause !== 'seagrab' && seaGrab.phase === 'grab') resetSeaGrab(); // something else got you first
    else if (seaGrab.phase !== 'grab') seaGrabTick(seaGrab, dt, { safe: true }); // the shadow sinks away
    if (inCab) leaveCab(true); // out of the cab first (the machine stays where it was, solid again); bed and fuel stay
    // Fade out, then wake up at home.
    if (!faintCharged) { faintCharged = true; bump(tally, 'faints'); faintLoss = loseCoins(wallet); } // passing out costs a quarter of your coins
    hud.setFaint(true, surv.faintCause || 'heat', faintLoss);
    hands.setSwimming(false);
    faintTimer += dt;
    if (faintTimer > 2) { if (lair.stage === 'boss' && fighting(lair.boss)) { faintReset(lair.boss); clearCrabs(crabs); crabsView.clear(); } respawn({ player, sand, surv, heightfield }, wakeSpot(player.pos)); surv.mugSips = stats.mugSips; faintTimer = 0; faintCharged = false; hud.setFaint(false); resetSeaGrab(); eyeH = EYE_HEIGHT; save(); }
  } else if (inCab) {
    gunAiming = false; updateZoom(dt, false);
    seaGrabTick(seaGrab, dt, { safe: true });
    cabFrame(inp, dt);
  } else {
    gunAiming = !!inp.aimHeld && held(inv) === 'gun' && stats.gun.hasScope && !player.swimming; updateZoom(dt, gunAiming);
    if (zoomNow > 1.001) { inp.lookDX /= zoomNow; inp.lookDY /= zoomNow; } // (looking round slows with the zoom)
    player.speedMult = (stats.speedMult ?? 1) * (held(inv) === 'tool' && stats.carrySlow && !player.inWater ? stats.carrySlow : 1); // the wheelbarrow slows you on land while it is out
    stepPlayer(player, inp, dt, heightfield);
    if (hose.out && (player.swimming || !machine.placed || !(activeLength(hose, stats.machine) > 0))) dropHose(); // (into the sea the hose lets go and goes back on its reel)
    hoseShort = false; hoseAtEnd = false;
    if (hose.out) { // walk too far from the reel and the hose goes back on it
      if (hose.kind === 'vacuum') machineView.vacReelWorld(_reelPt); else machineView.reelWorld(_reelPt);
      const d = groundDist(player.pos, _reelPt), len = activeLength(hose, stats.machine), reach = hoseReach(d, len);
      if (reach === 'return') returnHose(); else { hoseAtEnd = reach === 'warn'; hoseShort = d > len; }
    }
    for (const ev of seaGrabTick(seaGrab, dt, { swimming: !!player.swimming, wading: player.inWater === 'shallow', safe: !!player.climbing })) if (ev === 'warn') hud.ringToast(SEAGRAB.warnText);
    if (seaGrab.phase === 'grab') {
      player.pitch += (0.12 - player.pitch) * Math.min(1, dt * 6); // your head turns up to see what has you
      if (seaGrab.progress >= 1) { surv.passedOut = true; surv.faintCause = 'seagrab'; }
    }
    syncCamera(dt); // the camera follows the player NOW: everything below (throw ring, aim tests) reads this frame's eye, not last frame's
    const swimming = !!player.swimming;
    hands.setSwimming(swimming);
    if (player.splash) { player.splash = false; throwFx.splash(player.pos.clone().addScaledVector(player.forward, 2.5)); } // just ahead, where you can see it
    const nearGlass = distanceToHourglass(player.pos) <= SCOOP_RANGE, atPond = nearPond(player.pos);
    const inHut = insideHut(player.pos);
    const dockNow = swimming ? null : dockAt(player.pos); // a ferry jetty's boarding spot within reach
    const barrelNow = !swimming && !dockNow && nearBarrel(player.pos); // the always-full water barrel at the lair dock
    barricadeSlot = !swimming && !dockNow && !barrelNow && (lair.stage === 'vortex' || lair.stage === 'boss') && nearLair(player.pos, 40) ? slotAt(player.pos) : -1; // (gone once the monster is beaten) // a barricade slot round the lair's pit (step 7 task 3)
    const stationNow = nearestSpot(planet, player.pos, undefined, stations); // a water station spot (outline or built) of an open ring within reach, swimming or not
    const benchDist = groundDistance(player.pos, WORKBENCH_DIR), doorDist = groundDistance(player.pos, HUT_DOOR_DIR);
    // the locked door: just outside it (never from inside the hut); at the door the door wins over the bench beside it
    const nearDoor = !hut.unlocked && !inHut && hutLocal(player.pos).z > HUT.hd - 0.3 && doorDist <= HUT_DOOR_RANGE && doorDist < benchDist;
    const hangarDoorDist = groundDistance(player.pos, HANGAR_DOOR_DIR);
    const nearHangarDoor = !hangar.unlocked && !insideHangar(player.pos) && hangarLocal(player.pos).z > HANGAR.hd - 0.3 && hangarDoorDist <= HANGAR_DOOR_RANGE; // the padlocked hangar door (outside it only)
    const nearMachineDoor = !swimming && entryKind(player.pos, machine, stats.machine, OBSTACLES) === 'cab'; // within 1.5 m of the circle, only from the front and alongside the cab; no wall between, no tarp
    const nearMachinePour = canEnterMachine(machine, stats.machine) && !swimming && cauldron.can > 1e-6 && machine.fuel < stats.machine.fuelMax - 1e-6 && groundDistance(player.pos, machine.pos) - stats.machine.radius <= MACHINE_POUR_RANGE; // fuel in the jerrycan and the parked machine close by
    const ms0 = stats.machine; let reelDist = Infinity, vacDist = Infinity; // the hose reel on the water tank's rear end and the sand vacuum's reel on the truck's right side: E takes the hose end / hangs it up within MACHINE.hoseRange
    if (machine.placed && ms0.waterMax > 0 && !ms0.covered && !swimming) { machineView.reelWorld(_reelPt); reelDist = groundDist(player.pos, _reelPt); }
    if (machine.placed && ms0.owned && !ms0.covered && !swimming) { machineView.vacReelWorld(_vacPt); vacDist = groundDist(player.pos, _vacPt); }
    const takeWaterNow = hoseTakeBlock(hose, ms0, machine.placed, reelDist, 'water') === null, takeVacNow = hoseTakeBlock(hose, ms0, machine.placed, vacDist, 'vacuum') === null;
    const takeKind = takeVacNow && (!takeWaterNow || vacDist < reelDist) ? 'vacuum' : 'water'; // (both reels in reach: the nearer one; you cannot hold both hoses)
    const takeHoseNow = takeWaterNow || takeVacNow, hangHoseNow = hose.out && (hose.kind === 'vacuum' ? vacDist : reelDist) <= MACHINE.hoseRange;
    const hoseReelDist = Math.min(reelDist, vacDist);
    // the treasure chest on the rear deck (designer change 2026-12-17): E stores your finds / takes them back within MACHINE.chest.range of it; where its range and the hose reel's overlap the nearer one wins; the lid opens while you stand in range
    let chestDist = Infinity; if (machine.placed && !ms0.covered && !swimming && !inCab) { machineView.chestWorld(_chestPt); chestDist = groundDist(player.pos, _chestPt); }
    const chestNear = chestDist <= MACHINE.chest.range && !hose.out, chestAct = chestNear ? chestAction(treasure, machine, stats.bagMax) : null, chestWins = !!chestAct && chestDist <= hoseReelDist;
    chestLidWant = chestNear;
    const nearHangarMenu = insideHangar(player.pos) && groundDistance(player.pos, HANGAR_MENU_DIR) <= HANGAR_MENU_RANGE; // the work counter inside the hangar
    const nearCraneBench = insideHangar(player.pos) && groundDistance(player.pos, CRANEBENCH_DIR) <= CRANEBENCH_RANGE; // the crane bench inside the hangar (it wins over getting in where the two overlap)
    const nearBench = !inHut && !nearDoor && benchDist <= BENCH_RANGE; // (not through the hut's front wall)
    benchNear = nearBench;
    const nearEvap = groundDistance(player.pos, EVAPORATOR_DIR) <= EVAP_RANGE;
    evapNear = nearEvap;
    const nearHopper = groundDistance(player.pos, evaporator.hopperDir(_hopperPt)) <= HOPPER_RANGE; // F pours at the funnel beside the pot
    const nearTank = evap.levels.reserve > 0 && groundDistance(player.pos, evaporator.tankDir(_tankPt)) <= HOPPER_RANGE; // F also pours straight into the reserve tank
    evapNear = nearEvap || nearHopper || nearTank;
    const nearShop = inHut && groundDistance(player.pos, SHOP_DIR) <= SHOP_RANGE; // the counter is inside the hut
    const nearWallBench = inHut && groundDistance(player.pos, WALLBENCH_DIR) <= WALLBENCH_RANGE; // so are the wall bench, the closet and the trophy shelf (their circles never overlap)
    const gunStandDist = groundDistance(player.pos, GUNSHOP_STAND_DIR);
    const nearGunShop = !swimming && !inHut && gunLock.unlocked && gunStandDist <= GUNSHOP_RANGE;
    const nearGunLock = !swimming && !inHut && !gunLock.unlocked && gunStandDist <= 2.5; // the padlocked shutter (the counter's menu stays shut until it is open) // in front of the gun shop's counter
    const nearCloset = inHut && groundDistance(player.pos, CLOSET_DIR) <= CLOSET_RANGE;
    const nearCauldron = !swimming && !!stats.cauldronOn && groundDistance(player.pos, CAULDRON_DIR) <= FUEL.range;
    // hold click next to a complete cauldron: stir (whatever is in your hand; the click does nothing else meanwhile)
    const stirring = nearCauldron && !!inp.fireHeld && !stirBlock(cauldron, stats.cauldron);
    if (stirring) { inp.throw = false; if (!autoStirring && stirTick(cauldron, dt, stats.cauldron)) { hands.throwFlick(); save(); } }
    handStirring = stirring;
    const findNow = swimming ? null : findInReach(treasure, heightfield, player.pos, player.forward, field.list); // a find you could pick up (uncovered, in reach)
    // the trophy shelf: aim at a filled spot to take it back, at an empty one (or just stand at the shelf) to put a find there
    _view.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const nearShelf = !swimming && inHut && groundDistance(player.pos, SHELF_DIR) <= TREASURE.shelfRange;
    const aimSpot = nearShelf ? shelf.aim(camera.position, _view) : null;
    const shelfTakeKind = aimSpot && treasure.shelf.includes(aimSpot) ? aimSpot : null;
    const shelfPutNow = nearShelf && !shelfTakeKind ? shelfPutKind(treasure, aimSpot) : null;
    const shelfWants = !!shelfTakeKind || !!shelfPutNow;
    // switch what's in hand (1-6, mouse wheel)
    if (inp.slot >= 0 || inp.slotDelta) {
      const toolMax = carryLimit(stats, 'tool'); // sand beyond what the tool holds keeps it out of your hand
      const r = inp.slot >= 0 ? selectSlot(inv, inp.slot, sand, toolMax, hasSack(stats)) : cycleSlot(inv, inp.slotDelta, sand, toolMax, hasSack(stats));
      if (!r.ok) refuse(r.reason);
      hands.setHeld(held(inv));
    }
    if (held(inv) !== 'hands' || swimming) spillHandSea(handSea); // the water in your hands runs out when you put them to something else or swim
    const wall = heightfield.wall;
    if (!wall) pump.placed = null; // the pump stands on the wall
    inv.wallPlaced = !!wall; inv.pumpPlaced = !!pump.placed; inv.motor = !!stats.cauldronOn;
    if (inv.pump && pail.sips > 0) pail.sips = 0; // owning the pump retires the pail for good (old saves: what was left in it is gone)
    hands.setHeld(held(inv)); // slot 4: the wall; slot 5: the bailing scoop until you own the pump, then the pump while you carry it, your free hand once it stands; slot 6: the fuel can
    const wallHeld = held(inv) === 'wall', pumpHeld = held(inv) === 'pump', pailHeld = held(inv) === 'pail', handHeld = held(inv) === 'hand', canHeld = held(inv) === 'can';
    const mugHeld = held(inv) === 'mug';
    const nearWall = !!wall && distanceToOutline(wall, player.pos) <= WALL_PICKUP_RANGE;
    const wallPickupNow = !swimming && nearWall && !pickupBlock(wall, pump, heightfield); // a finished wall in reach: E picks it up with any slot
    _view.set(0, 0, -1).applyQuaternion(camera.quaternion);
    // the pail scoops seawater from the water inside the wall (the mug never does)
    const atWater = pailHeld && !swimming && !!wall && aimedAtInnerWater(wall, camera.position, _view);
    const canScoop = atWater && !scoopBlock(pail, wall);
    // bare hands (slot 1): scoop seawater from inside the wall or, at the water's edge, from the open sea just ahead
    const handsOut = held(inv) === 'hands';
    const handSource = handsOut && !swimming ? (wall && aimedAtInnerWater(wall, camera.position, _view) ? 'wall' : aimedAtOpenSea(camera.position, _view, seaGroundOf) ? 'sea' : null) : null;
    const handScoopCtx = { swimming, source: handSource, wall };
    const canHandScoop = !!handSource && !scoopHandBlock(handSea, handScoopCtx);
    const nearPumpNow = !swimming && !!wall && nearPump(wall, pump, player.pos);
    // the placed hand pump: slot 5 out (your free hand), standing next to it, hold the click: the handle goes up and down, the water goes into its sack
    if (handHeld && nearPumpNow && inp.fireHeld && !isMotor(pump) && !pumpBlock(pump, wall)) {
      pumping = true;
      if (pumpTick(pump, wall, dt) > 0) wallView.setWater(wall);
    }
    // a carried pump drains the lair too (no sack, no fuel: it throws the water back over the ring)
    if (pumpHeld && atLairWater && inp.fireHeld) { pumping = true; if (drainLair(lair, pumpSpec(pump).rate * dt).finished) lairDry(); }
    // the ghost for placing the pump (carrying it, the wall stands): on the wall top where you look, green when you can reach it
    const pumpSpotNow = pumpHeld && !swimming && wall ? pumpSpot(wall, camera.position, _view, player.pos, PUMP_PLACE_REACH, groundOf, pumpSpec(pump)) : null;
    pumpStation.setGhost(wall, pumpSpotNow && pumpSpotNow.dist <= PUMP_PLACE_REACH ? pumpSpotNow : null); // only shown once you're close enough to put it there
    if (inp.throw && pumpHeld && wall && !swimming) {
      if (!placeBlock(pump, wall, pumpSpotNow)) { placePump(pump, wall, pumpSpotNow); pumpStation.setPlaced(wall, pump.placed); hands.throwFlick(); save(); } else refuse();
    } else if (inp.throw && pumpHeld && !wall && !swimming && !atLairWater) refuse(); // no wall to put it on
    // the ghost for placing the wall (slot 4 out, nothing placed yet): where it would go and whether it is allowed there
    if (wallHeld && !wall && !swimming) {
      wallTimer -= dt;
      const c = ghostCentre(player.pos, player.forward, stats.wallRadius), rot = rotFacing(c, player.forward);
      if (wallTimer <= 0 || !ghostCheck) { ghostCheck = checkWall(c, rot); wallTimer = 0.1;
        const dp = ghostCheck.deepest; ghostCheck.label = ghostCheck.reason === 'deep' ? `${dp.toFixed(1)} m — too deep` : Number.isFinite(dp) && ghostCheck.valid ? `${dp.toFixed(1)} m` : ghostCheck.reason === 'ring' ? 'Ring locked' : REASON_LABEL[ghostCheck.reason] || '';
      }
      wallView.setGhost(makeWall(c, rot, { radius: stats.wallRadius, kind: stats.wall }), ghostCheck.valid, ghostCheck.label); // drawn every frame, checked every 0.1 s
    } else { wallView.setGhost(null); ghostCheck = null; wallTimer = 0; }
    if (inp.throw && wallHeld && !wall && !swimming) {
      // click: put the wall down where the ghost is (only when it is allowed there)
      const c = ghostCentre(player.pos, player.forward, stats.wallRadius), r = checkWall(c, rotFacing(c, player.forward));
      if (r.valid) {
        r.wall.cap = r.wall.water = waterFor(stats.wallWater, r.wall.depth); // deeper inside → more water to pump
        heightfield.setWall(r.wall); wallView.sync(r.wall); hands.throwFlick(); save();
      } else refuse(r.reason);
    }
    // the hose in your hand: aimed at seawater (the sea just ahead at the water's edge, or the water inside your wall; never the pond: the same rules as scooping with bare hands) a held click sucks it into the machine's tank
    const hoseOn = hose.out && !swimming, wasHoseSucking = hoseSucking; let hoseWater = null, hoseNote = '';
    hoseSucking = false; hoseAim = false; hosePour = null;
    _view.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const atLairWater = !swimming && lair.stage === 'drain' && lairAim(lair, camera.position, _view, _lairHit); // the walled lair's water: the truck's hose or a carried pump drains it
    const shipNow = !swimming && nearShip(lair, player.pos);
    if (hoseOn && hose.kind === 'vacuum') {
      // the sand vacuum: aimed anywhere at the hourglass's pile or falling stream (within MACHINE.vacuumReach of your eye), a held click sucks the sand into the truck's bed (the Suction ladder's rate, burns fuel)
      const shape = pileShape(sand.pile);
      _aimPt.copy(HOURGLASS_DIR).multiplyScalar(PLANET_RADIUS + Math.max(0, heightfield.groundHeight(HOURGLASS_DIR)));
      const d = vacAim(camera.position, _view, _aimPt, HOURGLASS_DIR, shape.r, shape.h, _hitPt);
      hosePour = d >= 0 ? 'sand' : null; hoseAim = d >= 0 && d <= MACHINE.vacuumReach;
      if (inp.fireHeld) {
        if (d < 0) { hoseNote = 'Aim at the sand pile'; hoseRefused = false; }
        else if (!hoseAim) { hoseNote = pourHint('far'); if (!hoseRefused) { hoseRefused = true; refuse(); } }
        else {
          const r = suckSand(machine, sand, dt, stats.machine, vacAim.stream ? stats.pileRate : 0);
          if (r.ok) { hoseSucking = true; hoseRefused = false; }
          else { hoseNote = pourHint(r.reason, 'sand'); if (!hoseRefused) { hoseRefused = true; refuse(); } }
        }
      } else hoseRefused = false;
    } else if (hoseOn) {
      if (atLairWater) { hoseWater = 'lair'; _hitPt.copy(_lairHit); }
      else if (wall && aimedAtInnerWater(wall, camera.position, _view)) hoseWater = surfaceHit(camera.position, _view, PLANET_RADIUS + wallLevel(wall), 4.6, _hitPt) ? 'wall' : null;
      else if (aimedAtOpenSea(camera.position, _view, seaGroundOf, 4.5)) hoseWater = surfaceHit(camera.position, _view, PLANET_RADIUS, 4.6, _hitPt) ? 'sea' : null; // (the hose reaches a little further than your cupped hands: 4.5 m instead of 3.2)
      // pouring the truck's tank: aimed at the evaporator's funnel / pot / reserve tank or the standing cauldron (designer change 2026-12-18), nearest hit first
      let pourD = -1;
      if (!hoseWater) {
        const tryAim = (kind, dir, h) => { _aimPt.copy(dir).multiplyScalar(PLANET_RADIUS + Math.max(0, heightfield.groundHeight(dir)) + h); const d = aimDist(camera.position, _view, _aimPt, MACHINE.pourAim); if (d >= 0 && (pourD < 0 || d < pourD)) { pourD = d; hosePour = kind; _hitPt.copy(_aimPt); } };
        tryAim('evap', evaporator.hopperDir(_hopperPt), 1.2);
        tryAim('evap', EVAPORATOR_DIR, 1.0);
        if (evap.levels.reserve > 0) tryAim('evap', EVAP_TANK_DIR, 0.8);
        if (stats.cauldronOn) tryAim('cauldron', CAULDRON_DIR, 0.95);
      }
      hoseAim = !!hoseWater || (pourD >= 0 && pourD <= MACHINE.pourReach);
      if (inp.fireHeld) {
        if (hosePour && pourD > MACHINE.pourReach) { hoseNote = pourHint('far'); if (!hoseRefused) { hoseRefused = true; refuse(); } }
        else if (hosePour) {
          const r = hosePour === 'evap' ? unloadWater(machine, evap, dt, stats.machine) : pourIntoCauldron(machine, cauldron, dt, stats.machine, stats.cauldron);
          if (r.ok) { hoseSucking = true; hoseRefused = false; if (hosePour === 'evap' && Math.random() < dt * 6) evaporator.splash(handPoint(_pourPt)); }
          else { hoseNote = pourHint(r.reason, hosePour); if (!hoseRefused) { hoseRefused = true; refuse(); } }
        } else {
          const r = suckWater(machine, dt, stats.machine, hoseWater, hoseWater === 'lair' ? lair : wall);
          if (r.ok) { hoseSucking = true; hoseRefused = false; if (hoseWater === 'wall') wallView.setWater(wall); if (hoseWater === 'lair' && r.finished) lairDry(); }
          else { hoseNote = hoseSuckHint(r.reason); if (!hoseRefused) { hoseRefused = true; refuse(); } }
        }
      } else hoseRefused = false;
    } else hoseRefused = false;
    if (wasHoseSucking && !hoseSucking) save(); // (one save when the suck stops)
    const hoseE = (takeHoseNow || hangHoseNow) && !chestWins && !nearCraneBench && !findNow && !shelfTakeKind && !shelfPutNow && !(nearCauldron && !nearBench && !nearHopper);
    const machineDoorE = nearMachineDoor && !nearCraneBench && !findNow && !shelfTakeKind && !shelfPutNow && !(nearCauldron && !nearBench && !nearHopper); // (the hint order: a find, the shelf and the cauldron come before the cab door)
    if (inp.interact && swimming && stationNow) stationE(stationNow);
    if (inp.deposit && stationNow && stationBuilt(stations, stationNow)) { // F at a built station: upgrade it with coins
      const r = upgradeStation(stations, stationNow, wallet);
      if (r.ok) { hands.throwFlick(); syncStationSolids(); hud.toast(stationSpec(r.lvl).name); save(); } else { if (r.reason === 'poor') hud.toast('Not enough coins'); refuse(); }
    }
    if (inp.interact && !swimming) {
      if (shipNow) boardShip();
      else if (dockNow && !hose.out) ferryE(dockNow);
      else if (barrelNow && !hose.out) barrelE();
      else if (barricadeSlot >= 0 && !hose.out) barricadeE(barricadeSlot);
      else if (nearDoor) {
        if (unlock(hut).ok) { camera.updateMatrixWorld(); hutView.startUnlock(camera.localToWorld(_keyFrom.set(0.14, -0.16, -0.4))); hands.keyPush(); save(); } else refuse();
      }
      else if (stationNow) stationE(stationNow);
      else if (nearHangarDoor) {
        if (unlock(hangar).ok) { ensureMachine(); camera.updateMatrixWorld(); hangarView.startUnlock(camera.localToWorld(_keyFrom.set(0.14, -0.16, -0.4))); hands.keyPush(); save(); } else refuse();
      }
      else if (nearGunLock) {
        if (unlock(gunLock).ok) { camera.updateMatrixWorld(); gunshopView.startUnlock(camera.localToWorld(_keyFrom.set(0.14, -0.16, -0.4))); hands.keyPush(); save(); } else { hud.toast('Needs the gun shop key'); refuse(); }
      }
      else if (chestWins && !nearCraneBench && !findNow && !shelfTakeKind && !shelfPutNow) {
        const n = chestAct.kind === 'store' ? storeFinds(treasure, machine) : takeFinds(treasure, machine, stats.bagMax);
        if (n > 0) { hands.throwFlick(); hud.toast(chestAct.kind === 'store' ? `Stored ${n} ${n === 1 ? 'find' : 'finds'} (${machine.chest.length}/${MACHINE.chest.size})` : `Took ${n} ${n === 1 ? 'find' : 'finds'} (${treasure.bag.length}/${stats.bagMax})`); save(); } else refuse();
      }
      else if (hoseE && hangHoseNow) { dropHose(); hands.throwFlick(); }
      else if (hoseE) { inv.hose = true; hose.out = true; hose.kind = takeKind; hoseRefused = false; bagReachT = 0; hands.setHeld('hose'); hands.throwFlick(); } // (the carried sand rides in the bag at your hip, so the hose can be taken with it; designer 2026-12-18)
      else if (machineDoorE) enterCab();
      else if (nearCraneBench) openBench('cranebench');
      else if (nearHangarMenu) openBench('hangar');
      else if (nearBench) openBench();
      else if (nearShop) openShop();
      else if (nearGunShop) openShop('gun');
      else if (nearWallBench) openBench('wallbench');
      else if (nearCloset) openBench('closet');
      else if (nearCauldron) { if ((pumpHeld && isMotor(pump) ? fuelPumpFromCauldron(cauldron, pump, fuelMax(pump)) : takeFuel(cauldron, stats.cauldron)).ok) { hands.scoopWater(); save(); } else refuse(); }
      else if (findNow && !bagFull(treasure, stats.bagMax)) {
        // into the treasure bag (a full bag leaves it lying there)
        const kind = pickUp(treasure, findNow, stats.bagMax);
        if (kind) {
          bump(tally, 'treasures');
          const p = findPoint(findNow, heightfield, _findPt, 0.1); // it flies from where it lay into your hand
          hud.toast(`+ ${kindOf(kind).name} (${treasure.bag.length}/${stats.bagMax})`); hands.pickupFly(kind, handsSpace(p)); save();
        }
      } else if (shelfTakeKind && !bagFull(treasure, stats.bagMax)) {
        // take it back off the shelf: into the bag and into your hand
        const kind = shelfTake(treasure, shelfTakeKind, stats.bagMax);
        if (kind) { shelf.sync(treasure.shelf); hud.toast(`+ ${kindOf(kind).name} (${treasure.bag.length}/${stats.bagMax})`); hands.pickupFly(kind, null); save(); }
      } else if (shelfPutNow) {
        // one item goes on its spot (extra copies stay in the bag)
        const kind = shelfPut(treasure, shelfPutNow);
        if (kind) { shelf.sync(treasure.shelf); hud.toast(kindOf(kind).name); hands.throwFlick(); save(); }
      }
      else if (canScoop) {
        // the pail at the water inside the wall: scoop up one scoop of seawater
        const r = scoopSeawater(pail, wall);
        if (r.ok) { hands.scoopWater(); wallView.setWater(wall); save(); } else refuse();
      } else if (canHandScoop) {
        // bare hands at seawater: cup one scoop
        const r = scoopHandSea(handSea, handScoopCtx);
        if (r.ok) { bagReachT = 0; hands.scoopSand(); if (handSource === 'wall') wallView.setWater(wall); } else refuse(); // (a throw still on its way out of the bag stays in it)
      } else if (nearPumpNow) {
        // pick the hand pump up, sack and all
        pickUpPump(pump); pumpStation.setPlaced(wall, null); hands.throwFlick(); save();
      } else if (wallPickupNow) {
        // pick the wall up, whatever you hold (only once all its water is out, the inside is filled and no pump stands on it; it sits below
        // every more specific E action): the sea comes back in. If you stood on it or inside it you end up in the sea.
        fillBand(heightfield, wall); heightfield.setWall(null); wallView.sync(null); pumpStation.setPlaced(null, null); hands.throwFlick(); save();
        if (!heightfield.walkable(player.pos)) settleInWater(player, heightfield);
      } else if (atWater) {
        refuse(); // the pail is full
      } else if (handSource && !nearGlass) {
        refuse(); // water in sight but the hands can't take it (already holding a scoop, or the wall is dry)
      } else if (nearGlass) {
        const b = handSea.sips > 0 ? 'handFull' : actionBlock(inv, 'scoop'); // water in your cupped hands: no sand until it is spilled or poured
        if (b) refuse(b);
        else { const k = poolNow(), before = sand[k]; scoop(sand, player.pos, carryLimit(stats, held(inv)), k); if (sand[k] > before) hands.scoopSand(); }
      } else if (atPond) {
        const b = actionBlock(inv, 'fillMug');
        if (b) refuse(b);
        else { usePond(surv, player.pos, stats.mugSips); hands.scoopWater(); }
      }
    }
    // F at the workbench: put the sand you're holding into it
    if (inp.deposit && nearBench && !swimming) {
      const n = deposit(upgrades, sand, poolNow()); // the held pool: the sack (or the tool's own load when the tool is out)
      if (n > 0) {
        hands.throwFlick(); save();
      }
    }
    // F at the hourglass: put all the sand you're holding back onto the pile (it may go over the cap; the bench, funnel, tank and cauldron keep F where they overlap)
    if (inp.deposit && nearGlass && !nearBench && !nearHopper && !nearTank && !nearCauldron && !swimming && holdsSand(held(inv))) {
      if (putBack(sand, player.pos, poolNow()) > 0) { hands.throwFlick(); save(); } else refuse();
    }
    // F at the evaporator: pour the pail in, or dump the carried pump's sack (the mug never holds seawater)
    if (inp.deposit && (nearHopper || nearTank) && !nearBench && !swimming) { // (the funnel first, its overflow goes into the reserve tank; at the tank itself straight into it)
      if (pailHeld && pourPail(evap, pail, !nearHopper).ok) { hands.throwFlick(); if (nearHopper) evaporator.splash(handPoint(_pourPt)); save(); }
      else if (pumpHeld && pourPump(evap, pump, !nearHopper).ok) { hands.throwFlick(); if (nearHopper) evaporator.splash(handPoint(_pourPt)); save(); }
      else refuse();
    }
    // F at the cauldron: pour in what the batch still lacks (sand from the pool you hold else the other, a mug sip, seawater from the scoop / the pump you carry)
    if (inp.deposit && nearCauldron && !nearBench && !nearHopper) {
      if (pourIn(cauldron, cauldronSources(), stats.cauldron).ok) { hands.throwFlick(); save(); } else refuse();
    }
    // F (or a click with the fuel can out, slot 6) next to a placed motor pump: pour fuel from your can into its tank
    if ((inp.deposit || (inp.throw && canHeld)) && nearPumpNow && isMotor(pump) && !nearBench && !nearHopper && !nearCauldron && !swimming) {
      const r = addFuel(pump, cauldron);
      if (r.ok) { hands.throwFlick(); save(); } else refuse();
    }
    // F next to the parked machine: pour the jerrycan into its tank
    if (inp.deposit && nearMachinePour && !nearBench && !nearHopper && !nearCauldron && !nearPumpNow) {
      if (pourCan(machine, cauldron, stats.machine).ok) { hands.throwFlick(); save(); } else refuse();
    }
    const ctx = survivalContext(player.pos, heightfield);
    ctx.swimming = swimming; ctx.inWater = player.inWater; ctx.thirstMult = (stats.thirstMult ?? 1) * (1 - nightFactor(clock)); // no thirst at night (designer change 2026-12-17): the drain fades out with the dusk and back in at dawn
    if (seaGrab.phase !== 'grab') tickSurvival(surv, ctx, dt); // (once it has hold of you, it wins)

    _view.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const target = throwTarget(camera.position, _view, heightfield);
    // mug: hold the mouse button to drink — the mug stays at your mouth and you take a slurp now and then
    if (held(inv) === 'mug' && !swimming) {
      const thirsty = surv.water < WATER_MAX - 0.5;
      const drinking = !!inp.fireHeld && surv.mugSips > 0 && thirsty && !stirring;
      hands.setDrinking(drinking);
      if (drinking) {
        slurpTimer -= dt;
        if (slurpTimer <= 0) { slurpTimer = 0.55; if (slurp(surv) > 0) hands.slurp(); }
      } else slurpTimer = 0.35; // first slurp once the mug is up at your mouth
    } else hands.setDrinking(false);
    // click: throw sand (hands or tool)
    const fillWall = wallThrow(heightfield, target, wall); // drained wall: the throw fills its inside
    const canBuild = fillWall || vortexTakes(lair, target) || canBuildAt(heightfield, target, wall, throwPower()[1]); // (the lair's vortex swallows sand however deep it is)
    if (inp.throw && swimming) refuse();
    else if (inp.throw && handSea.sips > 0) { // spill the water: a small splash just ahead
      spillHandSea(handSea); hands.spillFlick(); throwFx.splash(camera.position.clone().addScaledVector(_view, 1.6));
    } else if (inp.throw && held(inv) === 'hands' && poolAmount() > 0 && punchTarget(crabs, player.pos, _view)) { // sand in the bag and a crab in reach: punch it (designer 2026-12-17)
      bagReachT = 0;
      if (punch(punchState, crabs, { pos: player.pos, look: _view, swimming, inCab }).ok) hands.punch();
    } else if (inp.throw && holdsSand(held(inv))) {
      if (held(inv) === 'hands' && poolAmount() <= 0) { // bare, empty hands: a punch (a miss still plays the jab; nothing else happens)
        const pr = punch(punchState, crabs, { pos: player.pos, look: _view, swimming, inCab });
        if (pr.killed) bump(tally, 'crabs');
        if (pr.ok) { hands.punch(); if (!pr.crab && lair.stage === 'boss') punchBoss(lair.boss, camera.position, PUNCH.range); } // (the sea monster takes 1 a punch, if you can reach it)
      } else if (poolAmount() > 0 && !canBuild) { refuse(); hud.toast(BUILD_NOTES[buildBlockAt(heightfield, target, wall, throwPower()[1])] || "Can't build there"); } // the sand stays in the bag (the ring is red)
      else if (poolAmount() > 0) {
        if (held(inv) !== 'hands') throwSandNow(target);
        else if (bagReachT <= 0) { hands.reachBag(); bagReachT = BAG_REACH; } // bare hands: reach into the bag first, the throw leaves when the hand comes back up
      }
    }
    if (bagReachT > 0) {
      if (swimming || held(inv) !== 'hands' || poolAmount() <= 0) bagReachT = 0;
      else { bagReachT -= dt; if (bagReachT <= 0) { bagReachT = 0; if (canBuild) throwSandNow(target); else refuse(); } }
    }
    const showMarker = !swimming && handSand() > 0 && handSea.sips <= 0; // (with water cupped the click spills it, so no throw ring)
    marker.visible = showMarker && !fillWall && !(heightfield.pit && heightfield.pit(target) !== null && isDry(lair)); // (no ring floating over the dry pit)
    wallMarker.mesh.visible = showMarker && fillWall;
    if (wallMarker.mesh.visible) wallMarker.update(wall, heightfield);
    marker.scale.setScalar(throwPower()[1] / THROW_RADIUS);
    if (marker.visible) {
      marker.material.color.set(canBuild ? '#fff3c4' : '#ff5a4a');
      marker.position.copy(target).multiplyScalar(PLANET_RADIUS + Math.max(0, heightfield.groundHeight(target)) + 0.08);
      marker.quaternion.setFromUnitVectors(_Y, target);
    }
    gunHintT = Math.max(0, gunHintT - dt);
    gunCrossR = held(inv) === 'gun' ? gunFrame(inp, swimming) : null;
    const mugOut = held(inv) === 'mug';
    let hintText = '';
    if (shipNow) hintText = 'E \u2014 board your ship';
    else if (hose.out && hose.kind === 'vacuum') hintText = hoseShort || (!hosePour && hoseAtEnd) ? 'Hose too short' : hoseNote ? hoseNote : hosePour ? (hangHoseNow ? 'Hold click — suck sand · E — put the vacuum back' : 'Hold click — suck sand') : hangHoseNow ? 'E — put the vacuum back' : 'Aim at the sand pile · hold click — suck sand';
    else if (hose.out && hoseWater === 'lair') hintText = hoseNote || (hangHoseNow ? 'Hold click \u2014 drain the lair \u00b7 E \u2014 hang up hose' : 'Hold click \u2014 drain the lair');
    else if (hose.out) hintText = hoseShort || (!hoseWater && !hosePour && hoseAtEnd) ? 'Hose too short' : hoseNote ? hoseNote : hoseWater === 'sea' ? (hangHoseNow ? 'Only inside a wall · E — hang up hose' : 'Only inside a wall') : hoseWater ? (hangHoseNow ? 'Hold click — suck water · E — hang up hose' : 'Hold click — suck water') : hosePour ? (hangHoseNow ? `Hold click — fill the ${hosePour === 'evap' ? 'evaporator' : 'cauldron'} · E — hang up hose` : `Hold click — fill the ${hosePour === 'evap' ? 'evaporator' : 'cauldron'}`) : hangHoseNow ? 'E — hang up hose' : 'Aim inside a wall · hold click — suck water';
    else if (chestWins && !nearCraneBench && !findNow && !shelfTakeKind && !shelfPutNow) hintText = chestAct.kind === 'store' ? `E — store finds (${chestAct.n})` : `E — take finds (${chestAct.n})`;
    else if (hoseE && takeHoseNow) hintText = takeKind === 'vacuum' ? 'E — take the sand vacuum' : 'E — take hose';
    if (!hintText && gunHintT > 0 && held(inv) === 'gun') hintText = 'R \u2014 reload';
    if (hintText) { /* the hose's hint wins */ }
    else if (stationNow) hintText = stationHint(stations, stationNow);
    else if (dockNow) hintText = ferryHint(dockNow, planet.open);
    else if (barrelNow) hintText = surv.mugSips < stats.mugSips - 1e-6 ? 'E \u2014 fill your mug' : 'Water barrel';
    else if (barricadeSlot >= 0) hintText = barricadeHint(lair.barricade, barricadeSlot);
    else if (nearHopper && pailHeld && !pailPourBlock(evap, pail)) hintText = 'F — pour seawater in';
    else if (nearHopper && pumpHeld && !pumpPourBlock(evap, pump)) hintText = 'F — empty the sack';
    else if (nearTank && pailHeld && !pailPourBlock(evap, pail, true)) hintText = 'F — pour seawater in';
    else if (nearTank && pumpHeld && !pumpPourBlock(evap, pump, true)) hintText = 'F — empty the sack';
    else if (findNow && !bagFull(treasure, stats.bagMax)) hintText = `E — pick up ${kindOf(findNow.kind).name}`;
    else if (shelfTakeKind && !bagFull(treasure, stats.bagMax)) hintText = `E — take ${kindOf(shelfTakeKind).name}`;
    else if (shelfPutNow) hintText = `E — put ${kindOf(shelfPutNow).name} on the shelf`;
    else if (findNow || shelfTakeKind) hintText = `Bag full (${treasure.bag.length}/${stats.bagMax})`;
    else if (nearCauldron && !nearBench && !nearHopper) { const src = cauldronSources(); hintText = cauldronHint(cauldron, !cauldronPourBlock(cauldron, { sand: sand[src.sandKey], drink: surv.mugSips, sea: seaAvailable(src) }, stats.cauldron), stirring || autoStirring, stats.cauldron, pumpHeld && isMotor(pump) ? { fuel: pump.fuel, max: fuelMax(pump) } : null); }
    else if (nearDoor) hintText = doorPrompt(hut);
    else if (nearHangarDoor) hintText = doorPrompt(hangar);
    else if (nearGunLock) hintText = gunLock.key ? 'E — unlock' : 'Needs the gun shop key';
    else if (nearCraneBench) hintText = 'E — crane bench';
    else if (nearMachinePour && !nearBench) hintText = nearMachineDoor ? 'E — get in · F — pour fuel' : 'F — pour fuel';
    else if (nearMachineDoor) hintText = 'E — get in';
    else if (nearHangarMenu) hintText = 'E — open the hangar';
    else if (nearShop && !nearBench) hintText = 'E — open the shop';
    else if (nearGunShop) hintText = 'E — gun shop';
    else if (nearWallBench) hintText = 'E — wall bench';
    else if (nearCloset) hintText = 'E — closet';
    else if (nearBench) hintText = poolAmount() > 0 ? 'F — put your sand in the workbench · E — open it' : 'E — open the workbench';
    else if (canScoop) hintText = 'E — scoop seawater';
    else if (canHandScoop) hintText = 'E — scoop water';
    else if (nearPumpNow) {
      hintText = 'E — pick up the pump';
      if (isMotor(pump)) { if (!fuelBlock(pump, cauldron.can)) hintText = `F — add fuel (${Math.ceil(pump.fuel - 1e-6)}/${fuelMax(pump)}) · ${hintText}`; }
      else if (handHeld && !pumpBlock(pump, wall)) hintText = `Hold click — pump · ${hintText}`;
    }
    else if (wallPickupNow) hintText = 'E — pick up the wall';
    else if (held(inv) === 'gun' && nearGlass && gun.ammo < stats.gun.magMax && sand.pile >= 1) hintText = 'R \u2014 reload from the pile';
    else if (nearGlass && holdsSand(held(inv)) && poolAmount() > 0) hintText = poolAmount() < carryLimit(stats, held(inv)) && sand.pile >= 1 ? 'E — scoop sand · F — put sand back' : 'F — put sand back';
    else if (nearGlass && poolAmount() < carryLimit(stats, held(inv)) && !mugOut && held(inv) !== 'gun' && sand.pile >= 1) hintText = 'E — scoop sand';
    else if (atPond && mugOut && (surv.mugSips < stats.mugSips || surv.water < WATER_MAX - 1)) hintText = 'E — fill your mug';
    else if (wallHeld && !wall && ghostCheck && ghostCheck.reason === 'ring') hintText = 'Ring locked';
    if (!hintText && lair.stage === 'boss' && builtCount(lair.barricade) < SEGMENTS && nearLair(player.pos, 60)) hintText = 'Build the barricade around the vortex';
    if (!hintText && atLairWater && pumpHeld) hintText = 'Hold click \u2014 drain the lair';
    if (!hintText && lair.stage === 'drain' && !isDry(lair) && nearLair(player.pos, 30)) hintText = 'Drain the lair: the truck\u2019s water hose, or a pump in your hand';
    if (stirring && hintText.startsWith('Stirring')) hintText = `Hold click — stirring… ${Math.round(cauldron.stir * 100)}%`; // (your own stirring keeps its cap and ring)
    const hold = hintText.startsWith('Hold click — stir') ? cauldron.stir : null;
    hud.update({ surv, hintText: swimming ? (stationNow ? stationHint(stations, stationNow) : '') : hintText, swimming, money: wallet.money, showMoney: evap.used, hold });
    updateHotbar();
  }
  if (inCab) { // (the E that got you in was handled mid-way through the on-foot code, which may have shown its aiming rings again: they go)
    if (!aimRingAllowed(inCab, craneMode)) marker.visible = false;
    wallMarker.mesh.visible = false; wallView.setGhost(null); pumpStation.setGhost(heightfield.wall, null); ghostCheck = null;
  }
  seaGrabView.update(dt, seaGrab, player); hud.setUnder(seaGrabDark(seaGrab));
  bossFrame(dt); // the sea monster (step 7 task 3)
  barricadeView.update(dt, lair.barricade, camera.position, inCab || surv.passedOut ? -1 : barricadeSlot, lair.stage === 'vortex' || lair.stage === 'boss', lair.stage === 'drain' || lair.stage === 'done', isDry(lair) ? GATE_SEGMENT : -1);
  crabCtx.playerPos = player.pos; crabCtx.surv = surv; crabCtx.inCab = inCab; crabCtx.bar = lair.stage === 'boss' ? lair.barricade : null;
  { const o = tickCrabs(crabs, crabCtx, dt); if (o.broke) { syncBarricadeSolids(); hud.toast('A barricade broke!'); } if (o.hit > 0) hud.crabHit(); } // the night crabs walk, wash and shoot bubbles
  crabsView.update(dt, crabs);
  if (!inCab && !surv.passedOut) hud.setGunCross(gunCrossR); else hud.setGunCross(null);
  if (liveBalls(gun) > 0 || gun.cd > 0 || gun.kick > 0) { // the sand gun's balls fly, hit crabs and land (a puff each: sand grains on land, a splash on water)
    const o = tickBalls(gun, stats.gun, heightfield, crabs, _gFrom.copy(player.pos).normalize(), dt, nearLair(player.pos, BOSS_NEAR) ? _gunLair : null);
    if (o.kills > 0) bump(tally, 'crabs', o.kills);
    if (o.bossHits > 0) hud.toast(o.eyeHits > 0 ? 'Eye hit! \u00d73' : `Sea monster ${Math.ceil(lair.boss.hp)}`);
    for (let i = 0; i < o.puffs; i++) {
      const p = gun.puffs[(gun.puffN - 1 - i + gun.puffs.length * 4) % gun.puffs.length];
      if (p.water) throwFx.splash(_gPuff.copy(p.pos)); else throwFx.fall(_gPuff.copy(p.pos).addScaledVector(_gLocalUp.copy(p.pos).normalize(), 0.5), p.pos);
    }
  }
  gunBalls.update(gun);
  if (!inCab) syncCamera(0); // pick up late changes (stomp dip) without advancing the eye smoothing/bob twice
  updateBenchLabel(benchNear);
  updateEvapLabel(evapNear);
  hourglass.update(dt, sand.pile, upgrades.levels.crack, camera);
  throwFx.update(dt);
  wallGauge.update(dt, heightfield.wall, camera);
  treasureView.update(dt, camera, { lists: [field.list, treasure.finds], collected: treasure.collected, seen: treasure.seen, wall: heightfield.wall });
  hud.setVehicle(thirdPerson() && !surv.passedOut);
  { // the treasure radar lives in the machine's cab: only while you sit in the truck are its dots worked out and its screen redrawn, about 10 times a second
    const radarOn = stats.radarRange > 0 && machine.placed;
    machineView.setRadar(radarOn ? stats.radarRange : 0);
    radarDisc.style.display = radarOn && thirdPerson() && !surv.passedOut && !ferry.riding ? 'block' : 'none';
    if (radarOn && inCab && !surv.passedOut) {
      radarT -= dt; machineView.radarTick(dt);
      if (radarT <= 0) { radarT = RADAR.redraw; radarLists[0] = field.list; radarLists[1] = treasure.finds; radarN = radarBlips(radarLists, treasure.collected, machine.pos, machine.heading, stats.radarRange, radarBlipsOut); machineView.radarScan(radarBlipsOut, radarN, radarBlipsOut.hasTop ? radarBlipsOut.top : null); }
    } else radarT = 0; // (the first frame back in the cab draws at once)
  }
  hands.setKey(hut.key || hangar.key || gunLock.key); // the Hut key (bought at the bench) rests in your empty right hand
  hands.setFind(heldFind(treasure)); // the find you picked up last rests in your right hand
  terrain.update(camera);
  legs.update(dt, { player, moving: !!(inp.moveZ || inp.moveX), sprint: !!inp.sprint, swimming: !!player.swimming || surv.passedOut || inCab });
  updatePumpView(dt, pumping);
  const scopeOn = gunAiming && Math.abs(zoomNow - stats.gun.zoom) < 0.06; // the scope's picture comes up once the zoom is full
  hud.setScope(scopeOn); hands.setScopeView(scopeOn);
  hands.setGun(stats.gun.magMax > 0 ? gun.ammo / stats.gun.magMax : 0, stats.gun.hasScope, gunAiming);
  hands.setPumpStroke(pumpStroke.on, pumpStroke.lever); hands.setHoseSucking(hoseSucking); hands.setHoseKind(hose.kind, machine.bed / Math.max(1, stats.machine.bedMax));
  hands.update(dt, { carried: handSand(), bagAmount: hasSack(stats) ? sand.sack : sand.carried, bagMax: stats.carryMax, mugSips: surv.mugSips, wallPlaced: !!heightfield.wall, wallKind: heightfield.wall ? heightfield.wall.kind : stats.wall || 'sandbag', pailSips: pail.sips, pailMax: SCOOP_SIPS, handSips: handSea.sips, sackSips: pump.sack, sackMax: pumpSpec(pump).tank, canFill: cauldron.can / stats.cauldron.canMax, mugMax: stats.mugSips, toolAmount: stats.toolAmount, carryMax: carryLimit(stats, held(inv)), toolMax: stats.toolCarry, moving: !!(inp.moveZ || inp.moveX), sprint: !!inp.sprint });
  if (machine.placed) { // the machine's picture: its pose is already set in the cab; the bed heap shows the load
    if (!inCab) { syncMachine(); _mvArgs.driving = 0; _mvArgs.hose = null; }
    { const ms = stats.machine; if (ms.pipe && returnLoad(machine, ms)) { grabKind = 0; grabFall = false; save(); } _mvArgs.pipe = !!ms.pipe; if (!(inCab && craneMode && ms.pipe)) { pouring = false; _mvArgs.pour = null; } } // (the pour pipe has no jaws: a load left in them goes back into the bed)
    if (machine.grabT > 0) { // the jaws close (pick) or open (drop); at the end of a drop the sand has landed at the spot you clicked
      machine.grabT = Math.max(0, machine.grabT - dt);
      const ms = stats.machine; _grab.t = 1 - machine.grabT / (ms.grabTime || MACHINE.grabTime); _grab.kind = grabKind;
      if (grabKind < 0 && !grabFall && _grab.t >= 0.35) { // the jaws are open: the sand falls from where they hang to the ring (over the bed: onto the sand)
        grabFall = true; machineView.jawsWorld(_fallFrom);
        if (overBed(machine, ms)) _grab.to.copy(_grabTarget).multiplyScalar(PLANET_RADIUS + heightfield.groundHeight(machine.pos) + jawFloor(machine, ms));
        else _grab.to.copy(_grabTarget).multiplyScalar(PLANET_RADIUS + Math.max(0, heightfield.groundHeight(_grabTarget)));
        if (machine.grabLoad > 0) throwFx.fall(_fallFrom, _grab.to);
      }
      if (machine.grabT <= 0) { if (grabKind < 0 && finishGrab(machine, heightfield, _grabTarget, ms, heightfield.wall, vortexSink).used <= 0 && machine.grabLoad > 0) { cabNote = FULL_NOTE; cabNoteT = 1.6; machineBar.shake(); } grabKind = 0; grabFall = false; save(); }
    }
    if (craneHoming) craneHoming = parkCrane(machine, dt, stats.machine);
    _mvArgs.grab = machine.grabT > 0 && grabKind !== 0 ? _grab : null;
    { const ms = stats.machine; clampCraneDrop(machine, ms); _craneArg.yaw = machine.crane.yaw; _craneArg.ext = machine.crane.ext; _craneArg.lift = machine.crane.lift; _craneArg.drop = machine.crane.drop; _craneArg.floor = jawFloor(machine, ms); _craneArg.load = ms.grab > 0 ? machine.grabLoad / ms.grab : 0; craneTarget(machine, ms, _craneArg.at); _craneArg.at.multiplyScalar(PLANET_RADIUS + Math.max(0, heightfield.groundHeight(_craneArg.at))); _mvArgs.crane = _craneArg; } // the boom follows the arm's state (the jaws hang over the ring)
    _mvArgs.bedFill = machine.bed / Math.max(1, stats.machine.bedMax); machineView.update(dt, _mvArgs);
  }
  machineView.setHoseOut(hose.out && hose.kind !== 'vacuum'); machineView.setVacuumOut(hose.out && hose.kind === 'vacuum'); machineView.setChest(machine.chest.length, chestLidWant); chestLidWant = false; // (the lid opens only on frames you stand at it on foot)
  _hoseArg.on = hose.out && !inCab;
  if (_hoseArg.on) { // the hose lies on the ground from the reel to your hand; sucking, its end goes down into the water where you aim and the swirl turns there
    if (hose.kind === 'vacuum') machineView.vacReelWorld(_hoseArg.start); else machineView.reelWorld(_hoseArg.start);
    _hoseArg.kind = hose.kind; _hoseArg.len = activeLength(hose, stats.machine); _hoseArg.sucking = hoseSucking; _hoseArg.aim = hoseAim;
    // the grip point: just in front of and below the camera, off the bottom of the view (the hose seems to come out of your hand); the pipe's tip: on the water where you aim, unused when not aiming (only the ground hose shows)
    camera.updateMatrixWorld(); const ce = camera.matrixWorld.elements; _hRight.set(ce[0], ce[1], ce[2]); _hUp.set(ce[4], ce[5], ce[6]);
    _hoseArg.eye.copy(camera.position); _hoseArg.grip.copy(camera.position).addScaledVector(_view, 0.9).addScaledVector(_hUp, -0.95).addScaledVector(_hRight, 0.4);
    _hoseArg.hip.copy(camera.position).addScaledVector(_view, -0.3).addScaledVector(_hUp, -0.95).addScaledVector(_hRight, 0.3); // (behind and below the camera: the trailing hose never shows in front of you)
    _hoseArg.fwd.copy(player.forward); _hoseArg.right.crossVectors(player.forward, player.pos).normalize();
    if (hoseAim) _hoseArg.tip.copy(_hitPt);
    else _hoseArg.tip.copy(_hoseArg.grip);
  }
  else if (hoseLine.rewinding) { if (hoseLine.rewinding === 'vacuum') machineView.vacReelWorld(_hoseArg.start); else machineView.reelWorld(_hoseArg.start); }
  hoseLine.update(dt, _hoseArg);
  renderAll(!surv.passedOut && !inCab && !hands.isHidden());
  signalReady();
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 0.5) { window.__stats.fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
  window.__stats.drawCalls = renderer.info.render.calls;
  window.__stats.chunksVisible = terrain.stats().visible;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
