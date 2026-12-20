import { test, expect } from 'vitest';
import * as THREE from 'three';
import { blocked, moveBlocked, OBSTACLES, HUT_DOOR_ID, setObstacleEnabled, segmentObstacle } from '../src/world/collision.js';
import { LAIR_ROCKS, PALM_SPOTS, HOURGLASS_PILLARS, WORKBENCH_DIR, EVAPORATOR_DIR, SHOP_DIR, SHELF_DIR, WALLBENCH_DIR, CLOSET_DIR, HUT_INSIDE, CAULDRON_DIR, EVAP_TANK_DIR, POND_DIR, HUT, HUT_DIR, HUT_DOOR_DIR, HANGAR, HANGAR_DIR, HANGAR_MENU_DIR, GUNSHOP, GUNSHOP_DIR, GUNSHOP_STAND_DIR, GUNSHOP_STAND, gunshopPoint, gunshopLocal, hangarPoint, hutPoint, hutLocal, insideHut, dirFromPole, groundDistance } from '../src/world/landmarks.js';
import { Heightfield } from '../src/world/heightfield.js';
import { spawnState, stepPlayer } from '../src/player/controller.js';
import { scoop } from '../src/game/sand.js';
import { PLANET_RADIUS as R, EVAP_RANGE, SHOP_RANGE, GUNSHOP_RANGE, WALLBENCH_RANGE, CLOSET_RANGE, TREASURE, FUEL, HOPPER_RANGE } from '../src/config.js';

const hf = new Heightfield();
const idle = { moveX: 0, moveZ: 0, sprint: false, lookDX: 0, lookDY: 0, jump: false };
const run = (s, input, sec, each) => { for (let t = 0; t < sec * 60; t++) { stepPlayer(s, input, 1 / 60, hf); each?.(s); } };
const feet = (s) => s.pos.length() - R - hf.groundHeight(s.pos);
const fromPole = (s) => groundDistance(s.pos, { x: 0, y: 1, z: 0 });
/** Player standing at `m` metres from the pole at compass phi, facing the given world tangent. */
function standAt(m, phi, facePole = true) {
  const s = spawnState(hf);
  const d = dirFromPole(m, phi);
  s.pos.copy(d).multiplyScalar(R + hf.groundHeight(d));
  const toPole = new THREE.Vector3(0, 1, 0).addScaledVector(d, -d.y).normalize();
  s.forward.copy(facePole ? toPole : toPole.negate());
  return s;
}

