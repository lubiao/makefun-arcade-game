// VOIDBLOOM simulation: pure game logic with no canvas or DOM access.
// The renderer reads this state, the input module feeds it, and main.js
// advances it in fixed steps, so the same seed and inputs always produce
// the same run.

import {
  ARENA_HEIGHT,
  ARENA_MARGIN,
  ARENA_WIDTH,
  BULLET_LIFE_SECONDS,
  BULLET_RADIUS,
  BULLET_SPEED,
  COMBO_PER_MULTIPLIER,
  COMBO_WINDOW_SECONDS,
  ENEMY_STATS,
  FIRE_INTERVAL_SECONDS,
  LIFE_OVERFLOW_POINTS,
  MAX_MULTIPLIER,
  POWERUP_DROP_CHANCE,
  POWERUP_LIFE_SECONDS,
  POWERUP_RADIUS,
  RAPID_FIRE_INTERVAL_SECONDS,
  RAPID_SECONDS,
  RESPAWN_INVULNERABLE_SECONDS,
  SHIELD_SECONDS,
  SHIP_DRAG,
  SHIP_MAX_LIVES,
  SHIP_MAX_SPEED,
  SHIP_RADIUS,
  SHIP_START_LIVES,
  SHIP_THRUST,
  SPREAD_ANGLE_RADIANS,
  SPREAD_SECONDS,
  WAVE_BASE_BUDGET,
  WAVE_BUDGET_GROWTH,
  WAVE_CLEAR_BASE_POINTS,
  WAVE_CLEAR_PER_WAVE_POINTS,
} from './config.js';
import { createRandom } from './random.js';

const POWERUP_KINDS = ['shield', 'rapid', 'spread', 'life'];

/** Fresh run state: ship centered, wave 1 queued, score and combo at zero. */
export function createWorld(seed) {
  const world = {
    rng: createRandom(seed),
    time: 0,
    score: 0,
    kills: 0,
    wave: 0,
    waveState: 'banner',
    bannerTimer: 0,
    spawnQueue: 0,
    spawnTimer: 0,
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    shake: 0,
    gameOver: false,
    ship: {
      x: ARENA_WIDTH / 2,
      y: ARENA_HEIGHT / 2,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      lives: SHIP_START_LIVES,
      invulnerable: 1.2,
      fireCooldown: 0,
      thrusting: false,
      shieldTimer: 0,
      rapidTimer: 0,
      spreadTimer: 0,
    },
    bullets: [],
    enemies: [],
    particles: [],
    floaters: [],
    powerups: [],
    events: [],
  };
  beginWave(world, 1);
  return world;
}

/** Queues a wave: budget of blooms, darts from wave 2, splits from wave 3. */
export function beginWave(world, waveNumber) {
  world.wave = waveNumber;
  world.waveState = 'banner';
  world.bannerTimer = 1.6;
  world.spawnQueue = WAVE_BASE_BUDGET + (waveNumber - 1) * WAVE_BUDGET_GROWTH;
  world.spawnTimer = 0.4;
  world.events.push({ type: 'wave', wave: waveNumber });
}

/** Spawn interval shrinks as waves climb, floored so late waves stay fair. */
export function spawnIntervalForWave(waveNumber) {
  return Math.max(0.42, 1.15 - waveNumber * 0.07);
}

/** Picks the next enemy kind for a wave, weighted toward plain blooms. */
export function pickEnemyKind(world) {
  const roll = world.rng.next();
  if (world.wave >= 3 && roll < 0.16) return 'split';
  if (world.wave >= 2 && roll < 0.42) return 'dart';
  return 'bloom';
}

/** Places one enemy just inside a random arena edge, drifting inward. */
export function spawnEnemy(world, kind) {
  const stats = ENEMY_STATS[kind];
  const edge = world.rng.int(0, 3);
  const along = world.rng.range(0.12, 0.88);
  let x;
  let y;
  if (edge === 0) { x = ARENA_WIDTH * along; y = ARENA_MARGIN + stats.radius; }
  else if (edge === 1) { x = ARENA_WIDTH * along; y = ARENA_HEIGHT - ARENA_MARGIN - stats.radius; }
  else if (edge === 2) { x = ARENA_MARGIN + stats.radius; y = ARENA_HEIGHT * along; }
  else { x = ARENA_WIDTH - ARENA_MARGIN - stats.radius; y = ARENA_HEIGHT * along; }
  return addEnemy(world, kind, x, y, world.rng.angle());
}

