// Sky, light, fog, the ocean sphere, and the day / night look (spec §7.9): the sun and a moon cross the sky, stars come out, and the sky, fog, lights and
// the water blend to dark navy (nightFactor 0..1 from game/daynight.js) with warm orange / pink / purple bands at dusk and dawn.
// The sky itself (gradient, sun, moon, clouds) is render/skyDome.js; its colours are render/skyColors.js.
import * as THREE from 'three';
import { PLANET_RADIUS } from '../config.js';
import { LAIR_DIR } from '../world/landmarks.js';
import { OCEAN_W, OCEAN_H } from './ocean.js';
import { skyPalette, sunSide, horizonColor, horizonDip } from './skyColors.js';
import { createSkyDome, SKY_ORDER } from './skyDome.js';
import { nightFactor, sunAngle } from '../game/daynight.js';

const HEMI_SKY = new THREE.Color('#ffffff'), HEMI_SKY_NIGHT = new THREE.Color('#a4b9ff'), HEMI_GROUND = new THREE.Color('#5b8fa8'), HEMI_GROUND_NIGHT = new THREE.Color('#2a4070');
const SUN_COLOR = new THREE.Color('#fff4d6'), SUN_LOW = new THREE.Color('#ffa968'), MOON_COLOR = new THREE.Color('#9db6ff');
const WATER = new THREE.Color('#38bde6'), WATER_NIGHT = new THREE.Color('#1b5a8a'), SPEC = new THREE.Color('#bfefff'), SPEC_NIGHT = new THREE.Color('#5d73a6');
const FOG_DAY = [160, 620], FOG_NIGHT = [30, 380];
const CLOUD_DRIFT = 0.0035; // rad a second round the sky
const STARS = 3000, STAR_DIST = 700;
const clamp01 = (x) => Math.max(0, Math.min(1, x));

