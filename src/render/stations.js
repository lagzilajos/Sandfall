// Water stations (spec §7.8): the glowing outline (a dashed cyan ring on the water and a tall thin light pillar, one draw call) where one can be built, and the
// three looks once it stands: the wooden water barrel, the blue-grey water station and the big double-tank station, each ONE merged mesh (plus a small blue
// gauge bar that rises and falls with the water for levels 2 and 3). Only spots of open rings get anything, built lazily, and nothing is shown beyond
// WATER_STATIONS.hideDist from the camera. Models obey the no-coplanar-faces rule: every part overlaps its neighbour by a visible margin.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WATER_STATIONS as WS, PLANET_RADIUS as R } from '../config.js';
import { Batch, shade, jitter } from './batch.js';
import { placeOnPlanet } from './place.js';
import { SPOTS, levelOf } from '../game/stations.js';

const K = { wood: '#b98a50', woodD: '#7c5528', deck: '#a67b45', deckD: '#8a6535', brass: '#d9a638', iron: '#5f666e', tank: '#7d8fa3', tankD: '#5b6b7c', pipe: '#9aa4ab', glass: '#2b3d4c', rung: '#c4ccd1' };

// ---- the outline: one geometry with an RGBA vertex colour (the dashes are bright, the pillar fades out going up) ----
const WATER_Y = 0.1; // the ring floats this far above the nominal sea (the drawn ocean sags below it)
const PILLAR_H = 25;
function outlineGeometry() {
  const parts = [], rgba = (g, f) => { const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const c = f(g.attributes.position.getY(i)); a.set(c, i * 4); } g.setAttribute('color', new THREE.BufferAttribute(a, 4)); g.deleteAttribute('uv'); return g; };
  const DASHES = 14, arc = (Math.PI * 2) / DASHES;
  for (let i = 0; i < DASHES; i++) {
    const g = new THREE.RingGeometry(WS.radius - 0.22, WS.radius, 4, 1, i * arc, arc * 0.62);
    g.rotateX(-Math.PI / 2); g.translate(0, WATER_Y, 0);
    parts.push(rgba(g, () => [0.35, 0.95, 1, 0.95]));
  }
  const p = new THREE.CylinderGeometry(0.28, 0.28, PILLAR_H, 10, 1, true); p.translate(0, WATER_Y + PILLAR_H / 2 + 0.05, 0);
  parts.push(rgba(p, (y) => { const t = Math.max(0, Math.min(1, (y - WATER_Y) / PILLAR_H)); return [0.2, 0.75, 0.9, 0.4 * (1 - t) * (1 - t)]; }));
  return mergeGeometries(parts);
}