test('palm and pillar block, open ground does not', () => {
  const [m, phi] = PALM_SPOTS[0];
  expect(blocked(dirFromPole(m, phi), 0)).toBe(true);
  expect(blocked(dirFromPole(11, 0), 0)).toBe(false);
  const [pm, pphi] = HOURGLASS_PILLARS[0];
  expect(blocked(dirFromPole(pm, pphi), 5)).toBe(true);
  expect(OBSTACLES.length).toBe(PALM_SPOTS.length + HOURGLASS_PILLARS.length + 4 + 10 + 8 + 4 + 4 + 1 + LAIR_ROCKS.length + 1 + 8); // (+ the 8 barricade segments round the lair's pit, step 7 task 3) // (+ the rocks on the lair atoll and its dock's water barrel, step 7) // the gun shop (back, two sides, counter) + the hangar (5 walls, the counter, the crane bench, the door blocker, the four tarp curtains) + + workbench + evaporator + fuel cauldron + the evaporator's reserve tank + the hut (5 walls, the counter, the closet, the wall bench, the trophy shelf, the door blocker) + the machine (off until placed)
});
test('the workbench is solid, on dry land, and clear of palms, pond and spawn', () => {
  expect(blocked(WORKBENCH_DIR, 0)).toBe(true);
  expect(hf.groundHeight(WORKBENCH_DIR)).toBeGreaterThan(0);
  for (const [m, phi] of PALM_SPOTS) expect(groundDistance(WORKBENCH_DIR, dirFromPole(m, phi))).toBeGreaterThan(3);
  expect(groundDistance(WORKBENCH_DIR, POND_DIR)).toBeGreaterThan(8);
  expect(groundDistance(WORKBENCH_DIR, dirFromPole(11, 0))).toBeGreaterThan(3);
});
test('the work yard: three outside stations on dry land, close to spawn, clear of everything, use circles apart', () => {
  const BENCH_RANGE = 2.6; // main.js
  const st = [[WORKBENCH_DIR, BENCH_RANGE], [EVAPORATOR_DIR, EVAP_RANGE], [CAULDRON_DIR, FUEL.range]];
  // (the shop counter, wall bench, closet and trophy shelf are inside the hut: see the next test; main.js ignores the bench while you are inside)
  const spawn = spawnState(hf).pos;
  const obstacles = [...PALM_SPOTS.map(([m, phi]) => dirFromPole(m, phi)), ...HOURGLASS_PILLARS.map(([m, phi]) => dirFromPole(m, phi)), POND_DIR];
  for (const [d, range] of st) {
    expect(hf.groundHeight(d)).toBeGreaterThan(0.3);
    expect(blocked(d, 0)).toBe(true);
    expect(groundDistance(d, spawn)).toBeLessThan(16); // a short walk from where you wake up
    expect(groundDistance(d, { x: 0, y: 1, z: 0 })).toBeGreaterThan(15); // not between spawn and the hourglass
    for (const o of obstacles) expect(groundDistance(d, o)).toBeGreaterThan(range + 1.2);
  }
  for (let i = 0; i < st.length; i++) for (let j = i + 1; j < st.length; j++) {
    expect(groundDistance(st[i][0], st[j][0])).toBeGreaterThan(st[i][1] + st[j][1] + 0.5); // standing at one is never in range of another
  }
});
test('inside the hut: counter, wall bench, closet and shelf each have a free spot to stand, inside the room, and their E circles never overlap', () => {
  const st = [[SHOP_DIR, SHOP_RANGE], [WALLBENCH_DIR, WALLBENCH_RANGE], [CLOSET_DIR, CLOSET_RANGE], [SHELF_DIR, TREASURE.shelfRange]];
  for (const [d, range] of st) {
    expect(insideHut(d)).toBe(true);
    expect(blocked(d, 0)).toBe(false); // you can stand on the spot
    const l = hutLocal(d); // the circle stays between the side walls and short of the front wall
    expect(Math.abs(l.x) + range).toBeLessThan(HUT.hw - HUT.t + 0.01); expect(l.z + range).toBeLessThan(HUT.hd - HUT.t); // (the counter's circle may reach just behind the back wall: main.js also needs insideHut)
  }
  for (let i = 0; i < st.length; i++) for (let j = i + 1; j < st.length; j++) expect(groundDistance(st[i][0], st[j][0])).toBeGreaterThanOrEqual(st[i][1] + st[j][1] - 0.01);
  // the pieces themselves are solid: the counter, the closet, the wall bench and the shelf (their middles), and the spot in front of each is within reach of the player
  for (const [x, z] of [[0, HUT.counterZ], [HUT_INSIDE.closet.x, HUT_INSIDE.closet.z], [HUT_INSIDE.wallBench.x, HUT_INSIDE.wallBench.z], [HUT_INSIDE.shelf.x, HUT_INSIDE.shelf.z]]) expect(blocked(hutPoint(x, z), 0)).toBe(true);
  // the way to each spot is open (you can walk up to the piece and stop a short way from it)
  for (const [d, range] of st) expect(groundDistance(d, hutPoint(0, 1.5))).toBeGreaterThan(0.5);
});
test('slides around a palm', () => {
  const [m, phi] = PALM_SPOTS[0];
  const s = standAt(m + 3, phi);
  // aim slightly off-centre so the trunk is hit (contact radius 0.8 m), holding only W
  for (const off of [0.05, 0.15, 0.25]) {
    const t = standAt(m + 3, phi);
    t.forward.applyAxisAngle(t.pos.clone().normalize(), off);
    const start = t.pos.clone();
    run(t, { ...idle, moveZ: 1 }, 3, (p) => expect(blocked(p.pos, 0)).toBe(false));
    expect(t.pos.distanceTo(start)).toBeGreaterThan(8);
  }
});
test('spawn is not inside any obstacle', () => {
  expect(blocked(spawnState(hf).pos, 0)).toBe(false);
});
test('scoop works from outside the ring', () => {
  const s = { pile: 50, carried: 0 };
  scoop(s, dirFromPole(7, 0).multiplyScalar(R));
  expect(s.carried).toBeGreaterThan(0);
});

