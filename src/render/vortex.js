// The lair's whirlpool (step 7 task 2): one mesh in the atoll's pit, a polar grid whose vertex shader sinks a funnel into the middle and
// lays spiral ridges and a slow wobble over it, and whose fragment shader paints the water (sea blue at the rim, dark in the funnel), foam
// streaks spiralling inward, a churning foam ring at the edge and, after you feed it, sand streaks and glints swirling down. It spins faster
// and sinks deeper as it fills (`anger` 0..1). At night the foam keeps a faint glow. The ocean sphere is drawn after it, so it gets a stencil
// test: where the whirlpool is drawn the ocean is not (the funnel dips below the sea and would otherwise be hidden under it).
// One draw call; hidden unless the camera is near the atoll and the lair is still at its 'vortex' stage.
import * as THREE from 'three';
import { PLANET_RADIUS as R, LAIR } from '../config.js';
import { LAIR_DIR } from '../world/landmarks.js';

/** The disc's outer radius (m): just past where the pit's slope comes out of the sea (~17.4 m), so its edge tucks under the beach. */
export const VORTEX_RMAX = 17.8;
/** The funnel's top radius (m). */
export const FUNNEL_R = 7.5;
/** Shown while the camera is within this many metres of the atoll's centre. */
export const VORTEX_SHOW = 700;
const STENCIL_REF = 7;

/** Funnel depth (m) and spin (spiral turns per second) for an anger of 0..1. Pure. */
export function vortexLook(anger) {
  const a = Math.max(0, Math.min(1, anger || 0));
  return { depth: 2.5 + 8.5 * a, spin: 0.05 + 0.25 * a, wobble: 0.25 + 0.75 * a };
}

