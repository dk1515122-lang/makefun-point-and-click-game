// rng.js — a tiny seeded random generator (mulberry32) so the painted scene's
// speckles, stars and wood grain are the same on every load. No browser globals:
// this module is importable from Node for tests as well as from the browser.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A deterministic integer in [min, max] from a seeded stream. */
export function range(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}