test('a player stuck inside a pillar (old save) can walk out', () => {
  const [pm, pphi] = HOURGLASS_PILLARS[1];
  const s = standAt(pm + 0.2, pphi, false); // inside the pillar's contact circle, facing away from the pole
  expect(blocked(s.pos, 0)).toBe(true);
  run(s, { ...idle, moveZ: 1 }, 1);
  expect(blocked(s.pos, 0)).toBe(false);
});

test('the hourglass base has no ring: you can walk straight in between the pillars', () => {
  const s = standAt(8, 0.3);
  run(s, { ...idle, moveZ: 1 }, 1.2);
  expect(fromPole(s)).toBeLessThan(2);
});
test('a ring obstacle (generic) can be jumped but blocks on the ground', () => {
  const ring = [{ kind: 'ring', inner: 5.8, outer: 6.6, top: 0.75 }];
  expect(blocked(dirFromPole(6.2, 1), 0, ring)).toBe(true);
  expect(blocked(dirFromPole(6.2, 1), 0.8, ring)).toBe(false);
});

test('the fuel cauldron: solid, on dry land, 5 m clear of every other station circle and the evaporator funnel, 12 m from palms', () => {
  expect(blocked(CAULDRON_DIR, 0)).toBe(true);
  expect(hf.groundHeight(CAULDRON_DIR)).toBeGreaterThan(0.3);
  expect(groundDistance(CAULDRON_DIR, WORKBENCH_DIR)).toBeGreaterThan(5);
  expect(groundDistance(CAULDRON_DIR, EVAPORATOR_DIR)).toBeGreaterThan(FUEL.range + EVAP_RANGE + 0.5); expect(groundDistance(CAULDRON_DIR, SHOP_DIR)).toBeGreaterThan(FUEL.range + SHOP_RANGE + 0.5);
  for (const [m, phi] of PALM_SPOTS) expect(groundDistance(CAULDRON_DIR, dirFromPole(m, phi))).toBeGreaterThan(10);
});

test('the fully grown cauldron (Pot size 3, x1.45) is still reachable and clear of every other solid and use circle', () => {
  const r = 0.75 * Math.max(...FUEL.scaleSteps);
  expect(r + 0.35).toBeLessThan(FUEL.range - 0.5); // you can stand against it and still be in range
  for (const o of OBSTACLES) if (o.dir !== CAULDRON_DIR) expect(groundDistance(CAULDRON_DIR, o.dir)).toBeGreaterThan(r + o.radius + 1);
  for (const [d, range] of [[WORKBENCH_DIR, 2.6], [EVAPORATOR_DIR, EVAP_RANGE], [SHOP_DIR, SHOP_RANGE], [SHELF_DIR, TREASURE.shelfRange]]) expect(groundDistance(CAULDRON_DIR, d)).toBeGreaterThan(FUEL.range + range + 0.5);
  for (const o of OBSTACLES) if (o.kind === 'segment') expect(groundDistance(CAULDRON_DIR, o.dir)).toBeGreaterThan(r + o.radius + 1);
});

