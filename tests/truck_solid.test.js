import { test, expect } from 'vitest';
import * as THREE from 'three';
import { moveBlocked, blocked, obstacleNormal, machineObstacle, setMachineObstacle, PLAYER_RADIUS } from '../src/world/collision.js';
import { newMachine, machineBox, exitSpot, entryKind, forwardOf } from '../src/game/machine.js';
import { machineStats } from '../src/game/upgrades.js';
import { groundDist } from '../src/game/hose.js';
import { MACHINE, PLANET_RADIUS as R, lookAtStep } from '../src/config.js';

const truck = () => { const m = newMachine(); m.placed = true; m.pos.set(0, 1, 0); m.heading.set(0.6, 0, 0.8); return m; };
/** Unit direction x metres to the side and z metres forward of the truck. */
function at(m, x, z) {
  const side = new THREE.Vector3().crossVectors(m.heading, m.pos).normalize();
  return m.pos.clone().addScaledVector(side, x / R).addScaledVector(m.heading, z / R).normalize();
}
const local = (m, p) => ({ x: Math.abs(R * Math.atan2(p.dot(new THREE.Vector3().crossVectors(m.heading, m.pos).normalize()), p.dot(m.pos))), z: forwardOf(p, m) });
const stats = (look, step, tracks) => ({ ...MACHINE.looks[look], ...lookAtStep(MACHINE.looks[look], step), owned: true, covered: false, tracks });

test('walking into the truck from any side never ends inside its footprint (every look, bed step, wheels and tracks)', () => {
  const m = truck();
  try {
    for (let look = 0; look < 3; look++) for (let step = 0; step < 4; step++) for (const tracks of [false, true]) {
      const ms = stats(look, step, tracks), box = machineBox(m, ms);
      setMachineObstacle(m.pos, ms.radius, true, box);
      const starts = [[0, 12, 0, -1], [0, -12, 0, 1], [12, 0, -1, 0], [-12, 0, 1, 0]];
      for (const o of [-box.side + 0.1, 0, box.side - 0.1]) starts.push([o, -12, 0, 1], [o, 12, 0, -1]);
      for (const z of [-box.back + 0.1, box.front - 0.1]) starts.push([12, z, -1, 0], [-12, z, 1, 0]);
      for (const [x, z, dx, dz] of starts) {
        let p = at(m, x, z);
        for (let i = 0; i < 300; i++) { const to = at(m, x + dx * 0.1 * (i + 1), z + dz * 0.1 * (i + 1)); if (moveBlocked(p, to, 0, [machineObstacle])) break; p = to; }
        const l = local(m, p), inside = l.x < box.side + PLAYER_RADIUS - 0.02 && l.z < box.front + PLAYER_RADIUS - 0.02 && l.z > -box.back - PLAYER_RADIUS + 0.02;
        expect(inside, `look ${look} step ${step} from ${x},${z}`).toBe(false);
        expect(Math.min(Math.abs(l.x), 99)).toBeLessThan(13);
      }
      expect(blocked(at(m, 0, -box.back + 0.05), 0, [machineObstacle])).toBe(true); // under the bed's rear end
      const n = obstacleNormal(at(m, 0, -box.back - PLAYER_RADIUS - 0.01), 0, [machineObstacle], 0.1);
      expect(n.dot(m.heading)).toBeLessThan(-0.9);
    }
  } finally { setMachineObstacle(m.pos, 1.5, false); }
});

test('the solid box leaves getting in, the crane seat, the reels, the chest and getting out working', () => {
  const m = truck(), hf = { walkable: () => true };
  for (let look = 0; look < 3; look++) for (let step = 0; step < 4; step++) for (const tracks of [false, true]) {
    const ms = stats(look, step, tracks), box = machineBox(m, ms), free = (d) => !blocked(d, 0, [machineObstacle]);
    setMachineObstacle(m.pos, ms.radius, true, box);
    try {
      const spot = at(m, -ms.spot.x, ms.spot.z);
      const beside = at(m, Math.max(Math.abs(ms.spot.x), box.side + PLAYER_RADIUS) + 0.05, ms.spot.z);
      expect(free(beside)).toBe(true); expect(groundDist(beside, spot)).toBeLessThanOrEqual(MACHINE.seatRange);
      expect(entryKind(at(m, 0, box.front + PLAYER_RADIUS + 0.1), m, ms, spot, [])).toBe(look < 3 ? 'cab' : null);
      // behind the tail: still within reach of the rear deck's reel and chest (their places as in render/machine.js)
      const k = ms.body.k, bz0 = ms.body.bed[0], rear = -box.back - PLAYER_RADIUS - 0.05;
      expect(Math.hypot(0, bz0 - 0.22 * k - rear)).toBeLessThanOrEqual(MACHINE.hoseRange);
      expect(Math.abs(bz0 - 0.1 * k - 0.22 * k - rear)).toBeLessThanOrEqual(MACHINE.chest.range);
      for (const behind of [false, true]) {
        const out = exitSpot(m, hf, ms, [machineObstacle], new THREE.Vector3(), behind);
        expect(out && free(out)).toBe(true);
      }
    } finally { setMachineObstacle(m.pos, 1.5, false); }
  }
});

test('the footprint comes with the machine stats', () => { expect(machineBox(truck(), machineStats({ levels: { machine: 1 } })).back).toBeGreaterThan(2.5); });
