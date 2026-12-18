// Finds on the seabed (design §7.19). The treasure lies under the sea from the start; finds under shallow water show faintly (no glint, not
// pickable), and you only see one properly once the water over it is pumped out: it fades in over the last half metre of water, then lies there half stuck in the sand, still, with a soft star-shaped
// glint (centred on the model, nudged toward you so the mesh doesn't hide it) that blinks now and then. Nothing else glows in normal play.
// In admin mode (key 2) EVERY generated find near you gets a rarity-coloured see-through glow (depth test off), centred on the find,
// under water and in the open sea too. Draw calls stay flat: at most TREASURE.world.maxModels models (one mesh + one glint each) and one instanced draw for the glows.
import * as THREE from 'three';
import { kindOf, exposure } from '../game/treasure.js';
import { TREASURE, PLANET_RADIUS as R } from '../config.js';
import { buildModel, modelGeometry, MODEL_MAT } from './treasureModels.js';

const W = TREASURE.world;
const Y = new THREE.Vector3(0, 1, 0);
const ADMIN_MAX = 14000; // glows in the admin layer
const ADMIN_RANGE = 80; // metres: admin glows are drawn for finds this close
const ROUND_ROBIN = 80; // finds far from any wall are re-checked this many per frame

let starTex = null;
function starTexture() {
  if (starTex) return starTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.18, 'rgba(255,244,190,.85)'); grd.addColorStop(1, 'rgba(255,230,140,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(255,255,255,.95)';
  g.beginPath(); g.moveTo(32, 2); g.lineTo(36, 28); g.lineTo(62, 32); g.lineTo(36, 36); g.lineTo(32, 62); g.lineTo(28, 36); g.lineTo(2, 32); g.lineTo(28, 28); g.closePath(); g.fill();
  return (starTex = new THREE.CanvasTexture(c));
}
let glowTex = null;
function glowTexture() { // a soft white disc: bright in the middle, fading smoothly to nothing (tinted per tier by the instance colour)
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), grd = g.createRadialGradient(64, 64, 0, 64, 64, 62);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.25, 'rgba(255,255,255,.75)'); grd.addColorStop(0.6, 'rgba(255,255,255,.25)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return (glowTex = new THREE.CanvasTexture(c));
}

/** Many camera-facing soft discs in ONE draw call: `set(count)` after filling `pos` (x y z, world metres) and `col` (r g b, additive). */
const kindCentre = {}; // kind -> { c: Vector3 (middle of the model's bounding box, model space), r: half the box diagonal }
function centreOf(kind) {
  if (kindCentre[kind]) return kindCentre[kind];
  const m = new THREE.Mesh(modelGeometry(kind)), b = new THREE.Box3().setFromObject(m), c = b.getCenter(new THREE.Vector3());
  return (kindCentre[kind] = { c, r: b.getSize(new THREE.Vector3()).length() / 2 });
}
const spinOf = (f) => (f.id.length * 1.7 + f.dir[0] * 977) % 6.28; // the model's turn at clock 0
const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _n = new THREE.Vector3();
/** World position of the middle of a find's model (resting on ground height h, turned by `ang`, scaled `sc`, raised `lift`) into `out`. */
function modelMiddle(f, h, ang, sc, lift, out) {
  const { c } = centreOf(f.kind), cs = Math.cos(ang), sn = Math.sin(ang);
  _n.set(f.dir[0], f.dir[1], f.dir[2]);
  _q.setFromUnitVectors(Y, _n);
  _v.set((c.x * cs + c.z * sn) * sc, c.y * sc + lift, (-c.x * sn + c.z * cs) * sc).applyQuaternion(_q);
  const g = R + h;
  return out.set(_n.x * g + _v.x, _n.y * g + _v.y, _n.z * g + _v.z);
}

function glowLayer(max, depthTest, size, renderOrder) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 3);
  const aPos = new THREE.InstancedBufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), aCol = new THREE.InstancedBufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aPos', aPos); geo.setAttribute('aCol', aCol);
  geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: glowTexture() }, size: { value: size }, time: { value: 0 } },
    vertexShader: `uniform float size; uniform float time; attribute vec3 aPos; attribute vec3 aCol; varying vec2 vUv; varying vec3 vCol;
      void main() {
        vec4 mv = viewMatrix * vec4(aPos, 1.0);
        mv.xy += position.xy * size * (1.0 + 0.12 * sin(time * 2.2 + aPos.x * 0.7 + aPos.z * 1.3)); // a gentle pulse
        vUv = uv; vCol = aCol; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec3 vCol;
      void main() { float a = texture2D(map, vUv).a; gl_FragColor = vec4(vCol, a * 0.9); }`, // normal blending so overlapping glows keep their tier colour instead of adding up to white
    transparent: true, depthTest, depthWrite: false, blending: THREE.NormalBlending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = renderOrder; mesh.visible = false;
  return { mesh, pos, col, mat, set(n) { geo.instanceCount = n; aPos.needsUpdate = true; aCol.needsUpdate = true; mesh.visible = n > 0; } };
}