// ---- the shop hut ----
const hutLocalFacing = (x, z, fx, fz) => { // a player standing at hut-local (x, z), looking toward hut-local direction (fx, fz)
  const s = spawnState(hf), d = hutPoint(x, z), ahead = hutPoint(x + fx * 0.5, z + fz * 0.5);
  s.pos.copy(d).multiplyScalar(R + hf.groundHeight(d));
  s.forward.copy(ahead).sub(d); s.forward.addScaledVector(d, -s.forward.dot(d)).normalize();
  s.pitch = 0; return s;
};
test('segment obstacle: blocks within its thickness plus the player radius, along its whole length and round its ends', () => {
  const seg = segmentObstacle(hutPoint(-1, 0), hutPoint(1, 0), 0.5);
  const list = [seg];
  expect(blocked(hutPoint(0, 0), 0, list)).toBe(true);
  expect(blocked(hutPoint(0.9, 0.5), 0, list)).toBe(true);
  expect(blocked(hutPoint(0, 0.8), 0, list)).toBe(true);
  expect(blocked(hutPoint(0, 0.9), 0, list)).toBe(false); // 0.5 + 0.35 = 0.85 m
  expect(blocked(hutPoint(1.8, 0), 0, list)).toBe(true); // inside the end cap (1 + 0.85)
  expect(blocked(hutPoint(1.9, 0), 0, list)).toBe(false);
  seg.top = -Infinity; expect(blocked(hutPoint(0, 0), 0, list)).toBe(false); // a switched-off one is never hit
});
test('the hut: walls and the counter are solid, the doorway is closed by the door blocker and opens when it is switched off', () => {
  const dh = HUT.doorHalf;
  expect(blocked(hutPoint(-HUT.hw + 0.1, 0), 0)).toBe(true); // left wall
  expect(blocked(hutPoint(HUT.hw - 0.1, 0), 0)).toBe(true);
  expect(blocked(hutPoint(0, -HUT.hd + 0.1), 0)).toBe(true); // back wall
  expect(blocked(hutPoint(-2, HUT.hd - 0.1), 0)).toBe(true); // front wall
  expect(blocked(hutPoint(0, HUT.counterZ), 0)).toBe(true); // the counter
  expect(blocked(hutPoint(0, 0), 0)).toBe(false); // the middle of the room is free
  expect(blocked(hutPoint(0, HUT.hd - 0.1), 0)).toBe(true); // the closed door
  setObstacleEnabled(HUT_DOOR_ID, false);
  try {
    for (const x of [-0.45, 0, 0.45]) expect(blocked(hutPoint(x, HUT.hd - 0.1), 0)).toBe(false); // the open doorway is wide enough for the player
    expect(blocked(hutPoint(dh + 0.1, HUT.hd - 0.1), 0)).toBe(true); // the front wall beside it stays solid
  } finally { setObstacleEnabled(HUT_DOOR_ID, true); }
});
test('you cannot walk into the hut while the door is chained, but you can once it is open (and you can reach the counter and walk back out)', () => {
  const into = (x) => hutLocalFacing(x, HUT.hd + 2.5, 0, -1);
  const s = into(0);
  run(s, { ...idle, moveZ: 1 }, 3);
  expect(insideHut(s.pos)).toBe(false);
  expect(hutLocal(s.pos).z).toBeGreaterThan(HUT.hd); // stopped at the door
  setObstacleEnabled(HUT_DOOR_ID, false);
  try {
    for (const x of [0, 0.3, -0.3]) {
      const t = into(x);
      run(t, { ...idle, moveZ: 1 }, 6);
      expect(insideHut(t.pos)).toBe(true);
      expect(groundDistance(t.pos, SHOP_DIR)).toBeLessThan(SHOP_RANGE); // walked up to the counter: in range
      expect(blocked(t.pos, 0)).toBe(false);
    }
    const u = hutLocalFacing(0, 0, 0, 1); // inside, walk back out
    run(u, { ...idle, moveZ: 1 }, 4);
    expect(hutLocal(u.pos).z).toBeGreaterThan(HUT.hd);
  } finally { setObstacleEnabled(HUT_DOOR_ID, true); }
});
test('insideHut: true in the room, false in the doorway and outside', () => {
  expect(insideHut(hutPoint(0, 0))).toBe(true);
  expect(insideHut(hutPoint(0, -1.3))).toBe(true);
  expect(insideHut(hutPoint(0, HUT.hd + 0.5))).toBe(false);
  expect(insideHut(hutPoint(0, -HUT.hd - 0.6))).toBe(false);
  expect(insideHut(hutPoint(HUT.hw + 0.5, 0))).toBe(false);
});
test('the workbench stands against the hut front wall beside the door, outside, out of the doorway, and is reachable', () => {
  const l = hutLocal(WORKBENCH_DIR);
  expect(l.z).toBeGreaterThan(HUT.hd + 0.2); expect(l.z).toBeLessThan(HUT.hd + 0.7); // right against the front wall
  expect(Math.abs(l.x)).toBeGreaterThan(HUT.doorHalf + 0.75 + 0.35); // its solid circle never narrows the doorway
  expect(Math.abs(l.x)).toBeLessThan(HUT.hw); // not sticking out past the corner
  expect(insideHut(WORKBENCH_DIR)).toBe(false);
  expect(groundDistance(WORKBENCH_DIR, HUT_DOOR_DIR)).toBeLessThan(2.6); // you stand at the door and are near the bench (the door wins there while locked)
  expect(groundDistance(WORKBENCH_DIR, EVAPORATOR_DIR)).toBeGreaterThan(2.6 + EVAP_RANGE + 0.5);
  for (const [m, phi] of PALM_SPOTS) expect(groundDistance(HUT_DIR, dirFromPole(m, phi))).toBeGreaterThan(6);
  expect(groundDistance(HUT_DIR, EVAPORATOR_DIR)).toBeGreaterThan(5.5);
});

