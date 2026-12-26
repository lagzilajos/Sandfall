// The ferry (step 7): at each dock a wooden jetty on posts with a hand rail, two bollards and a FERRY sign, the plank truck pad at its land end (yellow ends) and a small
// moored ferry boat bobbing beside the deck's sea end; a few rocks on the lair atoll's beach; the ride's boat out on the open sea; the black fade of the ride.
// The islet's dock, boat, sign and rocks are hidden beyond FERRY.hideDist from the camera (designer 2026-12-20: nothing marks the islet; you have to find it).
// Draw calls: per dock one merged static mesh, one sign text and one boat (the lair's are past the horizon from home, so never drawn there), the rocks, the ride boat.
// Models obey the no-coplanar-faces rule: touching parts overlap by a visible margin, never share a face.
import * as THREE from 'three';
import { FERRY, PLANET_RADIUS as R } from '../config.js';
import { Batch } from './batch.js';
import { DOCKS, isletShown } from '../game/ferry.js';
import { LAIR_DIR, LAIR_ROCKS, lairPoint, ISLET_DIR, ISLET_ROCKS, isletPoint } from '../world/landmarks.js';
import { LAIR_BARREL } from '../game/lair.js';
import { barrelModel } from './stations.js';

const K = { wood1: '#b9884f', wood2: '#a87a45', woodD: '#6e4a26', post: '#5b4128', yellow: '#f2c230', iron: '#4a5058', rope: '#cdb07a',
  hull: '#f2f0ea', hullLow: '#2f5d8a', stripe: '#d9473a', deck: '#c99660', cabin: '#f6f3ec', glass: '#2b3d4c', roof: '#d9473a', rail: '#c4ccd1', ring: '#ff7a2f', rock: '#8d8a83', rockD: '#77746e' };
const _Y = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _z = new THREE.Vector3();

/** The orientation of a frame standing at unit `up` with its +z along the unit tangent `fwd`. */
function frameAt(up, fwd, out = new THREE.Quaternion()) {
  _x.crossVectors(up, fwd).normalize(); _z.crossVectors(_x, up);
  return out.setFromRotationMatrix(_m.makeBasis(_x, up, _z));
}

/** The small ferry: local +z the bow, +y up from the waterline, x across. About 7.3 m long and 2.4 m wide; one merged mesh. */
function boatMesh(mat) {
  const S = new Batch();
  S.box(2.4, 0.9, 5.6, K.hull, 0, 0.25, -0.4); // the hull (from 0.2 m under the water to 0.7 m above it)
  S.box(2.44, 0.3, 5.64, K.hullLow, 0, -0.06, -0.4); // the blue bottom band (a little wider and longer: it wraps the hull)
  S.box(2.46, 0.12, 5.66, K.stripe, 0, 0.46, -0.4); // the red stripe
  S.add(new THREE.CylinderGeometry(1.36, 0.9, 0.84, 3), K.hull, 0, 0.26, 2.77); // the bow: a three-sided tapering prism, its back edge sunk inside the hull
  S.box(2.2, 0.1, 5.4, K.deck, 0, 0.72, -0.45); // the deck (inset: the hull's top rim shows round it)
  S.box(1.7, 1.5, 2.2, K.cabin, 0, 1.47, -0.9); // the cabin
  S.box(1.76, 0.4, 1.9, K.glass, 0, 1.75, -0.9); // its side windows: a band through the cabin
  S.box(1.3, 0.4, 0.06, K.glass, 0, 1.75, 0.21); // the front window
  S.box(1.9, 0.12, 2.5, K.roof, 0, 2.26, -0.9); // the roof
  S.cyl(0.12, 0.14, 1.0, 10, K.roof, 0, 2.78, -1.6); // the funnel
  S.cyl(0.16, 0.16, 0.1, 10, K.woodD, 0, 3.3, -1.6); // its black top
  for (const sx of [-1, 1]) {
    for (let z = -3.0; z <= 2.21; z += 0.87) S.cyl(0.025, 0.025, 0.7, 5, K.rail, sx * 1.02, 1.09, z); // the railing posts
    S.box(0.05, 0.05, 5.3, K.rail, sx * 1.02, 1.42, -0.4); // the top rail
    S.add(new THREE.TorusGeometry(0.22, 0.06, 6, 12), K.ring, sx * 0.9, 1.2, -1.6, 0, Math.PI / 2, 0); // a life ring on the cabin side
  }
  S.box(2.0, 0.05, 0.05, K.rail, 0, 1.415, -3.0); // the stern rail across (5 mm lower than the side rails: no shared top face)
  return S.mesh(mat);
}

