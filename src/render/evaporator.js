// The evaporator. Its look grows with what you buy in the shop (stage = floor((size + speed + money) / 3), see game/evaporator.js):
//   0 a big black iron cauldron hanging over a campfire on a wooden tripod · 1 the cauldron on a stone fire pit · 2 a brick furnace with a
//   kettle on top and a chimney · 3 a copper boiler with a chimney · 4 an iron boiler with a pressure gauge and a taller chimney ·
//   5 a steam plant: the iron boiler with a small spinning turbine wheel. The pot / boiler gets bigger with the Size ladder and the flames
//   with the Speed ladder. Every stage has the same hopper: a wooden funnel on a post beside the pot, piped into it; F pours there.
// A glass sight gauge stands in front of the pot (its blue water column rises and falls with the pot's level). Once you buy the reserve water
//   tank, a riveted metal tank on a wooden stand stands behind the pot's left side, piped into it, with its own sight gauge; it is a little bigger with each step.
// While boiling, white steam puffs rise (a small fixed pool, nothing allocated per frame) and the fire flickers.
import * as THREE from 'three';
import { placeOnPlanet } from './place.js';
import { EVAPORATOR_DIR, EVAPORATOR_SPOT, EVAP_TANK_LOCAL } from '../world/landmarks.js';
import { lookStage } from '../game/evaporator.js';
import { mergeStatic, chamferGeometry, shade, jitter } from './batch.js';
import { inDetail } from './detailRange.js';

const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
const M = {
  brick: lam('#b5593a'), brickDark: lam('#8a3f28'), stone: lam('#8f8b84'), stoneDark: lam('#6f6b66'), metal: lam('#9aa7ae'), metalDark: lam('#4d5a61'),
  iron: lam('#2c3034'), ironLight: lam('#474e54'), copper: lam('#c9743a'), copperDark: lam('#8f4a22'), gold: lam('#d9b04a'), wood: lam('#8a5a30'),
  woodDark: lam('#5e3c1e'), log: lam('#6b4524'), inside: new THREE.MeshBasicMaterial({ color: '#1d0f0a' }), dial: lam('#f4ead2'),
  brass: lam('#d9a93a'), frame: lam('#f6f1e2'), water: new THREE.MeshBasicMaterial({ color: '#2f93f0' }),
  glass: new THREE.MeshBasicMaterial({ color: '#f2fbff', transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }),
};
const SOLID = new THREE.MeshLambertMaterial({ vertexColors: true }); // every plain solid part of a look, baked into one mesh
const tones = (hex) => [-0.14, 0, 0.14].map((k) => new THREE.MeshLambertMaterial({ color: shade(hex, k) }));
const STONES = tones('#8f8b84'), BRICKS = tones('#b5593a');
const END = lam('#c99660'); // the sawn ends of the logs
const GAUGE_R = 0.06; // the sight tube's radius
const PUFFS = 8, PUFF_LIFE = 3.2;
/** The night light of the fire (designer change 2026-12-26: one big billboard cut the ground and showed as a pale slab against the sky): a soft round
 *  pool laid on the ground (`radius` m) and a small sprite round the flames (`sprite` m across, its lower edge above the ground). */
export const FIRE_GLOW = { color: '#ff9a3c', radius: 3.6, strength: 0.34, sprite: 1.8, spriteY: 0.95 };
/** The ground pool's brightness 0..1 at `r` 0..1 of its radius: full in the middle, smoothly to nothing at the rim. Pure. */
export function poolShade(r) { const k = Math.max(0, 1 - r * r); return k * k; }
const COAL = new THREE.Color('#5a2410'), HOT = new THREE.Color('#ff8a1f'), HOTTER = new THREE.Color('#ffd25a');