/** Adds an enemy of a kind at a position with a heading; used by spawns and shots. */
export function addEnemy(world, kind, x, y, heading) {
  const stats = ENEMY_STATS[kind];
  const enemy = {
    kind,
    x,
    y,
    vx: Math.cos(heading) * stats.speed,
    vy: Math.sin(heading) * stats.speed,
    radius: stats.radius,
    hitPoints: stats.hitPoints,
    score: stats.score,
    spin: world.rng.range(-1.6, 1.6),
    rotation: world.rng.angle(),
    wobblePhase: world.rng.angle(),
    age: 0,
  };
  world.enemies.push(enemy);
  return enemy;
}

/** Emits a burst of short-lived sparks; purely cosmetic, capped for speed. */
export function spawnBurst(world, x, y, color, count, speed) {
  for (let i = 0; i < count && world.particles.length < 420; i++) {
    const angle = world.rng.angle();
    const velocity = world.rng.range(speed * 0.25, speed);
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      life: world.rng.range(0.25, 0.8),
      maxLife: 0.8,
      color,
      size: world.rng.range(1.6, 3.6),
    });
  }
}

/** Adds a floating score label that rises and fades. */
export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
}

/** Rolls a powerup drop at a kill position. */
export function maybeDropPowerup(world, x, y) {
  if (!world.rng.chance(POWERUP_DROP_CHANCE)) return;
  world.powerups.push({
    kind: world.rng.pick(POWERUP_KINDS),
    x,
    y,
    vx: world.rng.range(-30, 30),
    vy: world.rng.range(-30, 30),
    life: POWERUP_LIFE_SECONDS,
    pulse: world.rng.angle(),
  });
}

/** Applies a collected powerup to the ship and announces it. */
export function applyPowerup(world, kind) {
  const ship = world.ship;
  if (kind === 'shield') ship.shieldTimer = SHIELD_SECONDS;
  else if (kind === 'rapid') ship.rapidTimer = RAPID_SECONDS;
  else if (kind === 'spread') ship.spreadTimer = SPREAD_SECONDS;
  else if (kind === 'life') {
    if (ship.lives < SHIP_MAX_LIVES) ship.lives += 1;
    else world.score += LIFE_OVERFLOW_POINTS;
  }
  world.events.push({ type: 'pickup', kind });
  addFloater(world, ship.x, ship.y - 26, kind.toUpperCase(), '#eaf6ff');
}

/** Multiplier earned by the current combo chain. */
export function multiplierForCombo(combo) {
  return Math.min(MAX_MULTIPLIER, 1 + Math.floor(combo / COMBO_PER_MULTIPLIER));
}

/** Scores a kill: combo grows, points scale, splits burst into shards. */
export function destroyEnemy(world, enemy) {
  world.kills += 1;
  world.combo += 1;
  world.comboTimer = COMBO_WINDOW_SECONDS;
  const previousMultiplier = world.multiplier;
  world.multiplier = multiplierForCombo(world.combo);
  if (world.multiplier > previousMultiplier) {
    addFloater(world, world.ship.x, world.ship.y - 44, `MULTIPLIER x${world.multiplier}`, '#4dffb8');
    world.events.push({ type: 'multiplier', multiplier: world.multiplier });
  }
  const points = enemy.score * world.multiplier;
  world.score += points;
  addFloater(world, enemy.x, enemy.y - enemy.radius, `+${points}`, '#ffe66d');
  const colorByKind = { bloom: '#ff4fd8', dart: '#ff7847', split: '#b26bff', shard: '#ff8ef5' };
  spawnBurst(world, enemy.x, enemy.y, colorByKind[enemy.kind], enemy.kind === 'split' ? 26 : 14, 260);
  world.shake = Math.min(9, world.shake + (enemy.kind === 'split' ? 3.4 : 1.6));
  world.events.push({ type: 'boom', kind: enemy.kind });
  if (enemy.kind === 'split') {
    for (let i = 0; i < 3; i++) {
      const shard = addEnemy(world, 'shard', enemy.x, enemy.y, (i / 3) * Math.PI * 2 + world.rng.range(-0.4, 0.4));
      shard.vx *= 1.5;
      shard.vy *= 1.5;
    }
  } else if (enemy.kind !== 'shard') {
    maybeDropPowerup(world, enemy.x, enemy.y);
  }
}

