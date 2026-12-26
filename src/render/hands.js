// First-person right hand in a work glove, drawn in its own small scene on top of the world (so it never
// clips into terrain). Poses: relaxed, pinching a little heap of sand, holding the mug. Animations: walk bob,
// switch (drop down / come back up), throw (flick, grains fly), drink (mug to the mouth, tilt).
import * as THREE from 'three';
import { MUG_SIPS } from '../config.js';
import { makeBagGeometry, makeStoneGeometry, makeSheetGeometry, makeBlockGeometry } from './wall.js';
import { modelGeometry, MODEL_MAT } from './treasureModels.js';
import { buildPumpModel } from './pumpStation.js';
import { keyGeometry, KEY_MAT } from './keyModel.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const HELD_SIZE = 0.075; // the longest side of a treasure find held in the hand (metres in the hand scene)
/** Seconds the right hand takes to dip to the sand bag at the hip and come back up with a handful before a throw (designer 2026-12-18). */
export const BAG_REACH = 0.18;
const PUMP_HOLD = new THREE.Vector3(-0.035, 0.015, 0); // the carried pump hangs from the fist by its bail, a little left so the arm does not hide it
const CAN_SCALE = [1, 1.12, 1.25, 1.4]; // the held can grows with the Fuel can upgrade
const CAN_RIG = { x: 0.2, y: -0.06, z: -0.5, rx: 0.6, ry: 0.7, rz: 0 }; // the wrist for the fuel can: palm down, back of the hand up
const CAN_HOLD = new THREE.Vector3(0, 0, 0); // the can hangs from the fist's grip: lift it into view
// The held hose end (water nozzle or sand vacuum; designer 2026-12-26: compact, low in the lower right, pointing forward, clear of the crosshair).
// x/y/z, rx/ry/rz: the wrist; pitch (up) / yaw (in toward the middle) / roll / scale: the nozzle in the fist.
const HOSE_RIG = { x: 0.33, y: -0.25, z: -0.66, rx: 0.55, ry: 0.55, rz: 0, pitch: 0.16, yaw: 0.3, roll: 0.05, scale: 0.78 };
// The rifle hold (a first-person view-model, camera space). hip: where the pistol grip sits; conv: the barrel points at (0, 0, -conv);
// aim (scope up): the gun turns straight ahead with the scope's eyepiece `eye` m in front of the eye and its axis `below` m under the
// crosshair. right/left: the hands' orientation in gun space (see the gun block in update); *Arm: where each forearm runs from the wrist
// (hand space); lGrip: the point of the left palm the handguard rests on (hand space); lAt: where that is on the gun (gun space).
const SCOPE_Y = 0.1; // the scope's axis height over the pistol grip (gun space)
const GUN_POSE = {
  hip: [0.16, -0.14, -0.42], conv: 1.0, convY: -0.06, scale: 1, eye: 0.17, below: 0.026,
  rRoll: 0.0, thumbYaw: 0.2, rArm: [1, 0.6, 1], rArmAim: [0.6, 1.3, 0.7], lArmAim: [0.5, 0.4, 1], lWrist: [-1, -0.3, 0.15], lArm: [0.5, 0.4, 1],
  lGrip: [0, -0.043, -0.07], rAt: [0.007, -0.06, 0.005], lAt: [0.005, 0.012, -0.215],
};
const PUMP_YAW = Math.PI * 0.82, CAN_YAW = -0.22; // how the carried pump / fuel can are turned toward the camera
const KEYHOLD = { rx: 0.2, ry: 0.5, rz: 0, bow: new THREE.Vector3(0, 0, 0.0), nudge: new THREE.Vector3(0.004, -0.006, 0.01) }; // key pose in the pinch (window.__keyhold to tune)
const KEY_CENTRE = new THREE.Vector3(0, -0.005, -0.055); // the middle of the key's shaft (the model lies along -z from its bow)
const FIND_FLY = 0.25; // seconds a picked-up find takes to fly from the ground into the hand

const GLOVE = new THREE.MeshLambertMaterial({ color: '#d6b883', flatShading: true }); // light canvas: back of the hand and fingers
const GLOVE_LEATHER = new THREE.MeshLambertMaterial({ color: '#8a5a30', flatShading: true }); // darker leather: palm pad, fingertip caps, knuckle strip
const GAUNTLET = new THREE.MeshLambertMaterial({ color: '#b0602f', flatShading: true, side: THREE.DoubleSide }); // flared cuff, muted orange canvas
const GAUNTLET_BAND = new THREE.MeshLambertMaterial({ color: '#5a3820', flatShading: true });
const STITCH = new THREE.MeshLambertMaterial({ color: '#7a5a34', flatShading: true });
const THREAD = new THREE.MeshLambertMaterial({ color: '#ead9a8', flatShading: true });
const SAND = new THREE.MeshLambertMaterial({ color: '#e9cf8f', flatShading: true });
const CLAY = new THREE.MeshLambertMaterial({ color: '#b8653f', flatShading: true });
const CLAY_IN = new THREE.MeshLambertMaterial({ color: '#7d3f24', flatShading: true, side: THREE.BackSide });
const WATER = new THREE.MeshLambertMaterial({ color: '#5fb6d9', transparent: true, opacity: 0.9 });
const SEAWATER = new THREE.MeshLambertMaterial({ color: '#76927f', transparent: true, opacity: 0.92 }); // seawater from the wall: grey-green, not clear blue

const SKIN = new THREE.MeshLambertMaterial({ color: '#e2b088', flatShading: true });
const SLEEVE = new THREE.MeshLambertMaterial({ color: '#4a87b5', flatShading: true });
// the suit cuffs (closet): the sleeve material is swapped by setLook({ suit }); the bands sit outside the cuff
const LIGHT_CUFF = new THREE.MeshLambertMaterial({ color: '#e0d2a8', flatShading: true });
const DESERT_CUFF = new THREE.MeshLambertMaterial({ color: '#a8935a', flatShading: true });
const LIGHT_BAND = new THREE.MeshLambertMaterial({ color: '#f4f1e8', flatShading: true });
const DESERT_STRAP = new THREE.MeshLambertMaterial({ color: '#5b3a1e', flatShading: true });
const SUIT_CUFF = { shirt: SLEEVE, light: LIGHT_CUFF, desert: DESERT_CUFF };
const ENAMEL = new THREE.MeshLambertMaterial({ color: '#3d7fc1', flatShading: true });
const ENAMEL_IN = new THREE.MeshLambertMaterial({ color: '#e9eef2', flatShading: true, side: THREE.BackSide });
const WHITE = new THREE.MeshLambertMaterial({ color: '#f2f4f5', flatShading: true });
const BOTTLE = new THREE.MeshLambertMaterial({ color: '#cfeefa', transparent: true, opacity: 0.45, depthWrite: false });
const CAP = new THREE.MeshLambertMaterial({ color: '#d9473a', flatShading: true });
const CANVAS = new THREE.MeshLambertMaterial({ color: '#7d8a4c', flatShading: true });
const LEATHER = new THREE.MeshLambertMaterial({ color: '#8a5432', flatShading: true });
const BURLAP = new THREE.MeshLambertMaterial({ color: '#c8a66e', flatShading: true });
const BURLAP_LIGHT = new THREE.MeshLambertMaterial({ color: '#e2c88f', flatShading: true });
const BAG_BURLAP = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#3a2a10', flatShading: true, vertexColors: true }); // vertex colours give the cloth its tone and a darker underside // sack cloth: a touch self-lit so it reads light even in shade
const ROPE = new THREE.MeshLambertMaterial({ color: '#6e5232', flatShading: true });
const METAL = new THREE.MeshLambertMaterial({ color: '#b9c2c8', flatShading: true });
const METAL_IN = new THREE.MeshLambertMaterial({ color: '#8e989f', flatShading: true, side: THREE.BackSide });
const WOOD = new THREE.MeshLambertMaterial({ color: '#a8743f', flatShading: true });
const TOY_RED = new THREE.MeshLambertMaterial({ color: '#e5483b', flatShading: true });
const TOY_BLUE = new THREE.MeshLambertMaterial({ color: '#2f8fdc', flatShading: true });
const TOY_YELLOW = new THREE.MeshLambertMaterial({ color: '#f5c933', flatShading: true });
const PUMP_RED = new THREE.MeshLambertMaterial({ color: '#d93a2f', flatShading: true });
const PUMP_BLACK = new THREE.MeshLambertMaterial({ color: '#25282b', flatShading: true });
const PUMP_SILVER = new THREE.MeshLambertMaterial({ color: '#c9d1d6', flatShading: true });
const BARROW_TIRE = new THREE.MeshLambertMaterial({ color: '#2a2d30', flatShading: true });
const BARROW_TRAY = new THREE.MeshLambertMaterial({ color: '#c0562f', flatShading: true, side: THREE.DoubleSide });
const PAIL = new THREE.MeshLambertMaterial({ color: '#3f9b6a', flatShading: true, side: THREE.DoubleSide });
const TIN = new THREE.MeshLambertMaterial({ color: '#c3cbd1', emissive: '#4a5258', flatShading: true, side: THREE.DoubleSide });
const TIN_DARK = new THREE.MeshLambertMaterial({ color: '#8d98a0', emissive: '#2c3338', flatShading: true });
const BAIL_TIN = new THREE.MeshLambertMaterial({ color: '#e4eaee', emissive: '#6a747b', side: THREE.DoubleSide }); // light tin, smooth shaded
const BAIL_IN = new THREE.MeshLambertMaterial({ color: '#8f9aa2', emissive: '#2c3338', side: THREE.DoubleSide });
const BAIL_RIM = new THREE.MeshLambertMaterial({ color: '#a7b2ba', emissive: '#3a4349' });
const WIRE = new THREE.MeshLambertMaterial({ color: '#4a5258', flatShading: true });
const SACK_DRY = new THREE.Color('#d6c99f'), SACK_WET = new THREE.Color('#9fb3a2');

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

// Finger curl poses: [base joint, middle joint] per finger (index, middle, ring, pinky), thumb [swing, curl].
// both hands together (palms up) are drawn a little smaller than the one-hand rig (designer request)
const PAIR_SCALE = 0.88;
const SEAWATER_HAND = new THREE.MeshLambertMaterial({ color: '#4aa0c4', emissive: '#14506e', transparent: true, opacity: 0.93, side: THREE.DoubleSide }); // a little brighter than the pail's grey-green so it reads as water in the palms
const POSES = {
  relaxed: { fingers: [[0.35, 0.35], [0.4, 0.4], [0.45, 0.45], [0.5, 0.5]], thumb: [0.25, 0.2] },
  pinch: { fingers: [[0.95, 0.75], [1.05, 0.7], [1.4, 1.3], [1.5, 1.35]], thumb: [0.95, 0.35] },
  open: { fingers: [[-0.05, 0], [-0.05, 0], [0, 0], [0.05, 0]], thumb: [-0.1, 0] },
  // reaching for the pile: fingers just slightly opened and relaxed (not stretched flat)
  reach: { fingers: [[0.3, 0.3], [0.32, 0.32], [0.38, 0.36], [0.42, 0.4]], thumb: [0.1, 0.15] },
  // fist through the mug handle, thumb resting on top of the handle
  // both hands, palms up, a shallow bowl: fingers together and slightly curled at the tips, thumb alongside the index
  cupped: { fingers: [[0.12, 0.45], [0.1, 0.45], [0.12, 0.45], [0.16, 0.45]], thumb: [0.55, 0.15] },
  grip: { fingers: [[1.45, 1.5], [1.5, 1.5], [1.55, 1.5], [1.6, 1.45]], thumb: [0.55, 0.3] },
  // a firm fist round a tool handle (spoon, shovels, the bucket's wire): all four fingers wrapped right round it, thumb over the front
  fistAcross: { fingers: [[1.4, 1.35], [1.38, 1.5], [1.4, 1.4], [1.45, 0.75]], thumb: [1.8, 0.8] },
  // spoon / toy shovel: the handle lies along the hand, end in the palm; the index and middle fingers curl over it, ring and pinky tuck in
  fist: { fingers: [[1.3, 1.6], [1.5, 1.9], [1.7, 1.9], [1.7, 1.9]], thumb: [0.3, 0] },
  // round the water bottle's body: a looser fist (the bottle is much wider than a mug handle)
  bottle: { fingers: [[0.50, 0.50], [0.55, 0.50], [0.60, 0.50], [0.65, 0.45]], thumb: [0.45, 0.2] },
  // a treasure find resting in a loosely closed hand: the fingers curl up round it from below, the thumb over the top
  // the Hut key, pinched by its bow between the thumb and the side of the bent index; the other fingers curl loosely below
  keyPinch: { fingers: [[0.9, 1.0], [1.15, 1.0], [1.25, 1.1], [1.35, 1.1]], thumb: [0.9, 0.3] },
  // the rifle's pistol grip: index straight along the trigger guard, the other three wrapped round the grip, thumb round the far side
  rifleGrip: { fingers: [[0.12, 0.08], [1.2, 1.1], [1.3, 1.1], [1.4, 1.1]], thumb: [2, 0.3] }, // (thumb: swung right round the back of the grip to its left side; see GUN_POSE.thumbYaw)
  // the left palm under the rifle's handguard: fingers curled up round its far side, thumb along the near side
  handguard: { fingers: [[1.0, 0.3], [1.05, 0.3], [1.1, 0.3], [1.15, 0.3]], thumb: [0.15, 0.1] },
  cradle: { fingers: [[0.78, 0.7], [0.85, 0.72], [0.9, 0.72], [0.95, 0.68]], thumb: [0.7, 0.35] },
};

/** Marks a mesh that only exists while the work gloves are on (setGlove shows/hides it). */
function gloveOnly(m) { m.userData.gloveOnly = true; m.visible = false; return m; }

function capsule(r, len, mat) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 2, 6), mat);
  m.rotation.x = Math.PI / 2; // along -z (forward)
  m.userData.skin = mat === GLOVE; // glove or bare skin (setLook)
  m.userData.puff = mat === GLOVE; // glove only: a touch fatter
  m.position.z = -len / 2;
  return m;
}

/** A finger: two segments that curl downward (rotation about x). */
function makeFinger(r, l1, l2) {
  const base = new THREE.Group();
  base.add(capsule(r, l1, GLOVE));
  const mid = new THREE.Group();
  mid.position.z = -l1 - r * 0.6;
  mid.add(capsule(r * 0.95, l2, GLOVE));
  // glove only: a darker leather cap over the fingertip, and a thin seam along the back of the finger
  const rc = r * 0.95 * 1.2, lc = l2 * 0.3;
  const capM = capsule(rc, lc, GLOVE_LEATHER); capM.position.z = -l2 - r * 0.95 - 0.0005 + lc / 2 + rc; gloveOnly(capM); mid.add(capM);
  const sm = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.002, l1 * 0.9), GLOVE_LEATHER);
  sm.position.set(0, r * 1.13, -l1 / 2); gloveOnly(sm); base.add(sm);
  const tip = new THREE.Object3D(); tip.position.z = -l2 - r; mid.add(tip);
  base.add(mid);
  return { base, mid, tip };
}

// where the handle passes through a fist (hand space): the middle of the hole between the palm and the curled fingers
const FIST_GRIP = new THREE.Vector3(0, -0.027, -0.072);

