// The admin's culling view (designer 2026-12-26): the scene is drawn from a camera behind and above the player, but culled by the
// player's camera, with the player as a green wireframe capsule and the player's view drawn in yellow lines. Nothing here runs
// (or is built) until the view is first switched on.
import * as THREE from 'three';
import { PLANET_RADIUS as R, EYE_HEIGHT } from '../config.js';
import { CULL_DIST, CULL_CAM, frustumCorners, frustumOf, cullOutside, restoreCulled, horizonDistance } from '../game/cullview.js';

const CIRCLE = 128;
const BODY = { radius: 0.35, height: EYE_HEIGHT + 0.15 };

export function createCullView() {
  const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 3000);
  const overlay = new THREE.Scene(); // the helpers: drawn on top, after the world (so they are never counted or culled)
  const mat = (color, opacity = 1) => new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity, depthTest: false, depthWrite: false, fog: false });
  const lines = (n, material, Type = THREE.LineSegments) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const l = new Type(g, material); l.frustumCulled = false; overlay.add(l); return l;
  };
  const body = new THREE.Group(); overlay.add(body);
  const capsule = new THREE.Mesh(new THREE.CapsuleGeometry(BODY.radius, BODY.height - 2 * BODY.radius, 4, 12).translate(0, BODY.height / 2, 0),
    new THREE.MeshBasicMaterial({ color: '#35ff5a', wireframe: true, depthTest: false, depthWrite: false, fog: false }));
  const facing = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1, -1.5)]), mat('#35ff5a'));
  body.add(capsule, facing);
  const cone = lines(16, mat('#ffe23a')), far = lines(16, mat('#ffe23a', 0.3)), ring = lines(CIRCLE, mat('#ffe23a', 0.5), THREE.LineLoop);

  const frustum = new THREE.Frustum(), hidden = [], corners = [0, 1, 2, 3].map(() => new THREE.Vector3());
  const up = new THREE.Vector3(), fwd = new THREE.Vector3(), right = new THREE.Vector3(), p = new THREE.Vector3(), m4 = new THREE.Matrix4();
  /** The eye's view out to `d` metres: 4 edges from the eye and the far rectangle. */
  function setCone(line, eyeCam, d) {
    frustumCorners(eyeCam, d, corners);
    const a = line.geometry.attributes.position;
    let n = 0;
    const put = (v) => a.setXYZ(n++, v.x, v.y, v.z);
    for (let i = 0; i < 4; i++) { put(eyeCam.position); put(corners[i]); put(corners[i]); put(corners[(i + 1) % 4]); }
    a.needsUpdate = true;
  }

  return {
    camera,
    /** Draw one frame. `eye`: the player's camera (culls); `player`: { pos, forward }; `detail`: the Detail distance (m); `dist`: the debug camera's distance. */
    render(renderer, scene, eye, player, heightfield, detail, dist = CULL_DIST) {
      up.copy(player.pos).normalize();
      fwd.copy(player.forward).addScaledVector(up, -up.dot(player.forward)).normalize();
      right.crossVectors(fwd, up);
      // the debug camera, looking a little ahead of the player so the view's cone is in the picture
      const k = dist / CULL_DIST;
      camera.position.copy(player.pos).addScaledVector(up, CULL_CAM.up * k).addScaledVector(fwd, -CULL_CAM.back * k);
      camera.up.copy(up); camera.lookAt(p.copy(player.pos).addScaledVector(fwd, 9 * k));
      if (camera.aspect !== eye.aspect) { camera.aspect = eye.aspect; camera.updateProjectionMatrix(); }

      body.position.copy(player.pos);
      body.quaternion.setFromRotationMatrix(m4.makeBasis(right, up, p.copy(fwd).negate()));
      frustumOf(eye, frustum);
      setCone(cone, eye, detail);
      const horizon = horizonDistance(eye.position.length() - R, R);
      far.visible = horizon > detail * 1.05;
      if (far.visible) setCone(far, eye, horizon);
      const a = ring.geometry.attributes.position, ang = detail / R;
      for (let i = 0; i < CIRCLE; i++) {
        const t = (i / CIRCLE) * Math.PI * 2;
        p.copy(up).multiplyScalar(Math.cos(ang)).addScaledVector(fwd, Math.sin(ang) * Math.cos(t)).addScaledVector(right, Math.sin(ang) * Math.sin(t));
        const r = R + Math.max(0, heightfield.groundHeight(p)) + 0.15;
        a.setXYZ(i, p.x * r, p.y * r, p.z * r);
      }
      a.needsUpdate = true;

      if (scene.fog) { scene.fog.near = 1e5; scene.fog.far = 2e5; } // (no haze from up here; the sky sets the fog again next frame)
      scene.updateMatrixWorld();
      cullOutside(scene, frustum, hidden);
      try { renderer.render(scene, camera); } finally { restoreCulled(hidden); }
      const { calls, triangles } = renderer.info.render; // the world alone: what the player's camera draws
      renderer.autoClear = false;
      renderer.render(overlay, camera);
      renderer.autoClear = true;
      Object.assign(renderer.info.render, { calls, triangles });
    },
  };
}
