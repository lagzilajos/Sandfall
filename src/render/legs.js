// Your own body, seen when you look down: a broad low-poly shirt torso (blue, darker hem) over long charcoal pants whose
// legs hang almost straight down to the feet, whose boots change with the Boots upgrade (bare feet, sandals, rubber
// boots with the pants tucked in, waders over everything). Drawn in the world scene, standing at the player's feet and
// facing the way you face. The torso sits under the camera and leans back so that, looking steeply down, the shirt fills the
// bottom of the view with its hem across the middle, then the pants and the feet ahead. Nothing shows when looking forward.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const mat = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
const SKIN = mat('#e2b088');
const SKIN_DARK = mat('#c98f67');
const PANTS = mat('#2b2d33');
const PANTS_DARK = mat('#202228');
const STRAP = mat('#8a5432');
const SOLE = mat('#4a3320');
const RUBBER = mat('#e8b92e');
const RUBBER_SOLE = mat('#3a3a32');
const WADER = mat('#2f5d3a');
const WADER_DARK = mat('#1f4228');
const SHIRT = new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true, vertexColors: true }); // shirt + hem + belt via vertex colours

const NET = mat('#d8c28a');
const NET_DARK = mat('#8f7a48');
const NET_SCALE = [0, 0.8, 1, 1.3]; // the rolled treasure net on the belt, by net level

export const LOOKS = ['bare', 'sandals', 'rubber', 'waders'];

const HIP_Y = 0.86, THIGH = 0.42, SHIN = 0.42;
const LEAN = 0.3; // legs angled forward from the hips (rad): nearly upright, feet a little ahead of the camera
const BODY_Z = 0.08; // hips this far behind the camera (m)
const HIP_X = 0.1;
const TORSO_LEAN = 0.5; // torso tilts back (rad) so, looking down, the shirt runs off the bottom of the view; its top stays ~0.4 m below the eye

const cyl = (rt, rb, h, m, seg = 7) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
/** A cylinder hanging from y = top down to y = top - h, added to g. */
const tube = (g, rt, rb, top, h, m) => { const c = cyl(rt, rb, h, m); c.position.y = top - h / 2; g.add(c); return c; };