function buildHand() {
  const hand = new THREE.Group();
  // palm: a slightly squashed rounded block, knuckle side forward
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.032, 0.09, 2, 1, 2), GLOVE);
  palm.geometry.translate(0, 0, -0.045);
  palm.userData.skin = true;
  hand.add(palm);
  // seam stitch across the back of the hand
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.004, 0.005), STITCH);
  seam.position.set(0, 0.017, -0.05); seam.userData.seam = true; hand.add(seam);
  // cuff: the blue shirt sleeve (always there)
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.07, 8), SLEEVE);
  cuff.rotation.x = Math.PI / 2; cuff.scale.set(1, 1, 0.62); cuff.position.z = 0.03; cuff.userData.sleeve = true; hand.add(cuff);
  // suit trim: thin rings that stand clear of the cuff (radius +3 mm / +6 mm, inside the cuff's length), hidden until the suit is bought
  const cuffR = (z) => 0.0525 - 0.005 * (z - 0.03) / 0.07; // the cuff's radius at hand-space z
  const trim = (suit, mat, z, h, out) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(cuffR(z + h / 2) + out, cuffR(z - h / 2) + out, h, 8, 1, true), mat); // (the +z end is the cuff's narrow end: local +y)
    m.rotation.x = Math.PI / 2; m.scale.set(1, 1, 0.62); m.position.z = z; m.visible = false; m.userData.suitTrim = suit; hand.add(m); return m;
  };
  trim('light', LIGHT_BAND, 0.04, 0.008, 0.003);
  trim('desert', DESERT_STRAP, 0.046, 0.014, 0.004);
  // ---- glove-only add-ons (thin, hidden when bare) ----
  const gadd = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); hand.add(gloveOnly(m)); return m; };
  // dark leather palm pad on the underside, and a leather knuckle strip across the back
  gadd(new THREE.BoxGeometry(0.078, 0.006, 0.07), GLOVE_LEATHER, 0, -0.0165, -0.05);
  gadd(new THREE.BoxGeometry(0.086, 0.006, 0.016), GLOVE_LEATHER, 0, 0.0165, -0.081);
  // a thin leather wrist strap on the back of the hand, light thread stitches along the knuckle strip
  gadd(new THREE.BoxGeometry(0.07, 0.0015, 0.003), THREAD, 0, 0.02, -0.0755);
  gadd(new THREE.BoxGeometry(0.07, 0.0015, 0.003), THREAD, 0, 0.02, -0.0865);
  // flared gauntlet cuff: wider toward the arm, with a strap band, a trim ring and a stitch line
  const gaunt = gadd(new THREE.CylinderGeometry(0.069, 0.054, 0.066, 10, 1, true), GAUNTLET, 0, 0, 0.02);
  const ring = (rBase, h, mat, z, grow = 0.002) => {
    const t = (z - -0.013) / 0.066, r = 0.054 + (0.069 - 0.054) * t + grow;
    const m = gadd(new THREE.CylinderGeometry(r, r, h, 10, 1, true), mat, 0, 0, z); m.material = mat; return m;
  };
  const parts = [gaunt, ring(0, 0.011, GAUNTLET_BAND, 0.008), ring(0, 0.006, GAUNTLET_BAND, 0.048), ring(0, 0.0025, THREAD, 0.034, 0.0012)];
  for (const m of parts) { m.rotation.x = Math.PI / 2; m.scale.set(1, 1, 0.74); }
  // buckle on the strap (top = back of the hand)
  const buckle = gadd(new THREE.BoxGeometry(0.014, 0.004, 0.014), METAL, 0, 0.0455, 0.008);
  // sleeve showing out of the gauntlet's far end
  const sl = gadd(new THREE.CylinderGeometry(0.052, 0.054, 0.05, 8), SLEEVE, 0, 0, 0.085);
  sl.rotation.x = Math.PI / 2; sl.scale.set(1, 1, 0.62); sl.userData.sleeve = true;
  const fingers = [];
  // right hand, palm down: index on the thumb side (-x), pinky outside (+x)
  const specs = [[0.0115, 0.032, 0.028, -0.03], [0.012, 0.035, 0.03, -0.009], [0.0115, 0.033, 0.028, 0.012], [0.01, 0.026, 0.022, 0.032]];
  for (const [r, l1, l2, x] of specs) {
    const f = makeFinger(r, l1, l2);
    f.base.position.set(x, 0, -0.088);
    hand.add(f.base); fingers.push(f);
  }
  // thumb: from the inner side, angled forward-inward
  const thumbRoot = new THREE.Group();
  thumbRoot.position.set(-0.044, -0.008, -0.035);
  thumbRoot.rotation.y = 0.85;
  const thumb = makeFinger(0.013, 0.03, 0.026);
  thumbRoot.add(thumb.base);
  hand.add(thumbRoot);
  // the forearm part (sleeve, gauntlet) is its own group, so the wrist can bend (the fist turned a little against the arm) when a tool is held
  const arm = new THREE.Group(); hand.add(arm);
  for (const m of [cuff, ...parts, buckle, sl]) arm.add(m);
  return { hand, fingers, thumb, thumbRoot, arm };
}

/** What you drink from. Each is held by a grip point: `offset` is the vector from the object's centre to where the
 *  fist closes (the handle loop; for the bottle, its side). setFill(0..1) shows how much water is left. */
function buildMug(kind = 'mug') {
  const mug = new THREE.Group(), g = new THREE.Group(); mug.add(g);
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
  let setFill = () => {}, offset;
  if (kind === 'mug' || kind === 'bigMug') {
    // the big mug: same shape, bigger, blue enamel with a white inside and rim
    const big = kind === 'bigMug', sc = big ? 1.25 : 1;
    const OUT = big ? ENAMEL : CLAY, IN = big ? ENAMEL_IN : CLAY_IN, RIM = big ? WHITE : CLAY;
    add(new THREE.CylinderGeometry(0.036, 0.032, 0.085, 10, 1, true), OUT, 0, 0, 0);
    add(new THREE.CylinderGeometry(0.033, 0.029, 0.083, 10, 1, true), IN, 0, 0, 0);
    add(new THREE.CylinderGeometry(0.032, 0.032, 0.006, 10), OUT, 0, -0.0425, 0);
    add(new THREE.TorusGeometry(0.0345, 0.0035, 4, 12), RIM, 0, 0.0425, 0, Math.PI / 2);
    // handle: loop bulges outward (+x), toward the hand; both ends sunk a little into the wall (no gap)
    add(new THREE.TorusGeometry(0.019, 0.006, 5, 10, Math.PI), OUT, 0.031, 0.012, 0, 0, 0, -Math.PI / 2);
    const water = add(new THREE.CircleGeometry(0.031, 10), WATER, 0, 0, 0, -Math.PI / 2);
    g.scale.setScalar(sc);
    offset = new THREE.Vector3(0.043, 0.014, 0).multiplyScalar(sc);
    setFill = (f, salt = false) => { water.material = salt ? SEAWATER : WATER; water.visible = f > 0; water.position.y = -0.04 + 0.075 * f; const k = 0.88 + 0.12 * f; water.scale.set(k, k, 1); };
  } else if (kind === 'bottle') {
    // see-through plastic bottle: you watch the water go down
    add(new THREE.CylinderGeometry(0.027, 0.027, 0.11, 12), BOTTLE, 0, 0, 0);
    add(new THREE.CylinderGeometry(0.012, 0.027, 0.025, 12), BOTTLE, 0, 0.0675, 0);
    add(new THREE.CylinderGeometry(0.0115, 0.0115, 0.012, 10), BOTTLE, 0, 0.086, 0);
    add(new THREE.CylinderGeometry(0.0135, 0.0135, 0.015, 10), CAP, 0, 0.098, 0);
    add(new THREE.CylinderGeometry(0.0278, 0.0278, 0.032, 12, 1, true), ENAMEL, 0, -0.012, 0);
    const water = add(new THREE.CylinderGeometry(0.025, 0.025, 1, 12), WATER, 0, 0, 0);
    water.renderOrder = -1;
    // held round its upper body: the palm against its side and the looser fist (POSES.bottle) wrapped round the back,
    // placed so no finger goes into the bottle
    offset = new THREE.Vector3(0.0122, 0.0481, -0.0526);
    setFill = (f, salt = false) => { water.material = salt ? SEAWATER : WATER; const h = 0.104 * f; water.visible = f > 0; water.scale.y = Math.max(h, 1e-4); water.position.y = -0.054 + h / 2; };
  } else if (kind === 'canteen') {
    // round flask with a cloth cover and a metal rim, its flat side pressed into the palm (the hand is on its +x
    // side) and its edge inside the curled fingers, held up beside the fist; turned toward you so you see its round face
    const R0 = 0.04, T = 0.026, TURN = 1.0, IN = 0.006;
    add(new THREE.CylinderGeometry(R0, R0, T, 18), CANVAS, 0, 0, 0, 0, 0, Math.PI / 2);
    add(new THREE.TorusGeometry(R0, 0.004, 4, 22), METAL, 0, 0, 0, 0, Math.PI / 2, 0);
    // stitched cloth seam on the face you see
    add(new THREE.TorusGeometry(R0 * 0.72, 0.0018, 3, 22), new THREE.MeshLambertMaterial({ color: '#a3b06a', flatShading: true }), -T / 2 - 0.0005, 0, 0, 0, Math.PI / 2, 0);
    add(new THREE.CylinderGeometry(0.0085, 0.011, 0.022, 10), METAL, 0, R0 + 0.009, 0);
    add(new THREE.CylinderGeometry(0.0115, 0.0115, 0.012, 10), METAL, 0, R0 + 0.025, 0);
    g.rotation.y = TURN;
    // grip point = the middle of the flat side the palm presses on (turned with the flask)
    offset = new THREE.Vector3(T / 2 + IN, -0.004, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), TURN);
  }
  return { mug, offset, setFill, kind };
}

/** Sand pouch and sand sack, both hanging from the left fist. Grip at the origin. */
function buildBag(kind) {
  const bag = new THREE.Group(), body = new THREE.Group(); bag.add(body);
  const add = (grp, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); grp.add(m); return m; };
  if (kind === 'pouch') {
    add(bag, new THREE.CylinderGeometry(0.009, 0.016, 0.03, 8), LEATHER, 0, -0.022, 0);
    add(bag, new THREE.TorusGeometry(0.014, 0.003, 4, 10), ROPE, 0, -0.03, 0, Math.PI / 2);
    add(body, new THREE.SphereGeometry(0.045, 10, 8), LEATHER, 0, 0, 0).scale.set(1, 1.05, 0.85);
    add(body, new THREE.SphereGeometry(0.02, 6, 4), SAND, 0, 0.04, 0).scale.set(1, 0.35, 1);
    body.position.y = -0.075;
  } else if (kind === 'bigsack') {
    // a tall olive canvas duffel: a short leather handle in the fist, a strap with a brass buckle round the middle, a darker flap on top
    const olive = new THREE.MeshLambertMaterial({ color: '#5f6b4a', emissive: '#12160c', flatShading: true });
    const oliveDark = new THREE.MeshLambertMaterial({ color: '#46503a', emissive: '#0c0f08', flatShading: true });
    const BRASS = new THREE.MeshLambertMaterial({ color: '#d9b24c', emissive: '#2a2008', flatShading: true });
    add(bag, new THREE.TorusGeometry(0.03, 0.006, 4, 10), LEATHER, 0, -0.03, 0).scale.set(0.8, 1.1, 1);
    add(bag, new THREE.CylinderGeometry(0.03, 0.04, 0.03, 8), oliveDark, 0, -0.045, 0);
    const duf = add(body, new THREE.CylinderGeometry(0.105, 0.12, 0.34, 12), olive, 0, -0.23, 0); duf.scale.z = 0.72;
    add(body, new THREE.CylinderGeometry(0.098, 0.105, 0.04, 12), oliveDark, 0, -0.07, 0).scale.z = 0.72;
    const band = add(body, new THREE.CylinderGeometry(0.113, 0.113, 0.04, 12, 1, true), LEATHER, 0, -0.2, 0); band.scale.z = 0.74; band.material = LEATHER.clone(); band.material.side = THREE.DoubleSide;
    add(body, new THREE.BoxGeometry(0.044, 0.05, 0.012), BRASS, 0, -0.2, 0.086);
    add(body, new THREE.BoxGeometry(0.02, 0.026, 0.014), LEATHER, 0, -0.2, 0.09);
    for (const sx of [-1, 1]) add(body, new THREE.BoxGeometry(0.012, 0.09, 0.012), LEATHER, sx * 0.05, -0.1, 0.075, -0.2);
    body.position.y = -0.03;
  } else {
    // a burlap money-bag sack hanging from the fist: the hand grips the gathered, tied neck, a ruffled flare sticks out above the fist,
    // a rope tie sits just under it, and the body below is a plump pear: narrow neck, wide low shoulders, flat-ish rounded base
    const neckMat = new THREE.MeshLambertMaterial({ color: '#e6c273', emissive: '#2a2010', flatShading: true });
    const burlap2 = BAG_BURLAP.clone(); burlap2.side = THREE.DoubleSide;
    // ruffle a lathe: radius wobbles with the angle (folds), more toward the free edge
    const ruffle = (geo, folds, amp, seed = 0, jag = 0, tone = [0.55, 1]) => {
      const p = geo.attributes.position;
      let ymin = Infinity, ymax = -Infinity;
      for (let i = 0; i < p.count; i++) { ymin = Math.min(ymin, p.getY(i)); ymax = Math.max(ymax, p.getY(i)); }
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), y = p.getY(i), r = Math.hypot(x, z), a = Math.atan2(z, x);
        const t = (y - ymin) / (ymax - ymin || 1);
        const k = 1 + amp * (1 - t) * (Math.cos(a * folds + seed) * 0.8 + Math.sin(a * (folds + 3) + seed * 2) * 0.4);
        p.setXYZ(i, Math.cos(a) * r * k, y + jag * t * Math.cos(a * folds * 1.5 + seed), Math.sin(a) * r * k);
      }
      geo.computeVertexNormals();
      // tone: lightest on top, darker down the belly and under the base, so the round form reads
      const col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const t = (p.getY(i) - ymin) / (ymax - ymin || 1), k = tone[0] + (tone[1] - tone[0]) * t;
        col[i * 3] = 1.0 * k; col[i * 3 + 1] = 0.84 * k; col[i * 3 + 2] = 0.5 * k;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return geo;
    };
    // frill: the gathered top, flaring from the tie up past the fist, ragged at the free edge
    const fprof = [[0.012, -0.03], [0.015, 0.0], [0.02, 0.04], [0.036, 0.08], [0.056, 0.115], [0.05, 0.126], [0.032, 0.13], [0.012, 0.124], [0, 0.122]].map(([r, y]) => new THREE.Vector2(r, y));
    const frill = add(bag, ruffle(new THREE.LatheGeometry(fprof, 16), 7, 0.3, 1, 0.012, [0.7, 1.05]), burlap2, 0, 0, 0);
    frill.scale.z = 0.8;
    add(bag, new THREE.CylinderGeometry(0.02, 0.026, 0.035, 8), neckMat, 0, -0.016, 0);
    add(bag, new THREE.TorusGeometry(0.025, 0.005, 4, 10), ROPE, 0, -0.026, 0, Math.PI / 2);
    // body: lathe from the neck down, folds near the neck smoothing out toward the plump belly
    const prof = [[0.026, 0], [0.05, -0.014], [0.085, -0.04], [0.108, -0.08], [0.12, -0.125], [0.122, -0.165], [0.117, -0.2], [0.1, -0.22], [0.06, -0.228], [0, -0.23]]
      .reverse().map(([r, y]) => new THREE.Vector2(r, y)); // bottom to top: the winding then faces outward
    const sack = add(body, ruffle(new THREE.LatheGeometry(prof, 20), 6, 0.1, 0.5, 0, [0.45, 1.2]), BAG_BURLAP, 0, 0, 0);
    sack.scale.set(1.08, 1, 0.72);
    body.position.y = -0.03;
  }
  if (kind === 'sack') bag.scale.setScalar(0.36);
  if (kind === 'bigsack') bag.scale.setScalar(0.28); // not so big it fills the screen
  return {
    bag, kind,
    setFill(f) { const k = 0.72 + 0.28 * f; body.scale.set(k, kind === 'pouch' ? k : 0.78 + 0.22 * f, k); },
  };
}

/** The sandbag you hold before you place the wall: a small burlap pillow hanging from the fist, tied at the neck.
 *  Built with the grip at the origin, the bag hanging below it. */
function buildSandbag() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(makeBagGeometry(0.1, 0.06, 0.075), BURLAP); body.position.y = -0.065; body.rotation.y = 0.3; g.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.016, 0.03, 7), BURLAP); neck.position.y = -0.02; g.add(neck);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.003, 4, 8), ROPE); tie.position.y = -0.012; tie.rotation.x = Math.PI / 2; g.add(tie);
  g.scale.setScalar(0.75);
  return g;
}

const HELD_PIECE = new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true, vertexColors: true });
/** The other walls' pieces held before you place the wall: a small grey stone block, a folded sheet, a concrete brick. Grip at the origin, the piece hanging below it. */
function buildWallPiece(kind) {
  const g = new THREE.Group();
  const mk = (geo, hex, y, ry) => { const m = new THREE.Mesh(geo, HELD_PIECE.clone()); m.material.color.set(hex); m.material.emissive.set('#34322e'); m.position.y = y; m.rotation.y = ry; g.add(m); return m; };
  if (kind === 'stone') mk(makeStoneGeometry(0.09, 0.075, 0.075), '#a8a59e', -0.07, 0.3);
  else if (kind === 'metal') {
    mk(makeSheetGeometry(0.11, 0.06, 0.05), '#7d858a', -0.065, 0.2).rotation.z = 0.1;
    const fold = mk(makeSheetGeometry(0.11, 0.05, 0.05), '#8a9196', -0.115, 0.2); fold.rotation.z = -0.25; fold.position.x = 0.01; // a second leaf folded over
  } else if (kind === 'giant') mk(makeBlockGeometry(0.12, 0.07, 0.07), '#d0c9bc', -0.075, 0.25);
  g.scale.setScalar(0.85);
  return g;
}

/** Hand orientation with its x axis along `xAxis` and its z axis (the forearm) as near `fore` as is perpendicular to it (camera space). */
function handBasis(xAxis, fore) {
  const xh = xAxis.clone().normalize(), zh = fore.clone().addScaledVector(xh, -fore.dot(xh)).normalize(), yh = new THREE.Vector3().crossVectors(zh, xh);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xh, yh, zh));
}

/** Sand tools held in a fist. Each is built with the handle's grip point at the origin, the handle running forward (-z), up = +y.
 *  `spot` is where carried sand sits (its +y is up from the blade/bowl), `r` the size of the heap there.
 *  hold: the hand keeps the same arm orientation as the empty hand (REST: forearm from the lower right), with `rot` = the wrist tipped a
 *  little forward; the tool is placed INTO the fist: its handle runs across the curled fingers (the hand's x axis; the head points out
 *  of the top, thumb side), `face` = which way (camera space) the scoop's up side faces, `shift` slides it along the handle (+ = more
 *  handle out the pinky side). The bucket's bail goes across the fingers likewise and the pail hangs down from it. */
