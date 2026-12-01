// VOIDBLOOM tuning: every number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 14,
  accel: 980,
  maxSpeed: 430,
  damping: 1.9,
  fireInterval: 0.16,
  bulletSpeed: 740,
  bulletLife: 0.9,
  invulnerable: 2.0,
};

export const LIVES = 3;
export const MAX_LIVES = 3;

/** Bloom kinds: hexagons drift, triangles dart at you, diamonds split into shards. */
export const BLOOM = {
  hex: { radius: 26, hp: 3, speedMin: 42, speedMax: 72, score: 50, sides: 6, colour: '#ff5d8f' },
  dart: { radius: 16, hp: 1, speedMin: 140, speedMax: 195, score: 100, sides: 3, colour: '#ffb02e' },
  split: { radius: 22, hp: 2, speedMin: 58, speedMax: 92, score: 150, sides: 4, colour: '#b06bff' },
  shard: { radius: 10, hp: 1, speedMin: 150, speedMax: 230, score: 25, sides: 3, colour: '#c9a2ff' },
};

/** Wave n spawns this many blooms, composed by the weights below. */
export const WAVE = {
  base: 5,
  perWave: 2,
  spawnGap: 0.45,
  clearBonus: 250,
  max: 99,
};

/** Combo: kills inside this window raise the multiplier, up to COMBO_MAX. */
export const COMBO = { window: 2.5, max: 8 };

/** Power-up drops: chance per bloom killed, and how long each lasts. */
export const POWER = {
  dropChance: 0.12,
  lifeChance: 0.02,
  shieldSeconds: 12,
  rapidSeconds: 8,
  spreadSeconds: 10,
  magnetRadius: 26,
};

/** Pools: allocated once at boot, nothing allocates in the hot loop. */
export const POOL = { blooms: 96, bullets: 128, particles: 420, texts: 24, powers: 12 };

export const PALETTE = {
  backdrop: '#07060f',
  nebulaA: '#1a0b2e',
  nebulaB: '#0b1e33',
  nebulaC: '#2e0b1e',
  star: '#cfe4ff',
  player: '#4ff2e4',
  playerCore: '#eafffb',
  bullet: '#ffe66d',
  panel: '#101527',
  text: '#eef1f5',
  muted: '#8b93a3',
  accent: '#ff5d8f',
  gold: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'voidbloom.best';