export function createEvaporator(scene, heightfield) {
  const g = new THREE.Group();
  let body = null, fx = null, stage = -1, sizeLv = -1, speedLv = -1, resLv = -1, wheel = null, potCol = null, resCol = null, fillPot = 0, fillRes = 0;
  const flameMat = new THREE.MeshBasicMaterial({ color: HOTTER.clone(), transparent: true, opacity: 0.95 });
  const fireMat = new THREE.MeshBasicMaterial({ color: COAL.clone() });
  const haloTex = (() => { // a soft round glow (radial gradient) for the night light round the fire
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,190,90,1)'); gr.addColorStop(0.35, 'rgba(255,140,50,0.45)'); gr.addColorStop(1, 'rgba(255,110,30,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
  })();
  const haloMat = new THREE.SpriteMaterial({ map: haloTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  let night = 0;
  // the pool of light on the ground (additive: black at its rim adds nothing)
  const poolMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  let poolDirty = true;
  heightfield.onChange?.(() => { poolDirty = true; });
  function poolGeometry(cx, cz) {
    const NR = 8, NA = 32, pos = [], col = [], idx = [], c = new THREE.Color(FIRE_GLOW.color);
    for (let i = 0; i <= NR; i++) {
      const r = i / NR, v = FIRE_GLOW.strength * poolShade(r);
      for (let j = 0; j < NA; j++) { const a = (j / NA) * Math.PI * 2; pos.push(cx + Math.cos(a) * r * FIRE_GLOW.radius, 0.05, cz + Math.sin(a) * r * FIRE_GLOW.radius); col.push(c.r * v, c.g * v, c.b * v); }
    }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * NA + j, b = i * NA + (j + 1) % NA; idx.push(a, b, a + NA, b, b + NA, a + NA); }
    const geo = new THREE.BufferGeometry(); geo.setIndex(idx);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return geo;
  }
  const _d = new THREE.Vector3();
  /** Lay the pool's vertices on the ground (only when the ground or the look has changed). */
  function drapePool(mesh) {
    const p = mesh.geometry.attributes.position, R = g.position.length() - heightfield.groundHeight(EVAPORATOR_DIR);
    g.updateMatrixWorld(true);
    for (let i = 0; i < p.count; i++) {
      g.localToWorld(_d.set(p.getX(i), 0, p.getZ(i))).normalize();
      g.worldToLocal(_d.multiplyScalar(R + heightfield.groundHeight(_d) + 0.05));
      p.setXYZ(i, _d.x, _d.y, _d.z);
    }
    p.needsUpdate = true; mesh.geometry.computeBoundingSphere(); poolDirty = false;
  }
  const seaMat = new THREE.MeshLambertMaterial({ color: '#9cc9bd', transparent: true, opacity: 0.9 });
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0);

  function build(st, sl, pl, rl) {
    if (body) { g.remove(body); body.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    body = new THREE.Group(); g.add(body);
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); body.add(m); return m; };
    const box = (w, h, d, mat, x, y, z) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
    const cyl = (rt, rb, h, seg, mat, x, y, z) => add(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z);
    const rod = (a, b, r, mat) => { // a cylinder between two points
      _a.set(...a); _b.set(...b); const len = _a.distanceTo(_b);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat); m.position.copy(_a).add(_b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(_y, _b.clone().sub(_a).normalize()); body.add(m); return m;
    };
    const potR = 0.5 + 0.06 * sl; // the cauldron's radius; the kettle / boiler get the same growth
    const cR = 0.42 + 0.05 * sl, cH = 0.6 + 0.04 * sl; // kettle / boiler radius and height
    const rivets = (x, z, r, y, n, mat = M.gold, size = 0.022) => { for (let i = 0; i < n; i++) { const a = i * Math.PI * 2 / n + 0.1; add(new THREE.SphereGeometry(size, 5, 4), mat, x + Math.cos(a) * r, y, z + Math.sin(a) * r); } };
    const stone = (r, x, y, z, i) => { const m = add(new THREE.DodecahedronGeometry(r, 0), STONES[((i % 3) + 3) % 3], x, y, z, jitter(i) * 0.5, jitter(i + 7) * 3, 0); m.scale.set(1 + 0.15 * jitter(i + 3), 0.75, 1); return m; };
    let fire = [0, 0.3, 0], steam = [0, 2, 0], top = 2, hx = 1.2;
    wheel = null;
    if (st <= 1) {
      // the cauldron: a big black iron pot (a squashed sphere with a rolled rim and two ears)
      const py = st === 0 ? 1.0 : 0.85;
      const pot = add(new THREE.SphereGeometry(potR, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), M.iron, 0, py, 0); pot.scale.set(1, 0.85, 1);
      add(new THREE.TorusGeometry(potR * 0.76, 0.05, 8, 26), M.ironLight, 0, py + potR * 0.46, 0, Math.PI / 2);
      add(new THREE.TorusGeometry(potR * 1.0, 0.028, 6, 26), M.ironLight, 0, py, 0, Math.PI / 2); // a riveted band round the belly
      rivets(0, 0, potR * 1.025, py, 14);
      for (const sx of [-1, 1]) add(new THREE.SphereGeometry(0.05, 5, 4), M.ironLight, sx * potR * 0.82, py + potR * 0.4, 0);
      add(new THREE.CircleGeometry(potR * 0.74, 12), M.inside, 0, py + potR * 0.455, 0, -Math.PI / 2);
      steam = [0, py + potR * 0.6, 0]; top = py + potR + 0.3; hx = potR + 0.75;
      if (st === 0) {
        // a wooden tripod, a chain, a ring of stones and crossed logs: a campfire
        for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + 0.4; rod([Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05], [0, 2.1, 0], 0.045, M.wood); }
        rod([0, 2.1, 0], [0, py + potR * 0.5, 0], 0.015, M.metalDark);
        for (let i = 0; i < 11; i++) { const a = i * Math.PI * 2 / 11; stone(0.14 + 0.025 * jitter(i), Math.cos(a) * 0.72, 0.07, Math.sin(a) * 0.72, i); }
        for (const [k, a] of [0, 1.1, 2.2].entries()) { const ly = 0.12 + 0.025 * k; cyl(0.055, 0.06, 0.8, 8, M.log, 0, ly, 0).rotation.set(0, a, Math.PI / 2); for (const e of [-1, 1]) cyl(0.046, 0.046, 0.014, 8, END, e * Math.cos(a) * 0.402, ly, -e * Math.sin(a) * 0.402).rotation.set(0, a, Math.PI / 2); }
        add(new THREE.TorusGeometry(0.075, 0.028, 6, 12), M.woodDark, 0, 2.02, 0, Math.PI / 2); // the lashing that ties the tripod
        fire = [0, 0.15, 0];
      } else {
        // a fire pit of stacked stones with an iron ring the pot sits on
        for (const [h, y, off] of [[0.3, 0.15, 0], [0.2, 0.4, 0.26]]) for (let i = 0; i < 12; i++) { const a = i * Math.PI * 2 / 12 + off; add(chamferGeometry(0.34 + 0.03 * jitter(i + h * 20), h, 0.23, 0.045), STONES[(i + (off ? 1 : 0)) % 3], Math.cos(a) * 0.82, y, Math.sin(a) * 0.82, 0, -a + Math.PI / 2, 0); }
        for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; rod([Math.cos(a) * 0.65, 0.5, Math.sin(a) * 0.65], [Math.cos(a) * 0.4, py - potR * 0.55, Math.sin(a) * 0.4], 0.04, M.metalDark); }
        add(new THREE.CircleGeometry(0.75, 12), M.inside, 0, 0.12, 0, -Math.PI / 2);
        fire = [0, 0.2, 0];
      }
    } else {
      // brick base with a fire opening in front (stages 2..5); the boiler kind changes
      const bh = st === 2 ? 0.8 : 0.65;
      box(1.5, 0.12, 1.2, M.stone, 0, 0.06, 0);
      box(1.3, bh, 1.0, st === 2 ? M.brick : M.brickDark, 0, 0.12 + bh / 2, 0);
      for (const y of [0.3, 0.55]) box(1.34, 0.04, 1.04, M.brickDark, 0, y, 0);
      add(chamferGeometry(1.4, 0.1, 1.1, 0.025), M.stone, 0, 0.12 + bh + 0.05, 0);
      { let i = 0; // single bricks standing a little proud of the front (beside the fire opening) and the sides, between the courses
        for (const [y, off] of [[0.2, 0], [0.425, 0.11], [0.665, 0]]) {
          for (const sx of [-1, 1]) {
            add(chamferGeometry(0.17, 0.11, 0.04, 0.012), BRICKS[i++ % 3], sx * (0.52 + off * 0.3), y, 0.498);
            for (const z of [-0.3, 0, 0.3]) add(chamferGeometry(0.04, 0.11, 0.24, 0.012), BRICKS[(i++ * 2) % 3], sx * 0.648, y, z + off * 0.5 - 0.03);
          }
        } }
      const by = 0.12 + bh + 0.1; // where the kettle / boiler stands
      box(0.62, 0.46, 0.06, M.inside, 0, 0.45, 0.5);
      box(0.76, 0.1, 0.1, M.stone, 0, 0.74, 0.52);
      for (const sx of [-1, 1]) box(0.08, 0.5, 0.1, M.stone, sx * 0.36, 0.47, 0.52);
      fire = [0, 0.3, 0.5];
      const chim = (x, z, h, mat, rimMat) => { cyl(0.12, 0.12, h, 14, mat, x, by + h / 2, z); cyl(0.17, 0.14, 0.12, 14, rimMat, x, by + h + 0.04, z); for (const f of [0.12, 0.55]) cyl(0.138, 0.138, 0.06, 14, rimMat, x, by + h * f, z); return by + h + 0.1; };
      if (st === 2) {
        // the kettle: a squat grey metal tank with bands, a lid and a little valve
        cyl(cR, cR, cH, 20, M.metal, -0.1, by + cH / 2, 0);
        for (const y of [by + 0.2, by + cH - 0.12]) { cyl(cR + 0.02, cR + 0.02, 0.06, 20, M.metalDark, -0.1, y, 0); rivets(-0.1, 0, cR + 0.024, y, 16, M.gold, 0.018); }
        add(new THREE.TorusGeometry(cR, 0.03, 6, 24), M.metalDark, -0.1, by + cH, 0, Math.PI / 2);
        add(new THREE.SphereGeometry(0.05, 8, 6), M.gold, -0.1, by + cH + cR * 0.96 * 0.55 + 0.02, 0); // the lid's knob
        add(new THREE.SphereGeometry(cR * 0.96, 20, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.metal, -0.1, by + cH, 0).scale.y = 0.55;
        const t = chim(0.48, -0.3, 2.0, M.metalDark, M.metal);
        const el = cyl(0.07, 0.07, 0.55, 6, M.metalDark, 0.18, by + cH * 0.8, -0.3); el.rotation.z = Math.PI / 2;
        steam = [0.48, t + 0.1, -0.3]; top = t + 0.4; hx = 1.15;
      } else {
        const copper = st === 3, bodyM = copper ? M.copper : M.iron, bandM = copper ? M.copperDark : M.ironLight;
        const bH = cH + 0.35, bR = cR + 0.05;
        cyl(bR, bR, bH, 22, bodyM, -0.1, by + bH / 2, 0);
        add(new THREE.SphereGeometry(bR, 22, 7, 0, Math.PI * 2, 0, Math.PI / 2), bodyM, -0.1, by + bH, 0).scale.y = 0.6;
        for (const y of [by + 0.15, by + bH * 0.5, by + bH - 0.12]) { cyl(bR + 0.025, bR + 0.025, 0.07, 22, bandM, -0.1, y, 0); rivets(-0.1, 0, bR + 0.03, y, 18); }
        const ch = st === 3 ? 1.8 : 2.8;
        const t = chim(0.5, -0.3, ch + (bH - 0.8), copper ? M.copperDark : M.ironLight, copper ? M.copper : M.iron);
        const el = cyl(0.07, 0.07, 0.6, 6, bandM, 0.2, by + bH * 0.7, -0.3); el.rotation.z = Math.PI / 2;
        if (st >= 4) { // the pressure gauge on the front of the boiler
          cyl(0.13, 0.13, 0.07, 12, M.gold, -0.1, by + bH * 0.62, bR + 0.03).rotation.x = Math.PI / 2;
          const d = cyl(0.1, 0.1, 0.02, 12, M.dial, -0.1, by + bH * 0.62, bR + 0.07); d.rotation.x = Math.PI / 2;
          box(0.012, 0.09, 0.01, M.iron, -0.1, by + bH * 0.62 + 0.03, bR + 0.085).rotation.z = -0.6;
          cyl(0.04, 0.04, 0.16, 6, M.gold, -0.1, by + bH + 0.12, 0); // safety valve
        }
        if (st >= 5) { // the turbine: a housing with a wheel, on the side, fed by a pipe from the boiler
          box(0.5, 0.5, 0.4, M.ironLight, -1.15, by + 0.3, 0.05);
          const w = new THREE.Group(); w.position.set(-1.15, by + 0.3, 0.27); body.add(w); wheel = w;
          w.add(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 5, 16), M.gold));
          w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 8), M.iron).rotateX(Math.PI / 2));
          for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; const bl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.02), M.metal); bl.position.set(-Math.sin(a) * 0.12, Math.cos(a) * 0.12, 0); bl.rotation.z = a + 0.35; w.add(bl); }
          rod([-0.1 - bR, by + bH * 0.8, 0], [-1.0, by + 0.45, 0.05], 0.045, M.metalDark);
        }
        steam = [0.5, t + 0.1, -0.3]; top = t + 0.4; hx = 1.25 + (st >= 5 ? 0 : 0);
      }
    }
    // the sight gauge: a pale board with a glass tube, a blue column inside and brass fittings top and bottom (the column is scaled in setFill)
    const gauge = (x, y, z, h) => {
      box(0.28, h + 0.14, 0.03, M.frame, x, y + h / 2, z);
      add(new THREE.CylinderGeometry(GAUGE_R * 1.6, GAUGE_R * 1.6, h, 8, 1, true), M.glass, x, y + h / 2, z + 0.045).renderOrder = 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(GAUGE_R, GAUGE_R, 1, 8).translate(0, 0.5, 0), M.water); col.position.set(x, y, z + 0.045); col.scale.y = h; col.userData.h = h; body.add(col);
      for (const dy of [-0.05, h + 0.05]) cyl(GAUGE_R * 2.1, GAUGE_R * 2.1, 0.07, 8, M.brass, x, y + dy, z + 0.045);
      return col;
    };
    if (st <= 1) { box(0.3, 0.05, 0.14, M.woodDark, -0.35, 0.025, 1.1); cyl(0.04, 0.04, 0.18, 6, M.woodDark, -0.35, 0.1, 1.1); } // (a little foot for the free-standing board)
    potCol = gauge(-0.35 + (st <= 1 ? 0 : -0.2), st <= 1 ? 0.3 : 0.2, st <= 1 ? 1.1 : 0.62, 0.8);
    resCol = null;
    if (rl > 0) { // the reserve tank: a riveted cylinder on a wooden stand, piped into the pot, with its own sight gauge facing the front
      const [tx, tz] = EVAP_TANK_LOCAL, r = 0.34 + 0.07 * rl, h = 0.6 + 0.14 * rl, y0 = 0.3;
      for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) box(0.1, y0 + 0.02, 0.1, M.woodDark, tx + dx * r * 0.62, (y0 + 0.02) / 2, tz + dz * r * 0.62);
      box(r * 2.1, 0.06, r * 2.1, M.wood, tx, y0 - 0.01, tz);
      cyl(r, r, h, 22, M.metal, tx, y0 + h / 2, tz);
      for (const y of [y0 + 0.1, y0 + h - 0.1]) cyl(r + 0.02, r + 0.02, 0.06, 22, M.metalDark, tx, y, tz);
      add(new THREE.SphereGeometry(r, 22, 5, 0, Math.PI * 2, 0, Math.PI / 2), M.metal, tx, y0 + h, tz).scale.y = 0.35;
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + 0.2; add(new THREE.SphereGeometry(0.02, 4, 3), M.gold, tx + Math.cos(a) * (r + 0.035), y0 + h - 0.1, tz + Math.sin(a) * (r + 0.035)); }
      cyl(0.05, 0.05, 0.1, 6, M.metalDark, tx, y0 + h + r * 0.35 + 0.05, tz); // filler cap
      const gz = tz + r + 0.1;
      box(0.05, 0.22, 0.12, M.brass, tx, y0 + 0.1, gz - 0.04); box(0.05, 0.22, 0.12, M.brass, tx, y0 + h - 0.22, gz - 0.04); // brackets from the tank to the board
      resCol = gauge(tx, y0 + 0.12, gz, h - 0.24);
      // the pipe: out of the tank's side along the ground behind the furnace, up a riser and into the pot's back (behind the chimney and the tripod's legs)
      const potY = st <= 1 ? (st === 0 ? 1.0 : 0.85) + potR * 0.1 : (st === 2 ? 1.02 : 0.87) + 0.3, endX = st <= 1 ? 0.2 : 0, endZ = st <= 1 ? -potR * 0.8 : -(st === 2 ? cR : cR + 0.05) * 0.9;
      const py0 = y0 + 0.25, rx = 0.4;
      rod([tx - r * 0.9, py0, tz], [rx, py0, tz], 0.04, M.metalDark);
      rod([rx, py0, tz], [rx, potY, tz], 0.04, M.metalDark);
      rod([rx, potY, tz], [endX, potY, endZ], 0.04, M.metalDark);
      cyl(0.065, 0.065, 0.08, 8, M.brass, rx, py0 + 0.3, tz); // a brass collar on the riser
    }
    // the hopper: a wooden funnel on a short post beside the pot, piped into it
    const hz = st <= 1 ? 0.35 : 0.55;
    if (st >= 5) hx = 1.1; // (the turbine is on the other side)
    cyl(0.05, 0.06, 0.85, 6, M.woodDark, hx, 0.42, hz);
    box(0.34, 0.05, 0.05, M.woodDark, hx, 0.38, hz);
    const fun = add(new THREE.CylinderGeometry(0.25, 0.07, 0.32, 10, 1, true), M.wood, hx, 1.02, hz); fun.material = M.wood.clone(); fun.material.side = THREE.DoubleSide;
    add(new THREE.TorusGeometry(0.25, 0.03, 4, 12), M.woodDark, hx, 1.18, hz, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.075, 0.075, 0.1, 8), M.metalDark, hx, 0.82, hz);
    const potEdge = st <= 1 ? potR * 0.8 : st === 2 ? cR * 0.9 : cR + 0.05;
    rod([hx, 0.8, hz], [Math.max(potEdge, 0.3) - 0.1, st <= 1 ? 1.0 : 0.95, 0], 0.04, M.metalDark);
    // flames: two cones plus extra tongues with Speed; coals
    const coals = new THREE.Mesh(new THREE.BoxGeometry(st <= 1 ? 0.7 : 0.5, 0.1, st <= 1 ? 0.7 : 0.12), fireMat); coals.position.set(fire[0], fire[1] - (st <= 1 ? 0.05 : 0.02), fire[2]); body.add(coals);
    const flames = [[0, 0.42, 0.2], [0.14, 0.3, 0.12], [-0.16, 0.34, 0.12], [0.2, 0.26, 0.1], [-0.05, 0.3, 0.14]].map(([dx, h, r], i) => {
      const f = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), flameMat); f.position.set(fire[0] + dx * (st <= 1 ? 2 : 1), fire[1] + h / 2, fire[2]); body.add(f);
      f.userData = { h, base: fire[1], i, on: true }; return f;
    });
    mergeStatic(body, SOLID); if (wheel) mergeStatic(wheel, SOLID);
    const halo = new THREE.Sprite(haloMat); halo.position.set(fire[0], Math.max(FIRE_GLOW.spriteY, fire[1] + 0.6), fire[2]); halo.visible = false; halo.renderOrder = 3; body.add(halo);
    const pool = new THREE.Mesh(poolGeometry(fire[0], fire[2]), poolMat); pool.visible = false; pool.renderOrder = 3; body.add(pool); poolDirty = true;
    return { fire, steam, top, hx, hz, flames, coals, halo, pool };
  }

  // steam pool
  const puffGeo = new THREE.IcosahedronGeometry(0.5, 0);
  const puffs = [];
  for (let i = 0; i < PUFFS; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false });
    const m = new THREE.Mesh(puffGeo, mat); m.visible = false; m.renderOrder = 3; g.add(m);
    puffs.push({ m, mat, age: -1, wait: (i / PUFFS) * PUFF_LIFE, ph: i * 2.3 });
  }
  // pour effect: drops fall into the funnel for a moment
  const DROPS = 14, drops = [], pourFrom = new THREE.Vector3(); // pourFrom: where the water leaves your hand, in the evaporator's own space
  for (let i = 0; i < DROPS; i++) { const d = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), seaMat); d.visible = false; g.add(d); drops.push(d); }
  let pourT = 1;
  const _m = new THREE.Vector3();

  placeOnPlanet(g, EVAPORATOR_DIR, heightfield.groundHeight(EVAPORATOR_DIR), Math.PI + EVAPORATOR_SPOT[1]); // front toward the hourglass
  scene.add(g);
  g.updateMatrixWorld(true);
  let clock = 0, glow = 0, spin = 0, fireK = 1;
  function setLevels(levels) {
    const st = lookStage(levels), sl = levels?.size || 0, pl = levels?.speed || 0, rl = levels?.reserve || 0;
    fireK = 0.8 + 0.2 * pl;
    if (st === stage && sl === sizeLv && pl === speedLv && rl === resLv) return;
    stage = st; sizeLv = sl; speedLv = pl; resLv = rl;
    fx = build(st, sl, pl, rl);
    applyFill();
    fx.flames.forEach((f, i) => { f.userData.on = i < Math.min(5, 2 + Math.floor(pl / 2)); });
    g.updateMatrixWorld(true);
  }
  function applyFill() {
    for (const [c, f] of [[potCol, fillPot], [resCol, fillRes]]) if (c) { c.scale.y = Math.max(0.001, c.userData.h * f); c.visible = f > 0.004; }
  }
  setLevels({ size: 0, speed: 0, money: 0, reserve: 0 });
  return {
    /** How full the pot and the reserve tank are (0..1 each): the water columns in their sight gauges. */
    setFill(pot, reserve) { fillPot = Math.max(0, Math.min(1, pot || 0)); fillRes = Math.max(0, Math.min(1, reserve || 0)); applyFill(); },
    /** World position above the reserve tank's filler (and the unit direction of the tank's spot): where F pours straight into it. */
    tankDir(out) { return g.localToWorld(out.set(EVAP_TANK_LOCAL[0], 0.6, EVAP_TANK_LOCAL[1])).normalize(); },
    /** World position above the hopper and pot (for the floating tank level). */
    labelAnchor(out) { return g.localToWorld(out.set(fx.hx * 0.5, fx.top + 0.5, fx.hz * 0.5)); },
    /** Unit direction (from the planet's centre) of the hopper's funnel: where F works. */
    hopperDir(out) { return g.localToWorld(out.set(fx.hx, 1, fx.hz)).normalize(); },
    /** The three furnace ladders you own ({ size, speed, money }): the look changes with them. */
    setLevels,
    /** A short stream of water from `from` (a world point: your hand) that arcs into the funnel's mouth and falls through it (when you pour). */
    splash(from = null) {
      pourT = 0;
      if (from) g.worldToLocal(pourFrom.copy(from)); else pourFrom.set(fx.hx + 0.3, 1.5, fx.hz + 0.3);
    },
    /** Night (nf = 0 day .. 1 night): the boiling fire throws a warm glow. */
    setNight(nf) { night = nf; },
    /** boiling: the tank has water in it. dt in seconds. */
    update(dt, boiling) {
      clock += dt;
      glow += ((boiling ? 1 : 0) - glow) * Math.min(1, dt * 3);
      const flick = boiling ? 0.5 + 0.5 * Math.sin(clock * 17) * Math.sin(clock * 6.3 + 1) : 0;
      fireMat.color.copy(COAL).lerp(HOT, glow * (0.75 + 0.25 * flick));
      flameMat.opacity = 0.55 + 0.4 * glow;
      { const on = night > 0.02 && glow > 0.05; fx.halo.visible = fx.pool.visible = on; if (on) { if (poolDirty) drapePool(fx.pool); poolMat.opacity = glow * night * (0.85 + 0.15 * flick); haloMat.opacity = 0.5 * poolMat.opacity; fx.halo.scale.setScalar(FIRE_GLOW.sprite + 0.08 * flick); } }
      for (const f of fx.flames) {
        const on = glow > 0.05 && f.userData.on;
        f.visible = on;
        if (on) { const k = glow * (0.7 + 0.6 * (f.userData.i % 2 ? 1 - flick : flick)) * fireK; f.scale.set(0.8 + 0.2 * fireK, k, 0.8 + 0.2 * fireK); f.position.y = f.userData.base + f.userData.h * 0.5 * k; }
      }
      spin += ((boiling ? 7 : 0) - spin) * Math.min(1, dt * 1.5);
      if (wheel) wheel.rotation.z -= spin * dt;
      if (pourT < 1) pourT = Math.min(1, pourT + dt / 0.9);
      for (let i = 0; i < DROPS; i++) {
        const d = drops[i], k = Math.max(0, Math.min(1, (pourT * 1.5 - i * 0.04)));
        d.visible = pourT < 1 && k > 0 && k < 1;
        if (!d.visible) continue;
        // each drop lands somewhere inside the funnel's mouth (radius 0.25), arcing there from the hand and then dropping down the spout
        const a = i * 2.4, rr = 0.03 + 0.1 * ((i * 7) % 5) / 4;
        const mx = fx.hx + Math.cos(a) * rr, mz = fx.hz + Math.sin(a) * rr;
        if (k < 0.6) {
          const u = k / 0.6;
          _m.set(pourFrom.x + (mx - pourFrom.x) * u, pourFrom.y + (1.22 - pourFrom.y) * u + 0.25 * Math.sin(u * Math.PI), pourFrom.z + (mz - pourFrom.z) * u);
        } else {
          const u = (k - 0.6) / 0.4;
          _m.set(mx + (fx.hx - mx) * u, 1.22 - 0.4 * u * u, mz + (fx.hz - mz) * u);
        }
        d.position.copy(_m);
      }
      const steamSeen = inDetail(g);
      for (const p of puffs) {
        if (p.age < 0) {
          if (!boiling) continue;
          p.wait -= dt;
          if (p.wait > 0) continue;
          p.age = 0; p.wait = 0; p.m.visible = true;
        }
        p.age += dt;
        if (p.age >= PUFF_LIFE) { p.age = -1; p.m.visible = false; continue; }
        p.m.visible = steamSeen;
        const k = p.age / PUFF_LIFE, [sx, sy, sz] = fx.steam;
        p.m.position.set(sx + Math.sin(p.ph + k * 3) * 0.12 + k * 0.5, sy + 0.1 + k * 2.2, sz + Math.cos(p.ph) * 0.1);
        p.m.scale.setScalar(0.22 + k * 0.75);
        p.mat.opacity = 0.8 * Math.sin(Math.min(1, k * 4) * Math.PI / 2) * (1 - k);
        p.m.rotation.y = p.ph + k;
      }
    },
  };
}