// ---- the three models (local frame: +y up, +z the front where the tap is; the ground is y = 0) ----
const CYL = (S, r, h, color, x, y, z, rx = 0, ry = 0, rz = 0, seg = 14) => S.cyl(r, r, h, seg, color, x, y, z, rx, ry, rz);
/** A plank deck, w x d, its top 0.1 above the ground: chamfered planks, two cross battens and a short pile under each corner. */
function deck(S, w, d) {
  const n = Math.round(w / 0.4), pw = w / n;
  for (let i = 0; i < n; i++) S.bev(pw, 0.16, d, 0.018, shade(K.deck, 0.11 * jitter(i)), -w / 2 + pw * (i + 0.5), 0.02, 0);
  for (const sz of [-1, 1]) S.bev(w - 0.08, 0.05, 0.1, 0.012, K.deckD, 0, 0.1, sz * (d / 2 - 0.14));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    S.cyl(0.085, 0.085, 0.64, 9, K.woodD, sx * (w / 2 - 0.02), -0.18, sz * (d / 2 - 0.02));
    S.cyl(0.07, 0.092, 0.05, 9, K.brass, sx * (w / 2 - 0.02), 0.15, sz * (d / 2 - 0.02));
  }
}
const BARREL = [[0.385, 0.07], [0.43, 0.3], [0.45, 0.57], [0.43, 0.84], [0.385, 1.07]]; // the barrel's bulge [radius, height]
function barrel(S) {
  deck(S, 1.9, 1.9);
  const stave = BARREL.map(([r, y]) => new THREE.Vector2(r, y)), N = 16;
  for (let i = 0; i < N; i++) S.add(new THREE.LatheGeometry(stave, 1, (i / N) * Math.PI * 2, (Math.PI * 2) / N), shade(K.wood, (i % 2 ? 0.07 : -0.07) + 0.06 * jitter(i)), 0, 0, 0);
  CYL(S, 0.37, 0.04, K.woodD, 0, 1.035, 0, 0, 0, 0, 16); // the lid, set just inside the rim
  for (const [y, r] of [[0.17, 0.418], [0.36, 0.45], [0.8, 0.45], [0.98, 0.418]]) CYL(S, r, 0.06, K.iron, 0, y, 0, 0, 0, 0, 16);
  CYL(S, 0.08, 0.08, K.woodD, 0.12, 1.08, 0.1); // the bung
  S.box(0.1, 0.1, 0.3, K.brass, 0, 0.45, 0.55); // the brass tap: a body sticking out of the front...
  S.box(0.06, 0.3, 0.06, K.brass, 0, 0.33, 0.64); // ...with the spout going down
  S.box(0.2, 0.05, 0.05, K.brass, 0, 0.51, 0.55); // ...and its handle
  return null;
}
/** A tank on four legs: legs, a plate on top of them, the tank, bands, a lid, the pipe and the tap, and a gauge back plate (returns the gauge bar's spec). */
function tank(S, cx, r, h, legX, legZ, withGauge) {
  const top = 1.0;
  CYL(S, r, h, K.tank, cx, top + 0.02 + h / 2, 0, 0, 0, 0, 18);
  for (const f of [0.3, 0.75]) CYL(S, r + 0.02, 0.07, K.tankD, cx, top + 0.02 + h * f, 0, 0, 0, 0, 18);
  S.add(new THREE.SphereGeometry(r * 0.985, 18, 5, 0, Math.PI * 2, 0, Math.PI / 2), shade(K.tank, 0.06), cx, top + 0.02 + h, 0, 0, 0, 0, new THREE.Vector3(1, 0.16, 1)); // a shallow domed top
  CYL(S, r * 0.5, 0.1, K.tankD, cx, top + 0.02 + h + 0.12, 0, 0, 0, 0, 14); // the lid
  S.add(new THREE.TorusGeometry(0.12, 0.018, 5, 14), K.brass, cx, top + 0.02 + h + 0.22, 0, Math.PI / 2, 0, 0); S.cyl(0.02, 0.02, 0.08, 6, K.brass, cx, top + 0.02 + h + 0.19, 0); S.box(0.24, 0.02, 0.03, K.brass, cx, top + 0.02 + h + 0.22, 0); // a hand wheel
  for (const f of [0.3, 0.75]) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + 0.1; S.add(new THREE.SphereGeometry(0.018, 5, 3), K.rung, cx + Math.cos(a) * (r + 0.022), top + 0.02 + h * f, Math.sin(a) * (r + 0.022)); } // rivets
  const py = top + 0.3, pz = r + 0.2; // the outlet pipe: forward from the tank, then down to a brass tap
  CYL(S, 0.05, 0.4, K.pipe, cx, py, r + 0.05, Math.PI / 2, 0, 0, 8);
  CYL(S, 0.05, 0.55, K.pipe, cx, py - 0.275, pz, 0, 0, 0, 8);
  S.box(0.12, 0.1, 0.2, K.brass, cx, py - 0.58, pz + 0.04);
  if (!withGauge) return null;
  const dx = -0.4 * (r / 0.72), sz = Math.sqrt(r * r - dx * dx), y0 = top + 0.32, hh = 0.8;
  S.box(0.13, hh, 0.14, K.glass, cx + dx, y0 + hh / 2, sz - 0.01); // the gauge's back plate, sunk into the tank
  S.box(0.2, 0.05, 0.16, K.brass, cx + dx, y0 + hh + 0.01, sz - 0.01); S.box(0.2, 0.05, 0.16, K.brass, cx + dx, y0 - 0.01, sz - 0.01); // brass caps
  return { x: cx + dx, z: sz + 0.07, y: y0 + 0.03, h: hh - 0.06 };
}
function legsAndPlate(S, lx, lz, px, pz) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.box(0.13, 0.92, 0.13, K.iron, sx * lx, 0.52, sz * lz); // legs: from inside the deck up into the plate
  S.bev(px, 0.1, pz, 0.025, K.tankD, 0, 1.0, 0); // the plate under the tank (spans 0.95..1.05)
  const len = Math.hypot(2 * lx, 0.6), tilt = Math.atan2(0.6, 2 * lx);
  for (const sz of [-1, 1]) for (const k of [-1, 1]) S.box(len, 0.05, 0.04, K.iron, 0, 0.55, sz * (lz + 0.012 * k), 0, 0, k * tilt); // crossed braces front and back
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.bev(0.2, 0.06, 0.2, 0.012, K.tankD, sx * lx, 0.13, sz * lz); // foot plates
}
function station(S) {
  deck(S, 2.4, 2.4); legsAndPlate(S, 0.8, 0.8, 1.9, 1.9);
  return tank(S, 0, 0.72, 1.2, 0.8, 0.8, true);
}
function bigStation(S) {
  deck(S, 3.6, 2.4); legsAndPlate(S, 1.3, 0.7, 3.0, 1.7);
  const g = tank(S, -0.8, 0.62, 1.3, 0, 0, true); tank(S, 0.8, 0.62, 1.3, 0, 0, false);
  CYL(S, 0.07, 0.7, K.pipe, 0, 1.55, 0, 0, 0, Math.PI / 2, 8); // the pipe joining the two tanks
  for (const s of [-1, 1]) S.box(0.05, 1.95, 0.05, K.rung, 1.58, 1.04, s * 0.25); // the ladder at the right end of the plate: rails...
  for (let i = 0; i < 6; i++) S.box(0.04, 0.04, 0.5, K.rung, 1.58, 0.35 + i * 0.3, 0);
  for (const s of [-1, 1]) S.box(0.2, 0.05, 0.07, K.iron, 1.52, 1.0, s * 0.25); // ...and a bracket on each rail, into the plate end
  return g;
}
const BUILDERS = [null, barrel, station, bigStation];
/** The wooden water barrel on its plank deck as one mesh (front / tap toward +z, ground at y = 0): also the always-full barrel at the lair dock (render/ferry.js). */
export function barrelModel(mat) { const S = new Batch(); barrel(S); return S.mesh(mat); }