function buildTool(kind) {
  const g = new THREE.Group(), spot = new THREE.Object3D();
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
  const rod = (r, len, mat, z0) => add(new THREE.CylinderGeometry(r, r, len, 8), mat, 0, 0, z0 - len / 2, Math.PI / 2);
  // a shallow tray: floor plus low side and back walls (sand sits on the floor)
  const tray = (w, d, lip, mat, z0) => {
    add(new THREE.BoxGeometry(w, 0.004, d), mat, 0, 0, z0 - d / 2);
    for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.004, lip, d), mat, sx * w / 2, lip / 2, z0 - d / 2);
    add(new THREE.BoxGeometry(w, lip, 0.004), mat, 0, lip / 2, z0);
  };
  let r = 0.02, hold;
  if (kind === 'spoon') {
    rod(0.0045, 0.12, METAL, 0.035);
    const bowl = add(new THREE.SphereGeometry(0.024, 10, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), METAL, 0, 0.008, -0.1);
    bowl.scale.set(1, 0.55, 1.35);
    const bowlIn = add(new THREE.SphereGeometry(0.0235, 10, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), METAL_IN, 0, 0.0085, -0.1);
    bowlIn.scale.set(1, 0.55, 1.35);
    spot.position.set(0, 0.0, -0.1); r = 0.018;
    g.scale.setScalar(1.6);
    hold = { rot: [0.5, 0.4, -0.6], bend: [0, 0], tilt: 1.0, grip: [-0.02, -0.027, -0.03], face: [0, 1, 0.6], shift: 0, lift: -0.02 };
  } else if (kind === 'toyShovel') {
    rod(0.007, 0.14, TOY_RED, 0.04);
    add(new THREE.SphereGeometry(0.011, 8, 6), TOY_RED, 0, 0, 0.045);
    add(new THREE.BoxGeometry(0.022, 0.012, 0.02), TOY_YELLOW, 0, 0.002, -0.105);
    tray(0.07, 0.075, 0.016, TOY_BLUE, -0.11);
    spot.position.set(0, 0.004, -0.15); r = 0.026;
    hold = { rot: [0.5, 0.4, -0.6], bend: [0, 0], tilt: 1.0, grip: [-0.02, -0.027, -0.03], face: [0, 1, 0.6], shift: 0, lift: -0.02 };
  } else if (kind === 'shovel') {
    // a long-handled shovel carried in both hands: the right fist round the end of the shaft, the left partway up it, the blade out front.
    // Built with the right grip at the origin, the shaft running forward.
    rod(0.0075, 0.56, WOOD, 0.06);
    add(new THREE.SphereGeometry(0.0095, 8, 6), WOOD, 0, 0, 0.062);
    add(new THREE.CylinderGeometry(0.012, 0.009, 0.03, 8), METAL, 0, 0, -0.515, Math.PI / 2);
    tray(0.13, 0.15, 0.022, METAL, -0.525);
    // rounded front edge
    add(new THREE.CylinderGeometry(0.065, 0.065, 0.004, 12, 1, false, Math.PI / 2, Math.PI), METAL, 0, 0, -0.675).scale.set(1, 1, 0.35);
    spot.position.set(0, 0.004, -0.6); r = 0.046;
    // dir = along the shaft toward the blade (camera space); fore / foreL = the way each forearm comes in from; `at` = the right grip, `dist` = how far up the shaft the left grip is
    hold = { two: { dist: 0.3, foreL: [-0.5, -0.55, 0.65] }, dir: [-0.85, 0.15, -0.5], fore: [0.5, -0.55, 0.65], at: [0.18, -0.15, -0.4], grip: [0, -0.027, -0.072], face: [0, 1, 0.5], shift: 0 };
  } else if (kind === 'bucket') {
    // held by the bail: the wire runs straight across the curled fingers, the pail hangs below the fist, rim tipped toward you so
    // you see the sand inside
    const RIM = -0.075;
    const body = add(new THREE.CylinderGeometry(0.055, 0.044, 0.09, 12, 1, true), PAIL, 0, RIM - 0.045, 0);
    body.userData.body = true;
    add(new THREE.CylinderGeometry(0.044, 0.044, 0.004, 12), PAIL, 0, RIM - 0.09, 0);
    add(new THREE.TorusGeometry(0.055, 0.003, 4, 14), METAL, 0, RIM, 0, Math.PI / 2);
    const bail = new THREE.CatmullRomCurve3([[-0.055, RIM, 0], [-0.047, -0.03, 0], [-0.03, 0, 0], [0.03, 0, 0], [0.047, -0.03, 0], [0.055, RIM, 0]].map((p) => new THREE.Vector3(...p)));
    add(new THREE.TubeGeometry(bail, 16, 0.0025, 5), METAL, 0, 0, 0);
    const fill = add(new THREE.CircleGeometry(0.05, 12), SAND, 0, RIM - 0.08, 0, -Math.PI / 2);
    g.userData.fill = fill; g.userData.fillY = RIM - 0.085;
    spot.position.set(0, RIM - 0.08, 0); r = 0.04;
    hold = { rot: [0.55, 0.2, -0.9], bend: [0, 0], tilt: 0, grip: [0, -0.027, -0.072], face: [0, 1, 0.3], shift: 0, bail: true, lift: 0.07 };
  } else if (kind === 'barrow') {
    // a one-wheeled barrow pushed with both hands (like a garden barrow): the right fist round the right handle at the origin, the left fist on the left
    // handle `side` away. Galvanized grey tub with a lighter rolled rim, sloped sides and a rounded flared front, steel tube handles and legs, a black
    // tyre with an orange hub. The load is ONE smooth sand mesh (heaped cap) built once; the hands loop only scales and moves it (see `sand`).
    const SIDE = 0.24, FLOOR = -0.06, TH = 0.09, TB = 0.55, TCX = -SIDE / 2, TCZ = -0.44, WZ = -0.75, WY = -0.3, WR = 0.09;
    const mat = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, side: THREE.DoubleSide, ...o });
    const GALV = mat('#8c969c'), GALV_RIM = mat('#c4ccd1'), TUBE = mat('#aab3b9'), GRIPM = mat('#26292c'), TYRE = mat('#1f2224'), HUB = mat('#e0781e'), SANDM = new THREE.MeshLambertMaterial({ color: '#e0c487' }), cut = { value: 0 };
    // the part of the sand mesh that would sink below the tub's floor (when it is scaled down about the cone's apex) is cut away in the shader
    SANDM.onBeforeCompile = (sh) => {
      sh.uniforms.uCut = cut;
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying float vSandY;\nvoid main() {\n  vSandY = position.y;').replace('#include <begin_vertex>', '#include <begin_vertex>');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying float vSandY;\nuniform float uCut;\nvoid main() {\n  if (vSandY < uCut) discard;');
    };
    // the tub's rim outline (x, z about the tub centre): a rounded rectangle, back corners tight, front corners broad (a rounded front lip)
    const HX = 0.15, HZ = 0.19, outline = [];
    for (const [ccx, ccz, rad, a0] of [[HX - 0.1, -HZ + 0.1, 0.1, -Math.PI / 2], [HX - 0.03, HZ - 0.03, 0.03, 0], [-HX + 0.03, HZ - 0.03, 0.03, Math.PI / 2], [-HX + 0.1, -HZ + 0.1, 0.1, Math.PI]]) {
      for (let i = 0; i <= 6; i++) { const t = a0 + (Math.PI / 2) * i / 6; outline.push([ccx + rad * Math.cos(t), ccz + rad * Math.sin(t)]); }
    }
    const N = outline.length;
    /** A ring of the outline at height y, scaled by k about the tub centre. */
    const ring = (y, k) => outline.map(([x, z]) => [x * k, y, z * k]);
    const loft = (rings, close, fanTop) => {
      const pos = [], idx = [];
      for (const rg of rings) for (const v of rg) pos.push(...v);
      for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = r * N + i, b = r * N + j, c = (r + 1) * N + i, d = (r + 1) * N + j; idx.push(a, c, b, b, c, d); }
      if (close) { const c0 = pos.length / 3; pos.push(0, rings[0][0][1], 0); for (let i = 0; i < N; i++) idx.push(c0, i, (i + 1) % N); } // the floor
      if (fanTop) { const c1 = pos.length / 3, last = rings.length - 1; pos.push(0, rings[last][0][1], 0); for (let i = 0; i < N; i++) idx.push(c1, last * N + (i + 1) % N, last * N + i); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
      return geo;
    };
    const m = new THREE.Group(); g.add(m); // the whole barrow, pitched a little about the grips so the tub rides level
    m.rotation.x = 0.14;
    const put = (geo, mt, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, mt); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); m.add(o); return o; };
    /** A steel tube from point a to point b. */
    const tube = (a, b, r, mt) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 6), mt); o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); m.add(o); return o; };
    // the tub: sloped sides (the bottom is the rim outline scaled down) with a floor, and a lighter rolled rim flaring out at the top
    const tub = new THREE.Mesh(loft([ring(0, TB), ring(TH, 1)], true), GALV); tub.position.set(TCX, FLOOR, TCZ); m.add(tub);
    const rim = new THREE.Mesh(loft([ring(TH - 0.004, 1), ring(TH + 0.006, 1.035), ring(TH + 0.002, 1.05)], false), GALV_RIM); rim.position.copy(tub.position); m.add(rim);
    // handles: from the fists down to under the tub, on to the fork; short black grips where the fists are
    const HY = FLOOR - 0.016, HZR = TCZ + 0.1, HZF = TCZ - 0.17; // the handles run under the tub to its front, then the fork slopes down to the axle under the front lip
    for (const x of [0, -SIDE]) {
      tube([x, 0, 0.05], [x, HY, HZR], 0.0085, TUBE); tube([x, HY, HZR], [x, HY, HZF], 0.0085, TUBE);
      put(new THREE.CylinderGeometry(0.0112, 0.0112, 0.12, 8), GRIPM, x, 0, -0.01, Math.PI / 2);
      tube([x, HY, TCZ + 0.05], [x * 1.05 + (x ? 0.012 : -0.012), -0.17, TCZ + 0.03], 0.0075, TUBE); // the leg
      put(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 6), GRIPM, x * 1.05 + (x ? 0.012 : -0.012), -0.17, TCZ + 0.03, 0, 0, Math.PI / 2); // its rubber foot
    }
    tube([0, HY, TCZ - 0.17], [-SIDE, HY, TCZ - 0.17], 0.0075, TUBE); // cross-bar under the tub's front
    tube([0, HY, TCZ + 0.04], [-SIDE, HY, TCZ + 0.04], 0.0075, TUBE); // and its rear
    // the wheel: fork from the handle ends to the axle, a black tyre, an orange hub
    for (const x of [TCX - 0.034, TCX + 0.034]) tube([x < TCX ? -SIDE : 0, HY, HZF], [x, WY, WZ], 0.0075, TUBE);
    put(new THREE.TorusGeometry(WR - 0.026, 0.026, 6, 16), TYRE, TCX, WY, WZ, 0, Math.PI / 2, 0);
    put(new THREE.CylinderGeometry(0.044, 0.044, 0.046, 10), HUB, TCX, WY, WZ, 0, 0, Math.PI / 2);
    put(new THREE.CylinderGeometry(0.012, 0.012, 0.085, 6), TUBE, TCX, WY, WZ, 0, 0, Math.PI / 2);
    // the sand: one solid heap, built for a full barrow (flat side walls = the tub's inside, slightly inset, then a domed cap peaking above the rim).
    // The tub's inside is a cone about an apex (its walls shrink linearly to a point below the floor), so scaling this mesh uniformly about that apex keeps its
    // sides exactly on the walls while the surface drops: footprint always follows the inside at that level.
    const INSET = 0.985, PEAK = 0.04, KD = 5, rings = [ring(0, TB * INSET), ring(TH, INSET)];
    for (let j = 1; j <= KD; j++) { const ph = (Math.PI / 2) * j / KD; rings.push(ring(TH + PEAK * Math.sin(ph), INSET * Math.cos(ph))); }
    const sandGeo = loft(rings, true, true); sandGeo.computeVertexNormals();
    const sand = new THREE.Mesh(sandGeo, SANDM); sand.visible = false; sand.frustumCulled = false; m.add(sand);
    const apex = -TH * TB / (1 - TB); // height (above the tub floor) where the tub's cone closes to a point
    g.userData.sand = { cut, mesh: sand, x: TCX, z: TCZ, y0: FLOOR, apex, sMin: TB + 0.05 }; // scale about the apex: 0.6 = a thin layer on the floor, 1 = full
    spot.position.set(TCX, FLOOR + 0.04, TCZ); r = 0.1; m.add(spot);
    g.scale.setScalar(0.8);
    hold = { dir: [0, -0.06, -1], fore: [0.87, -0.5, 0], arm: [0.5, -0.6, 0.6], at: [SIDE * 0.4, -0.42, -0.4], two: { dist: 0, side: SIDE * 0.8, foreL: [-0.87, -0.5, 0], armL: [-0.5, -0.6, 0.6] }, grip: [0, -0.027, -0.072], face: [0, 1, 0.15], shift: 0, flat: true, flip: true };
  }
  g.add(spot);
  // the hand keeps the empty hand's orientation (tipped forward a bit); the tool's orientation in view follows from it
  // rot = the arm (like the empty hand); `bend` = the wrist bent against it (flex, side), which turns the fist so the tool can point ahead
  const qBend = new THREE.Quaternion().setFromEuler(new THREE.Euler((hold.bend || [0, 0])[0], (hold.bend || [0, 0])[1], 0, 'XYZ'));
  const qHand = hold.dir
    ? handBasis(new THREE.Vector3(...hold.dir).multiplyScalar(hold.flip ? 1 : -1), new THREE.Vector3(...hold.fore)) // dir / fore given directly (camera space): the handle axis along `dir` (`flip`: the fist turned round on the handle, fingers wrapping from the other side)
    : new THREE.Quaternion().setFromEuler(new THREE.Euler(hold.rot[0], hold.rot[1], hold.rot[2], 'XYZ')).multiply(qBend);
  // toward the index side = toward the scoop (a little toward the fingertips: `tilt`), camera space
  const dh = new THREE.Vector3(-Math.cos(hold.tilt || 0) * (hold.flip ? -1 : 1), 0, -Math.sin(hold.tilt || 0)); // the handle's direction in hand space
  const dir = dh.clone().applyQuaternion(qHand);
  const face = new THREE.Vector3(...hold.face);
  let qCam;
  if (hold.bail) { // the pail hangs straight down (upright, not tipped sideways), the bail level, turned the way the fist faces
    const xt = new THREE.Vector3(1, 0, 0).applyQuaternion(qHand); xt.y = 0; xt.normalize();
    const yt = new THREE.Vector3(0, 1, 0), zt = new THREE.Vector3().crossVectors(xt, yt);
    qCam = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xt, yt, zt));
  } else {
    const zt = dir.clone().negate(), yt = face.addScaledVector(zt, -face.dot(zt)).normalize(), xt = new THREE.Vector3().crossVectors(yt, zt);
    qCam = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xt, yt, zt));
  }
  const qTool = qHand.clone().invert().multiply(qCam);
  // `arm` / `two.armL` (camera space, optional): where each forearm runs from the wrist, turned independently of the fist's roll (the hand's own +z is the forearm axis)
  const armTo = (q, v, mirror) => { const a = new THREE.Vector3(...v).normalize().applyQuaternion(q.clone().invert()); if (mirror) a.x = -a.x; return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), a); };
  const qLeft = hold.two ? handBasis(dir.clone().multiplyScalar(hold.flip ? -1 : 1), new THREE.Vector3(...hold.two.foreL)) : null;
  return { group: g, spot, r, kind, qHand, qTool, armLocal: hold.arm ? armTo(qHand, hold.arm, false) : qBend.clone().invert(), armLocalL: hold.two?.armL ? armTo(qLeft, hold.two.armL, true) : null, dir, two: hold.two || null, at: hold.at ? new THREE.Vector3(...hold.at) : null,
    qLeft, grip: new THREE.Vector3(...hold.grip), back: dh.clone().multiplyScalar(-hold.shift), lift: hold.lift || 0, flat: !!hold.flat, sand: g.userData.sand || null };
}

/** The bailing scoop: a tin cup/jug (a little bigger than the clay mug, straight smooth sides, a rolled rim, light tin colour) with a loop handle
 *  on the +x side, held like the mug: the handle sits in the curled fingers (`offset` = the handle loop's centre). setFill(0..1) shows the seawater inside. */
