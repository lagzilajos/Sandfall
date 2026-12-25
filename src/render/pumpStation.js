// The placed pumps of the ladder (design §7.18, §7.20), standing on the wall top, each looking different:
//  - hand pump: a classic cast-iron pump with a long red lever handle, a curved spout and a canvas water sack;
//  - foot pump: a wooden base with a big hinged foot pedal on a round accordion bellows (dark rubber), a spout and a bigger sack;
//  - motor pump: a small orange engine on a frame with a pull-cord starter, a spinning flywheel, an exhaust pipe that puffs grey smoke
//    while it runs, a little glass fuel tank whose amber level shows the fuel, a pump head and the big sack.
// A static dark intake hose runs from the pump's foot over the inner edge of the wall and down to the middle of the enclosure, dipping in
// at the current inner water level (its end follows the level when it drops). While it pumps, the handle / pedal goes up and down (a motor
// shakes and spins) and water gushes from the spout into the sack. Also draws the placement ghost of the pump you own.
// The pump's frame: +y up, +x along the wall (the spout side), +z out of the enclosure. Nothing is allocated per frame.
import * as THREE from 'three';
import { PLANET_RADIUS as R, PUMPS } from '../config.js';
import { createSwirl } from './swirl.js';
import { inDetail } from './detailRange.js';
import { visualLevel } from '../game/wall.js';
import { pumpDir, pumpFootHeight } from '../game/pump.js';

const lam = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
const REAL = { iron: lam('#5d6a73'), dark: lam('#343d43'), red: lam('#d0382c'), wood: lam('#b98349'), brass: lam('#d3a845'),
  rubber: lam('#2a2c2e'), orange: lam('#e8742a'), orangeD: lam('#b4511a'), steel: lam('#aab4ba'), cordRed: lam('#c23a30'),
  glass: new THREE.MeshLambertMaterial({ color: '#b9d6de', transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide }), sandFuel: new THREE.MeshLambertMaterial({ color: '#c9780f', emissive: '#4a2204' }) }; // sandFuel: the amber fuel in the tank
const SEA = '#9cc9bd';
const CANVAS_DRY = new THREE.Color('#d6c99f'), CANVAS_WET = new THREE.Color('#9fb3a2');
const HANDLE_REST = -0.42, HANDLE_MID = -0.08, HANDLE_AMP = 0.34, STROKE_HZ = 1.7; // radians about the pivot; strokes per second
const PEDAL = { up: 0.62, mid: 0.38, amp: 0.24, hz: 2.1, pivotX: -0.52, pivotY: 0.11, len: 0.6, bellowsX: -0.2, h0: 0.24, base: 0.07 }; // the foot pump's pedal (radians about its hinge) and bellows
const SPOUTS = { hand: { x: 0.36, y: 0.33 }, foot: { x: 0.36, y: 0.4 }, motor: { x: 0.4, y: 0.365 }, motor2: { x: 0.42, y: 0.365 } }; // where the water leaves the spout
const SACK_K = { hand: 1, foot: 1.15, motor: 1.3, motor2: 1.45 }; // the sack drawn bigger for the bigger pumps
const HOSE2 = { x: [-0.06, 0.06] }; // the double pump's two intake stubs: where along the wall (from the pump head) each hose starts
const SMOKE = { n: 5, life: 1.5, tip: { x: -0.14, y: 0.52, z: 0.1 } };
const TANK1 = { HX: -0.38, HY0: 0.34, HH: 0.15 }; // the motor pump's fuel tank (in its engine's frame)
const bell = (t) => Math.sin(Math.max(0, Math.min(1, t)) * Math.PI);
const adder = (g) => (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); parent.add(o); return o; };

/** The hand pump itself (no sack, no hose) with its parts given by `m` (real materials, or one see-through ghost material). */
function buildHand(m) {
  const g = new THREE.Group(), add = adder(g);
  add(new THREE.CylinderGeometry(0.17, 0.2, 0.06, 10), m.dark, 0, 0.03, 0); // foot plate
  add(new THREE.CylinderGeometry(0.066, 0.082, 0.5, 10), m.iron, 0, 0.31, 0); // the barrel
  for (const y of [0.15, 0.5]) add(new THREE.CylinderGeometry(0.095, 0.095, 0.035, 10), m.dark, 0, y, 0); // collars
  add(new THREE.BoxGeometry(0.17, 0.12, 0.13), m.iron, 0.01, 0.6, 0); // the head
  add(new THREE.SphereGeometry(0.075, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), m.iron, 0, 0.66, 0); // domed top
  for (const sz of [-1, 1]) add(new THREE.BoxGeometry(0.07, 0.09, 0.025), m.dark, 0, 0.67, sz * 0.055); // the pivot lugs
  // the spout: out of the barrel, curving over and down
  const SPOUT = SPOUTS.hand;
  add(new THREE.CylinderGeometry(0.032, 0.036, 0.3, 8), m.iron, 0.2, 0.42, 0, 0, 0, Math.PI / 2);
  add(new THREE.SphereGeometry(0.04, 8, 6), m.iron, SPOUT.x - 0.01, 0.4, 0);
  add(new THREE.CylinderGeometry(0.03, 0.022, 0.085, 8), m.iron, SPOUT.x, 0.36, 0);
  add(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 8), m.brass, SPOUT.x, 0.318, 0);
  // the lever: a long arm on a pivot, a wooden grip at the far end, a short tail on the spout side
  const handle = new THREE.Group(); handle.position.set(0, 0.67, 0); g.add(handle);
  add(new THREE.BoxGeometry(0.8, 0.036, 0.03), m.red, -0.37, 0, 0, 0, 0, 0, handle);
  add(new THREE.BoxGeometry(0.14, 0.04, 0.034), m.red, 0.07, 0, 0, 0, 0, 0, handle);
  add(new THREE.CylinderGeometry(0.024, 0.024, 0.15, 8), m.wood, -0.79, 0, 0, Math.PI / 2, 0, 0, handle); // the grip, across the arm
  add(new THREE.CylinderGeometry(0.014, 0.014, 0.05, 6), m.brass, 0, 0, 0, Math.PI / 2, 0, 0, handle); // the pivot pin
  handle.rotation.z = HANDLE_REST;
  let phase = 0, angle = HANDLE_REST;
  return {
    group: g,
    /** Advance; `on` = the handle is being worked. Returns the water push 0..1 (the down stroke). */
    tick(dt, on) {
      if (on) phase += dt * Math.PI * 2 * STROKE_HZ;
      const target = on ? HANDLE_MID + HANDLE_AMP * Math.sin(phase) : HANDLE_REST;
      angle += (target - angle) * Math.min(1, dt * (on ? 30 : 8));
      handle.rotation.z = angle;
      return on ? Math.max(0, Math.cos(phase)) : 0; // the arm end goes down while cos(phase) > 0
    },
    stroke(on) { return { on, lever: Math.sin(phase), stomp: 0 }; },
  };
}

