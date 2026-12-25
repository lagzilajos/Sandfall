// The fuel cauldron (design §7.21): a small black iron pot on three short legs over a fire of crossed logs (no lights: the flames are a few
// flickering cones and a glow disc), a big wooden paddle leaning in it. The liquid shows the mix while you fill it (sand beige / sea blue,
// the level rising), darkens to oil while you stir (the paddle circles, bubbles pop) and is glossy dark amber when the fuel is done.
import * as THREE from 'three';
import { placeOnPlanet } from './place.js';
import { CAULDRON_DIR, CAULDRON_SPOT } from '../world/landmarks.js';
import { mergeStatic, shade, jitter } from './batch.js';

const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
const IRON = lam('#25292d'), IRON_L = lam('#454c52'), LOG = lam('#6b4524'), STONE = lam('#8f8b84'), STONE_D = lam('#6f6b66'), WOOD = lam('#b98a50'), WOOD_D = lam('#7c5528');
const STONE_L = lam(shade('#8f8b84', 0.14)), END = lam('#c99660');
const SOLID = new THREE.MeshLambertMaterial({ vertexColors: true });
const SAND_C = new THREE.Color('#dcc48f'), SEA_C = new THREE.Color('#5f9fb2'), OIL_C = new THREE.Color('#2c1a0a'), AMBER_C = new THREE.Color('#c46a10');
// the bowl: a sphere of radius BR centred BY above the ground, open at the top from angle CUT (from the bottom)
const BR = 0.5, BY = 0.8, CUT = 2.2;
const RIM_Y = BY - BR * Math.cos(CUT), RIM_R = BR * Math.sin(CUT);
const LEVEL_LO = BY - BR * Math.cos(0.9), LEVEL_HI = RIM_Y - 0.06; // liquid surface: lowest and highest
const BUBBLES = 7;

