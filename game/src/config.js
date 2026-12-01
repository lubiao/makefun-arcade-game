// VOIDBLOOM tuning constants: arena size, ship handling, enemy stats,
// scoring and the neon palette every other module draws from.

export const ARENA_WIDTH = 1280;
export const ARENA_HEIGHT = 720;
export const ARENA_MARGIN = 26;
export const STEP_SECONDS = 1 / 60;

export const SHIP_RADIUS = 14;
export const SHIP_THRUST = 1500;
export const SHIP_DRAG = 1.9;
export const SHIP_MAX_SPEED = 430;
export const SHIP_START_LIVES = 3;
export const SHIP_MAX_LIVES = 5;
export const RESPAWN_INVULNERABLE_SECONDS = 2.2;

export const BULLET_SPEED = 760;
export const BULLET_RADIUS = 4;
export const BULLET_LIFE_SECONDS = 0.85;
export const FIRE_INTERVAL_SECONDS = 0.155;
export const RAPID_FIRE_INTERVAL_SECONDS = 0.068;
export const SPREAD_ANGLE_RADIANS = 0.145;

export const COMBO_WINDOW_SECONDS = 2.3;
export const COMBO_PER_MULTIPLIER = 8;
export const MAX_MULTIPLIER = 5;

export const POWERUP_DROP_CHANCE = 0.13;
export const POWERUP_RADIUS = 13;
export const POWERUP_LIFE_SECONDS = 9;
export const SHIELD_SECONDS = 7;
export const RAPID_SECONDS = 8;
export const SPREAD_SECONDS = 10;
export const LIFE_OVERFLOW_POINTS = 500;

export const ENEMY_STATS = {
  bloom: { radius: 19, hitPoints: 1, score: 100, speed: 62 },
  dart: { radius: 12, hitPoints: 1, score: 150, speed: 168 },
  split: { radius: 25, hitPoints: 2, score: 200, speed: 44 },
  shard: { radius: 9, hitPoints: 1, score: 50, speed: 190 },
};

export const WAVE_BASE_BUDGET = 7;
export const WAVE_BUDGET_GROWTH = 3;
export const WAVE_CLEAR_BASE_POINTS = 200;
export const WAVE_CLEAR_PER_WAVE_POINTS = 50;

export const PALETTE = {
  backgroundTop: '#050816',
  backgroundBottom: '#0b1030',
  grid: 'rgba(64, 224, 255, 0.07)',
  arenaEdge: '#2de2ff',
  ship: '#7df9ff',
  shipCore: '#e8feff',
  bullet: '#ffe66d',
  bloom: '#ff4fd8',
  dart: '#ff7847',
  split: '#b26bff',
  shard: '#ff8ef5',
  shield: '#4dffb8',
  rapid: '#ffd24d',
  spread: '#4dc9ff',
  life: '#ff5d7a',
  text: '#eaf6ff',
  dimText: '#8fb8d8',
};