/** The foot pump: a wooden sledge, a round accordion bellows of dark rubber under a big hinged pedal, a riser pipe over to the spout. */
function buildFoot(m) {
  const g = new THREE.Group(), add = adder(g);
  add(new THREE.BoxGeometry(0.84, 0.05, 0.42), m.wood, -0.2, 0.025, 0); // the base
  for (const x of [-0.5, 0.05]) add(new THREE.BoxGeometry(0.05, 0.058, 0.44), m.dark, x, 0.027, 0); // iron cross straps
  for (const sz of [-1, 1]) add(new THREE.BoxGeometry(0.05, 0.12, 0.03), m.dark, PEDAL.pivotX, 0.1, sz * 0.14); // hinge brackets
  add(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 12), m.dark, PEDAL.bellowsX, 0.06, 0); // the bellows' flange
  // the bellows: a stack of rings (wide, narrow, ...) scaled in height as the pedal presses it
  const bellows = new THREE.Group(); bellows.position.set(PEDAL.bellowsX, PEDAL.base, 0); g.add(bellows);
  const rings = 6, rh = PEDAL.h0 / rings;
  for (let i = 0; i < rings; i++) add(new THREE.CylinderGeometry(i % 2 ? 0.115 : 0.15, i % 2 ? 0.15 : 0.115, rh, 12), m.rubber, 0, rh * (i + 0.5), 0, 0, 0, 0, bellows);
  const cap = add(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 10), m.steel, PEDAL.bellowsX, PEDAL.base + PEDAL.h0, 0); // the bellows' top plate (follows the pedal)
  // the pedal: a big board hinged at the back, a rubber tread on top, its toe reaching the riser
  const pedal = new THREE.Group(); pedal.position.set(PEDAL.pivotX, PEDAL.pivotY, 0); g.add(pedal);
  add(new THREE.BoxGeometry(PEDAL.len, 0.035, 0.32), m.wood, PEDAL.len / 2, 0, 0, 0, 0, 0, pedal);
  add(new THREE.BoxGeometry(PEDAL.len - 0.2, 0.014, 0.26), m.rubber, PEDAL.len / 2 + 0.04, 0.024, 0, 0, 0, 0, pedal); // the tread
  for (const x of [0.2, 0.31, 0.42]) add(new THREE.BoxGeometry(0.02, 0.012, 0.26), m.steel, x + 0.04, 0.032, 0, 0, 0, 0, pedal); // grip ribs
  add(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 8), m.brass, 0, 0, 0, Math.PI / 2, 0, 0, pedal); // the hinge pin
  // the pipe: out of the bellows' foot, up a riser, over to the spout
  const S = SPOUTS.foot, RX = 0.1;
  add(new THREE.CylinderGeometry(0.03, 0.03, RX - PEDAL.bellowsX, 8), m.iron, (RX + PEDAL.bellowsX) / 2, 0.11, 0, 0, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.36, 8), m.iron, RX, 0.29, 0);
  add(new THREE.SphereGeometry(0.04, 8, 6), m.iron, RX, 0.47, 0);
  add(new THREE.CylinderGeometry(0.028, 0.028, S.x - RX, 8), m.iron, (S.x + RX) / 2, 0.47, 0, 0, 0, Math.PI / 2);
  add(new THREE.SphereGeometry(0.036, 8, 6), m.iron, S.x, 0.47, 0);
  add(new THREE.CylinderGeometry(0.03, 0.022, 0.07, 8), m.iron, S.x, 0.43, 0);
  add(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 8), m.brass, S.x, S.y - 0.002, 0);
  let phase = 0, theta = PEDAL.up, depth = 0;
  const pose = () => {
    pedal.rotation.z = theta;
    const plateY = PEDAL.pivotY + (PEDAL.bellowsX - PEDAL.pivotX) * Math.tan(theta) - 0.02 / Math.cos(theta); // under the pedal at the bellows
    const h = Math.max(0.03, plateY - 0.015 - PEDAL.base);
    bellows.scale.y = h / PEDAL.h0; cap.position.y = PEDAL.base + h + 0.012;
    depth = Math.max(0, Math.min(1, (PEDAL.up - theta) / (PEDAL.up - (PEDAL.mid - PEDAL.amp))));
  };
  pose();
  return {
    group: g,
    tick(dt, on) {
      if (on) phase += dt * Math.PI * 2 * PEDAL.hz;
      const target = on ? PEDAL.mid + PEDAL.amp * Math.sin(phase) : PEDAL.up;
      theta += (target - theta) * Math.min(1, dt * (on ? 30 : 8));
      pose();
      return on ? Math.max(0, -Math.cos(phase)) : 0; // the pedal goes down while cos(phase) < 0: the bellows squash and push
    },
    stroke(on) { return { on: false, lever: 0, stomp: on ? depth : 0 }; },
  };
}