/** A wake behind the ride's boat: two pale fans on the water (one mesh, transparent). */
function wakeMesh() {
  const g = new THREE.BufferGeometry(), v = [];
  for (const sx of [-1, 1]) v.push(sx * 0.9, 0.06, -3.0, sx * 4.5, 0.06, -18, sx * 1.4, 0.06, -18);
  v.push(-0.8, 0.05, -3.2, 0.8, 0.05, -3.2, 0, 0.05, -12);
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#eaf7ff', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
  m.renderOrder = 2;
  return m;
}

/** The towed barge (designer change 2026-12-26): a plank deck on two rows of floats, kerbs, bollards at the towing end. Local +z the towing end (and the
 *  shore end once moored), the deck's top FERRY.barge.deck above the water. `w` x `len` m; a ramp flap (its own mesh) hinges at the +z end. */
function bargeMeshes(mat, w, len) {
  const S = new Batch(), top = FERRY.barge.deck;
  S.box(w - 0.12, 0.12, len - 0.12, K.woodD, 0, top - 0.11, 0); // the frame under the planks
  let k = 0;
  for (let z = -len / 2 + 0.2; z <= len / 2 - 0.19; z += 0.4, k++) S.box(w, 0.08, 0.35, k % 2 ? K.wood1 : K.wood2, 0, top - 0.04, z); // planks (gaps between)
  for (const sx of [-1, 1]) {
    for (const x of [sx * (w / 2 - 0.5)]) S.add(new THREE.CylinderGeometry(0.36, 0.36, len - 0.5, 10), K.hullLow, x, top - 0.42, 0, Math.PI / 2, 0, 0); // a float each side
    for (let z = -len / 2 + 0.7; z < len / 2 - 0.3; z += 1.5) S.add(new THREE.CylinderGeometry(0.39, 0.39, 0.16, 10), K.iron, sx * (w / 2 - 0.5), top - 0.42, z, Math.PI / 2, 0, 0); // their straps
    S.box(0.16, 0.16, len - 0.3, K.yellow, sx * (w / 2 - 0.06), top + 0.05, 0); // the kerbs
    S.cyl(0.09, 0.11, 0.34, 8, K.iron, sx * (w / 2 - 0.25), top + 0.15, len / 2 - 0.3); // the towing bollards
  }
  const F = new Batch();
  F.box(w - 0.7, 0.08, 2.2, K.wood2, 0, 0, 1.06);
  for (let z = 0.35; z < 2.1; z += 0.45) F.box(w - 0.9, 0.05, 0.1, K.woodD, 0, 0.05, z);
  const deck = S.mesh(mat), ramp = F.mesh(mat); ramp.position.set(0, top - 0.07, len / 2);
  return { deck, ramp };
}

