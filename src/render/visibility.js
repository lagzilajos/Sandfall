import { LOD_FAR_DISTANCE } from '../config.js';

/** True if a chunk (centre direction, angular radius, max height above sea) is fully past the horizon. */
export function beyondHorizon(camPos, chunkDir, chunkAngularRadius, chunkMaxHeight, R) {
  const cl = Math.hypot(camPos.x, camPos.y, camPos.z);
  const dl = Math.hypot(chunkDir.x, chunkDir.y, chunkDir.z);
  const cos = (camPos.x * chunkDir.x + camPos.y * chunkDir.y + camPos.z * chunkDir.z) / (cl * dl);
  const angle = Math.acos(Math.max(-1, Math.min(1, cos)));
  const camH = Math.acos(Math.min(1, R / Math.max(cl, R)));
  const objH = Math.acos(R / (R + Math.max(chunkMaxHeight, 0.1)));
  return angle - chunkAngularRadius > camH + objH;
}

export function pickLod(distance, far = LOD_FAR_DISTANCE) { return distance > far ? 1 : 0; }