test('walking into the shop counter, the back wall and the back corners never gets you behind the counter or out of the hut', () => {
  const starts = [[0, 1.5], [1.2, -0.5], [-1.2, -0.5], [-2.7, -2.0], [-2.6, -2.7], [2.0, -1.0], [-3.0, 2.2], [0, 2.5]];
  for (const [sx, sz] of starts) for (let ang = 0; ang < 360; ang += 30) for (const jump of [false, true]) {
    const d = hutPoint(sx, sz);
    if (blocked(d, 0)) continue;
    const s = spawnState(hf); s.pos.copy(d).multiplyScalar(R + hf.groundHeight(d));
    const to = hutPoint(sx + Math.sin(ang * Math.PI / 180), sz - Math.cos(ang * Math.PI / 180));
    const f = to.clone().sub(d); f.addScaledVector(d, -f.dot(d)).normalize(); s.forward.copy(f);
    for (let t = 0; t < 240; t++) {
      stepPlayer(s, { ...idle, moveZ: 1, sprint: true, jump: jump && t % 20 === 0 }, 1 / 60, hf);
      const l = hutLocal(s.pos);
      // never in the strip between the counter's front and the back wall, never through the back / side walls
      expect(l.z).toBeGreaterThan(-(HUT.hd - HUT.t) + 0.2);
      expect(Math.abs(l.x)).toBeLessThan(HUT.hw - HUT.t);
      if (Math.abs(l.x) < HUT.counterHalf) expect(l.z).toBeGreaterThan(HUT.counterZ + 0.5);
    }
  }
});

test("the evaporator's reserve water tank: solid only once bought, 2 m or more from the pot, clear of the other solids and palms", () => {
  expect(blocked(EVAP_TANK_DIR, 0)).toBe(false); // not bought: nothing there
  setObstacleEnabled(EVAP_TANK_DIR, true);
  expect(blocked(EVAP_TANK_DIR, 0)).toBe(true);
  expect(groundDistance(EVAP_TANK_DIR, EVAPORATOR_DIR)).toBeGreaterThan(2);
  expect(groundDistance(EVAP_TANK_DIR, EVAPORATOR_DIR)).toBeLessThan(2.8);
  for (const o of OBSTACLES) {
    if (o.dir === EVAP_TANK_DIR || o.dir === EVAPORATOR_DIR) continue;
    if (o.kind === 'circle') { expect(groundDistance(EVAP_TANK_DIR, o.dir)).toBeGreaterThan(0.7 + o.radius + 0.5); continue; }
    const t = Math.max(0, Math.min(1, (EVAP_TANK_DIR.dot(o.ab) - o.a.dot(o.ab)) / o.abLen2)); // a wall: the true distance to its line
    expect(EVAP_TANK_DIR.distanceTo(o.a.clone().addScaledVector(o.ab, t)) * R).toBeGreaterThan(0.7 + o.thick + 0.5);
  }
  setObstacleEnabled(EVAP_TANK_DIR, false);
  expect(blocked(EVAP_TANK_DIR, 0)).toBe(false);
});

