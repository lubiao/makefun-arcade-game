// Seedable randomness for VOIDBLOOM. Every gameplay roll goes through one
// of these generators so a seed always replays the same run, which is what
// makes the screenshot scenes and the fixed-step simulation deterministic.

/** Creates a mulberry32 generator seeded with a 32-bit integer. */
export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  function nextFloat() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    /** Next float in [0, 1). */
    next: nextFloat,
    /** Float in [min, max). */
    range(min, max) {
      return min + nextFloat() * (max - min);
    },
    /** Integer in [min, max], both ends included. */
    int(min, max) {
      return min + Math.floor(nextFloat() * (max - min + 1));
    },
    /** Angle in radians, [0, 2π). */
    angle() {
      return nextFloat() * Math.PI * 2;
    },
    /** One element of a non-empty array. */
    pick(items) {
      return items[Math.floor(nextFloat() * items.length)];
    },
    /** True with the given probability. */
    chance(probability) {
      return nextFloat() < probability;
    },
  };
}

/** Hashes a short string into a 32-bit seed for named scenes. */
export function seedFromString(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
