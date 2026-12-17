// The sand gun's balls in flight: small sand spheres, one InstancedMesh for the whole pool (src/game/gun.js owns where they are).
import * as THREE from 'three';
import { GUN } from '../config.js';

const GEO = new THREE.SphereGeometry(GUN.ballRadius * 0.8, 7, 5);
const MAT = new THREE.MeshLambertMaterial({ color: '#ecd392', emissive: '#4a3a18', flatShading: true });
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion();

export function createGunBalls(scene) {
  const mesh = new THREE.InstancedMesh(GEO, MAT, GUN.maxBalls);
  mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh);
  return {
    mesh,
    /** Put the live balls of `gun` into the mesh. */
    update(gun) {
      let n = 0;
      for (const b of gun.balls) { if (!b.alive) continue; mesh.setMatrixAt(n++, _m.compose(b.pos, _q, { x: 1, y: 1, z: 1 })); }
      mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.visible = n > 0;
    },
  };
}