test('the hangar: on land, solid, 3 m clear of every palm, the pond and the hut, its door at least 8 m wide and its menu spot free', () => {
  const { hw, hd, doorHalf } = HANGAR;
  expect(doorHalf * 2).toBeGreaterThanOrEqual(8);
  for (const [x, z] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]]) expect(hf.groundHeight(hangarPoint(x, z))).toBeGreaterThanOrEqual(0);
  const spots = [...PALM_SPOTS.map(([m, phi]) => dirFromPole(m, phi)), POND_DIR, HUT_DIR];
  const hutR = Math.hypot(HUT.hw, HUT.hd), hangarR = Math.hypot(hw, hd);
  for (const d of spots) {
    for (const [x, z] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, hd], [0, -hd], [-hw, 0], [hw, 0]]) expect(groundDistance(hangarPoint(x, z), d)).toBeGreaterThan(3);
  }
  expect(groundDistance(HANGAR_DIR, HUT_DIR)).toBeGreaterThan(hutR + hangarR + 3);
  expect(blocked(hangarPoint(-hw + 0.1, 0), 0)).toBe(true); expect(blocked(hangarPoint(0, -hd + 0.1), 0)).toBe(true); expect(blocked(hangarPoint(-hw + 1, hd - 0.1), 0)).toBe(true);
  expect(blocked(hangarPoint(0, 0), 0)).toBe(false);
  expect(blocked(hangarPoint(0, hd - 0.1), 0)).toBe(true); // the shut door
  expect(blocked(HANGAR_MENU_DIR, 0)).toBe(false);
});

test('moveBlocked and blocked take the mover radius (default unchanged)', () => {
  const o = [{ kind: 'circle', dir: new THREE.Vector3(0, 1, 0), radius: 0.5, top: Infinity }];
  const at = (m) => new THREE.Vector3(0, Math.cos(m / R), Math.sin(m / R));
  expect(blocked(at(2), 0, o)).toBe(false);
  expect(blocked(at(2), 0, o, 3.2)).toBe(true);
  expect(moveBlocked(at(6), at(2), 0, o)).toBe(false);
  expect(moveBlocked(at(6), at(2), 0, o, 3.2)).toBe(true);
});

test('the hanging tarp is a wall on all four sides until it is switched off (rolled up)', async () => {
  const { hangarPoint, TARPFRAME } = await import('../src/world/landmarks.js');
  const { TARP_ID } = await import('../src/world/collision.js');
  const F = TARPFRAME, spots = [[0, F.z0 - 1.5, 0, F.z0 + 1.5], [F.x + 1.5, 0, F.x - 1.5, 0], [0, F.z1 + 1.5, 0, F.z1 - 1.5], [-F.x - 1.5, 0, -F.x + 1.5, 0]];
  expect(OBSTACLES.filter((o) => o.id === TARP_ID)).toHaveLength(4); expect(moveBlocked(hangarPoint(0, F.z0 - 1.5), hangarPoint(0, F.z0 + 1.5), 0)).toBe(false); // off until the curtains hang
  try {
    setObstacleEnabled(TARP_ID, true);
    for (const [x1, z1, x2, z2] of spots) { expect(moveBlocked(hangarPoint(x1, z1), hangarPoint(x2, z2), 0)).toBe(true); expect(moveBlocked(hangarPoint(x2, z2), hangarPoint(x1, z1), 0)).toBe(true); }
    expect(blocked(hangarPoint(0, 0), 0, OBSTACLES.filter((o) => o.id === TARP_ID))).toBe(false); // inside the box nothing of the tarp is in the way until you come to a curtain
    setObstacleEnabled(TARP_ID, false);
    for (const [x1, z1, x2, z2] of spots) expect(moveBlocked(hangarPoint(x1, z1), hangarPoint(x2, z2), 0, OBSTACLES.filter((o) => o.id === TARP_ID))).toBe(false);
  } finally { setObstacleEnabled(TARP_ID, false); }
});