/** One orange engine (crankcase, block, fins, air filter, starter with its cord, exhaust, flywheel) added to `parent`; `withTank` adds the single
 *  glass fuel tank on top (the double pump has one shared tank instead). Returns the parts the pump animates. */
function buildEngine(m, real, withTank, parent, add) {
  const engine = new THREE.Group(); parent.add(engine);
  add(new THREE.BoxGeometry(0.38, 0.1, 0.3), m.orangeD, -0.3, 0.09, 0, 0, 0, 0, engine); // crankcase
  add(new THREE.BoxGeometry(0.34, 0.2, 0.28), m.orange, -0.3, 0.24, 0, 0, 0, 0, engine); // the engine block
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.2, 0.012, 0.24), m.orangeD, -0.2, 0.355 + i * 0.026, 0, 0, 0, 0, engine); // cooling fins on the head
  add(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 10), m.dark, -0.2, 0.455, 0, 0, 0, 0, engine); // air filter
  // the starter: a recoil housing at the back with a cord and a red T-handle that gets pulled
  add(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 10), m.red, -0.5, 0.24, 0, 0, 0, Math.PI / 2, engine);
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 6), m.steel, -0.535, 0.24, 0, 0, 0, Math.PI / 2, engine);
  const cord = new THREE.Mesh(new THREE.BoxGeometry(1, 0.012, 0.012), m.cordRed); engine.add(cord);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.09), m.cordRed); engine.add(grip);
  // the exhaust: a pipe up from the head with a muffler can
  add(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 6), m.dark, SMOKE.tip.x, 0.42, SMOKE.tip.z, 0, 0, 0, engine);
  add(new THREE.CylinderGeometry(0.04, 0.04, 0.11, 8), m.iron, SMOKE.tip.x, 0.4, SMOKE.tip.z, 0, 0, 0, engine);
  add(new THREE.CylinderGeometry(0.024, 0.018, 0.03, 6), m.dark, SMOKE.tip.x, SMOKE.tip.y - 0.02, SMOKE.tip.z, 0, 0, 0, engine);
  let sandFuel = null;
  if (withTank) {
    // the fuel tank on top: a see-through funnel with a steel rim, the amber fuel inside shows how much is left
    const { HX, HY0, HH } = TANK1;
    add(new THREE.CylinderGeometry(0.085, 0.05, HH, 10, 1, true), m.glass, HX, HY0 + HH / 2, 0, 0, 0, 0, engine);
    add(new THREE.TorusGeometry(0.085, 0.009, 4, 12), m.steel, HX, HY0 + HH, 0, Math.PI / 2, 0, 0, engine);
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 10), m.steel, HX, HY0 - 0.005, 0, 0, 0, 0, engine);
    sandFuel = real ? add(new THREE.CylinderGeometry(0.0825, 0.05, HH - 0.01, 10), m.sandFuel, HX, HY0 + HH / 2, 0, 0, 0, 0, engine) : null;

  }
  // the flywheel on the side: spokes and a bright mark, spinning while it runs; a small pulley on the pump head turns with it
  const fly = new THREE.Group(); fly.position.set(-0.3, 0.2, 0.18); engine.add(fly);
  add(new THREE.CylinderGeometry(0.115, 0.115, 0.035, 14), m.dark, 0, 0, 0, Math.PI / 2, 0, 0, fly);
  for (const a of [0, Math.PI / 2]) add(new THREE.BoxGeometry(0.2, 0.05, 0.045), m.steel, 0, 0, 0, 0, 0, a + 0.3, fly);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 8), m.brass, 0, 0, 0.012, Math.PI / 2, 0, 0, fly);
  add(new THREE.BoxGeometry(0.03, 0.03, 0.05), m.red, 0.085, 0, 0.002, 0, 0, 0, fly);
  const poseCord = (ext) => { cord.scale.x = 0.07 + ext; cord.position.set(-0.535 - cord.scale.x / 2, 0.24, 0); grip.position.set(-0.535 - cord.scale.x, 0.24, 0); };
  return { engine, fly, poseCord, sandFuel };
}

/** The motor pump: an orange engine on a frame, a pull-cord starter, a spinning flywheel, an exhaust pipe (grey puffs while it runs),
 *  a glass fuel tank whose amber level shows the fuel, a pump head with a spout. `setFuel(0..1)`; the puffs live in createPumpStation (reused meshes). */