/** Costs the ship a life (or its shield) after an enemy collision. */
export function hitShip(world) {
  const ship = world.ship;
  if (ship.shieldTimer > 0) {
    ship.shieldTimer = 0;
    ship.invulnerable = Math.max(ship.invulnerable, 1.1);
    spawnBurst(world, ship.x, ship.y, '#4dffb8', 22, 300);
    world.events.push({ type: 'shieldPop' });
    return;
  }
  ship.lives -= 1;
  world.combo = 0;
  world.comboTimer = 0;
  world.multiplier = 1;
  world.shake = 14;
  spawnBurst(world, ship.x, ship.y, '#7df9ff', 34, 380);
  world.events.push({ type: 'hit', lives: ship.lives });
  if (ship.lives <= 0) {
    world.gameOver = true;
    world.events.push({ type: 'gameover', score: world.score });
    return;
  }
  ship.x = ARENA_WIDTH / 2;
  ship.y = ARENA_HEIGHT / 2;
  ship.vx = 0;
  ship.vy = 0;
  ship.invulnerable = RESPAWN_INVULNERABLE_SECONDS;
}

/** Fires one volley toward the aim point; spread adds two angled bullets. */
export function fireVolley(world, aimX, aimY) {
  const ship = world.ship;
  const baseAngle = Math.atan2(aimY - ship.y, aimX - ship.x);
  const angles = ship.spreadTimer > 0
    ? [baseAngle - SPREAD_ANGLE_RADIANS, baseAngle, baseAngle + SPREAD_ANGLE_RADIANS]
    : [baseAngle];
  for (const angle of angles) {
    world.bullets.push({
      x: ship.x + Math.cos(angle) * (SHIP_RADIUS + 4),
      y: ship.y + Math.sin(angle) * (SHIP_RADIUS + 4),
      vx: Math.cos(angle) * BULLET_SPEED + ship.vx * 0.25,
      vy: Math.sin(angle) * BULLET_SPEED + ship.vy * 0.25,
      life: BULLET_LIFE_SECONDS,
    });
  }
  ship.fireCooldown = ship.rapidTimer > 0 ? RAPID_FIRE_INTERVAL_SECONDS : FIRE_INTERVAL_SECONDS;
  const muzzleX = ship.x + Math.cos(baseAngle) * (SHIP_RADIUS + 8);
  const muzzleY = ship.y + Math.sin(baseAngle) * (SHIP_RADIUS + 8);
  for (let i = 0; i < 2 && world.particles.length < 420; i++) {
    const sparkAngle = baseAngle + world.rng.range(-0.35, 0.35);
    world.particles.push({
      x: muzzleX,
      y: muzzleY,
      vx: Math.cos(sparkAngle) * world.rng.range(60, 150),
      vy: Math.sin(sparkAngle) * world.rng.range(60, 150),
      life: world.rng.range(0.06, 0.14),
      maxLife: 0.14,
      color: '#ffe66d',
      size: world.rng.range(1.4, 2.4),
    });
  }
  world.events.push({ type: 'shoot' });
}

