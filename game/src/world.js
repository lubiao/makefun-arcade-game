// The game's rules and state, with no drawing and no browser in it: the ship, the
// blooms, bullets, power-ups, particles, waves, score, combo and lives. step()
// advances one fixed step and returns what happened as bit flags, so the caller can
// react without the world knowing about screens or sound. Nothing here allocates
// after createWorld returns.
import { BLOOM, COMBO, FIELD, LIVES, PLAYER, POOL, POWER, WAVE } from './config.js';

export const KIND_HEX = 'hex';
export const KIND_DART = 'dart';
export const KIND_SPLIT = 'split';
export const KIND_SHARD = 'shard';

export const EVENT_HIT = 1;
export const EVENT_KILL = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;
export const EVENT_POWER = 16;
export const EVENT_SHOT = 32;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: FIELD.height / 2, vx: 0, vy: 0,
    angle: -Math.PI / 2, invulnerable: 0, fireTimer: 0, alive: true,
  };
  const blooms = [];
  for (let i = 0; i < POOL.blooms; i += 1) {
    blooms.push({ active: false, kind: KIND_HEX, x: 0, y: 0, vx: 0, vy: 0, radius: 0, hp: 0, angle: 0, spin: 0 });
  }
  const bullets = [];
  for (let i = 0; i < POOL.bullets; i += 1) {
    bullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  }
  const particles = [];
  for (let i = 0; i < POOL.particles; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, colour: '#ffffff' });
  }
  const texts = [];
  for (let i = 0; i < POOL.texts; i += 1) {
    texts.push({ active: false, x: 0, y: 0, life: 0, str: '', colour: '#ffffff', size: 18 });
  }
  const powers = [];
  for (let i = 0; i < POOL.powers; i += 1) {
    powers.push({ active: false, kind: 'shield', x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  }

  const state = {
    player, blooms, bullets, particles, texts, powers,
    score: 0, lives: LIVES, wave: 1, combo: 1, comboTimer: 0,
    waveState: 'spawning', spawnQueue: [], spawnTimer: 0, bannerTimer: 0,
    shake: 0, elapsed: 0, kills: 0,
    shield: false, rapidTimer: 0, spreadTimer: 0,
  };

  function free(pool) {
    for (let i = 0; i < pool.length; i += 1) if (!pool[i].active) return pool[i];
    return null;
  }

  function burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const p = free(particles);
      if (p === null) return;
      const a = random() * Math.PI * 2;
      const v = speed * (0.3 + random() * 0.7);
      p.active = true;
      p.x = x; p.y = y;
      p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v;
      p.maxLife = 0.4 + random() * 0.5;
      p.life = p.maxLife;
      p.size = 2 + random() * 3;
      p.colour = colour;
    }
  }

  function floatText(x, y, str, colour, size) {
    const t = free(texts);
    if (t === null) return;
    t.active = true;
    t.x = x; t.y = y;
    t.life = 1.0;
    t.str = str; t.colour = colour; t.size = size;
  }

  function pickKind() {
    const roll = random();
    const dartW = state.wave >= 2 ? 0.22 + 0.03 * state.wave : 0;
    const splitW = state.wave >= 3 ? 0.18 + 0.02 * state.wave : 0;
    if (roll < dartW) return KIND_DART;
    if (roll < dartW + splitW) return KIND_SPLIT;
    return KIND_HEX;
  }

  function buildWave() {
    state.spawnQueue.length = 0;
    const count = Math.min(40, WAVE.base + WAVE.perWave * (state.wave - 1));
    for (let i = 0; i < count; i += 1) state.spawnQueue.push(pickKind());
    state.spawnTimer = 0.6;
    state.waveState = 'spawning';
  }

  function spawnBloom(kind) {
    const b = free(blooms);
    if (b === null) return;
    const def = BLOOM[kind];
    // Spawn on a random edge, at least 200px from the ship.
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 8; tries += 1) {
      const edge = Math.floor(random() * 4);
      if (edge === 0) { x = random() * FIELD.width; y = -def.radius - 4; }
      else if (edge === 1) { x = random() * FIELD.width; y = FIELD.height + def.radius + 4; }
      else if (edge === 2) { x = -def.radius - 4; y = random() * FIELD.height; }
      else { x = FIELD.width + def.radius + 4; y = random() * FIELD.height; }
      if (dist2(x, y, player.x, player.y) > 200 * 200) break;
    }
    const tx = FIELD.width / 2 + (random() - 0.5) * FIELD.width * 0.6;
    const ty = FIELD.height / 2 + (random() - 0.5) * FIELD.height * 0.6;
    const dx = tx - x;
    const dy = ty - y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = def.speedMin + random() * (def.speedMax - def.speedMin);
    b.active = true;
    b.kind = kind;
    b.x = x; b.y = y;
    b.vx = (dx / len) * speed;
    b.vy = (dy / len) * speed;
    b.radius = def.radius;
    b.hp = def.hp;
    b.angle = random() * Math.PI * 2;
    b.spin = (random() - 0.5) * 2.4;
  }

  function dropPower(x, y) {
    if (random() > POWER.dropChance) return;
    const p = free(powers);
    if (p === null) return;
    const roll = random();
    p.kind = roll < POWER.lifeChance ? 'life' : roll < 0.4 ? 'shield' : roll < 0.7 ? 'rapid' : 'spread';
    p.active = true;
    p.x = x; p.y = y;
    p.vx = (random() - 0.5) * 40;
    p.vy = 30 + random() * 30;
    p.life = 9;
  }

  function killBloom(b, award) {
    b.active = false;
    const def = BLOOM[b.kind];
    burst(b.x, b.y, def.colour, b.kind === KIND_HEX ? 18 : 12, 260);
    burst(b.x, b.y, '#ffffff', 6, 160);
    if (award) {
      const points = def.score * state.combo;
      state.score += points;
      state.kills += 1;
      floatText(b.x, b.y - 10, `+${points}`, state.combo >= 3 ? '#f2c94c' : '#eef1f5', state.combo >= 3 ? 22 : 17);
      state.combo = Math.min(COMBO.max, state.combo + 1);
      state.comboTimer = COMBO.window;
      dropPower(b.x, b.y);
    }
    if (b.kind === KIND_SPLIT) {
      for (let i = 0; i < 3; i += 1) {
        const s = free(blooms);
        if (s === null) break;
        const sd = BLOOM.shard;
        const a = (i / 3) * Math.PI * 2 + random() * 0.6;
        const sp = sd.speedMin + random() * (sd.speedMax - sd.speedMin);
        s.active = true;
        s.kind = KIND_SHARD;
        s.x = b.x; s.y = b.y;
        s.vx = Math.cos(a) * sp;
        s.vy = Math.sin(a) * sp;
        s.radius = sd.radius;
        s.hp = sd.hp;
        s.angle = random() * Math.PI * 2;
        s.spin = (random() - 0.5) * 5;
      }
    }
  }

  function fireBullet(angle) {
    const b = free(bullets);
    if (b === null) return;
    const nx = player.x + Math.cos(angle) * (PLAYER.radius + 8);
    const ny = player.y + Math.sin(angle) * (PLAYER.radius + 8);
    b.active = true;
    b.x = nx; b.y = ny;
    b.vx = Math.cos(angle) * PLAYER.bulletSpeed + player.vx * 0.4;
    b.vy = Math.sin(angle) * PLAYER.bulletSpeed + player.vy * 0.4;
    b.life = PLAYER.bulletLife;
  }

  function applyPower(kind) {
    if (kind === 'life') {
      if (state.lives < 3) {
        state.lives += 1;
        floatText(player.x, player.y - 30, '+1 SHIP', '#4ff2e4', 22);
      } else {
        state.score += 500;
        floatText(player.x, player.y - 30, '+500', '#f2c94c', 22);
      }
    } else if (kind === 'shield') {
      state.shield = true;
      floatText(player.x, player.y - 30, 'SHIELD', '#4fc3f7', 20);
    } else if (kind === 'rapid') {
      state.rapidTimer = POWER.rapidSeconds;
      floatText(player.x, player.y - 30, 'RAPID FIRE', '#ffb02e', 20);
    } else if (kind === 'spread') {
      state.spreadTimer = POWER.spreadSeconds;
      floatText(player.x, player.y - 30, 'SPREAD SHOT', '#b06bff', 20);
    }
  }

  function hitPlayer() {
    if (state.shield) {
      state.shield = false;
      burst(player.x, player.y, '#4fc3f7', 26, 320);
      state.shake = Math.max(state.shake, 10);
      return EVENT_HIT;
    }
    state.lives -= 1;
    burst(player.x, player.y, '#4ff2e4', 34, 380);
    burst(player.x, player.y, '#ffffff', 10, 220);
    state.shake = 16;
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2;
    player.vx = 0;
    player.vy = 0;
    player.invulnerable = PLAYER.invulnerable;
    if (state.lives <= 0) {
      player.alive = false;
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2;
    player.vx = 0;
    player.vy = 0;
    player.angle = -Math.PI / 2;
    player.invulnerable = 0;
    player.fireTimer = 0;
    player.alive = true;
    for (const b of blooms) b.active = false;
    for (const b of bullets) b.active = false;
    for (const p of particles) p.active = false;
    for (const t of texts) t.active = false;
    for (const p of powers) p.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 1;
    state.comboTimer = 0;
    state.shake = 0;
    state.elapsed = 0;
    state.kills = 0;
    state.shield = false;
    state.rapidTimer = 0;
    state.spreadTimer = 0;
    state.bannerTimer = 1.6;
    buildWave();
  }

  /**
   * One fixed step. `control` is { thrust: {x, y}, aim: {x, y}, firing: bool }.
   * With `harmless` set (the title screen's backdrop) things drift but nothing
   * touches the ship and nothing scores.
   */
  function step(dt, control, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }
    if (state.rapidTimer > 0) state.rapidTimer -= dt;
    if (state.spreadTimer > 0) state.spreadTimer -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    if (state.bannerTimer > 0) state.bannerTimer -= dt;

    // Ship: thrust with inertia, aim at the pointer, fire on command.
    if (player.alive && !harmless) {
      player.vx += control.thrust.x * PLAYER.accel * dt;
      player.vy += control.thrust.y * PLAYER.accel * dt;
      const damp = Math.exp(-PLAYER.damping * dt);
      player.vx *= damp;
      player.vy *= damp;
      const speed = Math.hypot(player.vx, player.vy);
      if (speed > PLAYER.maxSpeed) {
        player.vx = (player.vx / speed) * PLAYER.maxSpeed;
        player.vy = (player.vy / speed) * PLAYER.maxSpeed;
      }
      player.x = Math.min(FIELD.width - PLAYER.radius, Math.max(PLAYER.radius, player.x + player.vx * dt));
      player.y = Math.min(FIELD.height - PLAYER.radius, Math.max(PLAYER.radius, player.y + player.vy * dt));
      player.angle = Math.atan2(control.aim.y - player.y, control.aim.x - player.x);
      if (player.invulnerable > 0) player.invulnerable -= dt;
      player.fireTimer -= dt;
      if (control.firing && player.fireTimer <= 0) {
        player.fireTimer = state.rapidTimer > 0 ? PLAYER.fireInterval / 2 : PLAYER.fireInterval;
        if (state.spreadTimer > 0) {
          fireBullet(player.angle - 0.19);
          fireBullet(player.angle);
          fireBullet(player.angle + 0.19);
        } else {
          fireBullet(player.angle);
        }
        events |= EVENT_SHOT;
      }
    }

    // Waves: spawn the queue, then wait for the field to clear.
    if (!harmless) {
      if (state.waveState === 'spawning') {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0 && state.spawnQueue.length > 0) {
          spawnBloom(state.spawnQueue.shift());
          state.spawnTimer = WAVE.spawnGap;
        }
        if (state.spawnQueue.length === 0) state.waveState = 'fighting';
      } else if (state.waveState === 'fighting') {
        let any = false;
        for (const b of blooms) if (b.active) { any = true; break; }
        if (!any) {
          state.score += WAVE.clearBonus;
          floatText(FIELD.width / 2, FIELD.height / 2 - 60, `WAVE ${state.wave} CLEAR  +${WAVE.clearBonus}`, '#f2c94c', 26);
          state.waveState = 'clear';
          state.bannerTimer = 2.0;
          events |= EVENT_WAVE;
        }
      } else if (state.waveState === 'clear' && state.bannerTimer <= 0) {
        state.wave = Math.min(WAVE.max, state.wave + 1);
        state.bannerTimer = 1.6;
        buildWave();
      }
    } else if (state.waveState !== 'spawning' && state.spawnQueue.length === 0) {
      // Title backdrop: keep a gentle drift going forever.
      let any = false;
      for (const b of blooms) if (b.active) { any = true; break; }
      if (!any) {
        state.wave = 1;
        buildWave();
      }
    }
    if (harmless && state.waveState === 'spawning') {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0 && state.spawnQueue.length > 0) {
        spawnBloom(state.spawnQueue.shift());
        state.spawnTimer = WAVE.spawnGap * 2;
      }
      if (state.spawnQueue.length === 0) state.waveState = 'fighting';
    }

    // Blooms drift, spin and bounce; darts steer toward the ship.
    for (const b of blooms) {
      if (!b.active) continue;
      if (b.kind === KIND_DART && player.alive && !harmless) {
        const dx = player.x - b.x;
        const dy = player.y - b.y;
        const len = Math.hypot(dx, dy) || 1;
        b.vx += (dx / len) * 300 * dt;
        b.vy += (dy / len) * 300 * dt;
        const sp = Math.hypot(b.vx, b.vy);
        const cap = BLOOM.dart.speedMax;
        if (sp > cap) { b.vx = (b.vx / sp) * cap; b.vy = (b.vy / sp) * cap; }
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.spin * dt;
      if (b.x < b.radius) { b.x = b.radius; b.vx = Math.abs(b.vx); }
      if (b.x > FIELD.width - b.radius) { b.x = FIELD.width - b.radius; b.vx = -Math.abs(b.vx); }
      if (b.y < b.radius) { b.y = b.radius; b.vy = Math.abs(b.vy); }
      if (b.y > FIELD.height - b.radius) { b.y = FIELD.height - b.radius; b.vy = -Math.abs(b.vy); }
    }

    // Bullets fly and die.
    for (const b of bullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) b.active = false;
    }

    // Bullets hit blooms.
    for (const b of bullets) {
      if (!b.active) continue;
      for (const m of blooms) {
        if (!m.active) continue;
        const rr = m.radius + 5;
        if (dist2(b.x, b.y, m.x, m.y) < rr * rr) {
          b.active = false;
          m.hp -= 1;
          burst(b.x, b.y, '#ffe66d', 4, 120);
          if (m.hp <= 0) {
            killBloom(m, !harmless);
            if (!harmless) events |= EVENT_KILL;
          }
          break;
        }
      }
    }

    // Blooms hit the ship.
    if (player.alive && !harmless && player.invulnerable <= 0) {
      for (const m of blooms) {
        if (!m.active) continue;
        const rr = m.radius + PLAYER.radius - 4;
        if (dist2(m.x, m.y, player.x, player.y) < rr * rr) {
          killBloom(m, false);
          events |= hitPlayer();
          break;
        }
      }
    }

    // Power-ups drift, and the ship collects them.
    for (const p of powers) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      if (player.alive && !harmless) {
        const dx = player.x - p.x;
        const dy = player.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < 130 && d > 1) {
          p.vx += (dx / d) * 420 * dt;
          p.vy += (dy / d) * 420 * dt;
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (player.alive && !harmless) {
        const rr = POWER.magnetRadius + PLAYER.radius;
        if (dist2(p.x, p.y, player.x, player.y) < rr * rr) {
          p.active = false;
          applyPower(p.kind);
          events |= EVENT_POWER;
        }
      }
    }

    // Particles and floating texts fade.
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-2.2 * dt);
      p.vy *= Math.exp(-2.2 * dt);
    }
    for (const t of texts) {
      if (!t.active) continue;
      t.life -= dt;
      t.y -= 34 * dt;
      if (t.life <= 0) t.active = false;
    }

    return events;
  }

  return { state, reset, step };
}