function buildMotor(m, real) {
  const g = new THREE.Group(), add = adder(g);
  add(new THREE.BoxGeometry(0.96, 0.04, 0.44), m.dark, -0.2, 0.02, 0); // the frame
  for (const x of [-0.6, -0.4, -0.04]) add(new THREE.BoxGeometry(0.05, 0.06, 0.46), m.iron, x, 0.03, 0); // cross bars
  const E = buildEngine(m, real, true, g, add), { engine, fly, sandFuel } = E, poseCord = E.poseCord;
  // the pump head and its spout
  const S = SPOUTS.motor, PX = 0.03;
  add(new THREE.BoxGeometry(0.18, 0.14, 0.16), m.iron, PX, 0.11, 0);
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 6), m.steel, -0.07, 0.17, 0.09, Math.PI / 2, 0, 0); // the drive shaft stub
  const pulley = new THREE.Group(); pulley.position.set(PX, 0.17, 0.1); g.add(pulley);
  add(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 10), m.dark, 0, 0, 0, Math.PI / 2, 0, 0, pulley);
  add(new THREE.BoxGeometry(0.09, 0.012, 0.034), m.steel, 0, 0, 0.002, 0, 0, 0, pulley);
  add(new THREE.CylinderGeometry(0.03, 0.03, S.y - 0.18, 8), m.iron, PX, 0.18 + (S.y - 0.18) / 2 + 0.02, 0);
  add(new THREE.SphereGeometry(0.04, 8, 6), m.iron, PX, S.y + 0.045, 0);
  add(new THREE.CylinderGeometry(0.028, 0.028, S.x - PX, 8), m.iron, (S.x + PX) / 2, S.y + 0.045, 0, 0, 0, Math.PI / 2);
  add(new THREE.SphereGeometry(0.036, 8, 6), m.iron, S.x, S.y + 0.045, 0);
  add(new THREE.CylinderGeometry(0.03, 0.022, 0.05, 8), m.iron, S.x, S.y + 0.02, 0);
  add(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 8), m.brass, S.x, S.y - 0.008, 0);
  let spin = 0, w = 0, pullT = 9, wasOn = false;
  poseCord(0);
  const setFuel = (f) => {
    if (!sandFuel) return;
    sandFuel.visible = f > 0.005;
    sandFuel.scale.set(0.8 + 0.2 * f, Math.max(0.02, f), 0.8 + 0.2 * f); sandFuel.position.y = TANK1.HY0 + 0.005 + (TANK1.HH - 0.01) * f / 2;
  };
  return {
    group: g, setFuel,
    tick(dt, on, clock) {
      if (on && !wasOn) pullT = 0; // starting: the cord gets pulled
      wasOn = on; pullT += dt;
      w += ((on ? 30 : 0) - w) * Math.min(1, dt * (on ? 4 : 1.5)); // the flywheel spins up and coasts down
      spin += w * dt; fly.rotation.z = spin; pulley.rotation.z = spin * 2.4;
      poseCord(pullT < 0.5 ? 0.16 * bell(pullT / 0.5) : 0);
      const shake = on ? 1 : w / 30;
      engine.position.set(0, Math.sin(clock * 83) * 0.0018 * shake, Math.sin(clock * 71) * 0.0014 * shake);
      engine.rotation.z = Math.sin(clock * 67) * 0.004 * shake;
      return on ? 0.85 + 0.15 * Math.sin(clock * 17) : 0; // a steady flow
    },
    stroke() { return { on: false, lever: 0, stomp: 0 }; },
  };
}

/** The double motor pump: two orange engines side by side (across the wall top, the flywheels on the outer sides, a little smaller than the single
 *  engine so the pair fits the wall's 0.7 m top) on one longer steel frame, one shared amber fuel tank on top, a wide pump head with two intake
 *  stubs (two hoses run from them into the water) and one spout over the bigger sack. Same animation interface as buildMotor. */
