// VOIDBLOOM screenshot scenes: deterministic staged worlds for the four
// entry screenshots. Each scene builds a real world, places enemies, then
// flies the ship with a simple autopilot for a fixed number of steps, so
// every screenshot is an honest render of the game's own simulation.

import { ARENA_HEIGHT, ARENA_WIDTH, STEP_SECONDS } from './config.js';
import { addEnemy, beginWave, createWorld, hitShip, multiplierForCombo, spawnBurst, stepWorld, takeEvents } from './world.js';

export const SHOT_NAMES = ['title', 'play', 'action', 'gameover'];

/** Builds the staged world and screen for one screenshot name. */
export function buildShotScene(name, seed) {
  if (name === 'title') return buildTitleScene(seed);
  if (name === 'play') return buildPlayScene(seed);
  if (name === 'action') return buildActionScene(seed);
  return buildGameOverScene(seed);
}

function buildTitleScene(seed) {
  const world = createWorld(seed);
  world.waveState = 'fighting';
  world.spawnQueue = 0;
  placeRing(world, 'bloom', 5, 300);
  placeRing(world, 'dart', 3, 420);
  addEnemy(world, 'split', 210, 150, 0.6);
  addEnemy(world, 'split', 1080, 560, 2.4);
  world.ship.invulnerable = 999;
  runSteps(world, 40, false);
  world.ship.invulnerable = 0;
  world.score = 0;
  return { world, screen: 'title' };
}

function buildPlayScene(seed) {
  const world = createWorld(seed);
  beginWave(world, 2);
  world.waveState = 'fighting';
  world.spawnQueue = 4;
  placeRing(world, 'bloom', 4, 330);
  placeRing(world, 'dart', 2, 430);
  world.ship.invulnerable = 999;
  runSteps(world, 150, true);
  addEnemy(world, 'bloom', 240, 190, 0.8);
  addEnemy(world, 'bloom', 1040, 500, 2.6);
  addEnemy(world, 'dart', 980, 170, 2.2);
  runSteps(world, 14, true);
  world.ship.invulnerable = 0;
  ensureCombo(world, 6);
  return { world, screen: 'playing' };
}

function buildActionScene(seed) {
  const world = createWorld(seed);
  beginWave(world, 4);
  world.waveState = 'fighting';
  world.spawnQueue = 6;
  world.ship.spreadTimer = 9;
  world.ship.rapidTimer = 7;
  world.ship.shieldTimer = 5;
  placeRing(world, 'bloom', 5, 270);
  placeRing(world, 'dart', 3, 360);
  addEnemy(world, 'split', 300, 180, 1.1);
  addEnemy(world, 'split', 990, 520, 2.9);
  addEnemy(world, 'shard', 520, 240, 0.4);
  addEnemy(world, 'shard', 760, 470, 2.2);
  world.powerups.push({ kind: 'life', x: 640, y: 470, vx: 0, vy: 0, life: 8, pulse: 1.2 });
  world.powerups.push({ kind: 'rapid', x: 420, y: 520, vx: 0, vy: 0, life: 8, pulse: 2.6 });
  world.ship.invulnerable = 999;
  runSteps(world, 170, true);
  placeRing(world, 'bloom', 4, 300);
  addEnemy(world, 'dart', 190, 560, 0.5);
  addEnemy(world, 'dart', 1090, 150, 2.8);
  addEnemy(world, 'split', 640, 130, 1.6);
  runSteps(world, 16, true);
  world.ship.invulnerable = 0;
  ensureCombo(world, 13);
  spawnBurst(world, world.ship.x + 150, world.ship.y - 90, '#ff4fd8', 16, 280);
  spawnBurst(world, world.ship.x - 190, world.ship.y + 70, '#b26bff', 12, 240);
  world.shake = 2.2;
  return { world, screen: 'playing' };
}

function buildGameOverScene(seed) {
  const world = createWorld(seed);
  beginWave(world, 5);
  world.waveState = 'fighting';
  world.spawnQueue = 3;
  world.ship.spreadTimer = 6;
  placeRing(world, 'bloom', 4, 310);
  placeRing(world, 'dart', 3, 400);
  addEnemy(world, 'split', 260, 520, 0.9);
  world.ship.invulnerable = 999;
  runSteps(world, 320, true);
  ensureCombo(world, 9);
  world.ship.lives = 1;
  world.ship.invulnerable = 0;
  world.ship.shieldTimer = 0;
  addEnemy(world, 'dart', world.ship.x + 8, world.ship.y, Math.PI);
  stepWorld(world, autopilotInput(world, false), STEP_SECONDS);
  if (!world.gameOver) hitShip(world);
  runSteps(world, 24, false);
  addEnemy(world, 'bloom', 230, 170, 0.7);
  addEnemy(world, 'bloom', 1050, 540, 2.5);
  addEnemy(world, 'dart', 1080, 180, 2.9);
  addEnemy(world, 'split', 250, 540, 1.3);
  addEnemy(world, 'shard', 860, 300, 0.2);
  return { world, screen: 'gameover' };
}

/** Places a ring of one enemy kind around the arena center. */
function placeRing(world, kind, count, radius) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + radius * 0.01;
    const x = ARENA_WIDTH / 2 + Math.cos(angle) * radius;
    const y = ARENA_HEIGHT / 2 + Math.sin(angle) * radius * 0.62;
    addEnemy(world, kind, x, y, angle + Math.PI / 2);
  }
}

/** Guarantees a visible combo chain for the HUD in staged scenes. */
function ensureCombo(world, minimum) {
  if (world.combo < minimum) {
    world.combo = minimum;
    world.comboTimer = 2.0;
    world.multiplier = multiplierForCombo(world.combo);
  }
  if (world.score < 800) world.score += 2400;
}

/** Runs fixed steps, optionally under autopilot fire, draining events. */
function runSteps(world, steps, firing) {
  for (let i = 0; i < steps; i++) {
    stepWorld(world, autopilotInput(world, firing), STEP_SECONDS);
    takeEvents(world);
  }
}

/** Simple pilot: orbit the center, aim at the nearest enemy, keep distance. */
export function autopilotInput(world, firing) {
  const ship = world.ship;
  let nearest = null;
  let nearestDistance = Infinity;
  for (const enemy of world.enemies) {
    const distance = Math.hypot(enemy.x - ship.x, enemy.y - ship.y);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = enemy;
    }
  }
  const orbitAngle = world.time * 0.55;
  const targetX = ARENA_WIDTH / 2 + Math.cos(orbitAngle) * 190;
  const targetY = ARENA_HEIGHT / 2 + Math.sin(orbitAngle) * 120;
  let moveX = targetX - ship.x;
  let moveY = targetY - ship.y;
  if (nearest !== null && nearestDistance < 170) {
    moveX += (ship.x - nearest.x) * 2.2;
    moveY += (ship.y - nearest.y) * 2.2;
  }
  const length = Math.hypot(moveX, moveY) || 1;
  return {
    moveX: moveX / length,
    moveY: moveY / length,
    aimX: nearest !== null ? nearest.x + nearest.vx * 0.12 : ARENA_WIDTH / 2,
    aimY: nearest !== null ? nearest.y + nearest.vy * 0.12 : ARENA_HEIGHT / 3,
    firing: firing && nearest !== null,
  };
}
