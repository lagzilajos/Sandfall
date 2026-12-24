// Island decorations: palm trees and the fresh-water pond.
import * as THREE from 'three';
import { POND_RADIUS } from '../config.js';
import { placeOnPlanet } from './place.js';
import { dirFromPole, POND_DIR, PALM_SPOTS } from '../world/landmarks.js';

const TRUNK = new THREE.MeshLambertMaterial({ color: '#8b5a2b' });
const LEAF = new THREE.MeshLambertMaterial({ color: '#2f9e44', side: THREE.DoubleSide });
const POND = new THREE.MeshPhongMaterial({ color: '#5fd3ff', shininess: 90 });
const RIM = new THREE.MeshLambertMaterial({ color: '#e7cf94' });

export { POND_DIR };

function palm(seed) {
  const g = new THREE.Group();
  const h = 6 + (seed % 3);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, h, 6), TRUNK);
  trunk.position.y = h / 2; trunk.rotation.z = 0.12; g.add(trunk);
  for (let k = 0; k < 6; k++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.6, 3.6, 4), LEAF);
    leaf.scale.set(1, 1, 0.15);
    leaf.position.set(-h * 0.12, h, 0);
    leaf.rotation.set(0, (k / 6) * Math.PI * 2 + seed, 1.9);
    const pivot = new THREE.Group(); pivot.add(leaf); pivot.rotation.y = (k / 6) * Math.PI * 2 + seed;
    leaf.position.set(1.5, h - 0.2, 0); leaf.rotation.set(0, 0, -1.2);
    g.add(pivot);
  }
  return g;
}

export function createProps(scene, heightfield) {
  const pond = new THREE.Group();
  pond.userData.shadow = 'receive';
  const water = new THREE.Mesh(new THREE.CircleGeometry(POND_RADIUS, 24), POND);
  water.rotation.x = -Math.PI / 2; water.position.y = 0.06; pond.add(water);
  const rim = new THREE.Mesh(new THREE.RingGeometry(POND_RADIUS, POND_RADIUS + 0.8, 24), RIM);
  rim.rotation.x = -Math.PI / 2; rim.position.y = 0.04; pond.add(rim);
  placeOnPlanet(pond, POND_DIR, heightfield.groundHeight(POND_DIR));
  scene.add(pond);

  PALM_SPOTS.forEach(([m, phi], i) => {
    const d = dirFromPole(m, phi);
    scene.add(placeOnPlanet(palm(i), d, heightfield.groundHeight(d) - 0.1, i));
  });
}