const ENG2 = { k: 0.8, dz: 0.13, x: -0.03 }; // each engine: scale, distance of its centre from the middle, shift along the wall
const TANK2 = { x: -0.27, y: 0.4, h: 0.2, r1: 0.12, r0: 0.075 }; // the shared fuel tank (a funnel on a saddle over both engines)
function buildMotor2(m, real) {
  const g = new THREE.Group(), add = adder(g);
  add(new THREE.BoxGeometry(1.1, 0.04, 0.62), m.dark, -0.27, 0.02, 0); // the longer, wider frame
  for (const x of [-0.74, -0.5, -0.2, 0.0]) add(new THREE.BoxGeometry(0.05, 0.06, 0.64), m.iron, x, 0.03, 0); // cross bars
  for (const sz of [-1, 1]) add(new THREE.BoxGeometry(1.1, 0.05, 0.03), m.steel, -0.27, 0.045, sz * 0.31); // steel side rails
  const engines = [];
  for (const sz of [1, -1]) {
    const unit = new THREE.Group(); unit.position.set(ENG2.x, 0, sz * ENG2.dz); unit.scale.set(ENG2.k, ENG2.k, sz * ENG2.k); g.add(unit); // the -z one is mirrored: flywheel outwards
    engines.push(buildEngine(m, false, false, unit, add));
  }
  // the shared tank: a see-through funnel over both engines on a steel saddle, the amber fuel inside
  const T = TANK2;
  add(new THREE.BoxGeometry(0.3, 0.02, 0.34), m.steel, T.x, T.y - 0.015, 0); // saddle
  for (const sz of [-1, 1]) for (const dx of [-0.08, 0.08]) add(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 6), m.steel, T.x + dx, T.y - 0.07, sz * 0.1); // posts down to the engines
  add(new THREE.CylinderGeometry(T.r1, T.r0, T.h, 12, 1, true), m.glass, T.x, T.y + T.h / 2, 0);
  add(new THREE.TorusGeometry(T.r1, 0.01, 4, 14), m.steel, T.x, T.y + T.h, 0, Math.PI / 2, 0, 0);
  add(new THREE.CylinderGeometry(T.r0, T.r0, 0.02, 12), m.steel, T.x, T.y, 0);
  const sandFuel = real ? add(new THREE.CylinderGeometry(T.r1 - 0.0075, T.r0, T.h - 0.012, 12), m.sandFuel, T.x, T.y + T.h / 2, 0) : null;
  // the pump head (wide, across both engines), a pulley on each side, two intake stubs on the enclosure side, one spout
  const S = SPOUTS.motor2, PX = 0.03;
  add(new THREE.BoxGeometry(0.18, 0.14, 0.4), m.iron, PX, 0.11, 0);
  const pulleys = [];
  for (const sz of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.025, 0.025, 0.12, 6), m.steel, -0.07, 0.17, sz * 0.2, Math.PI / 2, 0, 0);
    const pulley = new THREE.Group(); pulley.position.set(PX, 0.17, sz * 0.21); g.add(pulley); pulleys.push(pulley);
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 10), m.dark, 0, 0, 0, Math.PI / 2, 0, 0, pulley);
    add(new THREE.BoxGeometry(0.09, 0.012, 0.034), m.steel, 0, 0, 0.002, 0, 0, 0, pulley);
  }
  for (const x of HOSE2.x) { add(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8), m.dark, PX + x, 0.09, -0.3, Math.PI / 2, 0, 0); add(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 8), m.steel, PX + x, 0.09, -0.4, Math.PI / 2, 0, 0); } // intake stubs (the hoses clamp on here)
  add(new THREE.CylinderGeometry(0.034, 0.034, S.y - 0.18, 8), m.iron, PX, 0.18 + (S.y - 0.18) / 2 + 0.02, 0);
  add(new THREE.SphereGeometry(0.045, 8, 6), m.iron, PX, S.y + 0.045, 0);
  add(new THREE.CylinderGeometry(0.032, 0.032, S.x - PX, 8), m.iron, (S.x + PX) / 2, S.y + 0.045, 0, 0, 0, Math.PI / 2);
  add(new THREE.SphereGeometry(0.04, 8, 6), m.iron, S.x, S.y + 0.045, 0);
  add(new THREE.CylinderGeometry(0.036, 0.026, 0.05, 8), m.iron, S.x, S.y + 0.02, 0);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 8), m.brass, S.x, S.y - 0.008, 0);
  let spin = 0, w = 0, pullT = 9, wasOn = false;
  for (const e of engines) e.poseCord(0);
  const setFuel = (f) => {
    if (!sandFuel) return;
    sandFuel.visible = f > 0.005;
    sandFuel.scale.set(0.85 + 0.15 * f, Math.max(0.02, f), 0.85 + 0.15 * f); sandFuel.position.y = T.y + 0.006 + (T.h - 0.012) * f / 2;
  };
  return {
    group: g, setFuel,
    tick(dt, on, clock) {
      if (on && !wasOn) pullT = 0;
      wasOn = on; pullT += dt;
      w += ((on ? 30 : 0) - w) * Math.min(1, dt * (on ? 4 : 1.5));
      spin += w * dt;
      const shake = on ? 1 : w / 30;
      engines.forEach((e, i) => {
        e.fly.rotation.z = spin * (i ? -1 : 1); pulleys[i].rotation.z = spin * 2.4;
        e.poseCord(pullT < 0.5 ? 0.16 * bell((pullT - i * 0.12) / 0.5) : 0);
        e.engine.position.set(0, Math.sin(clock * 83 + i * 2) * 0.0018 * shake, Math.sin(clock * 71 + i) * 0.0014 * shake);
        e.engine.rotation.z = Math.sin(clock * 67 + i * 1.3) * 0.004 * shake;
      });
      return on ? 0.9 + 0.1 * Math.sin(clock * 17) : 0;
    },
    stroke() { return { on: false, lever: 0, stomp: 0 }; },
  };
}
const BUILD = { hand: buildHand, foot: buildFoot, motor: buildMotor, motor2: buildMotor2 };

/** A tube through a list of Vector3 points (relative to the pump's foot), rebuilt whenever the water level moves. */
function hoseGeometry(v) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v, false, 'centripetal'), 44, 0.026, 6, false);
}

/** The pump itself without its sack or hose (the same model as the placed one), for the pump you carry in your hand: { group, spout }. */
export function buildPumpModel(kind) { return { group: BUILD[kind](REAL, true).group, spout: SPOUTS[kind] }; }