test('the hangar stations stay reachable around the tarp box (from the door to the work counter and the crane bench)', async () => {
  const { hangarPoint, TARPFRAME, HANGAR_MENU_LOCAL, CRANEBENCH } = await import('../src/world/landmarks.js');
  const F = TARPFRAME, only = OBSTACLES.filter((o) => o.id === 'tarp').map((o) => ({ ...o, top: Infinity })); // (switched on, as while it hangs)
  for (const [x, z] of [HANGAR_MENU_LOCAL, CRANEBENCH.stand]) expect(blocked(hangarPoint(x, z), 0, only)).toBe(false);
  // walk the lane beside the box: from the door gap (x = 3.5, z = 5) down the right side to the back and across to the work counter
  const path = [[3.5, 5], [F.x + 1.2, F.z1 + 1], [F.x + 1.2, F.z0 - 1], [0, HANGAR_MENU_LOCAL[1]]];
  for (let i = 0; i + 1 < path.length; i++) expect(moveBlocked(hangarPoint(...path[i]), hangarPoint(...path[i + 1]), 0, only)).toBe(false);
});

test('the gun shop: solid on all sides but the front, on land, you can stand at its counter, clear of every other building, station, palm and the pond', () => {
  const { hw, hd } = GUNSHOP;
  for (const [x, z] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]]) expect(hf.groundHeight(gunshopPoint(x, z))).toBeGreaterThan(0.3);
  expect(blocked(gunshopPoint(0, -hd + 0.1), 0)).toBe(true); // back wall
  expect(blocked(gunshopPoint(-hw + 0.1, 0), 0)).toBe(true); expect(blocked(gunshopPoint(hw - 0.1, 0), 0)).toBe(true); // sides
  expect(blocked(gunshopPoint(0, GUNSHOP.counterZ), 0)).toBe(true); // the counter
  expect(moveBlocked(gunshopPoint(0, hd + 2.5), gunshopPoint(0, 0), 0)).toBe(true); // driving at it from the front stops
  expect(blocked(GUNSHOP_STAND_DIR, 0)).toBe(false); // the stand spot is free
  expect(hf.groundHeight(GUNSHOP_STAND_DIR)).toBeGreaterThan(0.3);
  expect(gunshopLocal(GUNSHOP_STAND_DIR).z).toBeCloseTo(GUNSHOP_STAND[1], 1);
  const r = Math.hypot(hw, hd), others = [[HUT_DIR, Math.hypot(HUT.hw, HUT.hd)], [HANGAR_DIR, Math.hypot(HANGAR.hw, HANGAR.hd)], [EVAPORATOR_DIR, 1], [CAULDRON_DIR, 1], [WORKBENCH_DIR, 1], [POND_DIR, 8]];
  for (const [d, rr] of others) expect(groundDistance(GUNSHOP_DIR, d)).toBeGreaterThan(r + rr + 2);
  for (const [m, phi] of PALM_SPOTS) expect(groundDistance(GUNSHOP_DIR, dirFromPole(m, phi))).toBeGreaterThan(r + 3);
  for (const [m, phi] of HOURGLASS_PILLARS) expect(groundDistance(GUNSHOP_DIR, dirFromPole(m, phi))).toBeGreaterThan(r + 3);
  // its E circle never overlaps the other stations' use circles
  for (const [d, range] of [[WORKBENCH_DIR, 2.6], [EVAPORATOR_DIR, EVAP_RANGE], [CAULDRON_DIR, FUEL.range], [SHOP_DIR, SHOP_RANGE]]) expect(groundDistance(GUNSHOP_STAND_DIR, d)).toBeGreaterThan(GUNSHOP_RANGE + range + 0.5);
  expect(groundDistance(GUNSHOP_DIR, { x: 0, y: 1, z: 0 })).toBeGreaterThan(15); // not between spawn and the hourglass
  expect(groundDistance(GUNSHOP_DIR, spawnState(hf).pos)).toBeGreaterThan(8);
});