export function createCauldron(scene, heightfield) {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body); // everything below grows with the Pot size upgrade (body.scale)
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m; };
  // ring of stones and crossed logs
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5 + 0.2, m = add(new THREE.DodecahedronGeometry(0.125 + 0.022 * jitter(i), 0), [STONE, STONE_D, STONE_L][i % 3], Math.cos(a) * 0.62, 0.06, Math.sin(a) * 0.62, jitter(i + 2) * 0.5, jitter(i + 9) * 3, 0);
    m.scale.set(1 + 0.15 * jitter(i + 4), 0.75, 1);
  }
  for (const [k, a] of [0.3, 1.4, 2.5].entries()) {
    const y = 0.09 + 0.022 * k;
    add(new THREE.CylinderGeometry(0.052, 0.058, 0.75, 8), LOG, 0, y, 0, 0, a, Math.PI / 2);
    for (const e of [-1, 1]) add(new THREE.CylinderGeometry(0.044, 0.044, 0.014, 8), END, e * Math.cos(a) * 0.377, y, -e * Math.sin(a) * 0.377, 0, a, Math.PI / 2);
  }
  // the fire: a glow on the ground and four flickering cones (flat colour, nothing lights the scene)
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ff7a1a', transparent: true, opacity: 0.35, depthWrite: false });
  add(new THREE.CircleGeometry(0.85, 16), glowMat, 0, 0.03, 0, -Math.PI / 2).renderOrder = 1;
  const flameMats = [new THREE.MeshBasicMaterial({ color: '#ff6a12' }), new THREE.MeshBasicMaterial({ color: '#ffb02e' }), new THREE.MeshBasicMaterial({ color: '#ffe27a' })];
  const flames = [[0, 0, 0.2, 0.55, 0], [0.16, 0.06, 0.14, 0.42, 1], [-0.14, 0.1, 0.13, 0.4, 1], [0.02, -0.17, 0.12, 0.34, 2], [-0.05, 0.16, 0.08, 0.28, 2]]
    .map(([x, z, r, h, k], i) => ({ m: add(new THREE.ConeGeometry(r, h, 6), flameMats[k], x, 0.14 + h / 2, z), h, base: 0.14, ph: i * 1.7 }));
  // three short iron legs and the pot
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + 0.5; add(new THREE.CylinderGeometry(0.03, 0.025, 0.4, 6), IRON, Math.cos(a) * 0.33, 0.2 + 0.05, Math.sin(a) * 0.33, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); }
  const prof = []; for (let i = 0; i <= 14; i++) { const a = CUT * i / 14; prof.push(new THREE.Vector2(BR * Math.sin(a), BY - BR * Math.cos(a))); }
  const bowl = add(new THREE.LatheGeometry(prof, 28), new THREE.MeshLambertMaterial({ color: '#25292d', side: THREE.DoubleSide }), 0, 0, 0);
  add(new THREE.TorusGeometry(RIM_R, 0.042, 8, 28), IRON_L, 0, RIM_Y, 0, Math.PI / 2);
  { const y = BY - 0.14, r = Math.sqrt(BR * BR - 0.14 * 0.14) + 0.004; // a riveted band round the belly
    add(new THREE.TorusGeometry(r, 0.026, 6, 28), IRON_L, 0, y, 0, Math.PI / 2);
    for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7; add(new THREE.SphereGeometry(0.022, 5, 4), IRON_L, Math.cos(a) * (r + 0.024), y, Math.sin(a) * (r + 0.024)); } }
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.045, 6, 5), IRON_L, s * (RIM_R + 0.03), RIM_Y - 0.03, 0);
  // the liquid: a disc at the surface; its colour and level show the state
  const liqMat = new THREE.MeshPhongMaterial({ color: SEA_C.clone(), shininess: 5, specular: new THREE.Color('#222222') });
  const liquid = add(new THREE.CircleGeometry(1, 20), liqMat, 0, LEVEL_LO, 0, -Math.PI / 2); liquid.visible = false;
  // the big wooden paddle: a long handle with a flat blade; it leans on the rim, and circles in the liquid while you stir
  const pivot = new THREE.Group(); body.add(pivot);
  const arm = new THREE.Group(); pivot.add(arm);
  add(new THREE.CylinderGeometry(0.028, 0.03, 1.0, 7), WOOD, 0, 0.33, 0, 0, 0, 0, arm);
  add(new THREE.SphereGeometry(0.036, 6, 5), WOOD_D, 0, 0.84, 0, 0, 0, 0, arm);
  add(new THREE.BoxGeometry(0.2, 0.34, 0.035), WOOD, 0, -0.34, 0, 0, 0, 0, arm);
  // the self-stirring paddle (shop): a wooden post beside the pot with a gear and a crank handle that turn while it stirs (hidden until bought)
  const crankSet = new THREE.Group(); crankSet.visible = false; body.add(crankSet);
  add(new THREE.CylinderGeometry(0.045, 0.055, 1.25, 7), WOOD_D, -0.85, 0.62, 0.05, 0, 0, 0, crankSet);
  add(new THREE.BoxGeometry(0.08, 0.08, 0.5), WOOD_D, -0.85, 1.2, 0.27, 0, 0, 0, crankSet); // a brace out to the pot's side
  const gear = new THREE.Group(); gear.position.set(-0.85, 1.0, 0.13); crankSet.add(gear);
  add(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 14), WOOD, 0, 0, 0, Math.PI / 2, 0, 0, gear);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; add(new THREE.BoxGeometry(0.075, 0.075, 0.055), WOOD, Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0, 0, 0, a, gear); }
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 6), IRON_L, 0.12, 0, 0.1, Math.PI / 2, 0, 0, gear); // the crank handle on the gear's face
  add(new THREE.SphereGeometry(0.04, 6, 5), WOOD_D, 0.12, 0, 0.2, 0, 0, 0, gear);
  add(new THREE.SphereGeometry(0.035, 6, 5), IRON_L, 0, 0, 0.03, 0, 0, 0, gear);
  // bubbles on the surface while stirring (a small fixed pool)
  const bubMat = new THREE.MeshBasicMaterial({ color: '#e9d7ad', transparent: true, opacity: 0.8 });
  const bubs = Array.from({ length: BUBBLES }, (_, i) => ({ m: add(new THREE.SphereGeometry(0.03, 6, 4), bubMat, 0, 0, 0), ph: i * 0.9 })); for (const b of bubs) b.m.visible = false;
  for (const part of [body, arm, gear, crankSet]) mergeStatic(part, SOLID);
  placeOnPlanet(g, CAULDRON_DIR, heightfield.groundHeight(CAULDRON_DIR), Math.PI + CAULDRON_SPOT[1]);
  scene.add(g);

  let clock = 0, level = 0, stirAng = 0, stirOn = 0, stirK = 0;
  const col = new THREE.Color();
  const surfaceR = (y) => Math.sqrt(Math.max(0.0004, BR * BR - (y - BY) * (y - BY))) * 0.97;
  const setLevel = (f) => { // f 0..1
    liquid.visible = f > 0.01; level = LEVEL_LO + (LEVEL_HI - LEVEL_LO) * Math.min(1, f);
    liquid.position.y = level; const r = surfaceR(level); liquid.scale.set(r, r, 1);
  };
  return {
    group: g,
    /** The size of the pot (its upgrade) and whether the crank stands beside it. */
    setScale(k, crank) { body.scale.setScalar(k); crankSet.visible = !!crank; },
    /** The state of the pot (game/cauldron.js, `cs` = cauldronStats): the liquid's level and colour. */
    setState(c, cs) {
      const r = cs.recipe, total = r.sand + r.drink + r.sea;
      if (c.fuel > 1e-6) { setLevel(0.62 + 0.33 * c.fuel / cs.batch); liqMat.color.copy(AMBER_C); liqMat.shininess = 90; liqMat.specular.set('#ffd9a0'); return; }
      liqMat.shininess = 5; liqMat.specular.set('#222222');
      const mix = c.sand + c.sea + c.drink * 0.5 > 1e-6 ? c.sea / (c.sand + c.sea + 1e-9) : 0; // 0 sandy .. 1 blue
      col.copy(SAND_C).lerp(SEA_C, mix);
      if (c.sand + c.sea < 1e-6) col.set('#b9d6de'); // only drinking water: clear
      liqMat.color.copy(col).lerp(OIL_C, Math.min(1, c.stir) * 0.9);
      const tot = c.sand + c.drink + c.sea; setLevel(tot > 1e-6 ? 0.62 + (tot / total) * 0.3 + c.stir * 0.05 : 0);
    },
    /** Every frame: `stirring` while click is held near it. */
    update(dt, stirring) {
      clock += dt;
      stirK += ((stirring ? 1 : 0) - stirK) * Math.min(1, dt * 6);
      stirAng += dt * 5.5 * stirK;
      gear.rotation.z = -stirAng; // the crank turns with the paddle
      // paddle: idle leans on the rim; stirring stands nearly upright in the middle and circles
      const r = 0.2 * stirK;
      pivot.position.set(Math.cos(stirAng) * r + 0.3 * (1 - stirK), level - 0.06, Math.sin(stirAng) * r);
      arm.rotation.set(Math.sin(stirAng) * 0.12 * stirK, 0, -(0.5 * (1 - stirK) + Math.cos(stirAng) * 0.12 * stirK));
      for (const f of flames) { const k = 0.8 + 0.3 * Math.sin(clock * 9 + f.ph) + 0.15 * Math.sin(clock * 23 + f.ph * 2); f.m.scale.set(1 + 0.1 * Math.sin(clock * 13 + f.ph), k, 1 + 0.1 * Math.cos(clock * 11 + f.ph)); f.m.position.y = f.base + f.h * k / 2; }
      glowMat.opacity = 0.3 + 0.08 * Math.sin(clock * 7);
      for (const b of bubs) {
        const t = (clock * 1.6 + b.ph) % 1, on = stirK > 0.5 && liquid.visible;
        b.m.visible = on;
        if (on) { const a = b.ph * 2.4 + clock * 0.7, rr = surfaceR(level) * (0.25 + 0.6 * ((b.ph * 0.37) % 1)); b.m.position.set(Math.cos(a) * rr, level + 0.01 + 0.025 * Math.sin(t * Math.PI), Math.sin(a) * rr); b.m.scale.setScalar(0.5 + 0.8 * Math.sin(t * Math.PI)); }
      }
    },
  };
}