export function createStationsView(scene, heightfield) {
  const outlineGeo = outlineGeometry();
  const outlineMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }); // (no fog: it marks a place far off)
  const bodyMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const fillGeo = new THREE.BoxGeometry(0.07, 1, 0.05); fillGeo.translate(0, 0.5, 0);
  const fillMat = new THREE.MeshLambertMaterial({ color: '#4aa8e8', emissive: '#12507a' });
  const root = new THREE.Group(); scene.add(root);
  const entries = new Map(); // spot id -> { group, lvl (0 = outline), fill, gauge }
  let t = 0;
  const _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _Y = new THREE.Vector3(0, 1, 0), _tz = new THREE.Vector3(), _tx = new THREE.Vector3(), _tt = new THREE.Vector3();

  /** The turn that puts a model's front (+z) toward the island (the pole), like the hut's door faces the spawn. */
  function facing(spot) {
    _q.setFromUnitVectors(_Y, spot.dir);
    _tz.set(0, 0, 1).applyQuaternion(_q); _tx.set(1, 0, 0).applyQuaternion(_q);
    _tt.copy(_Y).addScaledVector(spot.dir, -spot.dir.y).normalize();
    return Math.atan2(_tt.dot(_tx), _tt.dot(_tz));
  }
  function make(spot, lvl) {
    const group = new THREE.Group();
    let fill = null, gauge = null;
    if (lvl === 0) {
      const m = new THREE.Mesh(outlineGeo, outlineMat); m.renderOrder = 3; m.frustumCulled = true; group.add(m);
    } else {
      const S = new Batch(); gauge = BUILDERS[lvl](S);
      group.add(S.mesh(bodyMat));
      if (gauge) { fill = new THREE.Mesh(fillGeo, fillMat); fill.position.set(gauge.x, gauge.y, gauge.z); group.add(fill); }
    }
    placeOnPlanet(group, spot.dir, lvl === 0 ? 0 : heightfield.groundHeight(spot.dir), lvl === 0 ? 0 : facing(spot));
    return { group, lvl, fill, gauge };
  }
  function drop(e) { root.remove(e.group); e.group.traverse((o) => { if (o.isMesh && o.geometry !== outlineGeo && o.geometry !== fillGeo) o.geometry.dispose(); }); }

  return {
    /** Night: the outline rings and pillars shine brighter (nf = 0 day .. 1 night). By day they are painted
     *  over the sky instead of added to it: added light can't be seen against the pale horizon and white clouds. */
    setNight(nf) { const day = nf < 0.5; outlineMat.blending = day ? THREE.NormalBlending : THREE.AdditiveBlending; if (day) outlineMat.color.setRGB(0.1, 0.45, 1); else outlineMat.color.setScalar(1 + 1.4 * nf); },
    /** Sync with the game: `open` = planet.open, `st` the stations state, `camPos` the eye. Cheap: a few dozen spots at most. */
    update(dt, camPos, open, st) {
      t += dt; outlineMat.opacity = (0.8 + 0.2 * Math.sin(t * 2.4)) * (outlineMat.blending === THREE.NormalBlending ? 1.8 : 1); // (painted by day: a little stronger)
      const camDir = _d.copy(camPos).normalize();
      for (const spot of SPOTS) {
        let e = entries.get(spot.id);
        const lvl = levelOf(st, spot), shown = (spot.ring < open || lvl > 0) && Math.acos(Math.max(-1, Math.min(1, camDir.dot(spot.dir)))) * R <= WS.hideDist;
        if (!shown) { if (e) e.group.visible = false; continue; }
        if (e && e.lvl !== lvl) { drop(e); entries.delete(spot.id); e = null; }
        if (!e) { e = make(spot, lvl); entries.set(spot.id, e); root.add(e.group); }
        e.group.visible = true;
        if (e.fill) {
          const b = st.built[spot.id], f = Math.max(0, Math.min(1, b.water / WS.levels[lvl - 1].hold)), h = Math.max(0.001, f * e.gauge.h);
          if (e.fill.scale.y !== h) e.fill.scale.y = h;
        }
      }
    },
    /** Drop every mesh (a loaded save changes what is built; they come back on the next update). */
    reset() { for (const e of entries.values()) drop(e); entries.clear(); },
  };
}
