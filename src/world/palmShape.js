// Each palm's own shape (designer 2026-12-25): height, lean, fronds and coconuts, from a seed made of its position,
// so it is the same every time the game loads. Pure.
function rng(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => { // mulberry32
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `spot`: [metres from the pole, compass angle]. Lengths in metres, angles in radians. */
export function palmShape([m, phi]) {
  const r = rng(`palm ${m} ${phi}`), between = (a, b) => a + (b - a) * r();
  const height = between(5.8, 7.8), lean = between(0.55, 1.45), leanDir = between(0, Math.PI * 2);
  const count = 7 + Math.floor(r() * 3), turn = between(0, Math.PI * 2);
  const fronds = [];
  for (let i = 0; i < count; i++) {
    const low = i % 3 === 2; // every third one is an older frond: lower, droopier, yellower
    fronds.push({
      azimuth: turn + (i / count) * Math.PI * 2 + between(-0.18, 0.18),
      pitch: low ? between(0.05, 0.3) : between(0.55, 0.95),
      droop: low ? between(0.5, 0.7) : between(0.72, 0.98),
      length: between(2.9, 3.7),
      yellow: low ? between(0.55, 0.9) : between(0, 0.2),
    });
  }
  const coconuts = r() < 0.6 ? 2 + Math.floor(r() * 3) : 0;
  return { height, lean, leanDir, fronds, coconuts, phase: between(0, Math.PI * 2) };
}