export function createTreasureView(scene, hf) {
  const root = new THREE.Group();
  scene.add(root);
  const items = new Map(); // find id -> { find, g, model, mat, glint, phase, spin }
  const active = new Map(); // find id -> find, for every find the water has begun to uncover (f.fade > 0)
  const glintMat = new THREE.SpriteMaterial({ map: starTexture(), color: '#fff6c8', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const admin = glowLayer(ADMIN_MAX, false, 0.9, 20); // admin: every find, shows through everything
  root.add(admin.mesh);
  const tierColor = {};
  const colorOf = (kind) => { const t = kindOf(kind).rarity; return tierColor[t] || (tierColor[t] = new THREE.Color(TREASURE.tiers[t]?.color || '#ffffff')); };
  let adminOn = false, clock = 0, rr = 0, frame = 0, tick = 0, adminT = 99, adminCount = 0;
  const d = { x: 0, y: 0, z: 0 }, up = new THREE.Vector3(), _p = new THREE.Vector3();

  let seen = null; // the treasure's `seen` set (ids a pumped-out wall has fully uncovered)
  function evalFind(f, wall) {
    d.x = f.dir[0]; d.y = f.dir[1]; d.z = f.dir[2];
    const h = hf.groundHeight(d);
    f.h = h; f.fade = exposure(f, h, wall, seen);
    if (f.fade >= 1 && seen) seen.add(f.id); // once uncovered it stays uncovered, even after the wall is picked up
    if (f.fade > 0) active.set(f.id, f); else active.delete(f.id);
  }
  function add(f) {
    const g = new THREE.Group(), model = buildModel(f.kind), mat = MODEL_MAT.clone();
    mat.transparent = true; model.material = mat;
    // stuck in the sand: a fixed turn and a small tilt, sunk about a third of its size into the ground (no spinning, no bobbing)
    const tx = Math.abs((f.dir[1] * 7919) % 1) * 0.5 - 0.25, tz = Math.abs((f.dir[2] * 6007) % 1) * 0.5 - 0.25;
    model.rotation.set(tx, spinOf(f), tz);
    model.userData.sink = -0.6 * Math.max(0, centreOf(f.kind).c.y); // about 30% of its height into the sand
    const glint = new THREE.Sprite(glintMat);
    glint.scale.setScalar(0.01);
    g.add(model);
    root.add(g, glint); // the glint lives in world space: it is placed on the middle of the model every frame
    const it = { find: f, g, model, mat, glint, phase: (f.dir[1] * 5000 + f.dir[2] * 3000) % 6.28, spin: model.rotation.y };
    items.set(f.id, it);
    return it;
  }
  function remove(it) { root.remove(it.g, it.glint); it.mat.dispose(); items.delete(it.find.id); }

  return {
    /** The admin layer (key 2): a see-through glow on every generated find, wherever it lies. */
    setGlows(on) { adminOn = on; admin.mesh.visible = on && adminCount > 0; if (on) adminT = 99; },
    get count() { return items.size; },
    get adminCount() { return adminCount; },
    /** One frame. `src`: { lists: [finds, ...] (the generated finds near you, the loose ones), collected: Set of ids, wall }. */
    update(dt, cam, src) {
      clock += dt;
      const { lists, collected, wall } = src; seen = src.seen || null;
      // 1. what is uncovered or being uncovered: every frame; 2. finds around the wall: every frame; 3. all the rest: a few per frame
      // (a faint shallow-water find far from the wall changes slowly: it is re-checked only every 8th frame)
      frame++;
      for (const f of active.values()) {
        if (collected.has(f.id)) active.delete(f.id);
        else if (f.fade > W.shallowAlpha || ((frame + (f.tick ??= tick++)) & 7) === 0) evalFind(f, wall);
      }
      if (wall) {
        const c = wall.c, lim = Math.max(wall.cosMin, 0);
        for (const list of lists) for (const f of list) if (f.dir[0] * c.x + f.dir[1] * c.y + f.dir[2] * c.z > lim && !collected.has(f.id)) evalFind(f, wall);
      }
      let total = 0; for (const l of lists) total += l.length;
      for (let k = 0, n = Math.min(ROUND_ROBIN, total); k < n; k++) {
        rr = (rr + 1) % total;
        let i = rr, f = null; for (const l of lists) { if (i < l.length) { f = l[i]; break; } i -= l.length; }
        if (f && !collected.has(f.id)) evalFind(f, wall);
      }
      // the nearest few that are uncovered get a model
      const cands = [];
      for (const f of active.values()) {
        const g = R + f.h, dist = Math.hypot(f.dir[0] * g - cam.position.x, f.dir[1] * g - cam.position.y, f.dir[2] * g - cam.position.z);
        if (dist < W.drawDist) cands.push([dist, f]);
      }
      cands.sort((a, b) => a[0] - b[0]);
      const keep = new Set();
      for (let i = 0; i < cands.length && i < W.maxModels; i++) keep.add(cands[i][1].id);
      for (const [id, it] of items) if (!keep.has(id)) remove(it);
      for (let i = 0; i < cands.length && i < W.maxModels; i++) { const f = cands[i][1], it = items.get(f.id); if (!it) add(f); else it.find = f; } // (a cell forgotten and made again, e.g. after the ferry, gives a new object with the same id)
      for (const it of items.values()) {
        const f = it.find, fade = f.fade, dist = cands.find((c) => c[1] === f)[0], g = R + f.h;
        it.g.position.set(f.dir[0] * g, f.dir[1] * g, f.dir[2] * g);
        it.g.quaternion.setFromUnitVectors(Y, up.set(f.dir[0], f.dir[1], f.dir[2]));
        it.model.position.y = it.model.userData.sink; // half buried, still
        it.mat.opacity = fade; it.mat.depthWrite = fade > 0.9; // faint ones: no depth write, drawn (order 0) before the ocean (order 1), so they show through the water
        // rising out of the water: the model grows from the ground as the water leaves it
        it.model.scale.setScalar(0.7 + 0.3 * fade);
        // the glint blinks (about a third of the time a star that swells and fades), only once the find is properly uncovered
        const s = Math.max(0, Math.sin(clock * 1.3 + it.phase * 3)), gl = Math.max(0, (fade - 0.5) * 2);
        it.glint.scale.setScalar((0.04 + s * s * s * 0.26) * Math.min(2.6, 0.8 + dist * 0.1) * gl); // bigger from far away so it can be spotted
        it.glint.visible = gl > 0;
        // on the middle of the model, nudged toward you by most of its half-size so the mesh doesn't swallow it
        modelMiddle(f, f.h, it.model.rotation.y, it.model.scale.x, it.model.position.y, it.glint.position);
        const gp = it.glint.position, k = centreOf(f.kind).r * 0.8 / (Math.hypot(cam.position.x - gp.x, cam.position.y - gp.y, cam.position.z - gp.z) || 1);
        gp.x += (cam.position.x - gp.x) * k; gp.y += (cam.position.y - gp.y) * k; gp.z += (cam.position.z - gp.z) * k;
      }
      // admin: all of them, refreshed a few times a second
      if (adminOn) {
        adminT += dt;
        if (adminT > 0.2) {
          adminT = 0; let m = 0;
          for (const list of lists) for (const f of list) {
            if (m >= ADMIN_MAX) break;
            if (collected.has(f.id)) continue;
            const c = colorOf(f.kind);
            modelMiddle(f, f.h ?? f.sea ?? 0, spinOf(f), 1, -0.6 * Math.max(0, centreOf(f.kind).c.y), _p);
            if (_p.distanceToSquared(cam.position) > ADMIN_RANGE * ADMIN_RANGE) continue; // only the ones near you, so they stay readable
            admin.pos[m * 3] = _p.x; admin.pos[m * 3 + 1] = _p.y; admin.pos[m * 3 + 2] = _p.z;
            admin.col[m * 3] = c.r; admin.col[m * 3 + 1] = c.g; admin.col[m * 3 + 2] = c.b; m++;
          }
          adminCount = m; admin.set(m);
        }
        admin.mat.uniforms.time.value = clock;
      } else admin.mesh.visible = false;
    },
  };
}
