// The sky itself (graphics pass 2, designer 2026-12-24), drawn at the far plane round the eye (so it covers any far distance,
// the ending's fly-around too) and after the other solid things, so only the pixels of open sky cost anything:
// - a dome with a gradient from the horizon to the zenith,
// - the sun and a moon, round soft discs with a halo (measured on the screen: round at the edge of the view too),
// - soft low-poly clouds, one merged mesh drifting slowly round.
// The colours are worked out per vertex: a shader that did it per pixel was far too slow on weak graphics.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SKY_KEYS, newSkyPalette } from './skyColors.js';

const SUN_R = 0.034, MOON_R = 0.028; // angular radius (rad)
const HALO = 5; // the glow reaches this many radii
const CLOUDS = 46;
export const SKY_ORDER = 1000; // render order of the dome; the stars go just after it, then the sun and moon, then the clouds

// the sky's colour toward a direction `d` in the sky's own frame (y = up); h = its height over the sea's horizon
const SKY_GLSL = `
${SKY_KEYS.map((k) => `uniform vec3 ${k};`).join('\n')}
uniform vec3 uSunAz; uniform float uDip;
float sunSideAt(vec3 d) {
  float side = clamp(dot(d.xz, uSunAz.xz) / max(length(d.xz), 1e-4) * 0.5 + 0.5, 0.0, 1.0);
  return mix(0.35, side * side, clamp(length(d.xz) * 2.0, 0.0, 1.0)); // (no seam straight overhead)
}
vec3 skyAt(vec3 d, float side) {
  float h = d.y + uDip;
  vec3 col = mix(horAnti, horSun, side);
  col = mix(col, mix(midAnti, midSun, side), smoothstep(0.0, 0.13, h));
  col = mix(col, mix(highAnti, highSun, side), smoothstep(0.08, 0.34, h));
  return mix(col, zenith, smoothstep(0.26, 0.9, h));
}
vec3 toScreen(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
`;
// turns with the view, never moves; on the far plane
const FAR = 'gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * mat3(modelMatrix) * position, 1.0)).xyww;';
const COLOR_FRAG = 'varying vec3 vColor; void main() { gl_FragColor = vec4(vColor, 1.0); }';

// position: x = the share of the way round, y = the share of the way from the sea's horizon to straight up. Nothing is drawn below
// the horizon (the clear colour, the horizon's own, is there already), so the pixels under the sea cost nothing.
const DOME_VERT = `
uniform mat3 uToSky; varying vec3 vColor;
${SKY_GLSL}
void main() {
  float az = position.x * 6.28318531, el = mix(-asin(uDip) - 0.004, 1.57079633, position.y * position.y); // (rows crowd toward the horizon)
  vec3 d = vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az));
  vColor = toScreen(skyAt(d, sunSideAt(d)));
  gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * (d * uToSky), 1.0)).xyww; // (d * uToSky: back into the world)
}`;

const CLOUD_VERT = `
attribute float aLit; uniform mat3 uToSky; uniform float uCloudAlpha; varying vec3 vColor;
${SKY_GLSL}
void main() {
  vec3 d = uToSky * normalize(mat3(modelMatrix) * position);
  float side = sunSideAt(d);
  vec3 cloud = mix(cloudShade, mix(cloudAnti, cloudSun, side), aLit);
  vColor = toScreen(mix(skyAt(d, side), cloud, uCloudAlpha * smoothstep(0.02, 0.24, d.y + uDip))); // melting into the sky toward the horizon
  ${FAR}
}`;

// two quads (position: the corner, z: 0 sun, 1 moon), sized on the screen round where the body's direction lands
const BODY_VERT = `
attribute float aMoon; uniform vec3 uSunDir; uniform vec3 uMoonDir; uniform vec2 uStrength; uniform float uHalo;
varying vec2 vP; varying float vMoon; varying float vStrength;
void main() {
  vec3 dir = aMoon > 0.5 ? uMoonDir : uSunDir;
  vStrength = aMoon > 0.5 ? uStrength.y : uStrength.x;
  float reach = mix(1.3, ${HALO.toFixed(1)}, uHalo); // (no glow on Low: the quad only covers the disc)
  vMoon = aMoon; vP = position.xy * reach;
  vec4 c = projectionMatrix * vec4(mat3(viewMatrix) * dir, 1.0);
  float r = tan(aMoon > 0.5 ? ${MOON_R} : ${SUN_R}) * reach;
  if (c.w <= 0.1 || vStrength <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  gl_Position = vec4(c.xy / c.w + position.xy * r * vec2(projectionMatrix[0][0], projectionMatrix[1][1]), 1.0, 1.0);
}`;
const BODY_FRAG = `
uniform vec3 uSunColor; uniform vec3 uMoonColor; uniform float uHalo;
varying vec2 vP; varying float vMoon; varying float vStrength;
void main() {
  float r = length(vP), edge = 1.0 - smoothstep(0.86, 1.14, r), fade = 1.0 - smoothstep(2.0, ${HALO.toFixed(1)}, r);
  vec3 col = vMoon > 0.5 ? uMoonColor : uSunColor;
  float halo = (vMoon > 0.5 ? exp(-r * 0.8) * 0.3 : exp(-r * 0.8) * 0.65 + exp(-r * 0.35) * 0.14) * fade * uHalo;
  if (vMoon > 0.5) col *= 1.0 - edge * ( // a few faint seas
    0.16 * (1.0 - smoothstep(0.2, 0.34, length(vP - vec2(-0.3, 0.25))))
    + 0.12 * (1.0 - smoothstep(0.12, 0.24, length(vP - vec2(0.33, -0.18))))
    + 0.1 * (1.0 - smoothstep(0.08, 0.18, length(vP - vec2(-0.05, -0.45)))));
  gl_FragColor = vec4(col, max(edge, min(1.0, halo)) * vStrength);
  #include <colorspace_fragment>
}`;