function buildPail() {
  const group = new THREE.Group(), g = new THREE.Group(); group.add(g);
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
  const R = 0.04, H = 0.1;
  add(new THREE.CylinderGeometry(R, R, H, 20, 1, true), BAIL_TIN, 0, 0, 0); // straight smooth sides
  add(new THREE.CylinderGeometry(R - 0.002, R - 0.002, H - 0.002, 20, 1, true), BAIL_IN, 0, 0, 0); // darker inside
  add(new THREE.CylinderGeometry(R, R, 0.005, 20), BAIL_RIM, 0, -H / 2, 0); // the bottom
  add(new THREE.TorusGeometry(R, 0.0035, 6, 24), BAIL_RIM, 0, H / 2, 0, Math.PI / 2); // rolled rim
  add(new THREE.TorusGeometry(R, 0.0025, 4, 24), BAIL_RIM, 0, -H / 2 + 0.006, 0, Math.PI / 2); // a rolled foot
  // a small soft pouring notch: a shallow dark dip in the rim at the front is skipped; the loop handle bulges out the +x side
  add(new THREE.TorusGeometry(0.03, 0.0055, 6, 14, Math.PI), BAIL_RIM, R - 0.002, 0.003, 0, 0, 0, -Math.PI / 2);
  const water = add(new THREE.CircleGeometry(R - 0.004, 20), SEAWATER, 0, 0, 0, -Math.PI / 2);
  g.scale.setScalar(0.6);
  return { group, offset: new THREE.Vector3(R + 0.025, 0.003, 0).multiplyScalar(0.6), setFill(f) { water.visible = f > 0; water.position.y = -0.04 + 0.08 * f; } };
}

/** The pump you carry (slot 5, not yet placed): only the pump, held by its handle in the fist (the same model as the placed one, small), with its
 *  canvas water sack hanging from the spout. Hand pump: the fist is round the barrel; foot and motor pump: round a steel carrying bail over the
 *  frame. `group`'s origin is the grip; setFill(0..1): the sack hangs limp when empty, round and heavy (tinted with the water) when full. */
const CARRY = { hand: { s: 0.12, k: 0.9 }, foot: { s: 0.112, k: 1.0 }, motor: { s: 0.105, k: 1.1 }, motor2: { s: 0.098, k: 1.25 } }; // model scale (the placed pump is ~0.5 m), sack size
function buildCarriedPump(kind) {
  const { group: model, spout } = buildPumpModel(kind), c = CARRY[kind] || CARRY.hand;
  const holder = new THREE.Group(), inner = new THREE.Group(); holder.add(inner); inner.add(model);
  const steel = new THREE.MeshLambertMaterial({ color: '#aab4ba', flatShading: true });
  let grip;
  if (kind === 'hand') grip = new THREE.Vector3(0.0, 0.3, 0); // the barrel
  else {
    const box = new THREE.Box3().setFromObject(model), cx = (box.min.x + box.max.x) / 2 + (kind === 'motor' ? 0.02 : kind === 'motor2' ? 0.03 : 0), top = box.max.y + 0.07, z0 = kind === 'motor2' ? 0.35 : 0.2, bot = 0.04;
    const rod = (x0, y0, z0_, x1, y1, z1, r = 0.014) => { const a = new THREE.Vector3(x0, y0, z0_), b = new THREE.Vector3(x1, y1, z1), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 6), steel); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); model.add(m); };
    for (const z of [-z0, z0]) rod(cx, bot, z, cx, top, z);
    rod(cx, top, -z0, cx, top, z0, 0.02);
    grip = new THREE.Vector3(cx, top, 0);
  }
  inner.scale.setScalar(c.s); inner.position.copy(grip).multiplyScalar(-c.s);
  // the sack hangs from the spout by its tied neck (in the pump's own units, so it scales with it)
  const sackMat = new THREE.MeshLambertMaterial({ color: SACK_DRY.clone(), flatShading: true });
  const sack = new THREE.Group(); sack.position.set(spout.x, spout.y - 0.075, 0); model.add(sack);
  const bag = new THREE.Mesh(new THREE.SphereGeometry(0.15 * c.k, 10, 8), sackMat); sack.add(bag);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.06, 8), sackMat); neck.position.y = -0.01; sack.add(neck);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.009, 4, 8), ROPE); tie.position.y = -0.03; tie.rotation.x = Math.PI / 2; sack.add(tie);
  return { group: holder, setFill(f) {
    const sx = 0.5 + 0.55 * f, sy = 0.3 + 0.8 * f;
    bag.scale.set(sx, sy, sx); bag.position.y = -0.04 - 0.15 * c.k * sy; sackMat.color.copy(SACK_DRY).lerp(SACK_WET, f * 0.9);
  } };
}

/** The fuel can (slot 6, once you own the motor pump): a small red jerrycan held by the handle on its top, the X pressing on its side,
 *  a spout with a black cap, and a little amber gauge strip on the front showing how much fuel is in it. The grip (handle middle) is the origin. */
function buildFuelCan() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.scale.setScalar(0.9); // designer: bigger again (was 0.44, 0.62, 0.72)
  const lam = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
  const RED = lam('#cf3b2a'), RED_D = lam('#9c2417'), BLACK = lam('#25292d'), AMBER = new THREE.MeshBasicMaterial({ color: '#f0a020' });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); body.add(m); return m; };
  const W = 0.085, D = 0.036, H = 0.105, TOP = -0.022; // body: x width, z depth, height; its top at TOP below the grip
  add(new THREE.BoxGeometry(W, H, D), RED, 0, TOP - H / 2, 0);
  add(new THREE.BoxGeometry(W + 0.004, 0.008, D + 0.004), RED_D, 0, TOP - 0.004, 0); // top and bottom seams
  add(new THREE.BoxGeometry(W + 0.004, 0.008, D + 0.004), RED_D, 0, TOP - H + 0.004, 0);
  for (const sz of [-1, 1]) { // the X pressing on both faces, and a raised frame around it
    for (const a of [0.8, -0.8]) add(new THREE.BoxGeometry(0.1, 0.007, 0.004), RED_D, 0, TOP - H / 2, sz * (D / 2 + 0.001), 0, 0, a);
    for (const y of [TOP - 0.016, TOP - H + 0.016]) add(new THREE.BoxGeometry(W - 0.012, 0.005, 0.004), RED_D, 0, y, sz * (D / 2 + 0.001));
  }
  // the handle: a loop on top, the grip bar in the fist
  add(new THREE.BoxGeometry(0.052, 0.012, 0.016), RED, 0, -0.004, 0); // the grip bar
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.012, 0.026, 0.016), RED, sx * 0.026, -0.015, 0);
  // the spout: a short neck leaning out at the top corner with a black cap
  const sp = new THREE.Group(); sp.position.set(-W / 2 + 0.008, TOP, 0); sp.rotation.z = 0.95; body.add(sp); // on the left top corner, clear of the fist and sleeve
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.009, 0.044, 8), RED_D); neck.position.y = 0.02; sp.add(neck);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.014, 8), BLACK); cap.position.y = 0.048; sp.add(cap);
  // the gauge: a dark slot on the front with an amber fill
  add(new THREE.BoxGeometry(0.012, H - 0.03, 0.003), BLACK, W / 2 - 0.012, TOP - H / 2, D / 2 + 0.001);
  const fill = add(new THREE.BoxGeometry(0.008, H - 0.036, 0.004), AMBER, W / 2 - 0.012, TOP - H / 2, D / 2 + 0.002);
  return { group: g, body, spout: sp, setFill(f) { const k = Math.max(0.001, f); fill.visible = f > 0.01; fill.scale.y = k; fill.position.y = TOP - H + 0.018 + (H - 0.036) * k / 2; } };
}

/** The water hose's end (while you carry it: E at the machine's hose reel): a steel nozzle held by a short grip bar in the fist, its barrel pointing forward, a rubber hose coming out of its back and trailing down and away
 *  (off the bottom of the view). The grip (the bar's middle) is the origin. `pulse(t)` swells the hose's last part (0..1) while the machine sucks. */
function buildHoseNozzle() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const lam = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
  const STEEL = lam('#aab4ba'), DARK = lam('#2f3438'), RUBBER = lam('#26292d'), YEL = lam('#f0a028');
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, p = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); p.add(m); return m; };
  add(new THREE.CylinderGeometry(0.0125, 0.0125, 0.075, 8), DARK, 0, 0, 0, 0, 0, Math.PI / 2); // the grip bar in the fist (along x)
  add(new THREE.BoxGeometry(0.034, 0.03, 0.09), STEEL, 0, -0.026, -0.03); // the handle's housing, over the fist's front
  add(new THREE.BoxGeometry(0.012, 0.028, 0.012), DARK, 0, -0.052, -0.05, 0.3); // the trigger, under the housing's front
  add(new THREE.CylinderGeometry(0.019, 0.019, 0.06, 10), STEEL, 0, -0.03, -0.09, Math.PI / 2); // a short stub forward ...
  add(new THREE.CylinderGeometry(0.0255, 0.0255, 0.014, 10), YEL, 0, -0.03, -0.075, Math.PI / 2); // ... with a yellow collar
  const ring = add(new THREE.CylinderGeometry(0.0285, 0.0285, 0.016, 8), YEL, 0, -0.03, 0.02, Math.PI / 2); // a short coupling stub behind the housing (the hose itself is the world hose)
  return { group: g, body, pulse(t) { const k = 1 + 0.25 * Math.max(0, Math.sin(t)); ring.scale.set(k, 1, k); } };
}

/** The sand vacuum's nozzle (designer change 2026-12-18; E at the truck's right-side reel): like the water hose's, but a fat sand-coloured barrel with a wide flared mouth and, on top of the barrel, a little gauge slot whose amber bar
 *  shows how full the truck's bed is (`setFill(0..1)`). The grip (the bar's middle) is the origin, the mouth points along -z. */
function buildVacuumNozzle() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const lam = (c, extra = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...extra });
  const SANDC = lam('#c9a45a'), RIB = lam('#8a6a32'), DARK = lam('#2f3438'), STEEL = lam('#aab4ba'), BAR = lam('#ffd45a', { emissive: '#4a3408' });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, p = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); p.add(m); return m; };
  add(new THREE.CylinderGeometry(0.0125, 0.0125, 0.075, 8), DARK, 0, 0, 0, 0, 0, Math.PI / 2); // the grip bar in the fist (along x)
  add(new THREE.BoxGeometry(0.04, 0.034, 0.09), DARK, 0, -0.026, -0.02); // the handle's housing
  add(new THREE.BoxGeometry(0.012, 0.028, 0.012), STEEL, 0, -0.052, -0.045, 0.3); // the trigger
  add(new THREE.CylinderGeometry(0.036, 0.036, 0.15, 12), SANDC, 0, -0.026, -0.12, Math.PI / 2); // the fat barrel
  add(new THREE.CylinderGeometry(0.036, 0.066, 0.06, 12), RIB, 0, -0.026, -0.22, Math.PI / 2); // the wide flared mouth
  for (const z of [-0.09, -0.15]) add(new THREE.CylinderGeometry(0.0395, 0.0395, 0.012, 12), RIB, 0, -0.026, z, Math.PI / 2); // two ribs round the barrel
  const ring = add(new THREE.CylinderGeometry(0.0425, 0.0425, 0.016, 10), RIB, 0, -0.026, 0.035, Math.PI / 2); // the coupling behind the housing (the hose itself is the world hose)
  // the gauge on top of the barrel: a dark slot (2 mm sunk into the barrel) and the amber bar in it, growing from the back (z = -0.06) towards the mouth
  const SLOT_Z0 = -0.06, SLOT_L = 0.13;
  add(new THREE.BoxGeometry(0.03, 0.008, SLOT_L + 0.01), DARK, 0, 0.012, SLOT_Z0 - SLOT_L / 2);
  const fill = add(new THREE.BoxGeometry(0.02, 0.006, SLOT_L), BAR, 0, 0.0185, SLOT_Z0 - SLOT_L / 2);
  const setFill = (f) => { const k = Math.max(0.001, Math.min(1, f)); fill.visible = f > 0.01; fill.scale.z = k; fill.position.z = SLOT_Z0 - SLOT_L * k / 2; };
  setFill(0);
  return { group: g, body, setFill, pulse(t) { const k = 1 + 0.25 * Math.max(0, Math.sin(t)); ring.scale.set(k, 1, k); } };
}

/** The sand gun (slot 7): a sand-coloured modern rifle (AR style; designer 2026-12-17). Origin = the middle of the pistol grip (where the right fist closes),
 *  the barrel points along -z. Upper receiver with a flat top rail and an ejection port on the right, a lower with the pistol grip, trigger guard and a
 *  curved see-through box magazine (its sand level = the ammo), a ribbed handguard round the barrel (the left palm under it), a long thin barrel with an
 *  A-frame front sight and a flash hider, a collapsible stock on a buffer tube. Parts that touch overlap by a visible margin (no shared faces).
 *  `setFill(f)` = how much sand shows in the magazine (0..1), `setScope(on)` puts the scope on the rail (the iron sights go), `setMag(k)` drops the
 *  magazine out of its well (0..1, the reload). */