/** The sign's face: FERRY and where it goes. */
function signTexture(sub) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 112;
  const x = c.getContext('2d');
  x.fillStyle = '#f4ead2'; x.fillRect(0, 0, 256, 112);
  x.strokeStyle = '#6e4a26'; x.lineWidth = 6; x.strokeRect(3, 3, 250, 106);
  x.fillStyle = '#2f5d8a'; x.font = 'bold 54px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('FERRY', 128, 44);
  x.fillStyle = '#6e4a26'; x.font = 'bold 22px sans-serif'; x.fillText(sub, 128, 88);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createFerryView(scene, hf) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const boats = [], hidable = []; // hidable: the islet's groups, drawn only within FERRY.hideDist
  for (const dock of Object.values(DOCKS)) {
    const g = new THREE.Group();
    g.position.copy(dock.mid).multiplyScalar(R); frameAt(dock.mid, dock.axis, g.quaternion);
    scene.add(g); if (dock.id === 'islet') hidable.push(g);
    const half = dock.len / 2, top = FERRY.deck.top;
    // local (x, z) → the direction there (x = -across: see game/ferry.js) and a height above the sea → local y (the flat frame rises above the round planet away from its origin)
    const dirAt = (x, z) => dock.local(z, -x);
    const ly = (x, z, h) => h - (x * x + z * z) / (2 * R);
    const ground = (x, z) => ly(x, z, hf.baseGroundHeight(dirAt(x, z)));
    const S = new Batch();
    // the deck: planks across, each following the round planet down a little toward the ends; two stringers under them; round posts down into the sea floor
    let k = 0;
    for (let z = -half + 0.15; z <= half - 0.14; z += 0.3, k++) S.box(2.3, 0.08, 0.26, k % 2 ? K.wood1 : K.wood2, 0, ly(0, z, top) - 0.04, z);
    for (const sx of [-1, 1]) {
      S.box(0.16, 0.2, dock.len - 0.1, K.woodD, sx * 1.0, top - 0.17, 0);
      for (let z = -half + 0.8; z <= half; z += 2.2) { const yb = Math.min(ground(sx * 1.0, z), 0) - 0.5, yt = top - 0.12; S.cyl(0.11, 0.11, yt - yb, 8, K.post, sx * 1.0, (yt + yb) / 2, z); }
    }
    // a hand rail along the far side from the boat (+x), posts every 2.2 m
    for (let z = -half + 0.5; z <= half - 0.3; z += 2.2) { const yb = ly(1.0, z, top) - 0.03; S.cyl(0.04, 0.04, 1.02 - yb + top, 6, K.post, 1.0, (yb + top + 1.02) / 2, z); }
    S.box(0.07, 0.07, dock.len - 0.8, K.wood1, 1.0, top + 1.03, -0.1);
    // two bollards on the boat's side near the sea end, and a rope from each to the boat
    for (const z of [half - 1.0, half - 5.4]) { S.cyl(0.13, 0.15, 0.42, 10, K.iron, -0.85, ly(-0.85, z, top) + 0.17, z); S.cyl(0.17, 0.17, 0.06, 10, K.iron, -0.85, ly(-0.85, z, top) + 0.4, z); }
    // the truck pad at the land end: planks across the axis, laid on the ground (each sunk into it), their ends painted yellow (a ring round the pad)
    const padZ = -half - (FERRY.deck[dock.id][0] - FERRY.pad[dock.id]), pr = FERRY.pad.radius;
    for (let i = 0; i < 24; i++) {
      const dz = -pr + 0.25 + i * 0.5, L = 2 * Math.sqrt(Math.max(0, pr * pr - dz * dz)) - 0.1, z = padZ + dz;
      if (L < 0.6) continue;
      const hs = [ground(-L / 2, z), ground(0, z), ground(L / 2, z)], lo = Math.min(...hs), hi = Math.max(...hs), th = hi - lo + 0.1, yc = (hi + lo) / 2 + 0.01;
      S.box(L, th, 0.46, i % 2 ? K.wood1 : K.wood2, 0, yc, z);
      for (const sx of [-1, 1]) S.box(0.5, th + 0.024, 0.48, K.yellow, sx * (L / 2 - 0.245), yc, z);
    }
    // the sign beside the deck's land end, facing the land
    const sz = -half - 0.6, sx0 = 1.9, sg = ground(sx0, sz);
    S.box(0.12, 2.3, 0.12, K.post, sx0, sg + 1.0, sz);
    S.box(1.7, 0.78, 0.08, K.woodD, sx0, sg + 1.85, sz - 0.11); // (its back sunk 1 cm into the post)
    const jetty = S.mesh(mat); jetty.userData.shadow = 'both'; g.add(jetty); // (the deck and the pad take shadows too)
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.68), new THREE.MeshLambertMaterial({ map: signTexture(dock.id === 'islet' ? 'to The Abyss' : 'back to the islet') }));
    face.position.set(sx0, sg + 1.85, sz - 0.11 - 0.052); face.rotation.y = Math.PI; g.add(face);
    if (dock.id === 'lair') { // the always-full water barrel on the beach beside the jetty's land end (game/lair.js), its tap toward the jetty
      const bx = -LAIR_BARREL.across, bz = LAIR_BARREL.along, barrel = barrelModel(mat);
      barrel.position.set(bx, Math.min(ground(bx - 0.9, bz), ground(bx + 0.9, bz), ground(bx, bz - 0.9), ground(bx, bz + 0.9)), bz); barrel.rotation.y = Math.PI / 2; g.add(barrel);
    }
    // the moored boat, alongside the sea end (bow to the sea)
    const boat = boatMesh(mat), bx = -(FERRY.deck.half + 1.45), bz = half - 3.2;
    boat.position.set(bx, ly(bx, bz, 0), bz); g.add(boat);
    boats.push({ mesh: boat, y0: boat.position.y, ph: boats.length * 1.7 });
  }
  // the rocks on the lair atoll's beach (one mesh)
  {
    const g = new THREE.Group(); g.position.copy(LAIR_DIR).multiplyScalar(R); g.quaternion.setFromUnitVectors(_Y, LAIR_DIR); scene.add(g);
    const S = new Batch();
    LAIR_ROCKS.forEach(([m, b, size], i) => {
      const x = Math.sin(b) * m, z = Math.cos(b) * m, h = hf.baseGroundHeight(lairPoint(m, b)) - (x * x + z * z) / (2 * R);
      S.add(new THREE.DodecahedronGeometry(size, 0), i % 2 ? K.rock : K.rockD, x, h + size * 0.25, z, i * 0.7, i * 1.3, i * 0.4, new THREE.Vector3(1, 0.65, 0.9));
    });
    g.add(S.mesh(mat));
  }
  // the boulders on the rock islet (one mesh)
  {
    const g = new THREE.Group(); g.position.copy(ISLET_DIR).multiplyScalar(R); g.quaternion.setFromUnitVectors(_Y, ISLET_DIR); scene.add(g); hidable.push(g);
    const S = new Batch();
    ISLET_ROCKS.forEach(([m, b, size], i) => {
      const x = Math.sin(b) * m, z = Math.cos(b) * m, h = hf.baseGroundHeight(isletPoint(m, b)) - (x * x + z * z) / (2 * R);
      S.add(new THREE.DodecahedronGeometry(size, 0), i % 2 ? K.rock : K.rockD, x, h + size * 0.25, z, i * 0.7, i * 1.3, i * 0.4, new THREE.Vector3(1, 0.65, 0.9));
    });
    g.add(S.mesh(mat));
  }
  // the ride's boat on the open sea, with its wake
  const ride = new THREE.Group(); ride.add(boatMesh(mat)); ride.add(wakeMesh()); ride.visible = false; scene.add(ride);
  // the barge (rebuilt when the truck's size changes) and its two tow ropes
  const barge = new THREE.Group(); barge.visible = false; scene.add(barge);
  const ropes = [-1, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 5), new THREE.MeshLambertMaterial({ color: K.rope })); m.visible = false; scene.add(m); return m; });
  let bargeKey = '', bargeW = 0, bargeLen = 0, ramp = null;
  function buildBarge(w, len) {
    const key = `${w.toFixed(2)}x${len.toFixed(2)}`;
    if (key === bargeKey) return;
    bargeKey = key; bargeW = w; bargeLen = len;
    for (const c of [...barge.children]) { barge.remove(c); c.geometry.dispose(); }
    const made = bargeMeshes(mat, w, len); ramp = made.ramp; barge.add(made.deck, ramp);
  }
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _bp = new THREE.Vector3(), _bh = new THREE.Vector3();
  /** Put the barge at unit `pos`, its +z along `heading`, bobbing. */
  function place(pos, heading) {
    barge.position.copy(pos).multiplyScalar(R + Math.sin(t * 1.6 + 1.3) * 0.04); frameAt(pos, heading, barge.quaternion); barge.rotateZ(Math.sin(t * 1.2 + 2) * 0.012); barge.visible = true; barge.updateMatrixWorld(true);
  }
  // the fade
  const fade = document.createElement('div');
  fade.id = 'ferry-fade';
  Object.assign(fade.style, { position: 'fixed', inset: '0', background: '#000', opacity: '0', pointerEvents: 'none', zIndex: '40', display: 'none' });
  document.body.append(fade);
  let t = 0;
  return {
    ride,
    /** Bob the moored boats (a little up and down and a slow roll). */
    update(dt, camPos, showIslet = false) { // showIslet: the ending's fly-around passes over it (designer change 2026-12-24)
      t += dt;
      if (camPos) { const on = showIslet || isletShown(camPos); for (const g of hidable) g.visible = on; }
      for (const b of boats) { b.mesh.position.y = b.y0 + Math.sin(t * 1.3 + b.ph) * 0.045; b.mesh.rotation.z = Math.sin(t * 0.9 + b.ph) * 0.025; b.mesh.rotation.x = Math.sin(t * 0.7 + b.ph) * 0.012; }
    },
    /** The ride's boat at unit `pos` heading along unit `heading` (null hides it). */
    setRide(pos, heading) {
      ride.visible = !!pos;
      if (!pos) return;
      ride.position.copy(pos).multiplyScalar(R + Math.sin(t * 1.6) * 0.05); frameAt(pos, heading, ride.quaternion);
      ride.rotateZ(Math.sin(t * 1.1) * 0.03);
    },
    barge,
    /** Tow the barge (`size` from game/ferry.js bargeSize) behind the ride's boat at `pos` / `heading`: ropes from the stern, the ramp folded up. Returns
     *  the barge's matrix (its deck carries the truck). */
    setTow(pos, heading, size) {
      buildBarge(size.w, size.len);
      const back = 3.2 + FERRY.barge.rope + size.len / 2;
      _bp.copy(pos).addScaledVector(heading, -back / R).normalize(); _bh.copy(heading).addScaledVector(_bp, -heading.dot(_bp)).normalize();
      place(_bp, _bh); ramp.rotation.x = -1.3;
      ride.updateMatrixWorld(true);
      ropes.forEach((rope, i) => {
        const sx = i ? 1 : -1;
        ride.localToWorld(_a.set(sx * 0.8, 0.8, -3.05)); barge.localToWorld(_b.set(sx * (bargeW / 2 - 0.25), FERRY.barge.deck + 0.26, bargeLen / 2 - 0.3));
        rope.position.copy(_a).add(_b).multiplyScalar(0.5); const len = _b.sub(_a).length(); rope.scale.set(1, len, 1); rope.quaternion.setFromUnitVectors(_Y, _b.divideScalar(len)); rope.visible = true;
      });
      return barge;
    },
    /** The barge moored with its ramp down on the shore at unit `pos` (+z = `heading`, toward the land); `drop`: how far below the deck the ramp's tip reaches. */
    moorBarge(pos, heading, size, drop) {
      buildBarge(size.w, size.len); place(pos, heading); ramp.rotation.x = Math.asin(Math.max(-0.6, Math.min(0.6, drop / 2.2))); for (const r of ropes) r.visible = false;
    },
    hideBarge() { barge.visible = false; for (const r of ropes) r.visible = false; },
    /** 0 clear .. 1 black. */
    setFade(a) { fade.style.display = a > 0 ? 'block' : 'none'; fade.style.opacity = String(Math.max(0, Math.min(1, a))); },
  };
}