/** The cloud layer as seen from the eye at the origin: heaps of puffs with flat bellies in a layer 1 unit up, so the far ones are small and low.
 *  The puffs are stored farthest first (they are drawn without depth, so nearer ones must come later). `aLit`: 1 on top, 0 underneath. */
export function makeCloudGeometry(share = 1) { // share < 1: that part of the clouds, spread round the sky (the Detail setting)
  let s = 424242; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); // the same sky every time
  const ball = new THREE.IcosahedronGeometry(1, 1); ball.deleteAttribute('uv'); ball.deleteAttribute('normal');
  const puff = mergeVertices(ball);
  const puffs = [];
  for (let i = 0; i < CLOUDS; i++) {
    const az = i * 2.39996 + rnd() * 0.6, el = 0.11 + 1.15 * ((i + 0.5 * rnd()) / CLOUDS) ** 1.3; // spread round the sky, more of them low down
    const dist = 1 / Math.sin(el), cx = Math.cos(el) * Math.cos(az) * dist, cz = Math.cos(el) * Math.sin(az) * dist;
    const big = 0.085 + 0.075 * rnd(), n = 4 + Math.floor(rnd() * 4), turn = az + Math.PI / 2 + (rnd() - 0.5) * 0.7; // long side mostly across the view
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1) - 0.5, along = t * big * 4.2, across = (rnd() - 0.5) * big * 1.2;
      const r = big * (1.15 - Math.abs(t)) * (0.8 + 0.45 * rnd());
      if (Math.floor((i + 1) * share + 1e-9) > Math.floor(i * share + 1e-9)) puffs.push({ x: cx + Math.cos(turn) * along - Math.sin(turn) * across, z: cz + Math.sin(turn) * along + Math.cos(turn) * across, r });
    }
  }
  puffs.sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z));
  const parts = puffs.map(({ x, z, r }) => {
    const g = puff.clone(), p = g.attributes.position, lit = new Float32Array(p.count);
    for (let v = 0; v < p.count; v++) {
      const y = p.getY(v);
      lit[v] = Math.max(0, Math.min(1, (y + 0.55) / 0.8));
      p.setXYZ(v, x + p.getX(v) * r * 1.25, 1 + (y > 0 ? y * 0.75 : y * 0.28) * r, z + p.getZ(v) * r * 1.25); // round on top, flat underneath
    }
    g.setAttribute('aLit', new THREE.BufferAttribute(lit, 1));
    return g;
  });
  return mergeGeometries(parts);
}

/** The dome, the clouds and the sun and moon (add `group` to the scene). Set `uniforms`, `pal`, `strength` and `drift` every frame. */
export function createSkyDome() {
  const pal = newSkyPalette();
  const uniforms = {
    ...Object.fromEntries(SKY_KEYS.map((k) => [k, { value: pal[k] }])),
    uToSky: { value: new THREE.Matrix3() }, uSunAz: { value: new THREE.Vector3(1, 0, 0) }, uDip: { value: 0 }, uCloudAlpha: { value: 1 },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonDir: { value: new THREE.Vector3(0, -1, 0) }, uStrength: { value: new THREE.Vector2() }, uHalo: { value: 1 },
    uSunColor: { value: new THREE.Color() }, uMoonColor: { value: new THREE.Color() },
  };
  const group = new THREE.Group();
  const add = (geo, vertexShader, fragmentShader, order, extra = {}) => {
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthWrite: false, fog: false, ...extra }));
    mesh.frustumCulled = false; mesh.renderOrder = order; group.add(mesh); return mesh;
  };
  const gradient = add(new THREE.PlaneGeometry(1, 1, 48, 28).translate(0.5, 0.5, 0), DOME_VERT, COLOR_FRAG, SKY_ORDER, { side: THREE.DoubleSide });

  const quads = new THREE.BufferGeometry(), corner = [], moon = [];
  for (const m of [0, 1]) for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { corner.push(x, y, 0); moon.push(m); }
  quads.setAttribute('position', new THREE.Float32BufferAttribute(corner, 3)); quads.setAttribute('aMoon', new THREE.Float32BufferAttribute(moon, 1));
  add(quads, BODY_VERT, BODY_FRAG, SKY_ORDER + 2, { blending: THREE.CustomBlending }); // (blended, yet drawn with the solid things, so the clouds cover them)

  const all = makeCloudGeometry();
  const clouds = add(all, CLOUD_VERT, COLOR_FRAG, SKY_ORDER + 3);
  let shown = CLOUDS;
  /** The share of the clouds drawn, 0..1. */
  const setClouds = (share) => {
    const n = Math.round(share * CLOUDS);
    clouds.visible = n > 0;
    if (n === 0 || n === shown) return;
    if (clouds.geometry !== all) clouds.geometry.dispose();
    clouds.geometry = n >= CLOUDS ? all : makeCloudGeometry(n / CLOUDS);
    shown = n;
  };
  return { group, gradient, clouds, setClouds, pal, uniforms };
}
