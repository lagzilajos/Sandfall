// How the sea looks (graphics pass 1, designer 2026-12-24): a patch for the ocean's Phong material (and the water sheet inside a wall)
// adding moving ripples (normals only, the mesh stays put), a colour by the depth of the seabed under it, foam on the shore line,
// a glittering sun / moon path and a little sky reflection toward the horizon. The day / night tint is still the material's colour.
import * as THREE from 'three';
import { PLANET_RADIUS as R, GRID_N, RING_ANGLES } from '../config.js';
import { TILE, ATLAS_W, ATLAS_H, H_MIN, H_MAX, fillRect, dirtyRects } from './waterDepth.js';

const SIZE = 256; // the ripple texture: RG = slope of a tileable height field, B = foam lace, A = glitter

/** A tileable texture made of whole-numbered sine waves (the same every time). */
function makeRippleTexture() {
  let s = 987654; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const waves = (n, lo, hi) => Array.from({ length: n }, () => {
    const a = rnd() * Math.PI * 2, k = lo + rnd() * (hi - lo);
    return { x: Math.round(Math.cos(a) * k), y: Math.round(Math.sin(a) * k), p: rnd() * Math.PI * 2 };
  }).filter((w) => w.x || w.y);
  const slope = waves(28, 2, 9), lace = waves(14, 5, 12), glit = waves(24, 38, 72);
  const data = new Uint8Array(SIZE * SIZE * 4), TAU = Math.PI * 2;
  const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 127.5 + 127.5)));
  const sum = (list, u, v) => list.reduce((t, w) => t + Math.sin(TAU * (w.x * u + w.y * v) + w.p), 0) / Math.sqrt(list.length / 2);
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
    const u = i / SIZE, v = j / SIZE;
    let gx = 0, gy = 0;
    for (const w of slope) { const c = Math.cos(TAU * (w.x * u + w.y * v) + w.p) / Math.hypot(w.x, w.y); gx += c * w.x; gy += c * w.y; }
    const k = 1 / Math.sqrt(slope.length / 2);
    data.set([byte(gx * k * 0.6), byte(gy * k * 0.6), byte(sum(lace, u, v) * 0.55), byte(sum(glit, u, v) * 0.55)], (j * SIZE + i) * 4);
  }
  const t = new THREE.DataTexture(data, SIZE, SIZE);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; // mipmaps calm the far sea (no shimmer)
  t.needsUpdate = true;
  return t;
}