export function createPumpStation(scene, hf) {
  // --- the real pump + sack + hose ---
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  // the three models (only the one of the pump you own is shown): hand, foot and motor
  const models = { hand: BUILD.hand(REAL), foot: BUILD.foot(REAL), motor: BUILD.motor(REAL, true), motor2: BUILD.motor2(REAL, true) };
  let kind = 'hand', spout = SPOUTS.hand, sackK = 1;
  for (const k in models) models[k].group.visible = k === kind;
  // the sack: a canvas bladder lying on the wall top under the spout; its size and colour show how full it is
  const sackMat = new THREE.MeshLambertMaterial({ color: CANVAS_DRY.clone(), flatShading: true });
  const sack = new THREE.Group(); sack.position.set(spout.x, 0, 0); root.add(sack);
  const bag = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), sackMat); sack.add(bag);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.05, 8), sackMat); sack.add(neck);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.008, 4, 8), REAL.dark); tie.rotation.x = Math.PI / 2; sack.add(tie);
  // water coming out of the spout: a stream and a few drops (only in the pulses of the down stroke)
  const seaMat = new THREE.MeshLambertMaterial({ color: SEA, transparent: true, opacity: 0.9 });
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.018, 1, 6), seaMat); stream.visible = false; root.add(stream);
  const DROPS = 6, dropGeo = new THREE.IcosahedronGeometry(0.03, 0), drops = [];
  for (let i = 0; i < DROPS; i++) { const d = new THREE.Mesh(dropGeo, seaMat); d.visible = false; root.add(d); drops.push(d); }
  // the intake hoses (one; the double pump has two) with a strainer on each end
  const hoseMat = new THREE.MeshLambertMaterial({ color: '#3d4a47', flatShading: true }), strainerMat = new THREE.MeshLambertMaterial({ color: '#98a3a8', flatShading: true });
  const hoses = [0, 1].map(() => {
    const hose = new THREE.Mesh(new THREE.BufferGeometry(), hoseMat); hose.frustumCulled = false; root.add(hose);
    const strainer = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.13, 8), strainerMat); root.add(strainer);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 8), REAL.dark); strainer.add(cap); cap.position.y = 0.075;
    return { hose, strainer };
  });
  const swirls = [0, 1].map(() => createSwirl(root, { kind: 'water' })), _sw = new THREE.Vector3(), _su = new THREE.Vector3(); // one suction swirl per hose end

  // --- the ghost ---
  const ghostMat = new THREE.MeshBasicMaterial({ color: '#7ee08a', transparent: true, opacity: 0.45, depthWrite: false });
  const ghostMats = new Proxy({}, { get: () => ghostMat }); // every part of the ghost is the one see-through material
  const ghost = new THREE.Group(); ghost.visible = false; scene.add(ghost);
  const ghosts = { hand: BUILD.hand(ghostMats), foot: BUILD.foot(ghostMats), motor: BUILD.motor(ghostMats, false), motor2: BUILD.motor2(ghostMats, false) };
  for (const k in ghosts) { ghosts[k].group.visible = k === kind; ghost.add(ghosts[k].group); }
  const ghostSack = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), ghostMat); ghostSack.position.set(spout.x, 0.06, 0); ghostSack.scale.set(0.9, 0.35, 0.9); ghost.add(ghostSack);
  ghost.traverse((o) => { if (o.isMesh) o.renderOrder = 4; });
  const GOOD = new THREE.Color('#7ee08a'), BAD = new THREE.Color('#ff6a5a');

  // --- state ---
  let wall = null, placed = null, base = new THREE.Vector3(), up = new THREE.Vector3(), inward = new THREE.Vector3(), side = new THREE.Vector3(), inZ = new THREE.Vector3(), reach = 3, groundH = 0.6;
  const isMotorLook = () => kind === 'motor' || kind === 'motor2';
  let hoseLevel = NaN, pumpingNow = false, clock = 0, gush = 0;
  const _x = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4(), _d = { x: 0, y: 0, z: 0 }, _t = new THREE.Vector3();

  /** Put a group on the wall at the pump's spot: up = the planet's up there, +z out of the enclosure, +x along the wall. */
  function frame(g, w, p) {
    pumpDir(w, p, _d);
    const h = pumpFootHeight(hf.groundHeight(_d)); // always on the drawn wall top, also once the inside is filled with sand
    up.set(_d.x, _d.y, _d.z);
    _z.set(w.t1.x * Math.cos(p.n) + w.t2.x * Math.sin(p.n), w.t1.y * Math.cos(p.n) + w.t2.y * Math.sin(p.n), w.t1.z * Math.cos(p.n) + w.t2.z * Math.sin(p.n));
    _z.addScaledVector(up, -_z.dot(up)).normalize();
    _x.crossVectors(up, _z);
    _m.makeBasis(_x, up, _z).setPosition(up.clone().multiplyScalar(R + h));
    g.matrixAutoUpdate = false; g.matrix.copy(_m); g.matrixWorldNeedsUpdate = true;
    return h;
  }
  const _hp = new THREE.Vector3();
  let hoseGround = 0, hoseCheck = 0;
  /** The ground height under the hose's far end (a cheap check for sand thrown under it). */
  function hoseSignature() {
    if (!wall || !placed) return 0;
    const L = Math.hypot(placed.x, placed.y), mid = Math.max(1.2, L * 0.55);
    let sum = 0;
    for (const t of [0.8, mid, Math.max(mid + 0.2, L - 0.1)]) sum += hf.baseGroundHeight(_hp.copy(base).addScaledVector(inward, t).normalize());
    return sum;
  }
  function buildHose() {
    if (!wall || !placed) return;
    const dropM = Math.max(0.35, groundH - (hoseLevel + 0)); // metres from the pump's foot level down to the water
    const L = Math.hypot(placed.x, placed.y);
    // inward = toward the centre of the enclosure along the ground (the pump's foot to the middle)
    inward.set(-(wall.t1.x * placed.x + wall.t2.x * placed.y), -(wall.t1.y * placed.x + wall.t2.y * placed.y), -(wall.t1.z * placed.x + wall.t2.z * placed.y));
    inward.addScaledVector(up, -inward.dot(up)).normalize();
    side.crossVectors(inward, up).normalize(); // along the wall (the pump frame's +x)
    const mid = Math.max(1.2, L * 0.55), n = kind === 'motor2' ? 2 : 1;
    hoseGround = hoseSignature();
    for (let k = 0; k < 2; k++) {
      const { hose, strainer } = hoses[k];
      hose.visible = strainer.visible = k < n;
      if (k >= n) continue;
      // [s along the way in, h up, l along the wall]; the double pump's second hose is a little shorter and ends to the other side
      let pts;
      if (n === 1) pts = [[0.07, 0.13, 0], [0.3, 0.24, 0], [0.52, 0.2, 0], [0.64, -0.08 - dropM * 0.25, 0], [0.78, -dropM * 0.7, 0], [1.0, -dropM + 0.05, 0], [mid, -dropM + 0.02, 0], [Math.max(mid + 0.2, L - 0.1), -dropM - 0.03, 0]];
      else {
        const l0 = 0.03 + HOSE2.x[k], sg = k ? -1 : 1, sh = k ? 0.78 : 1; // the far hose ends closer to the pump, the near one in the middle
        pts = [[0.4, 0.09, l0], [0.52, 0.22, l0], [0.66, 0.2, l0 + sg * 0.03], [0.78, -0.06 - dropM * 0.25, l0 + sg * 0.05], [0.92, -dropM * 0.7, l0 + sg * 0.09], [1.1, -dropM + 0.05, l0 + sg * 0.14],
          [mid * sh + 0.1, -dropM + 0.02, l0 + sg * 0.2], [Math.max(mid * sh + 0.3, (L - 0.1) * sh), -dropM - 0.03, l0 + sg * 0.26]];
      }
      // never through the sand: where the inside is filled (or the floor is higher than the water), the hose lies on top of it
      for (let i = 3; i < pts.length; i++) {
        const q = _hp.copy(base).addScaledVector(inward, pts[i][0]).addScaledVector(side, pts[i][2]).normalize();
        const surf = hf.baseGroundHeight(q) - groundH + 0.03; // the ground there, relative to the pump's foot
        if (pts[i][1] < surf) pts[i][1] = surf;
      }
      // the double pump's hoses leave straight out of its intake stubs (the wall's normal) and bend to the way in further out
      const v = pts.map(([s, h, l]) => {
        const t = n === 1 ? 1 : Math.max(0, Math.min(1, (s - 0.5) / 0.5));
        _t.copy(inZ).lerp(inward, t).normalize();
        return new THREE.Vector3().addScaledVector(_t, s).addScaledVector(up, h).addScaledVector(side, l);
      });
      hose.geometry.dispose();
      hose.geometry = hoseGeometry(v);
      // the strainer on the end, lying along the last stretch of hose and half under the surface
      const e = v[v.length - 1];
      strainer.position.copy(e).addScaledVector(up, -0.01);
      strainer.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _t.copy(e).sub(v[v.length - 2]).normalize());
      // everything in `root` is in the pump frame's parent (the world): the hose is world-oriented, placed at the foot
      hose.position.copy(base); strainer.position.add(base);
    }
  }
  function setPlaced(w, p) {
    wall = w; placed = p && w ? p : null;
    root.visible = !!placed;
    if (!placed) return;
    groundH = frame(frameHolder, w, p);
    base.setFromMatrixPosition(frameHolder.matrix);
    inZ.copy(_z).negate(); // the wall's normal, pointing into the enclosure
    hoseLevel = NaN; // rebuild the hose
  }
  // the pump, sack, stream and drops live in `frameHolder` (the pump frame); the hose and strainer live in the world
  const frameHolder = new THREE.Group(); root.add(frameHolder);
  frameHolder.add(models.hand.group, models.foot.group, models.motor.group, models.motor2.group, sack, stream, drops[0], drops[1], drops[2], drops[3], drops[4], drops[5]);

  // --- smoke: a few grey puffs that rise from the exhaust while the engine runs (reused, nothing allocated per frame) ---
  // The double pump has two exhausts (5 puffs each: 10 sprites in all, the single motor uses the first 5).
  const puffGeo = new THREE.IcosahedronGeometry(0.05, 0), puffs = [];
  for (let i = 0; i < SMOKE.n * 2; i++) {
    const mat = new THREE.MeshLambertMaterial({ color: '#6c7276', transparent: true, opacity: 0, depthWrite: false, flatShading: true });
    const mesh = new THREE.Mesh(puffGeo, mat); mesh.visible = false; frameHolder.add(mesh); puffs.push({ mesh, age: SMOKE.life, seed: i * 1.7 });
  }
  const tips = { motor: [SMOKE.tip], motor2: [0, 1].map((i) => ({ x: ENG2.x - 0.14 * ENG2.k, y: SMOKE.tip.y * ENG2.k, z: (i ? -1 : 1) * (ENG2.dz + SMOKE.tip.z * ENG2.k) })) }; // exhaust tips in the pump frame
  let smokeTimer = [0, 0];
  function updateSmoke(dt, running) {
    const ts = tips[kind] || tips.motor;
    const seen = inDetail(frameHolder);
    puffs.forEach((p, i) => {
      const e = Math.floor(i / SMOKE.n), tip = ts[e], on = !!tip && running;
      if (e === 0) smokeTimer[0] -= i === 0 ? dt : 0; else smokeTimer[1] -= i === SMOKE.n ? dt : 0;
      if (p.age < SMOKE.life) p.age += dt;
      else if (on && smokeTimer[e] <= 0) { p.age = 0; smokeTimer[e] = SMOKE.life / SMOKE.n; } // a free puff starts (one every life / n seconds per exhaust)
      const t = p.age / SMOKE.life, live = t < 1 && !!tip;
      p.mesh.visible = live && seen;
      if (!live) return;
      const k = ts.length > 1 ? ENG2.k : 1;
      p.mesh.position.set(tip.x + 0.16 * t + Math.sin(p.seed + t * 5) * 0.02, tip.y + 0.55 * t, tip.z + 0.05 * t + Math.cos(p.seed + t * 4) * 0.02);
      p.mesh.scale.setScalar((0.5 + 2 * t) * k);
      p.mesh.material.opacity = 0.8 * (1 - t) * Math.min(1, t * 8);
    });
  }

  return {
    setPlaced,
    /** Which pump of the ladder you own (1..5): the model, the sack's size and the ghost follow it. */
    setStep(n) {
      kind = (PUMPS[Math.max(1, Math.min(PUMPS.length, n)) - 1] || PUMPS[0]).look;
      spout = SPOUTS[kind]; sackK = SACK_K[kind];
      for (const k in models) { models[k].group.visible = k === kind; ghosts[k].group.visible = k === kind; }
      hoseLevel = NaN; // the hoses follow the model (one or two)
      sack.position.x = spout.x; sack.scale.setScalar(sackK); ghostSack.position.x = spout.x; ghostSack.scale.set(0.9 * sackK, 0.35 * sackK, 0.9 * sackK);
    },
    /** Show the placement ghost at `spot` (from pumpSpot; green when spot.valid), or hide it with null. */
    setGhost(w, spot) {
      ghost.visible = !!(w && spot);
      if (!ghost.visible) return;
      ghostMat.color.copy(spot.valid ? GOOD : BAD);
      frame(ghost, w, spot);
    },
    /** Every frame: wall (for the water level), how full the sack is (sips) and its size, whether the handle / pedal is being worked
     *  (`pumping`), whether a motor runs, and a motor's fuel (0..1 of its hopper). */
    update(dt, { w, sackSips = 0, sackMax = 20, pumping = false, running = false, fuel = 0 }) {
      if (!placed || !w) { pumpingNow = false; for (const s of swirls) s.update(dt, false); return; }
      clock += dt;
      const model = models[kind], on = isMotorLook() ? running : pumping;
      pumpingNow = pumping;
      if (isMotorLook()) { model.setFuel(fuel); }
      const push = model.tick(dt, on, clock);
      gush += (push - gush) * Math.min(1, dt * 30);
      if (isMotorLook()) updateSmoke(dt, running);
      const f = Math.max(0, Math.min(1, sackSips / sackMax));
      const pulse = on ? 0.03 * Math.sin(clock * Math.PI * 2 * 3.4) : 0;
      const sx = 0.55 + 0.5 * f + pulse, sy = 0.16 + 0.86 * f + pulse * 0.5;
      bag.scale.set(sx, sy, sx); bag.position.y = 0.2 * sy - 0.012;
      neck.position.y = 0.4 * sy - 0.02; tie.position.y = neck.position.y + 0.02;
      sackMat.color.copy(CANVAS_DRY).lerp(CANVAS_WET, f * 0.9);
      const top = 0.4 * sy * sackK + 0.04;
      stream.visible = gush > 0.08 && f < 1 - 1e-6;
      if (stream.visible) {
        const hgt = Math.max(0.02, spout.y - top - 0.02);
        stream.scale.set(0.6 + 0.8 * gush, hgt, 0.6 + 0.8 * gush); stream.position.set(spout.x, spout.y - 0.02 - hgt / 2, 0);
      }
      for (let i = 0; i < DROPS; i++) {
        const d = drops[i], k = (clock * 2.6 + i / DROPS) % 1;
        d.visible = stream.visible && gush > 0.3;
        if (d.visible) d.position.set(spout.x + Math.sin(i * 2.1 + clock * 9) * 0.03 * k, top + 0.01 + Math.sin(k * Math.PI) * 0.07, Math.cos(i * 2.1) * 0.05 * k);
      }
      // the hose follows the inner water level
      const lv = visualLevel(w);
      // the suction swirl sits on the water at each hose's strainer end (only while pumping and where there is water)
      const nHose = kind === 'motor2' ? 2 : 1, swirlOn = on && w.water > 1e-6;
      for (let k = 0; k < 2; k++) {
        if (k < nHose) { _su.copy(hoses[k].strainer.position).normalize(); _sw.copy(_su).multiplyScalar(R + lv + 0.015); swirls[k].setAt(_sw, _su); }
        swirls[k].setStrength(isMotorLook() ? 1.35 : 1);
        swirls[k].update(dt, swirlOn && k < nHose);
      }
      if (!(Math.abs(lv - hoseLevel) < 0.003)) { hoseLevel = lv; buildHose(); }
      else if ((hoseCheck += dt) > 0.5) { hoseCheck = 0; if (Math.abs(hoseSignature() - hoseGround) > 0.01) buildHose(); } // sand thrown under it
    },
    /** For the first-person hand and camera: { on: the hand pump's lever is worked, lever: -1 (top) .. 1 (bottom), stomp: 0..1 how far the foot pedal is pressed }. */
    stroke() { return models[kind].stroke(pumpingNow); },
    /** The pump's foot in world coordinates (null when not placed). */
    position(out) { return placed ? out.copy(base) : null; },
  };
}
