// The ground colour of the land: the terrain's vertex colours and the tufts take it from here, so they match.
import * as THREE from 'three';
import { grassAmount, grassPatch } from '../world/grass.js';

export const C_SAND = new THREE.Color('#f1d9a0');
const GRASS = new THREE.Color('#6cc25f'), DEEP = new THREE.Color('#4fa552'), PALE = new THREE.Color('#8fcd5e'), DRY = new THREE.Color('#b4c862');
const _g = new THREE.Color();

export function grassShade(d, h, out) {
  const p = grassPatch(d, h);
  return out.copy(GRASS).lerp(DEEP, p.dark).lerp(PALE, p.light * 0.85).lerp(DRY, p.dry * 0.8);
}
/** Natural dry land at unit direction `d`, height `h`: sand, grass, or the soft border between them. */
export function landColor(d, h, out) {
  const a = grassAmount(d, h);
  out.copy(C_SAND);
  return a > 0 ? out.lerp(grassShade(d, h, _g), a) : out;
}