const MAG = { z: -0.0885, y: -0.008, L: 0.1, W: 0.02, D: 0.032, th0: 0.06, k: 4 }; // the magazine's curve: top centre, length, width, depth, start angle, bend (rad/m)
function buildGun() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const lam = (c, extra = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...extra });
  const SANDC = lam('#d6ba7e'), KHAKI = lam('#a98f5b'), DARKM = lam('#3a3733'), STEEL = lam('#56524c'), BRASS = lam('#d9b24c', { emissive: '#2a2008' }), SLOT = lam('#5e4c2c');
  const SANDF = lam('#f3d488', { emissive: '#5a4012' }), GLASS = lam('#e4f4fa', { transparent: true, opacity: 0.26, depthWrite: false }), LENS = lam('#6ab6dd', { emissive: '#12384e' });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, p = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); p.add(m); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (r, l, seg = 10, r2 = r) => new THREE.CylinderGeometry(r, r2, l, seg);
  const zc = (z0, z1) => (z0 + z1) / 2; // the middle of a part running from z0 to z1
  // a box running along z from z0 to z1 whose cross-section (width w, height h, centre height y) changes linearly from the front to the back
  const taper = (w0, h0, y0, w1, h1, y1, z0, z1) => {
    const geo = new THREE.BoxGeometry(1, 1, 1), pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const t = pos.getZ(i) + 0.5; pos.setXYZ(i, pos.getX(i) * lerp(w0, w1, t), pos.getY(i) * lerp(h0, h1, t) + lerp(y0, y1, t), lerp(z0, z1, t)); }
    geo.computeVertexNormals(); return geo;
  };
  // many small boxes as one mesh: [w, h, d, x, y, z]
  const boxes = (list, mat, p = body) => { const m = new THREE.Mesh(mergeGeometries(list.map(([w, h, d, x, y, z]) => box(w, h, d).translate(x, y, z))), mat); p.add(m); return m; };
  const BORE = 0.034; // the barrel's axis height
  // ---- lower: pistol grip (in the right fist, raked: its foot leans back), the trigger guard (the index finger lies straight along it), trigger, magazine well
  add(box(0.03, 0.112, 0.032), KHAKI, 0, -0.024, 0.004, -0.25);
  add(box(0.008, 0.04, 0.008), DARKM, 0, 0, -0.062); add(box(0.007, 0.006, 0.056), DARKM, 0, -0.019, -0.036);
  add(box(0.005, 0.022, 0.006), BRASS, 0, -0.005, -0.038, 0.2);
  add(box(0.034, 0.026, 0.126), KHAKI, 0, 0.009, zc(-0.112, 0.014)); // the lower receiver
  add(box(0.03, 0.022, 0.037), KHAKI, 0, -0.011, zc(-0.107, -0.07)); // the magazine well under its front
  add(box(0.004, 0.008, 0.008), BRASS, 0.0175, 0.011, -0.06); // the magazine catch (right side)
  // ---- upper: the receiver, the ejection port and forward assist on the right, the charging handle at the back, the flat top rail
  add(box(0.038, 0.038, 0.134), SANDC, 0, 0.037, zc(-0.114, 0.02));
  add(box(0.004, 0.016, 0.042), DARKM, 0.0195, 0.036, -0.045); // the ejection port
  add(cyl(0.0065, 0.022, 8), BRASS, 0.021, 0.046, -0.002, Math.PI / 2); // the forward assist
  add(box(0.03, 0.009, 0.018), DARKM, 0, 0.053, zc(0.014, 0.032)); // the charging handle (sticks out behind the receiver)
  const RAIL0 = -0.278, RAIL1 = 0.016, RAIL_TOP = 0.0635; // the rail over the receiver and the handguard; RAIL_TOP = the top of its teeth
  add(box(0.022, 0.008, RAIL1 - RAIL0), DARKM, 0, 0.058, zc(RAIL0, RAIL1));
  const teeth = []; for (let z = RAIL1 - 0.008; z > RAIL0 + 0.004; z -= 0.011) teeth.push([0.026, 0.004, 0.005, 0, 0.0615, z]);
  boxes(teeth, DARKM);
  // ---- the handguard: an octagonal tube round the barrel (the left palm cradles it), rows of slots down its sides and under it
  const HG0 = -0.28, HG1 = -0.108, HW = 0.024, HB = -0.004, HT = 0.058, CH = 0.009; // ends, half width, bottom, top, the corners' chamfer
  const oct = new THREE.Shape([[-HW + CH, HB], [HW - CH, HB], [HW, HB + CH], [HW, HT - CH], [HW - CH, HT], [-HW + CH, HT], [-HW, HT - CH], [-HW, HB + CH]].map(([x, y]) => new THREE.Vector2(x, y)));
  add(new THREE.ExtrudeGeometry(oct, { depth: HG1 - HG0, bevelEnabled: false }), SANDC, 0, 0, HG0);
  add(cyl(0.0255, 0.008, 8), DARKM, 0, (HB + HT) / 2, HG1 + 0.0005, Math.PI / 2, Math.PI / 8, 0).scale.set(1.04, 1, 1.4); // the cap ring where it meets the receiver
  const slots = [];
  for (const sx of [-1, 1]) for (let z = -0.13; z > HG0 + 0.01; z -= 0.036) slots.push([0.003, 0.009, 0.022, sx * (HW + 0.0005), (HB + HT) / 2, z]);
  for (let z = -0.135; z > HG0 + 0.01; z -= 0.036) slots.push([0.009, 0.003, 0.022, 0, HB - 0.0005, z]);
  boxes(slots, SLOT);
  // ---- barrel: long and thin past the handguard, a brass collar, a birdcage flash hider; the A-frame front sight on a gas block
  add(cyl(0.0065, 0.15, 8), STEEL, 0, BORE, zc(-0.385, -0.235), Math.PI / 2);
  add(cyl(0.0085, 0.006, 8), BRASS, 0, BORE, -0.378, Math.PI / 2);
  add(cyl(0.0095, 0.03, 6), DARKM, 0, BORE, zc(-0.413, -0.383), Math.PI / 2);
  add(cyl(0.0105, 0.005, 6), DARKM, 0, BORE, -0.4145, Math.PI / 2, Math.PI / 6); // its crown, turned so its edges sit between the hider's
  const irons = new THREE.Group(); body.add(irons); // the iron sights: hidden once the scope is on the rail
  add(box(0.016, 0.018, 0.018), DARKM, 0, BORE, -0.33, 0, 0, 0, irons); // the gas block round the barrel
  for (const sz of [-1, 1]) add(box(0.01, 0.036, 0.007), DARKM, 0, 0.058, -0.33 + sz * 0.005, -sz * 0.32, 0, 0, irons); // the A-frame's legs
  add(box(0.018, 0.008, 0.012), DARKM, 0, 0.075, -0.33, 0, 0, 0, irons); // its top, with the post standing in it
  add(box(0.003, 0.012, 0.003), BRASS, 0, 0.083, -0.33, 0, 0, 0, irons);
  add(box(0.024, 0.006, 0.016), DARKM, 0, RAIL_TOP + 0.002, -0.002, 0, 0, 0, irons); // the rear sight on the rail: a base and an aperture leaf
  add(box(0.016, 0.014, 0.004), DARKM, 0, RAIL_TOP + 0.011, -0.002, 0, 0, 0, irons);
  // ---- the stock: a buffer tube dropping back from the receiver, a castle-nut ring, the collapsible butt (off the bottom right of the view)
  const stock = new THREE.Group(); stock.position.set(0, 0.036, 0.012); stock.rotation.x = 0.3; body.add(stock); // (+z of the group = along the tube)
  add(cyl(0.012, 0.25, 10), DARKM, 0, 0, 0.125, Math.PI / 2, 0, 0, stock);
  add(cyl(0.0155, 0.008, 8), BRASS, 0, 0, 0.018, Math.PI / 2, 0, 0, stock);
  add(taper(0.03, 0.034, 0.001, 0.032, 0.074, -0.019, 0.075, 0.252), KHAKI, 0, 0, 0, 0, 0, 0, stock);
  add(taper(0.036, 0.08, -0.02, 0.036, 0.08, -0.02, 0.246, 0.262), DARKM, 0, 0, 0, 0, 0, 0, stock); // the rubber butt pad, standing proud of the stock
  add(box(0.008, 0.01, 0.028), DARKM, 0, -0.016, 0.068, 0, 0, 0, stock); // the adjustment lever under the stock's front
  // ---- the magazine: a curved box of tinted clear plastic under the receiver, in front of the grip; the sand inside shows the ammo
  // A bent box: `s` runs down the magazine's curve from its top (0) to its foot (MAG.L), the angle grows by MAG.k a metre; `w` is across it (+ = back).
  const mag = new THREE.Group(); mag.position.set(0, MAG.y, MAG.z); body.add(mag);
  const bend = (pos, src, w, d, s0, s1, off = 0) => { // write the bent box into pos from the unit box src
    for (let i = 0; i < pos.count; i++) {
      const x = src[i * 3], y = src[i * 3 + 1], z = src[i * 3 + 2], sv = s0 + (0.5 - y) * (s1 - s0), th = MAG.th0 + MAG.k * sv, ww = off + z * d;
      pos.setXYZ(i, x * w, -(Math.sin(th) - Math.sin(MAG.th0)) / MAG.k - Math.sin(th) * ww, (Math.cos(th) - Math.cos(MAG.th0)) / MAG.k + Math.cos(th) * ww);
    }
    pos.needsUpdate = true;
  };
  const bent = (w, d, s0, s1, mat, off = 0) => {
    const geo = new THREE.BoxGeometry(1, 1, 1, 1, 8, 1), src = Float32Array.from(geo.attributes.position.array);
    bend(geo.attributes.position, src, w, d, s0, s1, off); geo.computeVertexNormals(); geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, mat); mag.add(m); m.userData.src = src; return m;
  };
  const shell = bent(MAG.W, MAG.D, 0, MAG.L, GLASS); shell.renderOrder = 3;
  for (const sw of [-1, 1]) bent(MAG.W + 0.002, 0.003, 0.016, MAG.L - 0.002, DARKM, sw * (MAG.D / 2 + 0.0005)); // dark ribs down its front and back edges
  bent(MAG.W + 0.004, MAG.D + 0.005, MAG.L - 0.004, MAG.L + 0.008, KHAKI); // the base plate
  const FS0 = 0.016, FS1 = MAG.L - 0.002; // the sand: from the foot up to the level of the ammo (it stays inside the clear part below the well)
  const fill = bent(MAG.W - 0.005, MAG.D - 0.006, FS0, FS1, SANDF);
  let fillK = -1;
  // ---- the scope (only once bought): a tube with bell ends and turrets, on two rings clamped to the rail
  const scope = new THREE.Group(); scope.visible = false; body.add(scope);
  const sadd = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => add(geo, mat, x, y, z, rx, ry, rz, scope);
  const SY = SCOPE_Y, AX = Math.PI / 2; // (a cylinder turned by AX runs along z; its first radius is the back end's)
  sadd(cyl(0.012, 0.105), DARKM, 0, SY, zc(-0.185, -0.08), AX);
  sadd(cyl(0.0165, 0.04, 10, 0.0125), DARKM, 0, SY, zc(-0.085, -0.045), AX); // the eyepiece bell (wider at the back)
  sadd(cyl(0.0125, 0.036, 10, 0.02), DARKM, 0, SY, zc(-0.215, -0.179), AX); // the objective bell (wider at the front)
  sadd(cyl(0.021, 0.024), DARKM, 0, SY, zc(-0.236, -0.212), AX);
  sadd(cyl(0.0175, 0.003), LENS, 0, SY, -0.2357, AX); sadd(cyl(0.014, 0.003), LENS, 0, SY, -0.0443, AX); // the lenses, each 1 mm proud of its end
  sadd(cyl(0.008, 0.012, 8), DARKM, 0, SY + 0.016, -0.132); sadd(cyl(0.0085, 0.004, 8), BRASS, 0, SY + 0.023, -0.132); // the elevation turret and its cap
  sadd(cyl(0.008, 0.012, 8), DARKM, 0.016, SY, -0.132, 0, 0, AX); sadd(cyl(0.0085, 0.004, 8), BRASS, 0.023, SY, -0.132, 0, 0, AX); // the windage turret (right)
  for (const z of [-0.098, -0.168]) {
    sadd(cyl(0.0155, 0.012, 12), STEEL, 0, SY, z, AX); // the ring round the tube
    sadd(box(0.012, 0.024, 0.012), STEEL, 0, (RAIL_TOP + SY - 0.0155) / 2 + 0.002, z); // its stem
    sadd(box(0.03, 0.008, 0.016), STEEL, 0, RAIL_TOP + 0.002, z); // the clamp on the rail
  }
  const DROP = new THREE.Vector3(0, -Math.cos(MAG.th0), -Math.sin(MAG.th0)); // the way the magazine slides out of its well
  return {
    group: g, body,
    setFill(f) {
      const k = Math.max(0, Math.min(1, f));
      fill.visible = k > 0.01;
      if (!fill.visible || Math.abs(k - fillK) < 0.002) return;
      fillK = k; bend(fill.geometry.attributes.position, fill.userData.src, MAG.W - 0.005, MAG.D - 0.006, FS1 - (FS1 - FS0) * k, FS1);
    },
    setScope(on) { scope.visible = !!on; irons.visible = !on; },
    setMag(k) { mag.position.set(0, MAG.y, MAG.z).addScaledVector(DROP, 0.04 * k); mag.rotation.x = 0.35 * k; },
  };
}