function makeDepthTexture(data, w, h) {
  const t = new THREE.DataTexture(data, w, h, THREE.RedFormat, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

/** A colour as a multiplier of the day sea colour, so the night tint (the material's colour) still applies to it. */
const DAY = new THREE.Color('#38bde6');
const tint = (hex) => { const c = new THREE.Color(hex); return new THREE.Vector3(c.r / DAY.r, c.g / DAY.g, c.b / DAY.b); };

const PARS = `
varying vec3 vSeaPos;
uniform sampler2D uSeaDepth; uniform sampler2D uRipple;
uniform vec4 uScrollA; uniform float uFoamPhase; uniform float uDetailFar; uniform vec3 uSeaEye; // the player's eye (the admin's culling view renders from elsewhere)
uniform vec3 uShallow; uniform vec3 uDeep;
uniform float uRingEdge; // m from the pole: the open sea's outer edge (huge when every ring is open)
// height of the terrain under the unit direction d (the cube-sphere grid of world/cubeSphere.js)
float seabedAt(vec3 d) {
  vec3 a = abs(d); vec2 q; float f;
  if (a.x >= a.y && a.x >= a.z) { f = d.x >= 0.0 ? 0.0 : 1.0; q = vec2(d.x >= 0.0 ? -d.z : d.z, d.y) / a.x; }
  else if (a.y >= a.z) { f = d.y >= 0.0 ? 2.0 : 3.0; q = vec2(d.x, d.y >= 0.0 ? -d.z : d.z) / a.y; }
  else { f = d.z >= 0.0 ? 4.0 : 5.0; q = vec2(d.z >= 0.0 ? d.x : -d.x, d.y) / a.z; }
  vec2 s2 = q * q; // atan(q) * 4 / pi by the usual polynomial (cheaper than atan, far closer than a grid cell)
  vec2 uv = q * (0.999866 + s2 * (-0.3302995 + s2 * (0.180141 + s2 * (-0.085133 + s2 * 0.0208351)))) * ${(4 / Math.PI).toFixed(8)};
  vec2 tile = vec2(mod(f, 3.0), floor(f / 3.0)) * ${TILE.toFixed(1)};
  vec2 px = tile + 0.5 + (uv * 0.5 + 0.5) * ${GRID_N.toFixed(1)};
  return mix(${H_MIN.toFixed(1)}, ${H_MAX.toFixed(1)}, texture2D(uSeaDepth, px / vec2(${ATLAS_W.toFixed(1)}, ${ATLAS_H.toFixed(1)})).r);
}
// two ripple layers drifting across one plane: xy = slope, z = foam lace, w = glitter
vec4 ripples(vec2 p) {
  vec4 a = texture2D(uRipple, p / 23.0 + uScrollA.xy), b = texture2D(uRipple, p.yx / 7.3 + uScrollA.zw);
  return vec4((a.xy - 0.5) + (b.yx - 0.5) * 0.9, b.z * 0.65 + a.z * 0.35, a.w * b.w); // (two samples a plane: the sea fills the screen)
}
`;

// runs after the normal is made: replaces it with the rippled one and sets the colour, the alpha and the glitter
const BODY = `
  vec3 seaUp = normalize(vSeaPos);
  vec3 tw = seaUp * seaUp; tw *= tw; tw *= tw; tw /= tw.x + tw.y + tw.z; // the ripples are projected along the three axes and blended
  vec3 seaSlope = vec3(0.0); float lace = 0.0, glit = 0.0;
  float eyeDist = distance(vSeaPos, uSeaEye);
  // the Detail distance: ripples, glitter and foam end here (plain depth colour beyond, and the ripples are not even sampled)
  float seaNear = 1.0 - smoothstep(uDetailFar * 0.7, uDetailFar + 0.001, eyeDist);
  #ifdef SEA_LOW
    lace = 0.5; // Low graphics: a flat sea (no ripple or glitter samples), keeping the depth colour and the foam's edge
  #else
  if (seaNear > 0.0) {
  if (tw.x > 0.02) { vec4 r = ripples(vSeaPos.yz); seaSlope += tw.x * vec3(0.0, r.x, r.y); lace += tw.x * r.z; glit += tw.x * r.w; }
  if (tw.y > 0.02) { vec4 r = ripples(vSeaPos.zx); seaSlope += tw.y * vec3(r.y, 0.0, r.x); lace += tw.y * r.z; glit += tw.y * r.w; }
  if (tw.z > 0.02) { vec4 r = ripples(vSeaPos.xy); seaSlope += tw.z * vec3(r.x, r.y, 0.0); lace += tw.z * r.z; glit += tw.z * r.w; }
  seaSlope = (seaSlope - seaUp * dot(seaSlope, seaUp)) * seaNear;
  }
  lace = mix(0.5, lace, seaNear);
  #endif
  normal = normalize(mat3(viewMatrix) * (seaUp - seaSlope * 0.3));

  float depth = length(vSeaPos) - ${R.toFixed(1)} - seabedAt(seaUp); // the water over the seabed here (the drawn sea sags a little below the nominal level)
  float mid = smoothstep(0.3, 1.8, depth), far = smoothstep(1.8, 8.0, depth);
  diffuseColor.rgb *= mix(mix(uShallow, vec3(1.0), mid), uDeep, far);
  diffuseColor.a *= mix(1.1, 1.3, far);

  // the open rings' outer edge (designer change 2026-12-26): greener water inside, darker blue beyond, a soft pale band about 2 m wide on the line
  float pastEdge = atan(length(seaUp.xz), seaUp.y) * ${R.toFixed(1)} - uRingEdge;
  if (uRingEdge < 1.0e5) {
    float soft = max(fwidth(pastEdge), 0.6);
    diffuseColor.rgb *= mix(vec3(0.92, 1.12, 0.96), vec3(0.5, 0.6, 0.82), smoothstep(-soft, soft, pastEdge));
    float wave = sin(uFoamPhase + dot(vSeaPos, vec3(0.23, 0.17, 0.29)));
    float band = 1.0 - smoothstep(0.3, 1.3 + soft, abs(pastEdge + 0.45 * wave));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.25, 1.3, 1.12), band * (0.55 + 0.15 * wave));
    diffuseColor.a = mix(diffuseColor.a, 0.92, max(band, smoothstep(0.0, 6.0, pastEdge) * 0.6));
  }

  // foam: a white lip at the water's edge and a broken second line that breathes in and out
  float breathe = sin(uFoamPhase + dot(vSeaPos, vec3(0.35, 0.2, 0.3)));
  float lip = 1.0 - smoothstep(0.02, 0.09 + 0.025 * breathe + 0.07 * (lace - 0.5), depth);
  float surf = (1.0 - smoothstep(0.012, 0.045, abs(depth - 0.125 - 0.035 * breathe))) * smoothstep(0.44, 0.66, lace); // (nothing from 0.2 m down: the natural shallows stay clear)
  float foam = clamp(lip + surf * 0.75, 0.0, 1.0) * (1.0 - smoothstep(90.0, 230.0, eyeDist));
  #ifndef SEA_LOW
    foam *= seaNear;
  #endif
  #ifdef SEA_INSIDE
    foam *= 0.25; // the still water inside a wall is often only centimetres deep: just a hint, or it looks like snow
  #endif
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.45), foam * 0.9);
  diffuseColor.a = mix(diffuseColor.a, 0.92, foam);

  // glitter: the highlight is broken into twinkling flecks
  #ifdef SEA_LOW
    specularStrength *= 0.5 * (1.0 - foam);
  #else
    specularStrength *= mix(0.3, 0.2 + 3.2 * smoothstep(0.27, 0.5, glit), seaNear) * (1.0 - foam);
  #endif
`;

// runs before the output: the sky (the fog's colour) shows in the water at a low angle
const SKY_BODY = `
  float fres = 1.0 - clamp(dot(normalize(mat3(viewMatrix) * seaUp - (mat3(viewMatrix) * seaSlope) * 0.12), normalize(vViewPosition)), 0.0, 1.0);
  fres *= fres * fres * fres;
  #ifdef USE_FOG
    outgoingLight = mix(outgoingLight, fogColor, fres * 0.55);
  #endif
  diffuseColor.a = mix(diffuseColor.a, 0.95, fres * 0.6);
`;

/** `hf`: the heightfield. `apply(material)` patches a water material; call `update(renderer, seconds)` every frame. */
export function createWaterLook(hf) {
  const data = new Uint8Array(ATLAS_W * ATLAS_H);
  for (let f = 0; f < 6; f++) fillRect(hf, data, f, 0, 0, GRID_N, GRID_N);
  const depthTex = makeDepthTexture(data, ATLAS_W, ATLAS_H);
  const dirty = new Map();
  hf.onChange((list) => dirtyRects(hf, list, dirty));
  const uniforms = {
    uSeaDepth: { value: depthTex }, uRipple: { value: makeRippleTexture() },
    uScrollA: { value: new THREE.Vector4() }, uFoamPhase: { value: 0 }, uDetailFar: { value: 50 }, uSeaEye: { value: new THREE.Vector3() },
    uShallow: { value: tint('#2ce6ff') }, uDeep: { value: tint('#1867b4') }, uRingEdge: { value: RING_ANGLES[0] * R },
  };
  const patch = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSeaPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeaPos = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>${PARS}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${BODY}`)
      .replace('#include <opaque_fragment>', `${SKY_BODY}\n#include <opaque_fragment>`);
  };
  const origin = new THREE.Vector2(), frac = (x) => x - Math.floor(x);

  /** Send the changed corners to the graphics card (only their rectangle). */
  function flush(renderer) {
    for (const [face, [i0, j0, i1, j1]] of dirty) {
      fillRect(hf, data, face, i0, j0, i1, j1);
      const w = i1 - i0 + 1, h = j1 - j0 + 1, x = (face % 3) * TILE + i0, y = Math.floor(face / 3) * TILE + j0;
      const part = new Uint8Array(w * h);
      for (let k = 0; k < h; k++) part.set(data.subarray((y + k) * ATLAS_W + x, (y + k) * ATLAS_W + x + w), k * w);
      renderer.copyTextureToTexture(origin.set(x, y), makeDepthTexture(part, w, h), depthTex);
    }
    dirty.clear();
  }

  return {
    apply(material) {
      material.shininess = 260;
      material.onBeforeCompile = patch;
      material.customProgramCacheKey = () => 'sea';
    },
    /** The graphics setting: ripples and glitter on or off for these water materials (they recompile once, then are cached). */
    setDetail(on, materials) {
      for (const m of materials) {
        const { SEA_LOW, ...rest } = m.defines || {};
        m.defines = on ? rest : { ...rest, SEA_LOW: '' };
        m.shininess = on ? 260 : 80; // (a flat sea with a tight highlight would show one hard dot)
        m.needsUpdate = true;
      }
    },
    /** How far from the eye the ripples, glitter and foam reach (metres). */
    setFar(m) { uniforms.uDetailFar.value = m; },
    setEye(p) { uniforms.uSeaEye.value.copy(p); },
    /** `open` = planet.open: where the edge band is drawn. */
    setRings(open) { uniforms.uRingEdge.value = open > RING_ANGLES.length ? 1e9 : RING_ANGLES[open - 1] * R; },
    update(renderer, t) {
      if (dirty.size) flush(renderer);
      uniforms.uScrollA.value.set(frac(t * 0.021), frac(t * 0.013), frac(-t * 0.047), frac(t * 0.031));
      uniforms.uFoamPhase.value = (t * 1.4) % (Math.PI * 2);
    },
  };
}