function makeStars() {
  const pos = new Float32Array(STARS * 3), col = new Float32Array(STARS * 3);
  let s = 12345; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); // a fixed sky every time
  for (let i = 0; i < STARS; i++) {
    // a point on the upper hemisphere (local up = +y; stars right at the horizon are skipped: the sea hides them anyway)
    const y = 0.03 + rnd() * 0.97, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(a) * r * STAR_DIST, y * STAR_DIST, Math.sin(a) * r * STAR_DIST], i * 3);
    const k = 0.45 + 0.55 * rnd() * rnd(), t = rnd(), tint = t < 0.15 ? [1, 0.88, 0.66] : t < 0.55 ? [0.75, 0.84, 1] : [1, 1, 1]; // bright and dim ones, a few warm, many cool
    col.set([tint[0] * k, tint[1] * k, tint[2] * k], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

export function createScenery(scene) {
  const dome = createSkyDome();
  scene.add(dome.group);
  scene.background = new THREE.Color(); // (the dome covers it; kept in step with the horizon)
  scene.fog = new THREE.Fog('#ffffff', FOG_DAY[0], FOG_DAY[1]);
  const hemi = new THREE.HemisphereLight('#ffffff', '#5b8fa8', 0.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff4d6', 1.6); // also the moonlight at night (one light for both: its direction, colour and strength follow whichever is up)
  sun.position.set(300, 900, 400);
  scene.add(sun);
  const water = new THREE.Mesh(
    new THREE.SphereGeometry(PLANET_RADIUS, OCEAN_W, OCEAN_H),
    new THREE.MeshPhongMaterial({ color: '#38bde6', transparent: true, opacity: 0.62, shininess: 80, specular: '#bfefff' }),
  );
  water.renderOrder = 1;
  scene.add(water);
  const waterMats = [water.material]; // more water sheets (the wall's inside) can be added: they take the same tint

  const starMat = new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, blending: THREE.AdditiveBlending, opacity: 0, fog: false, depthWrite: false });
  const starFrame = new THREE.Group(); starFrame.visible = false; // its +y is the local up; the stars turn slowly with the clock
  const stars = new THREE.Points(makeStars(), starMat); stars.frustumCulled = false; stars.renderOrder = SKY_ORDER + 1; starFrame.add(stars); scene.add(starFrame);

  const _up = new THREE.Vector3(), _dir = new THREE.Vector3(), _q = new THREE.Quaternion(), _Y = new THREE.Vector3(0, 1, 0);
  const _c = new THREE.Color(), _m4 = new THREE.Matrix4(), _inv = new THREE.Quaternion(), _drift = new THREE.Quaternion(), _fwd = new THREE.Vector3();
  const _qLair = new THREE.Quaternion().setFromUnitVectors(_Y, LAIR_DIR), _q2 = new THREE.Quaternion();
  /** The sky's turn for an eye straight above `up`: the shortest arc from the pole's up, except on the far half of the planet (the lair atoll, step 7), where that arc
   *  swings round fast near the antipode: there the pole's sky is first carried to the atoll's centre, then by the shortest arc from there (smooth all over the atoll). */
  const skyTurn = (up, out) => (up.y >= 0 ? out.setFromUnitVectors(_Y, up) : out.multiplyQuaternions(_q2.setFromUnitVectors(LAIR_DIR, up), _qLair));

  return {
    sun, water, waterMats, sky: dome,
    /** Set the whole sky look from the clock (every frame, after the camera moved): `camPos` is the eye, `camQuat` its turn, `seconds` a running time for the clouds. */
    update(clock, camPos, camQuat, seconds = 0) {
      const nf = nightFactor(clock), a = sunAngle(clock), sinA = Math.sin(a);
      // the sky turns with you over the planet's curve but never spins: the world-space sun path (east = +x, north = +z at the home pole) is carried
      // to where you stand by the shortest rotation from the pole's up to yours (smooth everywhere but the far pole). The old east = Y x up flipped
      // round as you walked across the pole, where the island is (designer bug report 2026-12-17: the sun moved when you moved).
      _up.copy(camPos).normalize();
      skyTurn(_up, _q);
      _dir.set(Math.cos(a), sinA, 0.6).normalize().applyQuaternion(_q); // toward the sun (below the horizon at night)
      // the sky's colours, its own frame and the clouds
      const u = dome.uniforms;
      skyPalette(nf, dome.pal);
      u.uToSky.value.setFromMatrix4(_m4.makeRotationFromQuaternion(_inv.copy(_q).invert()));
      u.uSunAz.value.set(Math.cos(a), 0, 0.6).normalize(); // the sun's compass direction in that frame
      u.uDip.value = horizonDip(camPos.length());
      dome.clouds.quaternion.copy(_q).multiply(_drift.setFromAxisAngle(_Y, (seconds * CLOUD_DRIFT) % (Math.PI * 2)));
      u.uCloudAlpha.value = 0.96 - 0.36 * nf;
      // fog and background: the horizon's colour where you are looking, so the sea's far edge melts into the sky
      _fwd.set(0, 0, -1).applyQuaternion(camQuat).applyQuaternion(_inv);
      const flat = Math.hypot(_fwd.x, _fwd.z), side = flat > 1e-4 ? sunSide((_fwd.x * u.uSunAz.value.x + _fwd.z * u.uSunAz.value.z) / flat) : 0.35;
      horizonColor(dome.pal, 0.35 + (side - 0.35) * clamp01(flat * 2), scene.fog.color); scene.background.copy(scene.fog.color);
      scene.fog.near = FOG_DAY[0] + (FOG_NIGHT[0] - FOG_DAY[0]) * nf; scene.fog.far = FOG_DAY[1] + (FOG_NIGHT[1] - FOG_DAY[1]) * nf;
      // ambient: down to about a third, blue
      hemi.intensity = 0.9 * (1 - 0.58 * nf);
      hemi.color.copy(HEMI_SKY).lerp(HEMI_SKY_NIGHT, nf); hemi.groundColor.copy(HEMI_GROUND).lerp(HEMI_GROUND_NIGHT, nf);
      // the one directional light: the sun while it is up, the moon (opposite) while the sun is down, both fading to nothing at the horizon
      if (sinA >= 0) {
        sun.position.copy(_dir).multiplyScalar(900); sun.intensity = 1.6 * clamp01(sinA / 0.3);
        sun.color.copy(SUN_COLOR).lerp(SUN_LOW, 1 - clamp01(sinA / 0.5));
      } else {
        sun.position.copy(_dir).multiplyScalar(-900); sun.intensity = 1.1 * clamp01(-sinA / 0.3) * nf; sun.color.copy(MOON_COLOR);
      }
      // the sun and moon in the sky (opposite each other)
      u.uSunDir.value.copy(_dir); u.uMoonDir.value.copy(_dir).negate();
      u.uStrength.value.set(clamp01((sinA + 0.07) / 0.05), clamp01((0.07 - sinA) / 0.05) * clamp01(nf * 1.5));
      u.uSunColor.value.set('#ffeaa0').lerp(_c.set('#ffbe5c'), 1 - clamp01(sinA / 0.5));
      u.uMoonColor.value.set('#e6ecff').multiplyScalar(0.35 + 0.65 * nf);
      // stars
      starFrame.visible = nf > 0.55; starMat.opacity = clamp01((nf - 0.5) * 2) ** 2; // (they only come out once the sunset colours fade)
      if (starFrame.visible) { starFrame.position.copy(camPos); starFrame.quaternion.copy(_q); stars.rotation.y = clock.t * 0.004; }
      // the water: darker, with a duller shine
      for (const m of waterMats) { m.color.copy(WATER).lerp(WATER_NIGHT, nf); m.specular.copy(SPEC).lerp(SPEC_NIGHT, nf); }
    },
  };
}
