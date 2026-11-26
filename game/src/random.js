// Seeded randomness for Senja Sky Run: mulberry32 plus the small value-noise field the
// terrain, palms and ring course all share, so one seed rebuilds the same archipelago.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic 2D value noise in [-1, 1], smooth enough for a heightmap. */
export function makeNoise(seed) {
  const rand = createRandom(seed * 7919 + 13);
  const perm = new Uint8Array(512);
  const base = new Uint8Array(256);
  for (let i = 0; i < 256; i += 1) base[i] = i;
  for (let i = 255; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = base[i]; base[i] = base[j]; base[j] = tmp;
  }
  for (let i = 0; i < 512; i += 1) perm[i] = base[i & 255];
  const fade = (t) => t * t * (3 - 2 * t);
  const lattice = (ix, iz) => perm[(perm[ix & 255] + iz) & 255] / 255;
  function noise(x, z) {
    const ix = Math.floor(x); const iz = Math.floor(z);
    const fx = x - ix; const fz = z - iz;
    const a = lattice(ix, iz); const b = lattice(ix + 1, iz);
    const c = lattice(ix, iz + 1); const d = lattice(ix + 1, iz + 1);
    const u = fade(fx); const v = fade(fz);
    return ((a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v) * 2 - 1;
  }
  // Fractal sum: big island shapes plus small ridges.
  return function fbm(x, z) {
    return noise(x, z) * 0.55 + noise(x * 2.3 + 11, z * 2.3 + 7) * 0.3
      + noise(x * 5.1 + 31, z * 5.1 + 17) * 0.15;
  };
}
