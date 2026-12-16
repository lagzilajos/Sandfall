// Little arc of sand flying from the player's hand to where it lands.
import * as THREE from 'three';

const MAT = new THREE.MeshLambertMaterial({ color: '#f3d58c' });
const GEO = new THREE.SphereGeometry(0.04, 4, 3);

const SPLASH_MATS = ['#ffffff', '#bfe9ff', '#7fd0f5'].map((color) => new THREE.MeshBasicMaterial({ color }));
const SPLASH_GEO = new THREE.SphereGeometry(0.035, 5, 4);
const SPLASH_TIME = 0.8;

export function createThrowFx(scene) {
  const flights = [];
  const splashes = [];
  const falls = [];
  return {
    /** A small burst of white/blue droplets at a point on the water (`up` = outward direction there). */
    splash(at) {
      const up = at.clone().normalize();
      const side = new THREE.Vector3(1, 0, 0).cross(up).normalize();
      if (!Number.isFinite(side.x) || side.lengthSq() < 0.5) side.set(0, 0, 1).cross(up).normalize();
      const fwd = up.clone().cross(side);
      const g = new THREE.Group();
      const drops = [];
      for (let k = 0; k < 22; k++) {
        const m = new THREE.Mesh(SPLASH_GEO, SPLASH_MATS[k % 3]);
        const a = Math.random() * Math.PI * 2, out = 0.6 + Math.random() * 1.4;
        const v = side.clone().multiplyScalar(Math.cos(a) * out).addScaledVector(fwd, Math.sin(a) * out).addScaledVector(up, 2 + Math.random() * 2.2);
        m.frustumCulled = false;
        g.add(m); drops.push(v);
      }
      scene.add(g);
      splashes.push({ g, drops, from: at.clone(), up, t: 0 });
    },
    launch(from, to) {
      const g = new THREE.Group();
      for (let k = 0; k < 14; k++) {
        const m = new THREE.Mesh(GEO, MAT);
        m.userData.off = new THREE.Vector3((Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.25);
        g.add(m);
      }
      scene.add(g);
      flights.push({ g, from: from.clone(), to: to.clone(), up: from.clone().normalize(), t: 0 });
    },
    /** Sand falling from `from` (the open jaws) straight down to `to` (the ring's ground point): a clump of grains with a little spread, speeding up like a stone. */
    fall(from, to) {
      const g = new THREE.Group(), h = from.distanceTo(to);
      for (let k = 0; k < 18; k++) {
        const m = new THREE.Mesh(GEO, MAT);
        m.userData.off = new THREE.Vector3((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.5);
        m.userData.late = Math.random() * 0.25;
        g.add(m);
      }
      scene.add(g);
      falls.push({ g, from: from.clone(), to: to.clone(), t: 0, dur: Math.max(0.3, Math.min(1.3, Math.sqrt(2 * h / 9))) });
    },
    update(dt) {
      for (let i = falls.length - 1; i >= 0; i--) {
        const f = falls[i];
        f.t += dt;
        if (f.t >= f.dur * 1.3) { scene.remove(f.g); falls.splice(i, 1); continue; }
        f.g.children.forEach((m) => {
          const u = Math.max(0, Math.min(1, (f.t - m.userData.late) / f.dur));
          m.position.copy(f.from).lerp(f.to, u * u).add(m.userData.off);
          m.visible = f.t >= m.userData.late;
        });
      }
      for (let i = splashes.length - 1; i >= 0; i--) {
        const f = splashes[i];
        f.t += dt;
        if (f.t >= SPLASH_TIME) { scene.remove(f.g); splashes.splice(i, 1); continue; }
        const k = 1 - f.t / SPLASH_TIME;
        f.g.children.forEach((m, j) => {
          m.position.copy(f.from).addScaledVector(f.drops[j], f.t).addScaledVector(f.up, -5 * f.t * f.t);
          m.scale.setScalar(0.4 + k * 0.8);
        });
      }
      for (let i = flights.length - 1; i >= 0; i--) {
        const f = flights[i];
        f.t += dt / 0.4;
        if (f.t >= 1) { scene.remove(f.g); flights.splice(i, 1); continue; }
        const p = f.from.clone().lerp(f.to, f.t).addScaledVector(f.up, Math.sin(f.t * Math.PI) * 2);
        f.g.children.forEach((m) => m.position.copy(p).addScaledVector(m.userData.off, f.t));
      }
    },
  };
}
