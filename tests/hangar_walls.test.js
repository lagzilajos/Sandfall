import { test, expect } from 'vitest';
import { stepPlayer, spawnState } from '../src/player/controller.js';
import { Heightfield } from '../src/world/heightfield.js';
import { hangarPoint, hangarLocal, insideHangar, HANGAR } from '../src/world/landmarks.js';
import { setObstacleEnabled, HANGAR_DOOR_ID } from '../src/world/collision.js';
import { PLANET_RADIUS as R } from '../src/config.js';

const hf = new Heightfield();
const cx = HANGAR.hw - HANGAR.t / 2, cz = HANGAR.hd - HANGAR.t / 2;
/** Player at hangar-local (x, z) walking toward local direction (dx, dz) for `secs`; returns the hangar-local path. */
function walk(x, z, dx, dz, { dt = 1 / 60, sprint = false, secs = 2 } = {}) {
  const s = spawnState(hf), d = hangarPoint(x, z), ahead = hangarPoint(x + dx * 0.5, z + dz * 0.5);
  s.pos.copy(d).multiplyScalar(R + hf.groundHeight(d));
  s.forward.copy(ahead).sub(d); s.forward.addScaledVector(d, -s.forward.dot(d)).normalize();
  const path = [];
  for (let t = 0; t < secs / dt; t++) { stepPlayer(s, { moveX: 0, moveZ: 1, sprint, lookDX: 0, lookDY: 0, jump: false }, dt, hf); path.push({ ...hangarLocal(s.pos) }); }
  return path;
}
// (a wall counts as crossed only between the corners: walking round the outside is fine)
const crossed = (path, axis, wall, from) => path.some((p) => Math.abs(p[axis === 'x' ? 'z' : 'x']) < cz - 0.1 && (axis === 'z' ? Math.abs(p.x) < cx - 0.1 : true) && (from < wall ? p[axis] > wall : p[axis] < wall));

const dh = HANGAR.doorHalf, sideMid = (dh + cx) / 2;
const CASES = [
  ['back from outside', 0, -cz - 2, 0, 1, 'z', -cz], ['back from inside', 0, -cz + 1, 0, -1, 'z', -cz],
  ['left from outside', -cx - 2, 0.5, 1, 0, 'x', -cx], ['left from inside', -cx + 1.5, 2, -1, 0, 'x', -cx],
  ['right from outside', cx + 2, -1, -1, 0, 'x', cx], ['right from inside', cx - 1.5, -1.5, 1, 0, 'x', cx],
  ['front-left from outside', -sideMid, cz + 2, 0, -1, 'z', cz], ['front-left from inside', -sideMid, cz - 1, 0, 1, 'z', cz],
  ['front-right from outside', sideMid, cz + 2, 0, -1, 'z', cz], ['front-right from inside', sideMid, cz - 1, 0, 1, 'z', cz],
];
for (const dt of [1 / 60, 1 / 20, 0.1]) for (const sprint of [false, true]) for (const [name, x, z, dx, dz, axis, wall] of CASES) {
  test(`hangar wall holds: ${name}, dt ${dt.toFixed(3)}${sprint ? ', sprint' : ''}`, () => {
    expect(crossed(walk(x, z, dx, dz, { dt, sprint }), axis, wall, axis === 'x' ? x : z)).toBe(false);
  });
}
test('hangar wall holds at angles, large dt, from inside (never leaves except through the door gap, which is shut)', () => {
  const bad = [];
  for (const dt of [1 / 60, 0.05, 0.1]) for (const sprint of [false, true])
    for (let a = 0; a < 360; a += 7) {
      const r = a * Math.PI / 180;
      const path = walk(0.3, 0.2, Math.cos(r), Math.sin(r), { dt, sprint, secs: 4 });
      if (path.some((p) => Math.abs(p.x) > cx + 0.01 || p.z < -cz - 0.01 || p.z > cz + 0.01)) bad.push(`in a${a} dt${dt} sp${sprint}`);
    }
  expect(bad).toEqual([]);
});
test('the shut door blocks the doorway from outside; with the blocker off you can walk in through it', () => {
  for (const dt of [1 / 60, 0.1]) for (const x of [-3.5, 0, 3.5]) {
    const path = walk(x, cz + 3, 0, -1, { dt, sprint: true, secs: 3 });
    expect(path.every((p) => p.z > cz - 0.01)).toBe(true);
  }
  setObstacleEnabled(HANGAR_DOOR_ID, false);
  try {
    for (const dt of [1 / 60, 0.1]) for (const x of [-3.5, 0, 3.5]) {
      const path = walk(x, cz + 3, 0, -1, { dt, sprint: false, secs: 3 });
      const end = path[path.length - 1];
      expect(insideHangar({ x: 0, y: 0, z: 0, ...toVec(end) })).toBe(true);
    }
  } finally { setObstacleEnabled(HANGAR_DOOR_ID, true); }
});
const toVec = (l) => { const d = hangarPoint(l.x, l.z); return { x: d.x, y: d.y, z: d.z }; };
test('the doorway is at least 8 m wide', () => { expect(HANGAR.doorHalf * 2).toBeGreaterThanOrEqual(8); });
test('the door is tall enough for the giant machine (its top is 6.3 m) with room to spare', () => { expect(HANGAR.doorH).toBeGreaterThanOrEqual(6.3 + 0.3); expect(HANGAR.wallH).toBeGreaterThan(HANGAR.doorH + 0.8); });