function buildLeg(side) {
  const hip = new THREE.Group(); hip.position.set(side * HIP_X, HIP_Y, 0);
  const knee = new THREE.Group(); knee.position.y = -THIGH; hip.add(knee);
  const ankle = new THREE.Group(); ankle.position.y = -SHIN; knee.add(ankle);

  // parts per look: thigh (hangs from the hip), shin (from the knee), foot (at the ankle, y = 0 is the ground)
  const thigh = Object.fromEntries(LOOKS.map((l) => [l, new THREE.Group()]));
  const shin = Object.fromEntries(LOOKS.map((l) => [l, new THREE.Group()]));
  const foot = Object.fromEntries(LOOKS.map((l) => [l, new THREE.Group()]));
  for (const l of LOOKS) { hip.add(thigh[l]); knee.add(shin[l]); ankle.add(foot[l]); }

  // thighs: long charcoal pants; waders are one green tube up to the hip
  for (const l of ['bare', 'sandals', 'rubber']) {
    tube(thigh[l], 0.088, 0.08, 0, THIGH, PANTS);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), PANTS); knob.position.y = -THIGH; thigh[l].add(knob); // knee
  }
  tube(thigh.waders, 0.09, 0.08, 0, THIGH, WADER);
  const wk = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), WADER); wk.position.y = -THIGH; thigh.waders.add(wk);

  // shins
  for (const l of ['bare', 'sandals']) {
    tube(shin[l], 0.08, 0.072, 0, SHIN - 0.05, PANTS); // pants down to the ankle...
    tube(shin[l], 0.074, 0.074, -(SHIN - 0.09), 0.04, PANTS_DARK); // ...with a darker cuff
    tube(shin[l], 0.045, 0.04, -(SHIN - 0.05), 0.05, SKIN); // a bit of ankle
  }
  tube(shin.rubber, 0.07, 0.06, 0, SHIN - 0.28, PANTS); // pants tucked in...
  tube(shin.rubber, 0.072, 0.066, -(SHIN - 0.3), 0.3 + 0.04, RUBBER); // ...a yellow boot up to mid-shin
  tube(shin.rubber, 0.076, 0.076, -(SHIN - 0.3), 0.03, RUBBER_SOLE); // dark rim at the top
  tube(shin.waders, 0.08, 0.068, 0, SHIN, WADER);

  // feet: forward is -z, soles at ankle.y = -0.04 .. the ground. Rounded low-poly shapes, merged per material.
  const merged = (geos, m) => { const o = new THREE.Mesh(mergeGeometries(geos.map((g) => g.index ? g.toNonIndexed() : g)), m); return o; };
  const blob = (rx, ry, rz, x, y, z, sw = 8, sh = 6) => { // a squashed sphere
    const g = new THREE.SphereGeometry(1, sw, sh); g.scale(rx, ry, rz); g.translate(x, y, z); return g;
  };
  // A rounded foot-shaped slab: outline in the xz plane (heel at +z, toes at -z), from y0 up to y0 + h.
  const slab = (w, len, z0, y0, h, bevel = 0) => {
    const sh = new THREE.Shape(); // shape y = -z (forward)
    const hw = w / 2, hl = len / 2, hr = hw * 0.85;
    sh.moveTo(0, -hl);
    sh.bezierCurveTo(hr, -hl, hr * 0.95, -hl * 0.4, hw * 0.8, 0); // heel, round, outer side
    sh.bezierCurveTo(hw * 1.05, hl * 0.35, hw * 1.0, hl, hw * 0.1, hl); // ball of the foot to a rounded toe end
    sh.bezierCurveTo(-hw * 0.7, hl * 1.0, -hw * 1.1, hl * 0.4, -hw * 0.8, 0); // big-toe side
    sh.bezierCurveTo(-hr * 0.95, -hl * 0.4, -hr, -hl, 0, -hl); // inner heel back round
    const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.001, h - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: 1, curveSegments: 6 });
    g.rotateX(-Math.PI / 2); // shape y -> -z, extrude depth -> up
    g.translate(0, y0 + bevel, z0);
    return g;
  };
  const skinFoot = (g) => {
    g.add(merged([
      slab(0.098, 0.3, -0.055, -0.04, 0.055, 0.012), // sole-and-top of the foot, tapered, rounded heel and front
      blob(0.046, 0.05, 0.055, 0, 0.012, 0.07), // heel / ankle
      blob(0.04, 0.03, 0.08, 0, -0.005, -0.09), // instep
    ], SKIN));
  };
  skinFoot(foot.bare);
  skinFoot(foot.sandals);
  foot.sandals.add(merged([slab(0.112, 0.325, -0.07, -0.06, 0.02, 0.004)], SOLE)); // rounded sole
  foot.sandals.add(merged([
    new THREE.BoxGeometry(0.11, 0.016, 0.022).translate(0, 0.026, -0.1),
    new THREE.BoxGeometry(0.11, 0.016, 0.022).translate(0, 0.02, 0),
    blob(0.05, 0.03, 0.012, 0, 0.0, 0.125, 8, 4), // heel strap, curved round the heel
  ].map((g) => g), STRAP));
  for (const [l, body, sole, w] of [['rubber', RUBBER, RUBBER_SOLE, 0.115], ['waders', WADER, WADER_DARK, 0.125]]) {
    foot[l].add(merged([
      blob(w * 0.5, 0.05, 0.1, 0, -0.005, -0.14, 8, 6), // rounded toe cap
      slab(w * 0.94, 0.27, -0.05, -0.03, 0.06, 0.012), // boot foot
      blob(w * 0.45, 0.06, 0.06, 0, 0.0, 0.075), // rounded heel / ankle part
    ], body));
    foot[l].add(merged([slab(w + 0.012, 0.335, -0.065, -0.062, 0.025, 0.006)], sole)); // thick sole with a rounded outline
  }
  return { hip, knee, ankle, thigh, shin, foot };
}

/** Low-poly torso at the hips (origin = hem height, y up, forward -z). Merged per material. */
function buildTorso() {
  const g = new THREE.Group();
  // elliptical prism from y0 to y1, radii in x at bottom/top, depth rz, z shifted by zc, optional vertex colour
  const prism = (y0, y1, rxB, rxT, rz, zc, color) => {
    const geo = new THREE.CylinderGeometry(1, 1, y1 - y0, 14, 1).toNonIndexed();
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const t = pos.getY(i) > 0 ? rxT : rxB;
      pos.setXYZ(i, pos.getX(i) * t, pos.getY(i) + (y0 + y1) / 2, pos.getZ(i) * rz + zc);
    }
    geo.deleteAttribute('uv'); geo.computeVertexNormals();
    if (color) {
      const c = new THREE.Color(color), arr = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
      geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    }
    return geo;
  };
  const mesh = (geos, m) => { const o = new THREE.Mesh(mergeGeometries(geos), m); g.add(o); return o; };
  mesh([
    prism(0.0, 0.06, 0.27, 0.27, 0.17, 0, '#3a6c93'), // darker shirt hem
    prism(0.06, 0.36, 0.27, 0.3, 0.17, 0, '#4a87b5'), // belly and chest, broad
    prism(0.36, 0.6, 0.3, 0.32, 0.17, 0, '#4a87b5'), // upper chest (never seen from above, runs off the screen)
  ], SHIRT);
  const pants = mesh([prism(-0.14, 0.02, 0.2, 0.25, 0.15, 0, null)], PANTS); // hips under the hem, meeting the thighs
  const wader = mesh([prism(-0.14, 0.02, 0.2, 0.25, 0.15, 0, null)], WADER);
  g.userData = { pants, wader };
  return g;
}

