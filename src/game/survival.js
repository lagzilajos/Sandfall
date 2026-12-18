// Heat and thirst: a water meter that drains in the sun, a mug to drink from, the pond and shade to recover.
import {
  WATER_MAX, DRAIN_BASE, PLAYER_SAND_MULT, GRASS_MULT, GRASS_HEIGHT, SHADE_RADIUS, POND_RADIUS, INTERACT_RANGE,
  MUG_SIPS, SIP_RESTORE, MAX_DT, PLANET_RADIUS, HEALTH_MAX, SWIM_DAMAGE, SHALLOW_DAMAGE, HEALTH_REGEN, DEATH_MONEY_LOSS,
} from '../config.js';
import { HOURGLASS_DIR, POND_DIR, groundDistance, insideHut, insideHangar } from '../world/landmarks.js';
import { angleFromPole } from '../world/seabed.js';
import { spawnState } from '../player/controller.js';

/** The mug only ever holds fresh water (seawater goes in the scoop pail). passedOut: you faint; faintCause says why
 *  ('heat' = thirst ran out, 'drowned' = health ran out in the water, 'crab' = a crab's bubbles). */
export function newSurvival() { return { water: WATER_MAX, mugSips: MUG_SIPS, health: HEALTH_MAX, passedOut: false, faintCause: null, regenPause: 0 }; }

export function survivalContext(playerPos, heightfield) {
  const cell = heightfield.cellAt(playerPos), onPlayerSand = heightfield.isPlayerSand(cell);
  return {
    inShade: groundDistance(playerPos, HOURGLASS_DIR) <= SHADE_RADIUS || insideHut(playerPos) || insideHangar(playerPos), // the hourglass's shade, or under the roof of the hut or the hangar
    onPlayerSand,
    // the green part of the island (same rule as the terrain colour)
    onGrass: !onPlayerSand && heightfield.height(cell) > GRASS_HEIGHT,
    angleFromHome: angleFromPole(playerPos),
  };
}

export function drainRate({ inShade, onPlayerSand, onGrass = false, angleFromHome }) {
  if (inShade) return 0;
  const ground = onPlayerSand ? PLAYER_SAND_MULT : onGrass ? GRASS_MULT : 1;
  return DRAIN_BASE * ground * (1 + angleFromHome / (Math.PI / 2));
}

export function tickSurvival(surv, ctx, dt) {
  dt = Math.min(dt, MAX_DT);
  if (surv.passedOut) return surv;
  surv.water = Math.max(0, surv.water - drainRate(ctx) * (ctx.thirstMult ?? 1) * dt); // the suit's thirstMult slows the drying out
  if (surv.water <= 0) { surv.passedOut = true; surv.faintCause = 'heat'; return surv; }
  return tickHealth(surv, ctx.inWater ?? !!ctx.swimming, dt);
}

/** Health drains in deep water (a full bar lasts HEALTH_MAX / SWIM_DAMAGE seconds), slowly in shallow water, and refills on land.
 *  `water`: 'swim' (or true), 'shallow', or null/false. At 0 you pass out (cause 'drowned'). */
export function tickHealth(surv, water, dt) {
  dt = Math.min(dt, MAX_DT);
  if (surv.passedOut) return surv;
  if (!Number.isFinite(surv.health)) surv.health = HEALTH_MAX;
  if (surv.regenPause > 0) surv.regenPause = Math.max(0, surv.regenPause - dt); // a crab bubble hit: no regen for a while
  const damage = water === 'shallow' ? SHALLOW_DAMAGE : water ? SWIM_DAMAGE : 0;
  surv.health = damage > 0
    ? Math.max(0, surv.health - damage * dt)
    : surv.regenPause > 0 ? surv.health : Math.min(HEALTH_MAX, surv.health + HEALTH_REGEN * dt);
  if (surv.health <= 0) { surv.passedOut = true; surv.faintCause = 'drowned'; }
  return surv;
}

/** Drinking a little at a time (hold the mouse button): each slurp takes a quarter of a sip. */
export const SLURP = 0.25;
/** One slurp from the mug. Nothing happens when the mug is empty or you aren't thirsty. Returns how much was drunk. */
export function slurp(surv, amount = SLURP) {
  if (surv.mugSips <= 1e-6 || surv.water >= WATER_MAX - 1e-6) return 0;
  const take = Math.min(amount, surv.mugSips);
  surv.mugSips -= take;
  if (surv.mugSips < 1e-6) surv.mugSips = 0;
  surv.water = Math.min(WATER_MAX, surv.water + SIP_RESTORE * take);
  return take;
}

export function drink(surv) {
  if (surv.mugSips <= 0) return surv;
  surv.mugSips--;
  surv.water = Math.min(WATER_MAX, surv.water + SIP_RESTORE);
  return surv;
}

export function nearPond(playerPos) { return groundDistance(playerPos, POND_DIR) <= POND_RADIUS + INTERACT_RANGE; }

export function usePond(surv, playerPos, mugSips = MUG_SIPS) {
  if (!nearPond(playerPos)) return surv;
  surv.mugSips = mugSips;
  surv.water = WATER_MAX;
  return surv;
}

/** Passing out costs DEATH_MONEY_LOSS of your coins (floored). Takes them out of `wallet` ({ money }) and returns how many. */
export function loseCoins(wallet) {
  if (!wallet || !Number.isFinite(wallet.money) || wallet.money <= 0) return 0;
  const lost = Math.floor(wallet.money * DEATH_MONEY_LOSS);
  wallet.money -= lost;
  return lost;
}

/** After passing out: wake at home, lose the carried sand (the coins go when you faint, see loseCoins).
 *  `at` ({ dir, facing }: unit vectors, e.g. game/lair.js wakeSpot) wakes you there instead (the lair dock on the far-side atoll). */
export function respawn(game, at = null) {
  const fresh = spawnState(game.heightfield);
  if (at) {
    fresh.pos.copy(at.dir).normalize().multiplyScalar(PLANET_RADIUS + Math.max(0, game.heightfield.groundHeight(at.dir)));
    fresh.forward.copy(at.facing);
  }
  game.player.pos.copy(fresh.pos); game.player.forward.copy(fresh.forward); game.player.pitch = 0;
  game.player.vy = 0; game.player.grounded = true; game.player.swimming = false; game.player.inWater = null;
  game.player.lastSafe?.copy(fresh.pos);
  game.sand.carried = 0; game.sand.sack = 0;
  Object.assign(game.surv, newSurvival());
  return game;
}