export function createHands() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.01, 5);
  scene.add(new THREE.HemisphereLight('#fff4dc', '#7a6a50', 1.15));
  const sun = new THREE.DirectionalLight('#fff1d0', 1.1); sun.position.set(0.6, 1, 0.4); scene.add(sun);

  const rig = new THREE.Group(); // moves for bob / switch / throw / drink
  scene.add(rig);
  const { hand, fingers, thumb, thumbRoot, arm } = buildHand();
  rig.add(hand);
  // rest pose: lower right, palm facing a bit inward, fingers forward
  // rest pose: lower right; rolled so the thumb is on top and the palm faces the screen centre,
  // fingers angled up, forward and a little left — the pinch faces you
  const REST = { x: 0.17, y: -0.14, z: -0.38, rx: 0.85, ry: 0.4, rz: -1.3 };

  // sand heap held in the pinch: small grains clustered between thumb tip and index tip
  const GRAINS = 60;
  const grainGeo = new THREE.IcosahedronGeometry(0.0058, 0);
  const heap = new THREE.InstancedMesh(grainGeo, SAND, GRAINS);
  heap.frustumCulled = false;
  const heapOffsets = [];
  for (let i = 0; i < GRAINS; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 0.02, y = Math.random() * 0.016;
    heapOffsets.push(new THREE.Vector3(Math.cos(a) * r, y - r * 0.4, Math.sin(a) * r));
  }
  rig.add(heap);
  // the mound held in two cupped hands: one wide, low dome centred on the seam (x split between the two heaps)
  const MOUND = 120;
  const moundOffsets = [];
  for (let i = 0; i < MOUND; i++) {
    const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random());
    const cx = Math.cos(a) * rr, cz = Math.sin(a) * rr;
    moundOffsets.push(new THREE.Vector3(cx * 0.05, (1 - rr * rr) * 0.034 * (0.6 + 0.4 * Math.random()) + 0.004, cz * 0.04 - 0.012));
  }

  // grains trickling down from the pinch, and grains flung by a throw (camera-space particles)
  const PMAX = 80;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(PMAX * 3); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const parts = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: '#e9cf8f', size: 0.006, sizeAttenuation: true }));
  parts.frustumCulled = false; scene.add(parts);
  const pVel = new Float32Array(PMAX * 3), pLife = new Float32Array(PMAX);
  let pNext = 0;
  function emit(p, v) {
    const i = pNext; pNext = (pNext + 1) % PMAX;
    pPos.set([p.x, p.y, p.z], i * 3); pVel.set([v.x, v.y, v.z], i * 3); pLife[i] = 0.9;
  }

  let cup = buildMug('mug');
  rig.add(cup.mug);

  // left hand: a mirrored copy of the right. With "Both hands" it copies the right hand (sand in both, scoop and
  // throw together); with the pouch or sack it holds that bag.
  const leftRig = new THREE.Group(), mirror = new THREE.Group();
  mirror.scale.x = -1; leftRig.add(mirror); scene.add(leftRig);
  const L = buildHand();
  mirror.add(L.hand);
  // a long sleeve running back from the wrist, only shown while the left arm holds the sack (it is held out in the open, so the arm must reach the screen edge)
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.054, 0.7, 8), SLEEVE);
  armL.userData.sleeve = true; armL.rotation.x = Math.PI / 2; armL.scale.set(1, 1, 0.62); armL.position.z = 0.085 + 0.35; armL.visible = false; L.arm.add(armL); // (in the forearm group: it follows a bent wrist)
  // the same long sleeve on the right forearm, shown only with the rifle (whose grip hand sits far out in front)
  const armR = new THREE.Mesh(armL.geometry, SLEEVE);
  armR.userData.sleeve = true; armR.rotation.x = Math.PI / 2; armR.scale.set(1, 1, 0.62); armR.position.z = 0.085 + 0.35; armR.visible = false; arm.add(armR);
  leftRig.visible = false;
  // the water in your cupped hands: a small flat pool lying in the cup (designer: the first look, but smaller)
  const handWater = new THREE.Mesh(new THREE.CircleGeometry(0.045, 28), SEAWATER_HAND);
  handWater.rotation.x = -Math.PI / 2; handWater.visible = false; scene.add(handWater);
  const heapL = new THREE.InstancedMesh(grainGeo, SAND, GRAINS);
  heapL.frustumCulled = false; leftRig.add(heapL);
  const curL = JSON.parse(JSON.stringify(POSES.relaxed));
  let bag = null, carryLook = 'one';
  function setGlove(on) {
    for (const h of [hand, L.hand]) h.traverse((m) => {
      if (m.userData.skin) m.material = on ? GLOVE : SKIN;
      if (m.userData.puff) m.scale.set(on ? 1.12 : 1, 1, on ? 1.12 : 1);
      if (m.userData.gloveOnly || m.userData.seam) m.visible = on;
    });
  }
  setGlove(false);

  // the current sand tool (null until you make one), and the heap of sand on it
  let tool = null;
  const TGRAINS = 110;
  const toolHeap = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.0062, 0), SAND, TGRAINS);
  toolHeap.frustumCulled = false;
  const toolOffsets = [];
  for (let i = 0; i < TGRAINS; i++) {
    const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random());
    toolOffsets.push(new THREE.Vector3(Math.cos(a) * rr, (1 - rr * rr) * 0.55 * Math.random() + 0.1, Math.sin(a) * rr * 1.1));
  }

  const pail = buildPail(); pail.group.visible = false; rig.add(pail.group); // slot 5 until you own the pump: the bailing scoop
  const pumpsHeld = { hand: buildCarriedPump('hand'), foot: buildCarriedPump('foot'), motor: buildCarriedPump('motor'), motor2: buildCarriedPump('motor2') }; // slot 5 while you carry a pump (of the kind you own)
  for (const k in pumpsHeld) { pumpsHeld[k].group.visible = false; scene.add(pumpsHeld[k].group); }
  let sackHeld = pumpsHeld.hand, pumpKind = 'hand', canLevel = 0;
  const canHeld = buildFuelCan(); canHeld.group.visible = false; scene.add(canHeld.group); // slot 6, once you own the motor pump
  const hoseHeld = buildHoseNozzle(); hoseHeld.group.visible = false; scene.add(hoseHeld.group); const vacHeld = buildVacuumNozzle(); vacHeld.group.visible = false; scene.add(vacHeld.group); const hoseHelds = [hoseHeld, vacHeld]; let hoseSuck = false, hoseClock = 0, hoseKind = 'water', vacFill = 0; // the water hose's end in your hand (E at the machine's reel); hoseSuck: the machine is sucking through it
  const gunHeld = buildGun(); gunHeld.group.visible = false; scene.add(gunHeld.group); // slot 7, once you own the sand gun
  let scopeView = false; // looking through the scope's picture (the HUD overlay): the gun and hands are hidden
  let gunFill = 0, gunFillShown = 0, gunKick = 0, gunReloadT = 1, gunAim = 0, gunAimOn = false; // fill: ammo / magazine (0..1); kick: recoil 1 -> 0; reloadT: 0 -> 1; aim: the scope is up (the gun drops a little)
  let stroke = { on: false, lever: 0 }; // working the placed pump's handle: lever -1 (top) .. 1 (bottom)
  const wallPieces = { sandbag: buildSandbag(), stone: buildWallPiece('stone'), metal: buildWallPiece('metal'), giant: buildWallPiece('giant') }; // slot 4, before the wall is placed
  for (const k in wallPieces) { wallPieces[k].visible = false; scene.add(wallPieces[k]); }
  // the treasure find you carry (the one picked up last): drawn in the right hand while slot 1 (the hands) is out and no sand is in them
  const findMesh = new THREE.Mesh(modelGeometry('shell'), MODEL_MAT); findMesh.visible = false; scene.add(findMesh);
  // the Hut key (bought at the workbench): rests in the same empty right hand, in place of any find, until you use it at the hut door
  const keyMesh = new THREE.Mesh(keyGeometry(), KEY_MAT); keyMesh.visible = false; scene.add(keyMesh);
  let keyHeld = false, keyOnTop = false; // keyOnTop: the key came after the last find picked up, so it is the one in the hand
  const showKey = () => keyHeld && (keyOnTop || !findKind); // whichever you picked up last rests in the hand
  let findKind = null, findScale = 1, flyT = 1, grabT = 1, findSpin = 0;
  const flyFrom = new THREE.Vector3(), _hp = new THREE.Vector3(), findCentre = new THREE.Vector3();
  function setFindKind(kind) {
    if (kind === findKind) return;
    findKind = kind;
    if (!kind) return;
    const g = modelGeometry(kind); g.computeBoundingBox();
    const b = g.boundingBox, size = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
    findScale = HELD_SIZE / Math.max(size, 0.05);
    b.getCenter(findCentre);
    findMesh.geometry = g;
  }
  let shown = 'hands', want = 'hands';
  let pairActive = false, pairPending = false; // the two cupped hands are showing
  let swimming = false, swimK = 0; // 0..1: hands lowered out of view while swimming
  let switchT = 1; // 0..1: drop down then up
  let throwT = 1; // 0..1 animation progress
  let punchT = 1; // the fist jab (0..1 over 0.25 s)
  let bagT = 1, inHand = false; // the reach into the hip bag (0..1 over BAG_REACH); inHand: the handful is in the hand (from the end of the reach until the throw is done)
  let drinking = false, drinkK = 0, slurpT = 1; // mug at the mouth (0..1, eased) and a little pulse per slurp
  let bobT = 0, trickleT = 0, mugTilt = 0, scoopT = 1, fillT = 1;
  const _qIdent = new THREE.Quaternion(), _G = new THREE.Vector3(), _w = new THREE.Vector3(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
  const _rigBase = new THREE.Quaternion(), _qTip = new THREE.Quaternion(), _X = new THREE.Vector3(1, 0, 0);
  const cur = JSON.parse(JSON.stringify(POSES.relaxed));
  const _v = new THREE.Vector3(), _tipA = new THREE.Vector3(), _tipB = new THREE.Vector3(), _m = new THREE.Matrix4();
  const _invR = new THREE.Matrix4(), _invL = new THREE.Matrix4(), _mc = new THREE.Vector3(), _pv = { x: 0, y: 0, z: 0 };
  // the rifle: its pose in camera space this frame, and the hands' fixed orientations in gun space
  const gunP = new THREE.Vector3(), gunQ = new THREE.Quaternion(), _gq = new THREE.Quaternion(), _gm = new THREE.Matrix4(), _gv = new THREE.Vector3(), _UP = new THREE.Vector3(0, 1, 0), _Z = new THREE.Vector3(0, 0, 1);
  const _ga = new THREE.Vector3(), _gb = new THREE.Vector3(), _gc = new THREE.Vector3();
  function gunHandQuats() {
    const P = GUN_POSE, r = 0.25; // r: the grip's rake
    // right hand: the grip runs across the curled fingers (hand x = down the grip toward the pinky), back of the hand to the gun's right
    _ga.set(0, -Math.cos(r), Math.sin(r)); _gb.set(1, 0, 0).applyAxisAngle(_ga, P.rRoll); _gc.crossVectors(_ga, _gb);
    const qR = new THREE.Quaternion().setFromRotationMatrix(_gm.makeBasis(_ga, _gb, _gc));
    const aR = new THREE.Quaternion().setFromUnitVectors(_Z, _gv.set(...P.rArm).normalize()), aRAim = new THREE.Quaternion().setFromUnitVectors(_Z, _gv.set(...P.rArmAim).normalize());
    // left hand (mirrored rig): index toward the muzzle along the handguard, wrist down-left, back of the hand down (palm up)
    const p = new THREE.Vector3(0, 0, -1), c = new THREE.Vector3(...P.lWrist); c.addScaledVector(p, -c.dot(p)).normalize();
    const b = new THREE.Vector3().crossVectors(c, p);
    const qL = new THREE.Quaternion().setFromRotationMatrix(_gm.makeBasis(p, b, c));
    const a = new THREE.Vector3(...P.lArm).normalize(); // (hand space of the mirrored hand: +x = toward the pinky = back along the gun, +y = back of the hand = down)
    const aL = new THREE.Quaternion().setFromUnitVectors(_Z, a), aLAim = new THREE.Quaternion().setFromUnitVectors(_Z, a.set(...P.lArmAim).normalize());
    return { qR, aR, aRAim, qL, aL, aLAim };
  }
  let gunQs = gunHandQuats(), gunA = 0;

  function applyPoseTo(h, st, target, k) {
    for (let f = 0; f < 4; f++) for (let j = 0; j < 2; j++) st.fingers[f][j] = lerp(st.fingers[f][j], target.fingers[f][j], k);
    st.thumb[0] = lerp(st.thumb[0], target.thumb[0], k); st.thumb[1] = lerp(st.thumb[1], target.thumb[1], k);
    h.fingers.forEach((fg, f) => { fg.base.rotation.x = -st.fingers[f][0]; fg.mid.rotation.x = -st.fingers[f][1]; });
    h.thumbRoot.rotation.x = -st.thumb[0] * 0.6;
    h.thumb.base.rotation.y = -st.thumb[0] * 0.9; h.thumb.mid.rotation.x = -st.thumb[1];
  }
  const R = { fingers, thumb, thumbRoot };
  const applyPose = (target, k) => applyPoseTo(R, cur, target, k);

  return {
    scene, camera, hoseRig: HOSE_RIG, gunPose: GUN_POSE, poses: POSES, gunRetune() { gunQs = gunHandQuats(); }, // (gunPose / poses: for tuning from a test script)
    /** What your upgrades look like: glove on or bare hands, carry ('one'|'both'|'pockets'|'pouch'|'sack'|'bigsack'),
     *  mug ('mug'|'bigMug'|'bottle'|'canteen'), suit ('shirt'|'light'|'desert': the cuff). */
    setLook({ glove = false, carry = 'one', mug: mugKind = 'mug', suit = 'shirt' }) {
      setGlove(glove);
      const cuffMat = SUIT_CUFF[suit] || SLEEVE;
      for (const h of [hand, L.hand]) h.traverse((m) => {
        if (m.userData.sleeve) m.material = cuffMat;
        if (m.userData.suitTrim) m.visible = m.userData.suitTrim === suit;
      });
      carryLook = carry;
      const bagKind = carry === 'pouch' || carry === 'sack' || carry === 'bigsack' ? carry : null;
      if ((bag?.kind || null) !== bagKind) {
        if (bag) scene.remove(bag.bag);
        bag = bagKind ? buildBag(bagKind) : null;
        if (bag) scene.add(bag.bag);
      }
      if (cup.kind !== mugKind) { rig.remove(cup.mug); cup = buildMug(mugKind); rig.add(cup.mug); }
    },
    /** Which sand tool you own ('spoon' | 'toyShovel' | 'shovel' | 'bucket' | null). */
    setTool(kind) {
      if ((tool?.kind || null) === kind) return;
      if (tool) { scene.remove(tool.group); tool.spot.remove(toolHeap); }
      tool = kind ? buildTool(kind) : null;
      if (tool) { scene.add(tool.group); tool.spot.add(toolHeap); tool.group.visible = false; }
    },
    /** Item in hand changed ('hands' | 'mug' | 'tool' | 'wall' | 'pump' | 'pail' | 'hand' | 'can' | 'hose'): play the drop-and-raise switch. */
    setHeld(item) { if (item !== want) { want = item; switchT = 0; } },
    /** While swimming the hands sink out of view (and stay there). */
    setSwimming(on) { swimming = on; },
    /** True once the hands are completely out of view (the caller can skip drawing them). */
    isHidden() { return swimK >= 0.995; },
    throwFlick() { throwT = 0; bagT = 1; inHand = true; },
    /** Click with water cupped: the same flick, but no sand comes out of the bag with it. */
    spillFlick() { throwT = 0; bagT = 1; inHand = false; },
    /** Click with sand carried: the hand dips back to the sand bag at the hip and returns with a handful (call throwFlick when it is up). */
    reachBag() { bagT = 0; inHand = false; },
    /** A punch (bare hands, click with nothing in them): the right fist jabs forward and back. */
    punch() { punchT = 0; },
    keyPush() { grabT = 0; }, // putting the key in the lock: just the small dip of the hand, no throw (no sand, no two-hand pose)
    /** The treasure kind in your hand (the last one in the bag), or null for a bare hand. */
    setFind(kind) { setFindKind(kind || null); },
    /** You carry the Hut key (drawn in the empty hand while slot 1 is out and no sand is in it). It slides in from below when you get it. */
    setKey(on) { on = !!on; if (on && !keyHeld) { flyT = 0; grabT = 0; flyFrom.set(0.05, -0.3, -0.5); keyOnTop = true; } keyHeld = on; },
    /** You just took a find (from the seabed or the shelf): it flies from `from` (a point in the hand camera's space, or null: from below) into the hand. */
    pickupFly(kind, from = null) {
      setFindKind(kind); flyT = 0; grabT = 0; keyOnTop = false; // a fresh find goes on top of the key
      if (from) flyFrom.copy(from); else flyFrom.set(0.05, -0.3, -0.5);
    },
    /** Working the placed pump's handle (hold click next to it): the fist goes up and down with the handle (lever -1 top .. 1 bottom). */
    setPumpStroke(on, lever = 0) { stroke.on = on; stroke.lever = lever; },
    /** The machine is sucking seawater through the hose in your hand: the nozzle shivers and its hose pulses. */
    setHoseSucking(on) { hoseSuck = !!on; },
    /** Which hose the hand holds when it holds the hose: 'water' (steel nozzle) | 'vacuum' (the sand vacuum's wide sand-coloured one) and how full the truck's bed is (0..1, the gauge on the vacuum's nozzle). Safe to call every frame. */
    setHoseKind(kind, fill = 0) { hoseKind = kind === 'vacuum' ? 'vacuum' : 'water'; vacFill = fill; },
    /** The sand gun's state each frame: how full its magazine is (0..1), whether the scope is on it, whether you look through it (right mouse). */
    setGun(fill, scope, aiming = false) { gunFill = Math.max(0, Math.min(1, fill)); gunHeld.setScope(scope); gunAimOn = !!aiming && scope; },
    /** The scope overlay is up: the first-person gun and both hands are hidden. */
    setScopeView(on) { scopeView = !!on; },
    /** A shot went off: the gun kicks back. */
    gunShot() { gunKick = 1; },
    /** R: the magazine drops out, fills with sand and goes back in. */
    gunReload() { gunReloadT = 0; },
    /** The Fuel can upgrade level 0..3: the can in the fist grows. */
    setCanLevel(n) { canLevel = Math.max(0, Math.min(3, n | 0)); },
    /** Which pump you carry in slot 5: 'hand' | 'foot' | 'motor' | 'motor2' (its look in the fist). */
    setPumpKind(kind) { pumpKind = kind; sackHeld = pumpsHeld[kind] || pumpsHeld.hand; },
    /** Holding the mouse button with the mug out: lift it to your mouth and keep it there. */
    setDrinking(on) { drinking = on; },
    /** One slurp: a small extra tip of the mug. */
    slurp() { slurpT = 0; },
    drinkSip() { slurpT = 0; },
    /** E at the hourglass: reach down with open fingers, pinch, lift. */
    scoopSand() { scoopT = 0; },
    /** E at the pond (mug) or at the water inside the wall (pail): dip down and forward, tip it in, lift it back. */
    scoopWater() { fillT = 0; },
    /** Narrower than 16:9 the held things shrink (so they never fill a narrow window): by (aspect / (16:9)) ^ 0.6, anchored to the bottom edge (designer change 2026-12-26). */
    resize(a) {
      camera.aspect = a; camera.updateProjectionMatrix();
      const s = Math.min(1, (a / (16 / 9)) ** 0.6), e = camera.projectionMatrix.elements;
      e[0] *= s; e[5] *= s; e[9] = 1 - s;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    },
    update(dt, { carried: carriedIn, mugSips, mugMax, moving, sprint, toolAmount = 1, toolMax = toolAmount, carryMax = 2, bagAmount = carriedIn, bagMax = carryMax, wallPlaced = false, wallKind = 'sandbag', pailSips = 0, pailMax = 4, handSips = 0, sackSips = 0, sackMax = 20, canFill = 0 }) {
      bagT = Math.min(1, bagT + dt / BAG_REACH);
      if (throwT >= 1 && scoopT >= 1 && bagT >= 1) inHand = false; // the carried sand rides in the bag at your hip; it is in the hand only for a scoop or a throw
      const carried = shown === 'hands' && (handSips > 0 || (!inHand && scoopT >= 1)) ? 0 : carriedIn; // bare hands: empty at rest, and only water while you cup it (the sand stays in the bag)
      const bagNow = shown === 'hands' && bagT < 1 && carriedIn > 0;
      // switch: first half drops out of view, swap, second half comes back
      if (switchT < 1) { switchT = Math.min(1, switchT + dt / 0.36); if (switchT >= 0.5) shown = want; }
      const drop = switchT < 1 ? Math.sin(switchT * Math.PI) * 0.32 : 0;
      swimK += ((swimming ? 1 : 0) - swimK) * Math.min(1, dt * 8);
      if (!swimming && swimK < 0.005) swimK = 0; else if (swimming && swimK > 0.995) swimK = 1;
      scene.position.y = -swimK * 1.2;
      throwT = Math.min(1, throwT + dt / 0.38);
      punchT = Math.min(1, punchT + dt / 0.25);
      drinkK += ((drinking && shown === 'mug' ? 1 : 0) - drinkK) * Math.min(1, dt * 7);
      slurpT = Math.min(1, slurpT + dt / 0.4);
      scoopT = Math.min(1, scoopT + dt / 0.7);
      fillT = Math.min(1, fillT + dt / 0.95);
      gunKick = Math.max(0, gunKick - dt / 0.22); gunReloadT = Math.min(1, gunReloadT + dt / 0.9); gunAim += ((gunAimOn ? 1 : 0) - gunAim) * Math.min(1, dt * 10);
      // 0 → 1 → 0 bell curve over an animation (holds at the bottom in the middle)
      const bell = (t, a = 0.35, b = 0.6) => (t < a ? ease(t / a) : t > b ? 1 - ease((t - b) / (1 - b)) : 1);
      bobT += dt * (moving ? (sprint ? 13 : 9) : 1.6);
      const bobAmp = moving ? (sprint ? 0.014 : 0.009) : 0.003;

      // "Both hands": two palms-up hands cupped together like a bowl (the one-hand look keeps the pinch)
      // (designer 2026-12-24) the cupped pair is for water only, sand carried or not
      // empty-handed you have the normal single right hand. The change dips the hands out of view and back, like a slot switch.
      const wantPair = shown === 'hands' && handSips > 0; // (designer 2026-12-18: sand rides in the bag at the hip, so only water is cupped in two hands) // (water in the cupped hands always uses the pair)
      if (shown !== 'hands') { pairActive = false; pairPending = false; }
      else if (wantPair === pairActive) pairPending = false;
      else {
        if (!pairPending) { pairPending = true; if (switchT >= 1) switchT = 0; }
        if (switchT >= 0.5) { pairActive = wantPair; pairPending = false; }
      }
      const pairHands = pairActive && shown === 'hands';
      // pose
      let target = POSES.relaxed;
      if (shown === 'mug') target = cup.kind === 'bottle' ? POSES.bottle : POSES.grip;
      else if (shown === 'tool') target = tool && tool.kind !== 'spoon' && tool.kind !== 'toyShovel' ? POSES.fistAcross : POSES.fist;
      else if (shown === 'gun') target = POSES.rifleGrip;
      else if (shown === 'pump' || shown === 'can' || shown === 'hose' || shown === 'pail' || (shown === 'wall' && !wallPlaced)) target = POSES.grip;
      else if (shown === 'wall' || shown === 'hand') target = POSES.relaxed; // the wall stands in the water / the pump stands on it: empty hand
      if (shown === 'hand' && stroke.on) target = POSES.grip; // working the pump handle: the fist closes round it
      else if (carried > 0) target = POSES.pinch;
      const holding = shown === 'hands' && !pairHands && carried <= 0 && (!!findKind || keyHeld); // a treasure find (or the key) rests in the hand
      flyT = Math.min(1, flyT + dt / FIND_FLY); grabT = Math.min(1, grabT + dt / 0.5);
      if (holding) target = showKey() ? POSES.keyPinch : POSES.cradle;
      if (shown === 'gun') target = POSES.rifleGrip; // (sand carried in the other slot does not open the grip)
      if (shown === 'hands' && throwT < 1) target = throwT < 0.35 ? POSES.pinch : POSES.open;
      if (shown === 'hands' && scoopT < 1) target = scoopT < 0.45 ? POSES.reach : POSES.pinch;
      if (shown === 'hands' && punchT < 1) target = POSES.grip; // the fist
      if (pairHands) {
        target = POSES.cupped;
        if (throwT < 1 && throwT >= 0.35) target = POSES.open;
        else if (scoopT < 0.45) target = POSES.open;
      }
      applyPose(target, Math.min(1, dt * 14));

      // rig position: rest + bob + switch drop + throw flick + drink lift
      let x = REST.x + Math.cos(bobT) * bobAmp, y = REST.y - drop + Math.abs(Math.sin(bobT)) * bobAmp, z = REST.z;
      let rx = REST.rx, ry = REST.ry, rz = REST.rz;
      if (shown === 'hands' && throwT < 1) {
        const t = throwT;
        const wind = t < 0.3 ? ease(t / 0.3) : 1 - ease((t - 0.3) / 0.7);
        const fling = t < 0.3 ? -0.3 * ease(t / 0.3) : Math.sin(((t - 0.3) / 0.7) * Math.PI);
        z -= 0.12 * fling; y += 0.05 * fling + 0.02 * wind; rx += 0.6 * fling - 0.3 * wind;
      }
      if (bagNow) { const k = Math.sin(bagT * Math.PI); y -= 0.16 * k; x += 0.07 * k; z += 0.06 * k; rx -= 0.5 * k; } // dip to the bag at the hip and back up
      if (shown === 'hands' && punchT < 1) { const k = Math.sin(punchT * Math.PI); z -= 0.26 * k; y += 0.06 * k; x -= 0.08 * k; rx -= 0.35 * k; } // the jab: out ahead and back
      if (shown === 'hands' && grabT < 1 && !pairHands) { const k = Math.sin(grabT * Math.PI); y -= 0.03 * k; z -= 0.04 * k; rx -= 0.25 * k; } // a little dip as the hand closes on the find
      if (shown === 'hands' && scoopT < 1) {
        // reach down and forward to the pile, fingers open; pinch at the bottom; lift back
        const k = bell(scoopT, 0.35, 0.55);
        y -= 0.06 * k; z -= 0.06 * k; x -= 0.04 * k; rx -= 0.75 * k;
      }
      if (pairHands) {
        // both hands low in front, palms up (rolled half a turn), inner little-finger edges touching and a bit lower,
        // fingers forward and slightly inward
        x = 0.05 * PAIR_SCALE; y = -0.135 - drop + Math.abs(Math.sin(bobT)) * bobAmp; z = -0.3 + Math.cos(bobT * 0.5) * bobAmp * 0.6;
        rx = 0.12; ry = 0.1; rz = Math.PI + 0.3;
        if (scoopT < 1) {
          // dip down and forward together, tip the fingers down to scoop, come back up
          const k = bell(scoopT, 0.35, 0.55);
          y -= 0.025 * k; z -= 0.06 * k; rx -= 0.3 * k;
        }
        if (throwT < 1) {
          // wind back a little, then fling up and forward
          const t = throwT;
          const wind = t < 0.3 ? ease(t / 0.3) : 1 - ease((t - 0.3) / 0.7);
          const fling = t < 0.3 ? -0.3 * ease(t / 0.3) : Math.sin(((t - 0.3) / 0.7) * Math.PI);
          z -= 0.12 * fling; y += 0.07 * fling + 0.01 * wind; rx += 0.45 * fling - 0.2 * wind;
        }
      }
      if (shown === 'mug') {
        // mug held by its handle, hand to the right of it; drinking lifts it to the mouth
        // upright fist, knuckles up and forward (like holding a real mug in front of you); mug tipped a bit
        // toward you so you see into it
        x = 0.16; y -= 0.01; z = -0.36; rx = 0.95; ry = -0.1; rz = -1.4;
        mugTilt = 0.35;
        if (fillT < 1) {
          // dip into the pond: the hand goes out and DOWN toward the water in front (nothing toward the face), and the
          // mug tips its rim forward and down into it, then comes back: the reverse of the throw (forward and up)
          const k = bell(fillT, 0.35, 0.65);
          const bt = cup.kind === 'bottle'; // the bottle tips the whole hand, so it needs less tip and less drop to stay on screen
          y -= (bt ? 0.02 : 0.06) * k; z -= 0.16 * k; x -= 0.02 * k; mugTilt = lerp(0.35, bt ? -0.3 : -0.95, k);
        }
        if (drinkK > 0.001) {
          // at the mouth: tipped further the emptier it is, with a little extra tip on each slurp
          const k = ease(drinkK), full = Math.min(1, mugSips / (mugMax || MUG_SIPS));
          const pulse = Math.sin(Math.min(1, slurpT) * Math.PI);
          x = lerp(x, 0.1, k); y = lerp(y, -0.05, k) + 0.006 * pulse; z = lerp(z, -0.33, k);
          mugTilt = lerp(0.35, 0.85 + 0.4 * (1 - full) + 0.15 * pulse, k);
        }
      }
      // tool: same upright fist as the mug; scooping dips the blade into the pile, throwing swings it forward
      let tPitch = 0, tRoll = 0;
      if (shown === 'tool' && tool) {
        // same wrist spot as the empty hand; the tool is placed into the fist (see buildTool)
        x = REST.x; y = REST.y + tool.lift - drop + Math.abs(Math.sin(bobT)) * bobAmp; z = REST.z;
        if (tool.at) { x = tool.at.x; y = tool.at.y - drop + Math.abs(Math.sin(bobT)) * bobAmp; z = tool.at.z; } // the shovel: x/y/z = where the right grip is
        if (scoopT < 1) {
          const k = bell(scoopT, 0.35, 0.55);
          if (tool.kind === 'barrow') { y += 0.04 * k; z -= 0.02 * k; tPitch -= 0.22 * k; } // the barrow tips forward only a little, like tipping its load out
          else { y -= 0.07 * k; z -= 0.05 * k; x -= 0.03 * k; tPitch -= 0.7 * k; }
        }
        if (throwT < 1) {
          const t = throwT;
          const wind = t < 0.3 ? ease(t / 0.3) : 1 - ease((t - 0.3) / 0.7);
          const fling = t < 0.3 ? 0 : Math.sin(((t - 0.3) / 0.7) * Math.PI);
          if (tool.kind === 'barrow') { y += 0.04 * fling - 0.01 * wind; z -= 0.02 * fling; tPitch += -0.22 * fling; } // the handles lift, the tub tips forward over the wheel
          else {
            z += 0.03 * wind - 0.1 * fling; y += 0.05 * fling - 0.02 * wind; tPitch += -0.3 * wind + 0.8 * fling;
            if (tool.kind === 'bucket') tPitch += 0.6 * fling; else tRoll = 0.9 * fling; // bucket tips out, blades flick over
          }
        }
      }
      if (shown === 'wall' && !wallPlaced) {
        // the sandbag hangs from the fist; throwing and scooping do nothing with it, but a place gives it a little push
        x = 0.17; y = REST.y - drop + Math.abs(Math.sin(bobT)) * bobAmp - 0.02; z = -0.37; rx = 0.95; ry = -0.1; rz = -1.4;
        if (throwT < 1) { const k = Math.sin(throwT * Math.PI); y -= 0.05 * k; z -= 0.06 * k; }
      }
      let pailPitch = 0.7;
      if (shown === 'pump') {
        // carrying the hand pump: the water sack hangs from the fist; a click-place gives it a little push
        x = 0.17; y = REST.y - drop + Math.abs(Math.sin(bobT)) * bobAmp - 0.02; z = -0.37; rx = 0.95; ry = -0.1; rz = -1.4;
        if (throwT < 1) { const k = Math.sin(throwT * Math.PI); y -= 0.04 * k; z -= 0.05 * k; }
      }
      let gunReloadK = 0;
      if (shown === 'gun') {
        // a shouldered rifle: grip low on the right, the barrel running forward and in toward the crosshair; the scope brings it straight
        // ahead with the eyepiece on the eye line. Every shot kicks it back and up; a reload lifts it a little, tips the muzzle up and rolls the
        // underside toward you while the magazine drops out of its well (setMag) and the sand in it rises.
        gunReloadK = gunReloadT < 1 ? bell(gunReloadT, 0.25, 0.7) : 0;
        const P = GUN_POSE, a = ease(gunAim), bob = Math.abs(Math.sin(bobT)) * bobAmp * (1 - 0.7 * a);
        gunA = a;
        _gv.set(0, -SCOPE_Y * P.scale - P.below, -P.eye - 0.133 * P.scale); // aimed: the scope's axis on the view axis, the eyepiece `eye` ahead
        gunP.set(...P.hip).lerp(_gv, a);
        gunP.x += Math.cos(bobT) * bobAmp * (1 - 0.7 * a); gunP.x -= 0.02 * gunReloadK; gunP.y += bob - drop + 0.015 * gunReloadK + 0.006 * gunKick; gunP.z += 0.03 * gunKick + 0.02 * gunReloadK;
        _gv.set(...P.hip); _gq.setFromRotationMatrix(_gm.lookAt(_gv, _gb.set(0, P.convY, -P.conv), _UP)); // hip: the barrel toward the crosshair, far ahead
        gunQ.copy(_gq).slerp(_qIdent, a);
        _e.set(0.26 * gunKick * (1 - 0.6 * a) + 0.12 * gunReloadK, 0, -0.3 * gunReloadK, 'XYZ'); gunQ.multiply(_gq.setFromEuler(_e));
      }
      if (shown === 'hose') {
        // the hose's nozzle in the fist, held out forward (the same wrist as the fuel can); sucking makes it shiver a little
        hoseClock += dt; const sh = hoseSuck ? 1 : 0;
        x = HOSE_RIG.x; y = HOSE_RIG.y - drop + Math.abs(Math.sin(bobT)) * bobAmp + Math.sin(hoseClock * 53) * 0.0015 * sh; z = HOSE_RIG.z; rx = HOSE_RIG.rx; ry = HOSE_RIG.ry; rz = HOSE_RIG.rz;
      }
      if (shown === 'can') {
        // the fuel can hangs from the fist by its handle: filling dips it, pouring (click / F at the motor) tips it over the tank
        // (designer) wrist turned so the palm faces down, back of the hand up, fingers curled down round the handle from above
        x = CAN_RIG.x; y = CAN_RIG.y - drop + Math.abs(Math.sin(bobT)) * bobAmp; z = CAN_RIG.z; rx = CAN_RIG.rx; ry = CAN_RIG.ry; rz = CAN_RIG.rz;
        if (fillT < 1) { const k = bell(fillT, 0.35, 0.65); y -= 0.05 * k; z -= 0.04 * k; }
        if (throwT < 1) { const k = Math.sin(throwT * Math.PI); y += 0.02 * k; z -= 0.05 * k; x -= 0.03 * k; rx += 0.5 * k; }
      }
      if (shown === 'pail') {
        // the pail hangs from the fist by its wire; scooping dips it down and forward and tips it in, pouring tips it over,
        
        x = 0.17; y = REST.y - drop + Math.abs(Math.sin(bobT)) * bobAmp - 0.02; z = -0.37; rx = 0.95; ry = -0.1; rz = -1.4;
        if (fillT < 1) { const k = bell(fillT, 0.35, 0.65); y -= 0.06 * k; z -= 0.16 * k; x -= 0.02 * k; pailPitch -= 1.3 * k; } // the same dip as the mug at the pond: forward and down, rim tipped away into the water
        if (throwT < 1) { const k = Math.sin(throwT * Math.PI); y += 0.03 * k; z -= 0.07 * k; pailPitch -= 1.1 * k; } // fling the water AWAY: the cup swings forward and tips its mouth out, away from you
      }
      if (shown === 'hand' && stroke.on) {
        // slot 5 with the pump standing on the wall: no pail, just your free hand; the fist rides the handle up and down
        const t = (stroke.lever + 1) / 2;
        y += 0.05 - 0.1 * t; z -= 0.08 + 0.04 * t; rx -= 0.25 - 0.25 * t;
      }
      rig.position.set(x, y, z);
      rig.scale.setScalar(pairHands ? PAIR_SCALE : 1);
      leftRig.scale.setScalar(pairHands ? PAIR_SCALE : 1);
      rig.rotation.order = pairHands ? 'YXZ' : 'XYZ';
      rig.rotation.set(rx, ry, rz);
      // the bottle stays put in the hand: while drinking the whole hand tips (not the bottle inside the fist)
      const bottleTip = shown === 'mug' && cup.kind === 'bottle' ? mugTilt - 0.35 : 0;
      if (shown === 'tool' && tool) {
        // the hand is turned to suit the tool; scooping / throwing tip the whole fist about the grip point, so the tool never slips in it
        _qa.setFromAxisAngle(_X, tPitch);
        if (tRoll) _qa.multiply(_qb.setFromAxisAngle(tool.dir, tRoll));
        // tip about the grip point: grip G0 with the base orientation, then rotate the wrist about it
        if (tool.at) { // wrist so that the grip lands on x/y/z; the pivot is the middle between the two hands
          _w.set(x, y, z).sub(_v.copy(tool.grip).applyQuaternion(tool.qHand));
          _G.set(x, y, z).addScaledVector(tool.dir, tool.two.dist * 0.5);
        } else _G.copy(tool.grip).applyQuaternion(tool.qHand).add(_w.set(x, y, z));
        rig.quaternion.copy(_qa).multiply(tool.qHand);
        rig.position.copy(_w).sub(_G).applyQuaternion(_qa).add(_G);
      }
      arm.quaternion.copy(shown === 'tool' && tool ? tool.armLocal : _qIdent);
      _rigBase.copy(rig.quaternion);
      if (bottleTip) rig.quaternion.premultiply(_qTip.setFromAxisAngle(_X, bottleTip));
      if (tool) {
        tool.group.visible = shown === 'tool';
        if (tool.group.visible) {
          rig.updateMatrixWorld(true);
          // the handle runs through the middle of the curled fingers
          tool.group.quaternion.copy(rig.quaternion).multiply(tool.qTool);
          tool.group.position.copy(rig.position).add(_v.copy(tool.grip).add(tool.back).applyQuaternion(rig.quaternion));
          const full = Math.min(1, carried / Math.max(1, toolMax)); // the tool's heap / bucket level follows what it can hold
          const showHeap = carried > 0 && !(throwT < 1 && throwT >= 0.4) && !(scoopT < 0.45);
          toolHeap.visible = showHeap && !tool.sand;
          if (tool.sand) { // the barrow's load: one smooth mesh, scaled about the tub cone's apex so it fills the tub at that level
            const sd = tool.sand, on = showHeap, sc = sd.sMin + (1 - sd.sMin) * full;
            sd.mesh.visible = on;
            if (on) { sd.cut.value = -sd.apex * (1 - sc) / sc; sd.mesh.scale.setScalar(sc); sd.mesh.position.set(sd.x, sd.y0 + sd.apex * (1 - sc), sd.z); }
          }
          if (tool.group.userData.fill) {
            // bucket: the sand level rises inside
            const fill = tool.group.userData.fill;
            fill.visible = carried > 0 && !(throwT < 1 && throwT >= 0.4);
            fill.position.y = tool.group.userData.fillY + 0.07 * full; tool.spot.position.y = fill.position.y;
            const s = 0.82 + 0.2 * full; fill.scale.set(s, s, 1);
          }
          if (showHeap && !tool.sand) {
            const n = Math.min(TGRAINS, Math.round(18 + (TGRAINS - 18) * full));
            toolHeap.count = n;
            const hs = tool.r * (0.7 + 0.3 * full);
            for (let i = 0; i < n; i++) {
              _v.copy(toolOffsets[i]).multiplyScalar(hs);
              if (tool.flat) _v.y *= 0.3 + 0.9 * full; // a barrow's heap rises with its load
              toolHeap.setMatrixAt(i, _m.makeTranslation(_v.x, _v.y, _v.z));
            }
            toolHeap.instanceMatrix.needsUpdate = true;
          }
          if (throwT >= 0.4 && throwT - dt / 0.38 < 0.4) {
            tool.group.updateMatrixWorld(true);
            tool.spot.getWorldPosition(_v);
            const nSpray = 16 + Math.round(16 * full);
            for (let k = 0; k < nSpray; k++) emit(_v, { x: (Math.random() - 0.5) * 0.5, y: 0.2 + Math.random() * 0.35, z: -1.2 - Math.random() * 0.9 });
          }
        }
      }
      pail.group.visible = shown === 'pail';
      for (const k in pumpsHeld) pumpsHeld[k].group.visible = shown === 'pump' && pumpsHeld[k] === sackHeld;
      if (pail.group.visible) {
        // like the mug: upright on screen (a bit tipped toward you, more while dipping / pouring), the handle in the curled fingers
        _q.setFromEuler(_e.set(pailPitch - 0.7 + 0.2, 0, 0));
        pail.group.quaternion.copy(_rigBase).invert().multiply(_q);
        rig.updateMatrixWorld(true);
        fingers[1].mid.getWorldPosition(_tipA); fingers[1].tip.getWorldPosition(_tipB);
        pail.group.position.copy(rig.worldToLocal(_tipA.add(_tipB).multiplyScalar(0.5))).sub(_v.copy(pail.offset).applyQuaternion(pail.group.quaternion));
        pail.setFill(Math.min(1, pailSips / pailMax));
      }
      if (sackHeld.group.visible) {
        // only the pump in the fist (the grip is the group's origin); the sack hangs on the pump itself
        rig.updateMatrixWorld(true);
        fingers[1].mid.getWorldPosition(_tipA); fingers[1].tip.getWorldPosition(_tipB);
        _tipA.add(_tipB).multiplyScalar(0.5);
        sackHeld.group.position.copy(_tipA).add(PUMP_HOLD); sackHeld.group.rotation.set(0.1 + Math.sin(bobT * 0.7) * 0.03, PUMP_YAW, 0.04, 'YXZ'); sackHeld.setFill(Math.min(1, sackSips / sackMax));
      }
      hoseHeld.group.visible = shown === 'hose' && hoseKind !== 'vacuum'; vacHeld.group.visible = shown === 'hose' && hoseKind === 'vacuum';
      for (const hh of hoseHelds) if (hh.group.visible) {
        rig.updateMatrixWorld(true);
        fingers[1].mid.getWorldPosition(_tipA); fingers[1].tip.getWorldPosition(_tipB);
        _tipA.add(_tipB).multiplyScalar(0.5);
        hand.getWorldQuaternion(_qa); _G.set(1, 0, 0).applyQuaternion(_qa); _G.y = 0; _G.normalize();
        hh.group.quaternion.setFromEuler(_e.set(HOSE_RIG.pitch + Math.sin(bobT * 0.7) * 0.02, HOSE_RIG.yaw, HOSE_RIG.roll, 'YXZ')); // the nozzle points forward, a little up and in; the hose falls away below it
        hh.group.scale.setScalar(HOSE_RIG.scale);
        hh.group.position.copy(_tipA).add(_v.copy(CAN_HOLD).applyQuaternion(_qa));
        hh.pulse(hoseSuck ? hoseClock * 9 : -10);
        if (hh === vacHeld) vacHeld.setFill(vacFill);
      }
      canHeld.group.visible = shown === 'can';
      if (canHeld.group.visible) {
        rig.updateMatrixWorld(true);
        fingers[1].mid.getWorldPosition(_tipA); fingers[1].tip.getWorldPosition(_tipB);
        _tipA.add(_tipB).multiplyScalar(0.5);
        const pour = throwT < 1 ? Math.sin(throwT * Math.PI) : 0, dip = fillT < 1 ? bell(fillT, 0.35, 0.65) : 0; // tip it over the tank / lower it into the pot
        // the handle runs along the fist's grip axis (the hand's x, across the curled fingers), the can hangs from it
        hand.getWorldQuaternion(_qa); _G.set(1, 0, 0).applyQuaternion(_qa); _G.y = 0; _G.normalize();
        _e.set(0.05 + Math.sin(bobT * 0.7) * 0.02 + 0.3 * pour, CAN_YAW, 0.05 + 1.0 * pour + 0.1 * dip, 'YXZ'); // the spout is on the left: pouring tips it down that side
        canHeld.group.quaternion.setFromEuler(_e);
        canHeld.group.scale.setScalar(CAN_SCALE[canLevel] || 1);
        canHeld.group.position.copy(_tipA).add(_v.copy(CAN_HOLD).applyQuaternion(_qa));
        canHeld.setFill(Math.min(1, canFill));
      }
      gunHeld.group.visible = shown === 'gun' && !scopeView; armR.visible = gunHeld.group.visible; thumbRoot.rotation.y = 0.85;
      if (gunHeld.group.visible) {
        gunHeld.group.position.copy(gunP); gunHeld.group.quaternion.copy(gunQ);
        // the right fist closes round the pistol grip: its grip hole at rAt (gun space), low enough that the hand stays clear of the receiver
        rig.quaternion.copy(gunQ).multiply(gunQs.qR);
        _gv.set(...GUN_POSE.rAt).multiplyScalar(GUN_POSE.scale).applyQuaternion(gunQ).add(gunP);
        rig.position.copy(_gv).sub(_v.copy(FIST_GRIP).applyQuaternion(rig.quaternion));
        arm.quaternion.copy(gunQs.aR).slerp(gunQs.aRAim, gunA);
        thumbRoot.rotation.y = GUN_POSE.thumbYaw; // the thumb turned in round the back of the grip to its left side (put back below for everything else)
        gunHeld.group.scale.setScalar(GUN_POSE.scale);
        gunFillShown += (gunFill - gunFillShown) * Math.min(1, dt * (gunReloadT < 1 ? 4 : 12));
        gunHeld.setFill(gunFillShown); gunHeld.setMag(gunReloadK);
      }
      const sandbag = wallPieces[wallKind] || wallPieces.sandbag;
      for (const k in wallPieces) wallPieces[k].visible = false;
      sandbag.visible = shown === 'wall' && !wallPlaced;
      if (sandbag.visible) {
        rig.updateMatrixWorld(true);
        fingers[1].mid.getWorldPosition(_tipA); fingers[1].tip.getWorldPosition(_tipB);
        sandbag.position.copy(_tipA.add(_tipB).multiplyScalar(0.5));
        sandbag.rotation.set(0.45, 0.2, 0, 'YXZ');
      }
      // mug placement in the hand's grip
      const mug = cup.mug;
      mug.visible = shown === 'mug';
      if (mug.visible) {
        // in the palm (palm side is -y in hand space); kept upright on screen whatever the hand's angle,
        // tilted toward you while drinking
        _q.setFromEuler(_e.set(mugTilt - bottleTip, 0, 0));
        mug.quaternion.copy(_rigBase).invert().multiply(_q);
        // put the mug so its handle sits right in the curled fingers (between the middle joints of the
        // middle and ring fingers): mug position = grip point − (handle loop centre, turned like the mug)
        rig.updateMatrixWorld(true);
        // grip point: inside the curl of the middle finger (between its middle joint and fingertip)
        fingers[1].mid.getWorldPosition(_tipA); fingers[1].tip.getWorldPosition(_tipB);
        const grip = rig.worldToLocal(_tipA.add(_tipB).multiplyScalar(0.5));
        mug.position.copy(grip).sub(_v.copy(cup.offset).applyQuaternion(mug.quaternion));
        cup.setFill(Math.min(1, mugSips / (mugMax || MUG_SIPS)));
      }

      // the treasure find in the hand: resting in the curl of the fingers, kept upright on screen and still; a fresh pickup flies in
      {
        const flying = flyT < 1 && shown === 'hands' && !pairHands;
        const resting = shown === 'hands' && !pairHands && (flying || (carried <= 0 && throwT >= 1 && scoopT >= 1));
        keyMesh.visible = showKey() && resting;
        findMesh.visible = !!findKind && !showKey() && resting;
        if (keyMesh.visible) {
          rig.updateMatrixWorld(true);
          // the bow sits at the pinch: between the thumb tip and the side of the index's middle joint
          thumb.tip.getWorldPosition(_tipA); fingers[0].mid.getWorldPosition(_tipB);
          _hp.copy(_tipA).add(_tipB).multiplyScalar(0.5);
          if (flying) { const t = ease(flyT); _hp.lerpVectors(flyFrom, _hp, t); _hp.y += 0.06 * Math.sin(t * Math.PI); }
          keyMesh.rotation.set(KEYHOLD.rx, KEYHOLD.ry, KEYHOLD.rz); // the shaft points forward, away from the hand, the teeth hang down at the far end
          keyMesh.position.copy(_hp).add(_v.copy(KEYHOLD.bow).applyEuler(keyMesh.rotation).multiplyScalar(-1)).add(KEYHOLD.nudge);
        }
        if (findMesh.visible) {
          rig.updateMatrixWorld(true);
          _hp.set(0, -0.03, -0.085); rig.localToWorld(_hp); // the hollow between the palm and the curled fingers
          let sc = findScale;
          if (flying) {
            const t = ease(flyT);
            _hp.lerpVectors(flyFrom, _hp, t); _hp.y += 0.06 * Math.sin(t * Math.PI);
            sc *= 0.6 + 0.4 * t;
          }
          findMesh.rotation.set(0.35, 0.6, 0.1); // held still (designer: no turning in the hand)
          findMesh.scale.setScalar(sc);
          // the models stand on y = 0: put the middle of the box in the hand, not its foot
          findMesh.position.copy(_hp).sub(findCentre.clone().multiplyScalar(sc).applyEuler(findMesh.rotation));
        }
      }
      // sand heap at the pinch point (between the thumb tip and the index/middle tips)
      const pinchHeap = shown === 'hands' && !pairHands && carried > 0 && !(throwT < 1 && throwT >= 0.35) && !(scoopT < 0.45);
      heap.visible = pinchHeap;
      rig.updateMatrixWorld(true);
      thumb.tip.getWorldPosition(_tipA); fingers[0].tip.getWorldPosition(_tipB);
      const centre = _tipA.add(_tipB).multiplyScalar(0.5);
      rig.worldToLocal(centre);
      if (pinchHeap) {
        const n = Math.min(GRAINS, Math.round(26 + 17 * carried));
        heap.count = n;
        const sc = 0.75 + 0.25 * Math.min(1, carried / 2);
        for (let i = 0; i < n; i++) {
          _v.copy(heapOffsets[i]).multiplyScalar(sc).add(centre);
          heap.setMatrixAt(i, _m.makeTranslation(_v.x, _v.y, _v.z));
        }
        heap.instanceMatrix.needsUpdate = true;
        // now and then a grain slips out and falls
        trickleT -= dt;
        if (trickleT <= 0) {
          trickleT = 0.12 + Math.random() * 0.5;
          _v.copy(centre); rig.localToWorld(_v);
          emit(_v, { x: (Math.random() - 0.5) * 0.02, y: -0.05, z: 0 });
        }
      }
      // a throw flings a spray of grains forward out of the fingertips
      if (shown === 'hands' && !pairHands && throwT >= 0.35 && throwT - dt / 0.38 < 0.35) {
        _v.copy(centre); rig.localToWorld(_v);
        for (let k = 0; k < 24; k++) emit(_v, { x: (Math.random() - 0.5) * 0.4, y: 0.15 + Math.random() * 0.3, z: -1.2 - Math.random() * 0.8 });
      }
      // --- left hand ---
      const bagOut = !!bag && shown !== 'hose'; // a hose in your hand: the sack / pouch is put away too (designer 2026-12-26)
      leftRig.visible = pairHands || bagOut;
      if (!pairHands) handWater.visible = false;
      heapL.visible = false;
      if (bag) bag.bag.visible = bagOut;
      armL.visible = false;
      if (pairHands) {
        // mirror image of the right hand (palms up, little fingers meeting in the middle)
        leftRig.position.set(-x, y, z);
        leftRig.rotation.order = 'YXZ';
        leftRig.rotation.set(rx, -ry, -rz);
        applyPoseTo(L, curL, target, Math.min(1, dt * 14));
        rig.updateMatrixWorld(true); leftRig.updateMatrixWorld(true);
        // middle of the two palms
        _mc.set(0, 0, -0.05).applyMatrix4(rig.matrixWorld);
        _v.set(0, 0, -0.05).applyMatrix4(leftRig.matrixWorld);
        _mc.add(_v).multiplyScalar(0.5);
        const fill = Math.min(1, carried / Math.max(1, carryMax));
        // water cupped in both hands: a small round pool of seawater lying in the cup, with a gentle ripple
        handWater.visible = handSips > 0 && !(throwT < 1 && throwT >= 0.35) && !(scoopT < 0.45);
        if (handWater.visible) {
          handWater.position.copy(_mc).sub(scene.position); handWater.position.y += 0.022; handWater.position.z += 0.012;
          const rip = 1 + Math.sin(bobT * 2.3) * 0.03;
          handWater.scale.set(rip, 0.8 * rip, 1);
        }
        const moundOn = carried > 0 && !(throwT < 1 && throwT >= 0.35) && !(scoopT < 0.45);
        heap.visible = moundOn; heapL.visible = moundOn;
        if (moundOn) {
          _invR.copy(rig.matrixWorld).invert(); _invL.copy(leftRig.matrixWorld).invert();
          const n = Math.min(MOUND, Math.round(40 + 80 * fill)), sc = 0.8 + 0.3 * fill;
          let nr = 0, nl = 0;
          for (let i = 0; i < n; i++) {
            const o = moundOffsets[i], right = o.x >= 0;
            if ((right ? nr : nl) >= GRAINS) continue;
            _v.set(o.x * sc, o.y * (0.7 + 0.5 * fill) + 0.012, o.z * sc).add(_mc).applyMatrix4(right ? _invR : _invL);
            (right ? heap : heapL).setMatrixAt(right ? nr++ : nl++, _m.makeScale(1.7, 1.5, 1.7).setPosition(_v));
          }
          heap.count = nr; heapL.count = nl;
          heap.instanceMatrix.needsUpdate = true; heapL.instanceMatrix.needsUpdate = true;
          // a light trickle of grains from the seam and from the outer edges, more when fuller
          trickleT -= dt;
          if (trickleT <= 0) {
            trickleT = 1 / (3 + 9 * fill) * (0.6 + 0.8 * Math.random());
            const w = Math.random();
            const px = w < 0.5 ? (Math.random() - 0.5) * 0.02 : (w < 0.75 ? 0.1 : -0.1) + (Math.random() - 0.5) * 0.02;
            _v.set(_mc.x + px, _mc.y - 0.012, _mc.z + 0.01 + Math.random() * 0.03);
            _pv.x = (Math.random() - 0.5) * 0.02; _pv.y = -0.04; _pv.z = 0;
            emit(_v, _pv);
          }
        }
        if (throwT >= 0.35 && throwT - dt / 0.38 < 0.35 && carried > 0) {
          for (const rg of [rig, leftRig]) {
            _v.set(0, 0, -0.08).applyMatrix4(rg.matrixWorld);
            for (let k = 0; k < 16; k++) emit(_v, { x: (Math.random() - 0.5) * 0.4, y: 0.15 + Math.random() * 0.3, z: -1.2 - Math.random() * 0.8 });
          }
        }
      } else if (bagOut) {
        // left fist holding the pouch or the sack by its neck: both hang down and swing a little with the walk
        const lb = Math.cos(bobT + 1) * bobAmp, sack = bag.kind !== 'pouch'; // the sack and the big sack hang the same way
        armL.visible = sack;
        leftRig.position.set(sack ? -0.25 : -0.19, (sack ? -0.075 : -0.12) + Math.abs(Math.sin(bobT + 1)) * bobAmp, (sack ? -0.4 : -0.37) + lb);
        leftRig.rotation.order = 'XYZ';
        if (sack) leftRig.rotation.set(0.8, -0.5, 0.7); // forearm from the lower left, hand turned thumb-up so the bag hangs clear in front of the arm
        else leftRig.rotation.set(0.95, 0.1, 1.4);
        applyPoseTo(L, curL, POSES.grip, Math.min(1, dt * 14));
        leftRig.updateMatrixWorld(true);
        L.fingers[1].mid.getWorldPosition(_tipA); L.fingers[1].tip.getWorldPosition(_tipB);
        bag.bag.position.copy(_tipA.add(_tipB).multiplyScalar(0.5));
        if (sack) bag.bag.position.z += 0.025, bag.bag.position.y -= 0.015; // a touch toward the camera so the gathered top shows above the fist
        bag.bag.rotation.set((sack ? 0.2 : 0.25) + Math.sin(bobT + 0.6) * bobAmp * 5, sack ? 0.35 : 0, Math.cos(bobT + 1) * bobAmp * 6);
        bag.setFill(Math.min(1, bagAmount / Math.max(1, bagMax)));
      }
      if (shown === 'gun' && gunHeld.group.visible) {
        // the left arm reaches far forward: the palm up under the handguard, fingers curled up round it, the forearm from the lower left
        leftRig.visible = true; heapL.visible = false; if (bag) bag.bag.visible = false;
        leftRig.scale.setScalar(1);
        applyPoseTo(L, curL, POSES.handguard, Math.min(1, dt * 14));
        leftRig.quaternion.copy(gunQ).multiply(gunQs.qL);
        L.arm.quaternion.copy(gunQs.aL).slerp(gunQs.aLAim, gunA);
        leftRig.position.set(0, 0, 0); leftRig.updateMatrixWorld(true);
        _v.set(...GUN_POSE.lGrip); L.hand.localToWorld(_v).sub(scene.position); // the palm point, rig at the origin (scene space)
        _gv.set(...GUN_POSE.lAt).multiplyScalar(GUN_POSE.scale).applyQuaternion(gunQ).add(gunP);
        leftRig.position.copy(_gv).sub(_v);
        armL.visible = true;
      }
      if (shown !== 'gun') L.arm.quaternion.copy(_qIdent); // (a two-handed tool may turn the left forearm below; the rifle bends it above)
      if (shown === 'tool' && tool && tool.two) {
        // two-handed: the left hand grips the shaft partway up (the mirrored left rig); no bag in it
        leftRig.visible = true; heapL.visible = false; armL.visible = false;
        if (bag) bag.bag.visible = false;
        leftRig.scale.setScalar(1);
        _v.set(x, y, z).addScaledVector(tool.dir, tool.two.dist); _v.x -= tool.two.side || 0; // left grip before the tip (a barrow's other handle is `side` over to the left)
        _w.copy(_G); _v.sub(_w).applyQuaternion(_qa).add(_w);
        _G.copy(tool.grip); _G.x = -_G.x; // the mirrored grip point
        leftRig.quaternion.copy(_qa).multiply(tool.qLeft);
        L.arm.quaternion.copy(tool.armLocalL || _qIdent);
        leftRig.position.copy(_v).sub(_G.applyQuaternion(leftRig.quaternion));
        applyPoseTo(L, curL, POSES.fistAcross, Math.min(1, dt * 14));
      }
      if (bag && !leftRig.visible) bag.bag.visible = false;
      rig.visible = !(scopeView && shown === 'gun'); if (!rig.visible) { leftRig.visible = false; if (bag) bag.bag.visible = false; } // looking through the scope: no gun, no hands
      if (bag && pairHands) bag.bag.visible = false; // both hands busy (water cupped in them): no sack or pouch hanging in the left hand

      // particles: fall under gravity in camera space, fade by dropping off-screen
      for (let i = 0; i < PMAX; i++) {
        if (pLife[i] <= 0) { pPos[i * 3 + 1] = -10; continue; }
        pLife[i] -= dt;
        pVel[i * 3 + 1] -= 2.5 * dt;
        pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
      }
      pGeo.attributes.position.needsUpdate = true;
    },
  };
}