/** The treasure net, rolled up and hung from the belt at the left hip: a fat tan roll with dark rope turns and a loose cord. Origin = its middle. */
function buildNet() {
  const g = new THREE.Group();
  const roll = cyl(0.062, 0.062, 0.22, NET, 8); roll.rotation.x = Math.PI / 2; g.add(roll); // lies front to back along the hip
  for (const z of [-0.07, 0, 0.07]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.009, 4, 10), NET_DARK); t.position.z = z; g.add(t); }
  const cord = cyl(0.008, 0.008, 0.12, NET_DARK, 4); cord.position.set(0, 0.09, 0); g.add(cord); // up to the belt
  const tail = cyl(0.01, 0.006, 0.14, NET_DARK, 4); tail.position.set(-0.02, -0.12, -0.08); tail.rotation.z = -0.15; g.add(tail); // loose end
  return g;
}

export function createLegs(scene) {
  const root = new THREE.Group(); root.matrixAutoUpdate = false; root.visible = false;
  const body = new THREE.Group(); body.position.z = BODY_Z; root.add(body); // the lean pivot is each hip
  const legs = [buildLeg(-1), buildLeg(1)];
  for (const l of legs) body.add(l.hip);
  const torso = buildTorso(); torso.position.set(0, HIP_Y + 0.04, 0.07); torso.rotation.x = TORSO_LEAN; body.add(torso);
  const net = buildNet(); net.position.set(-0.3, HIP_Y - 0.02, 0.02); net.visible = false; body.add(net);
  root.userData.shadow = 'none'; // (your body is not drawn from outside: no shadow of your own)
  scene.add(root);

  let look = 'bare', phase = 0, amp = 0;
  const applyLook = () => {
    for (const lg of legs) for (const part of ['thigh', 'shin', 'foot']) for (const l of LOOKS) lg[part][l].visible = l === look;
    torso.userData.pants.visible = look !== 'waders'; torso.userData.wader.visible = look === 'waders';
  };
  applyLook();

  const _up = new THREE.Vector3(), _right = new THREE.Vector3(), _back = new THREE.Vector3(), _m = new THREE.Matrix4();
  return {
    root,
    setLook(l) { if (LOOKS.includes(l) && l !== look) { look = l; applyLook(); } },
    setNet(level) { const s = NET_SCALE[Math.max(0, Math.min(NET_SCALE.length - 1, level | 0))]; net.visible = s > 0; net.scale.setScalar(s || 1); },
    get look() { return look; },
    /** Per playing frame. `swimming` also covers fainting: hidden there. */
    update(dt, { player, moving, sprint, swimming }) {
      // only worth drawing when the view reaches down to them (pitch is negative looking down)
      const show = !swimming && player.pitch < -0.15;
      root.visible = show;
      if (!show) return;
      const target = moving && player.grounded !== false ? (sprint ? 0.4 : 0.3) : 0;
      amp += (target - amp) * Math.min(1, dt * 10);
      if (amp > 0.01) phase += dt * Math.PI * 2 * (sprint ? 3.1 : 2.2) * (target > 0 ? 1 : 0.6);
      else { phase = 0; amp = 0; }
      legs.forEach((lg, i) => {
        const p = phase + (i ? Math.PI : 0);
        lg.hip.rotation.x = LEAN + Math.sin(p) * amp; // positive = foot forward (-z)
        lg.knee.rotation.x = -Math.max(0, Math.cos(p)) * amp * 1.3; // the leg swinging forward bends at the knee
        lg.ankle.rotation.x = -(lg.hip.rotation.x + lg.knee.rotation.x) * 0.9; // feet stay near flat
      });
      torso.position.y = HIP_Y + 0.04 + Math.abs(Math.sin(phase)) * amp * 0.012; // a very small walking bob
      // stand at the player's feet, facing forward, upright along the local up
      _up.copy(player.pos).normalize();
      _right.crossVectors(player.forward, _up).normalize();
      _back.crossVectors(_right, _up); // = -forward, made exactly tangent
      _m.makeBasis(_right, _up, _back);
      root.matrix.copy(_m).setPosition(player.pos);
      root.matrixWorldNeedsUpdate = true;
      root.updateMatrixWorld(true);
    },
  };
}
