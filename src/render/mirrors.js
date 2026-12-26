// The truck's two side mirrors, live while you sit in the driver's seat (designer change 2026-12-26). A camera at each mirror looks
// back along the truck and draws the world (no hands, no HUD) into a small corner of the canvas, which is copied into the glass's
// texture before the frame itself is drawn over it (so the glass shows exactly the screen's colours, the sky's raw shader included,
// and no second set of shaders is compiled). Only while the glass is on your screen, each one every MIRROR.every-th frame, with the
// shadow map left as it is. On Graphics Low, in the crane seat and outside the cab the glass is plain and sky-tinted.
// render/machine.js builds the glass; nothing here allocates per frame.
import * as THREE from 'three';

export const MIRROR = { w: 128, h: 192, fov: 38, out: 0.2, down: 0.07, every: 3, far: 180 }; // out / down: the look's lean away from the truck and towards the ground (radians, about); far: past the small planet's horizon there is nothing to see anyway

/** Which of mirror `i` (0 / 1) is redrawn on frame `n`: at once when it has just come on screen, else its turn every `every` frames. Pure. */
export function mirrorDue(i, n, onScreen, wasOn, every = MIRROR.every) { return onScreen && (!wasOn || n % every === i); }

/** A mirror's glass: the live picture as it was on the canvas (no colour conversion), or a plain tint (`uniforms.color`). */
export function mirrorMaterial(color) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, live: { value: 0 }, color: { value: new THREE.Color(color) } }, fog: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D map; uniform float live; uniform vec3 color; varying vec2 vUv; void main() { gl_FragColor = live > 0.5 ? vec4(texture2D(map, vUv).rgb * 0.94, 1.0) : linearToOutputTexel(vec4(color, 1.0)); }',
  });
}

export function createMirrors(renderer, scene, machineView) {
  const camera = new THREE.PerspectiveCamera(MIRROR.fov, MIRROR.w / MIRROR.h, 0.1, MIRROR.far);
  const textures = [0, 1].map(() => { const t = new THREE.FramebufferTexture(MIRROR.w, MIRROR.h); t.minFilter = t.magFilter = THREE.LinearFilter; return t; });
  const corner = new THREE.Vector2(0, 0), size = new THREE.Vector2();
  const tint = new THREE.Color('#a9c3cf');
  const mats = machineView.mirrorMats;
  const frustum = new THREE.Frustum(), m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), eye = new THREE.Vector3(), dir = new THREE.Vector3(), up = new THREE.Vector3(), q = new THREE.Quaternion();
  const wasOn = [false, false];
  let n = 0;
  function show(i, live) {
    const u = mats[i].uniforms;
    u.live.value = live ? 1 : 0; u.map.value = live ? textures[i] : null;
    if (!live && scene.background?.isColor) u.color.value.copy(scene.background).lerp(tint, 0.35);
  }
  const api = {
    enabled: true, renders: 0, // (for tests)
    /** Before the frame is drawn. `eyeCam`: the player's camera; `on`: you sit in the driver's seat and the graphics setting has mirrors. */
    update(eyeCam, on) {
      const glass = machineView.mirrorGlass();
      if (!on || !api.enabled) { wasOn[0] = wasOn[1] = false; show(0, false); show(1, false); return; }
      n++;
      eyeCam.updateMatrixWorld();
      frustum.setFromProjectionMatrix(m4.multiplyMatrices(eyeCam.projectionMatrix, eyeCam.matrixWorldInverse));
      eye.setFromMatrixPosition(eyeCam.matrixWorld);
      for (let i = 0; i < 2; i++) {
        const g = glass[i];
        g.updateWorldMatrix(true, false);
        const seen = frustum.intersectsObject(g);
        if (seen && mirrorDue(i, n, seen, wasOn[i])) {
          g.getWorldPosition(pos); machineView.group.getWorldQuaternion(q);
          up.set(0, 1, 0).applyQuaternion(q);
          dir.set((i ? 1 : -1) * MIRROR.out, -MIRROR.down, -1).normalize().applyQuaternion(q);
          camera.position.copy(pos); camera.up.copy(up); camera.lookAt(pos.add(dir));
          const far = Math.min(eyeCam.far, MIRROR.far);
          if (camera.far !== far) { camera.far = far; camera.updateProjectionMatrix(); }
          const shadows = renderer.shadowMap.autoUpdate, pr = renderer.getPixelRatio(), w = (MIRROR.w + 0.5) / pr, h = (MIRROR.h + 0.5) / pr;
          show(0, false); show(1, false); // (a glass may not sample the picture being drawn)
          renderer.getSize(size);
          renderer.shadowMap.autoUpdate = false;
          renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.setScissorTest(true);
          renderer.render(scene, camera);
          renderer.copyFramebufferToTexture(corner, textures[i]);
          renderer.setScissorTest(false); renderer.setViewport(0, 0, size.x, size.y); renderer.shadowMap.autoUpdate = shadows;
          wasOn[i] = true; api.renders++;
        } else if (!seen) wasOn[i] = false;
      }
      show(0, wasOn[0]); show(1, wasOn[1]);
    },
    dispose() { for (const t of textures) t.dispose(); },
  };
  return api;
}