function stepShip(world, input, dt) {
  const ship = world.ship;
  const thrustX = input.moveX;
  const thrustY = input.moveY;
  const thrustLength = Math.hypot(thrustX, thrustY);
  ship.thrusting = thrustLength > 0.01;
  if (ship.thrusting) {
    ship.vx += (thrustX / thrustLength) * SHIP_THRUST * dt;
    ship.vy += (thrustY / thrustLength) * SHIP_THRUST * dt;
  }
  const dragFactor = Math.max(0, 1 - SHIP_DRAG * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  const minX = ARENA_MARGIN + SHIP_RADIUS;
  const maxX = ARENA_WIDTH - ARENA_MARGIN - SHIP_RADIUS;
  const minY = ARENA_MARGIN + SHIP_RADIUS;
  const maxY = ARENA_HEIGHT - ARENA_MARGIN - SHIP_RADIUS;
  if (ship.x < minX) { ship.x = minX; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > maxX) { ship.x = maxX; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < minY) { ship.y = minY; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > maxY) { ship.y = maxY; ship.vy = -Math.abs(ship.vy) * 0.4; }
  ship.angle = Math.atan2(input.aimY - ship.y, input.aimX - ship.x);
  if (ship.thrusting && world.particles.length < 420) {
    const backAngle = Math.atan2(ship.vy, ship.vx) + Math.PI;
    world.particles.push({
      x: ship.x + Math.cos(backAngle) * SHIP_RADIUS,
      y: ship.y + Math.sin(backAngle) * SHIP_RADIUS,
      vx: Math.cos(backAngle) * world.rng.range(40, 90),
      vy: Math.sin(backAngle) * world.rng.range(40, 90),
      life: world.rng.range(0.2, 0.45),
      maxLife: 0.45,
      color: '#ffb347',
      size: world.rng.range(1.6, 2.8),
    });
  }
  ship.invulnerable = Math.max(0, ship.invulnerable - dt);
  ship.shieldTimer = Math.max(0, ship.shieldTimer - dt);
  ship.rapidTimer = Math.max(0, ship.rapidTimer - dt);
  ship.spreadTimer = Math.max(0, ship.spreadTimer - dt);
  ship.fireCooldown = Math.max(0, ship.fireCooldown - dt);
  if (input.firing && ship.fireCooldown <= 0 && !world.gameOver) {
    fireVolley(world, input.aimX, input.aimY);
  }
}

function stepEnemy(world, enemy, dt) {
  const ship = world.ship;
  enemy.age += dt;
  enemy.rotation += enemy.spin * dt;
  if (enemy.kind === 'dart') {
    const dx = ship.x - enemy.x;
    const dy = ship.y - enemy.y;
    const distance = Math.hypot(dx, dy) || 1;
    const turn = 2.6 * dt;
    enemy.vx += (dx / distance) * ENEMY_STATS.dart.speed * turn;
    enemy.vy += (dy / distance) * ENEMY_STATS.dart.speed * turn;
    const speed = Math.hypot(enemy.vx, enemy.vy) || 1;
    const capped = Math.min(speed, ENEMY_STATS.dart.speed * 1.35);
    enemy.vx = (enemy.vx / speed) * capped;
    enemy.vy = (enemy.vy / speed) * capped;
  } else if (enemy.kind === 'bloom' || enemy.kind === 'split') {
    const toCenterX = ARENA_WIDTH / 2 - enemy.x;
    const toCenterY = ARENA_HEIGHT / 2 - enemy.y;
    const distance = Math.hypot(toCenterX, toCenterY) || 1;
    const pull = enemy.kind === 'bloom' ? 26 : 15;
    enemy.vx += (toCenterX / distance) * pull * dt;
    enemy.vy += (toCenterY / distance) * pull * dt;
    const wobble = Math.sin(world.time * 2.1 + enemy.wobblePhase) * 34 * dt;
    enemy.vx += -enemy.vy * 0.01 * wobble;
    enemy.vy += enemy.vx * 0.01 * wobble;
    const speed = Math.hypot(enemy.vx, enemy.vy) || 1;
    const cap = ENEMY_STATS[enemy.kind].speed * 1.6;
    if (speed > cap) {
      enemy.vx = (enemy.vx / speed) * cap;
      enemy.vy = (enemy.vy / speed) * cap;
    }
  } else if (enemy.kind === 'shard') {
    const dragFactor = Math.max(0, 1 - 1.4 * dt);
    enemy.vx *= dragFactor;
    enemy.vy *= dragFactor;
    const dx = ship.x - enemy.x;
    const dy = ship.y - enemy.y;
    const distance = Math.hypot(dx, dy) || 1;
    enemy.vx += (dx / distance) * 42 * dt;
    enemy.vy += (dy / distance) * 42 * dt;
  }
  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;
  const minX = ARENA_MARGIN + enemy.radius;
  const maxX = ARENA_WIDTH - ARENA_MARGIN - enemy.radius;
  const minY = ARENA_MARGIN + enemy.radius;
  const maxY = ARENA_HEIGHT - ARENA_MARGIN - enemy.radius;
  if (enemy.x < minX) { enemy.x = minX; enemy.vx = Math.abs(enemy.vx); }
  if (enemy.x > maxX) { enemy.x = maxX; enemy.vx = -Math.abs(enemy.vx); }
  if (enemy.y < minY) { enemy.y = minY; enemy.vy = Math.abs(enemy.vy); }
  if (enemy.y > maxY) { enemy.y = maxY; enemy.vy = -Math.abs(enemy.vy); }
}

/** Gentle pairwise push so enemies read as separate threats, not a stack. */
function separateEnemies(world) {
  const enemies = world.enemies;
  for (let i = 0; i < enemies.length; i++) {
    for (let j = i + 1; j < enemies.length; j++) {
      const a = enemies[i];
      const b = enemies[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minimum = (a.radius + b.radius) * 0.82;
      const distanceSquared = dx * dx + dy * dy;
      if (distanceSquared > 0.01 && distanceSquared < minimum * minimum) {
        const distance = Math.sqrt(distanceSquared);
        const push = ((minimum - distance) / distance) * 0.5;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
  }
}

function stepCollisions(world) {
  const ship = world.ship;
  for (let b = world.bullets.length - 1; b >= 0; b--) {
    const bullet = world.bullets[b];
    let consumed = false;
    for (let e = world.enemies.length - 1; e >= 0; e--) {
      const enemy = world.enemies[e];
      const dx = bullet.x - enemy.x;
      const dy = bullet.y - enemy.y;
      const reach = enemy.radius + BULLET_RADIUS;
      if (dx * dx + dy * dy <= reach * reach) {
        consumed = true;
        enemy.hitPoints -= 1;
        spawnBurst(world, bullet.x, bullet.y, '#ffe66d', 3, 140);
        if (enemy.hitPoints <= 0) {
          world.enemies.splice(e, 1);
          destroyEnemy(world, enemy);
        } else {
          world.events.push({ type: 'chip' });
        }
        break;
      }
    }
    if (consumed) world.bullets.splice(b, 1);
  }
  if (!world.gameOver && ship.invulnerable <= 0) {
    for (let e = world.enemies.length - 1; e >= 0; e--) {
      const enemy = world.enemies[e];
      const dx = ship.x - enemy.x;
      const dy = ship.y - enemy.y;
      const reach = enemy.radius + SHIP_RADIUS - 3;
      if (dx * dx + dy * dy <= reach * reach) {
        world.enemies.splice(e, 1);
        spawnBurst(world, enemy.x, enemy.y, '#ff7847', 12, 240);
        hitShip(world);
        break;
      }
    }
  }
  for (let p = world.powerups.length - 1; p >= 0; p--) {
    const powerup = world.powerups[p];
    const dx = ship.x - powerup.x;
    const dy = ship.y - powerup.y;
    const reach = POWERUP_RADIUS + SHIP_RADIUS + 6;
    if (!world.gameOver && dx * dx + dy * dy <= reach * reach) {
      world.powerups.splice(p, 1);
      applyPowerup(world, powerup.kind);
      spawnBurst(world, powerup.x, powerup.y, '#eaf6ff', 10, 180);
    }
  }
}

/** Advances the whole simulation by one fixed step. */
export function stepWorld(world, input, dt) {
  if (world.gameOver) {
    stepCosmetics(world, dt);
    return;
  }
  world.time += dt;
  if (world.waveState === 'banner') {
    world.bannerTimer -= dt;
    if (world.bannerTimer <= 0) world.waveState = 'fighting';
  } else if (world.spawnQueue > 0) {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      spawnEnemy(world, pickEnemyKind(world));
      world.spawnQueue -= 1;
      world.spawnTimer = spawnIntervalForWave(world.wave);
    }
  } else if (world.enemies.length === 0) {
    const bonus = WAVE_CLEAR_BASE_POINTS + world.wave * WAVE_CLEAR_PER_WAVE_POINTS;
    world.score += bonus;
    addFloater(world, ARENA_WIDTH / 2, ARENA_HEIGHT / 2 - 60, `WAVE BONUS +${bonus}`, '#4dffb8');
    world.events.push({ type: 'clear', wave: world.wave, bonus });
    beginWave(world, world.wave + 1);
  }
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) {
      world.combo = 0;
      world.multiplier = 1;
    }
  }
  stepShip(world, input, dt);
  for (const enemy of world.enemies) stepEnemy(world, enemy, dt);
  separateEnemies(world);
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const bullet = world.bullets[i];
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
    if (bullet.life <= 0 || bullet.x < ARENA_MARGIN || bullet.x > ARENA_WIDTH - ARENA_MARGIN || bullet.y < ARENA_MARGIN || bullet.y > ARENA_HEIGHT - ARENA_MARGIN) {
      world.bullets.splice(i, 1);
    }
  }
  for (let i = world.powerups.length - 1; i >= 0; i--) {
    const powerup = world.powerups[i];
    powerup.x += powerup.vx * dt;
    powerup.y += powerup.vy * dt;
    powerup.vx *= Math.max(0, 1 - 1.2 * dt);
    powerup.vy *= Math.max(0, 1 - 1.2 * dt);
    powerup.life -= dt;
    if (powerup.life <= 0) world.powerups.splice(i, 1);
  }
  stepCollisions(world);
  stepCosmetics(world, dt);
}

/** Particles, floaters and screen shake keep moving even after game over. */
export function stepCosmetics(world, dt) {
  world.shake = Math.max(0, world.shake - dt * 26);
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const particle = world.particles[i];
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= Math.max(0, 1 - 2.4 * dt);
    particle.vy *= Math.max(0, 1 - 2.4 * dt);
    particle.life -= dt;
    if (particle.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.floaters.length - 1; i >= 0; i--) {
    const floater = world.floaters[i];
    floater.y -= 44 * dt;
    floater.life -= dt;
    if (floater.life <= 0) world.floaters.splice(i, 1);
  }
}

/** Drains the events queued since the last step (audio and banner cues). */
export function takeEvents(world) {
  const events = world.events;
  world.events = [];
  return events;
}
