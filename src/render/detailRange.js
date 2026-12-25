// The eye and how far the little moving effects (steam, smoke, swirls) are drawn from it (game/detail.js `puffFar`); main sets both.
import * as THREE from 'three';

export const view = { eye: new THREE.Vector3(), far: Infinity };
const _p = new THREE.Vector3();
export const inDetail = (object) => view.far === Infinity || object.getWorldPosition(_p).distanceTo(view.eye) <= view.far;
