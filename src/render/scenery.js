// Sky, light, fog, the ocean sphere, and the day / night look (spec §7.9): the sun and a moon cross the sky, stars come out, and the sky, fog, lights and
// the water blend to dark navy (nightFactor 0..1 from game/daynight.js) with a warm orange blend at dusk and dawn.
import * as THREE from 'three';
import { PLANET_RADIUS } from '../config.js';
import { LAIR_DIR } from '../world/landmarks.js';
import { OCEAN_W, OCEAN_H } from './ocean.js';
import { nightFactor, sunAngle } from '../game/daynight.js';

export const SKY = new THREE.Color('#8fd3f4');
const SKY_NIGHT = new THREE.Color('#0d1a33'), SKY_WARM = new THREE.Color('#ff8a3d');
const HEMI_SKY = new THREE.Color('#ffffff'), HEMI_SKY_NIGHT = new THREE.Color('#a4b9ff'), HEMI_GROUND = new THREE.Color('#5b8fa8'), HEMI_GROUND_NIGHT = new THREE.Color('#2a4070');
const SUN_COLOR = new THREE.Color('#fff4d6'), SUN_LOW = new THREE.Color('#ffa968'), MOON_COLOR = new THREE.Color('#9db6ff');
const WATER = new THREE.Color('#38bde6'), WATER_NIGHT = new THREE.Color('#1b5a8a'), SPEC = new THREE.Color('#bfefff'), SPEC_NIGHT = new THREE.Color('#5d73a6');
const FOG_DAY = [160, 620], FOG_NIGHT = [30, 380];
const SKY_DIST = 800; // the sun and moon discs hang this far from the eye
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
  scene.background = SKY.clone();
  scene.fog = new THREE.Fog(SKY, FOG_DAY[0], FOG_DAY[1]);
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

  const disc = (radius, color) => { const m = new THREE.Mesh(new THREE.CircleGeometry(radius, 24), new THREE.MeshBasicMaterial({ color, fog: false, depthWrite: false })); m.visible = false; m.frustumCulled = false; scene.add(m); return m; };
  const sunDisc = disc(26, '#fff3b8'), moonDisc = disc(20, '#e6ecff');
  const starMat = new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const starFrame = new THREE.Group(); starFrame.visible = false; // its +y is the local up; the stars turn slowly with the clock
  const stars = new THREE.Points(makeStars(), starMat); stars.frustumCulled = false; starFrame.add(stars); scene.add(starFrame);

  const _up = new THREE.Vector3(), _dir = new THREE.Vector3(), _q = new THREE.Quaternion(), _Y = new THREE.Vector3(0, 1, 0);
  const _c = new THREE.Color(), _c2 = new THREE.Color();
  const _lookAt = new THREE.Matrix4(), _qLair = new THREE.Quaternion().setFromUnitVectors(_Y, LAIR_DIR), _q2 = new THREE.Quaternion();
  /** The sky's turn for an eye straight above `up`: the shortest arc from the pole's up, except on the far half of the planet (the lair atoll, step 7), where that arc
   *  swings round fast near the antipode: there the pole's sky is first carried to the atoll's centre, then by the shortest arc from there (smooth all over the atoll). */
  const skyTurn = (up, out) => (up.y >= 0 ? out.setFromUnitVectors(_Y, up) : out.multiplyQuaternions(_q2.setFromUnitVectors(LAIR_DIR, up), _qLair));

  return {
    sun, water, waterMats, sunDisc, moonDisc,
    /** Set the whole sky look from the clock (every frame, after the camera moved): `camPos` is the eye. Cheap: a handful of colours and 4 objects. */
    update(clock, camPos) {
      const nf = nightFactor(clock), a = sunAngle(clock), sinA = Math.sin(a), warm = Math.sin(Math.PI * nf); // warm: 0 by day and deep night, 1 half way through dusk / dawn
      // the sky turns with you over the planet's curve but never spins: the world-space sun path (east = +x, north = +z at the home pole) is carried
      // to where you stand by the shortest rotation from the pole's up to yours (smooth everywhere but the far pole). The old east = Y x up flipped
      // round as you walked across the pole, where the island is (designer bug report 2026-12-17: the sun moved when you moved).
      _up.copy(camPos).normalize();
      skyTurn(_up, _q);
      _dir.set(Math.cos(a), sinA, 0.6).normalize().applyQuaternion(_q); // toward the sun (below the horizon at night)
      // sky and fog
      _c.copy(SKY).lerp(SKY_NIGHT, nf).lerp(SKY_WARM, warm * 0.7);
      scene.background.copy(_c); scene.fog.color.copy(_c);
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
      // the discs
      const camLook = (m, dir, k) => { m.position.copy(camPos).addScaledVector(dir, k); _lookAt.lookAt(camPos, m.position, _up); m.quaternion.setFromRotationMatrix(_lookAt); };
      sunDisc.visible = sinA > -0.02; if (sunDisc.visible) { camLook(sunDisc, _dir, SKY_DIST); sunDisc.material.color.set('#fff3b8').lerp(_c2.set('#ffb070'), 1 - clamp01(sinA / 0.5)); }
      moonDisc.visible = sinA < 0.02 && nf > 0.02; if (moonDisc.visible) { camLook(moonDisc, _dir.negate(), SKY_DIST); moonDisc.material.color.set('#e6ecff').multiplyScalar(0.3 + 0.7 * nf); _dir.negate(); }
      // stars
      starFrame.visible = nf > 0.1; starMat.opacity = nf * nf; // (they only show once the sky is dark)
      if (starFrame.visible) { starFrame.position.copy(camPos); starFrame.quaternion.copy(_q); stars.rotation.y = clock.t * 0.004; }
      // the water: darker, with a duller shine
      for (const m of waterMats) { m.color.copy(WATER).lerp(WATER_NIGHT, nf); m.specular.copy(SPEC).lerp(SPEC_NIGHT, nf); }
    },
  };
}