function gridGeometry(nr = 44, ns = 112) {
  const pos = [], idx = [];
  pos.push(0, 0, 0);
  for (let i = 1; i <= nr; i++) {
    const r = VORTEX_RMAX * Math.pow(i / nr, 1.35); // denser rings in the funnel
    for (let j = 0; j < ns; j++) { const a = (j / ns) * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
  }
  for (let j = 0; j < ns; j++) idx.push(0, 1 + ((j + 1) % ns), 1 + j);
  for (let i = 1; i < nr; i++) {
    const a0 = 1 + (i - 1) * ns, b0 = 1 + i * ns;
    for (let j = 0; j < ns; j++) {
      const j1 = (j + 1) % ns, a = a0 + j, b = a0 + j1, c = b0 + j, d = b0 + j1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -5, 0), VORTEX_RMAX + 6);
  return g;
}

const VERT = /* glsl */ `
uniform float uTime, uPhase, uDepth, uAnger, uWob;
varying vec2 vP; varying float vR; varying float vF;
#include <fog_pars_vertex>
void main() {
  float r = length(position.xz);
  float a = atan(position.z, position.x);
  float f = clamp(1.0 - r / ${FUNNEL_R.toFixed(2)}, 0.0, 1.0);
  float y = 0.12 - uDepth * pow(f, 1.7);
  float edge = 1.0 - smoothstep(15.0, 17.2, r);
  // spiral ridges turning with the water, and a slow wobble ("rumble") that grows with the anger
  y += (0.04 + 0.14 * uAnger) * sin(a * 5.0 + log(r + 0.6) * 9.0 + uPhase * 6.2831853) * smoothstep(1.0, ${FUNNEL_R.toFixed(2)}, r) * edge;
  y += uWob * 0.07 * sin(uTime * 5.3 + r * 0.7) * edge;
  y -= r * r / ${(2 * R).toFixed(1)}; // follow the round planet down toward the rim
  vR = r; vP = position.xz; vF = f;
  vec4 mvPosition = modelViewMatrix * vec4(position.x, y, position.z, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAG = /* glsl */ `
uniform float uTime, uPhase, uAnger, uSand, uFill, uNight;
uniform vec3 uDeep, uMid, uRim, uFoam, uSandCol, uGlow;
varying vec2 vP; varying float vR; varying float vF;
#include <fog_pars_fragment>
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float line(float s, float w) { float t = fract(s); return smoothstep(0.0, w * 0.3, t) * (1.0 - smoothstep(w * 0.3, w, t)); }
void main() {
  float r = vR, a = atan(vP.y, vP.x), lr = log(r + 0.6);
  // the water: sea blue at the rim, deeper teal in the bowl, near black down the funnel
  vec3 col = mix(uRim, uMid, smoothstep(17.0, 8.0, r));
  col = mix(col, uDeep, smoothstep(0.0, 0.85, vF));
  // foam streaks: two families of logarithmic spirals turning rigidly (so they seem to flow inward)
  float s1 = (a * 5.0 + lr * 9.0) / 6.2831853 + uPhase;
  float s2 = (a * 3.0 + lr * 6.5) / 6.2831853 + uPhase * 0.8 + 0.37;
  float br = 0.75 + 0.25 * sin(a * 7.0 - lr * 5.0 + uTime * 0.9);
  float foam = (line(s1, 0.26) * 0.55 + line(s2, 0.18) * 0.3) * br * (0.22 + 0.78 * uAnger) * smoothstep(0.8, 5.0, r) * (1.0 - smoothstep(16.0, 17.4, r));
  // the churning foam ring where the whirlpool meets the pit wall
  float ring = smoothstep(14.6, 16.0, r) * (1.0 - smoothstep(16.9, 17.7, r));
  float churn = 0.5 + 0.3 * sin(a * 23.0 + uPhase * 40.0) + 0.2 * sin(a * 41.0 - uTime * 2.3 + r * 2.0);
  foam += ring * churn * (0.6 + 0.4 * uAnger);
  foam = clamp(foam, 0.0, 1.0);
  col = mix(col, uFoam, foam * (1.0 - 0.55 * smoothstep(0.3, 0.9, vF)));
  // sand you poured in: golden streaks and glints spiralling down the funnel
  float s3 = (a * 4.0 + lr * 11.0) / 6.2831853 + uPhase * 1.4;
  float sandK = clamp(0.18 * uFill + uSand, 0.0, 1.0);
  float sandAmt = line(s3, 0.12) * sandK * smoothstep(0.4, 2.5, r) * (1.0 - smoothstep(9.0, 15.0, r));
  vec2 cell = floor(vec2(s3 * 26.0, lr * 44.0));
  float h = hash(cell);
  float glint = step(0.955, h) * (0.5 + 0.5 * sin(uTime * 11.0 + h * 40.0)) * sandK * smoothstep(0.5, 2.5, r) * (1.0 - smoothstep(7.0, 11.0, r));
  col = mix(col, uSandCol, clamp(sandAmt * 0.9, 0.0, 1.0));
  col += uSandCol * glint * 0.9;
  // night: darker water, the foam and the funnel's throat keep a faint glow
  col *= 1.0 - 0.62 * uNight;
  col += uGlow * uNight * (foam * 0.42 + glint * 0.3 + smoothstep(0.4, 1.0, vF) * 0.12);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** `water`: the ocean sphere's material (it gets the stencil test so it is not drawn over the whirlpool). */
export function createVortexView(scene, water = null) {
  const lin = (hex) => new THREE.Color(hex);
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 }, uPhase: { value: 0 }, uDepth: { value: vortexLook(0).depth }, uAnger: { value: 0 }, uWob: { value: 0.25 },
    uSand: { value: 0 }, uFill: { value: 0 }, uNight: { value: 0 },
    uDeep: { value: lin('#05222f') }, uMid: { value: lin('#1a7690') }, uRim: { value: lin('#3aa8c6') }, uFoam: { value: lin('#eef9ff') },
    uSandCol: { value: lin('#ead38f') }, uGlow: { value: lin('#46d6ee') },
  }]);
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, fog: true,
    stencilWrite: true, stencilRef: STENCIL_REF, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  const mesh = new THREE.Mesh(gridGeometry(), mat);
  const group = new THREE.Group();
  group.position.copy(LAIR_DIR).multiplyScalar(R);
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), LAIR_DIR);
  group.add(mesh); group.visible = false;
  scene.add(group);
  if (water) { water.stencilWrite = false; water.stencilRef = STENCIL_REF; water.stencilFunc = THREE.NotEqualStencilFunc; water.stencilZPass = THREE.KeepStencilOp; water.stencilFail = THREE.KeepStencilOp; }
  const U = uniforms, _c = new THREE.Vector3();
  let anger = 0, sand = 0, rumble = 0;
  return {
    mesh, group,
    /** Sand just went in (`amount`): the golden streaks and glints flare up for a few seconds. */
    feed(amount) { sand = Math.min(1, sand + Math.max(0, amount) / 120); },
    /** A burst of extra wobble (seconds), e.g. when the boss wakes. */
    rumble(s) { rumble = Math.max(rumble, s); },
    /** nf = 0 day .. 1 night. */
    setNight(nf) { U.uNight.value = Math.max(0, Math.min(1, nf || 0)); },
    /** Each frame: `camPos` the eye, `lair` the lair state ({ fill, stage }). Hidden unless it is the vortex and the camera is near the atoll. */
    update(dt, camPos, lair) {
      const l = Math.hypot(camPos.x, camPos.y, camPos.z) || 1;
      _c.set(camPos.x / l, camPos.y / l, camPos.z / l);
      const near = Math.acos(Math.max(-1, Math.min(1, _c.dot(LAIR_DIR)))) * R <= VORTEX_SHOW;
      group.visible = near && lair.stage === 'vortex';
      if (water) water.stencilWrite = group.visible; // the ocean only tests the stencil while the whirlpool shows (a full-screen stencil test costs frames at home)
      if (!group.visible) return;
      const target = Math.max(0, Math.min(1, lair.fill / LAIR.wakeFill));
      anger += (target - anger) * Math.min(1, dt * 1.5);
      const look = vortexLook(anger);
      sand *= Math.exp(-dt * 0.6); rumble = Math.max(0, rumble - dt);
      U.uTime.value += dt; U.uPhase.value = (U.uPhase.value + dt * look.spin) % 1000;
      U.uDepth.value = look.depth; U.uAnger.value = anger; U.uWob.value = look.wobble + (rumble > 0 ? 2.5 : 0);
      U.uSand.value = sand; U.uFill.value = target;
    },
  };
}
