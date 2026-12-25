// Island decorations: palm trees and the fresh-water pond.
import * as THREE from 'three';
import { POND_RADIUS } from '../config.js';
import { placeOnPlanet } from './place.js';
import { POND_DIR } from '../world/landmarks.js';
import { createPalms } from './palms.js';

const POND = new THREE.MeshPhongMaterial({ color: '#5fd3ff', shininess: 90 });
const RIM = new THREE.MeshLambertMaterial({ color: '#e7cf94' });

export { POND_DIR };

export function createProps(scene, heightfield) {
  const pond = new THREE.Group();
  pond.userData.shadow = 'receive';
  const water = new THREE.Mesh(new THREE.CircleGeometry(POND_RADIUS, 24), POND);
  water.rotation.x = -Math.PI / 2; water.position.y = 0.06; pond.add(water);
  const rim = new THREE.Mesh(new THREE.RingGeometry(POND_RADIUS, POND_RADIUS + 0.8, 24), RIM);
  rim.rotation.x = -Math.PI / 2; rim.position.y = 0.04; pond.add(rim);
  placeOnPlanet(pond, POND_DIR, heightfield.groundHeight(POND_DIR));
  scene.add(pond);

  return { palms: createPalms(scene, heightfield) };
}
