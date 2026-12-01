// VOIDBLOOM renderer: draws the world onto a 1280x720 canvas with neon
// strokes and glow. It only reads simulation state; every gameplay number
// it shows (score, lives, wave, combo) comes straight from the world.

import {
  ARENA_HEIGHT,
  ARENA_MARGIN,
  ARENA_WIDTH,
  PALETTE,
  POWERUP_RADIUS,
  SHIP_RADIUS,
} from './config.js';
import { createRandom } from './random.js';

const STARFIELD = buildStarfield();
const FONT_STACK = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

/** Fixed star layout so the backdrop is identical on every load. */
function buildStarfield() {
  const rng = createRandom(20261201);
  const stars = [];
  for (let i = 0; i < 150; i++) {
    stars.push({
      x: rng.range(0, ARENA_WIDTH),
      y: rng.range(0, ARENA_HEIGHT),
      size: rng.range(0.7, 2.1),
      twinkle: rng.angle(),
    });
  }
  return stars;
}

/** Draws one full frame for the given screen. */
export function drawScene(ctx, world, view) {
  ctx.save();
  drawBackdrop(ctx, world.time);
  if (world.shake > 0.2) {
    const magnitude = world.shake;
    ctx.translate(Math.sin(world.time * 91) * magnitude, Math.cos(world.time * 83) * magnitude);
  }
  drawPowerups(ctx, world);
  drawEnemies(ctx, world);
  drawBullets(ctx, world);
  if (!world.gameOver) drawShip(ctx, world);
  drawParticles(ctx, world);
  drawFloaters(ctx, world);
  ctx.restore();
  drawArenaEdge(ctx);
  if (view.screen === 'playing' && world.ship.lives === 1 && !world.gameOver) drawLowLifePulse(ctx, world);
  drawHud(ctx, world, view);
  if (view.screen === 'title') drawTitle(ctx, world, view);
  else if (view.screen === 'gameover') drawGameOver(ctx, world, view);
  else if (view.screen === 'paused') drawPaused(ctx);
  else if (world.waveState === 'banner') drawWaveBanner(ctx, world);
}

function drawBackdrop(ctx, time) {
  const gradient = ctx.createLinearGradient(0, 0, 0, ARENA_HEIGHT);
  gradient.addColorStop(0, PALETTE.backgroundTop);
  gradient.addColorStop(1, PALETTE.backgroundBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = ARENA_MARGIN; x <= ARENA_WIDTH - ARENA_MARGIN; x += 64) {
    ctx.moveTo(x, ARENA_MARGIN);
    ctx.lineTo(x, ARENA_HEIGHT - ARENA_MARGIN);
  }
  for (let y = ARENA_MARGIN; y <= ARENA_HEIGHT - ARENA_MARGIN; y += 64) {
    ctx.moveTo(ARENA_MARGIN, y);
    ctx.lineTo(ARENA_WIDTH - ARENA_MARGIN, y);
  }
  ctx.stroke();
  for (const star of STARFIELD) {
    const alpha = 0.35 + 0.3 * Math.sin(time * 1.7 + star.twinkle);
    ctx.fillStyle = `rgba(190, 230, 255, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  const vignette = ctx.createRadialGradient(ARENA_WIDTH / 2, ARENA_HEIGHT / 2, ARENA_HEIGHT * 0.42, ARENA_WIDTH / 2, ARENA_HEIGHT / 2, ARENA_HEIGHT * 0.95);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
}

function drawArenaEdge(ctx) {
  ctx.save();
  ctx.strokeStyle = PALETTE.arenaEdge;
  ctx.lineWidth = 3;
  ctx.shadowColor = PALETTE.arenaEdge;
  ctx.shadowBlur = 14;
  ctx.strokeRect(ARENA_MARGIN, ARENA_MARGIN, ARENA_WIDTH - ARENA_MARGIN * 2, ARENA_HEIGHT - ARENA_MARGIN * 2);
  ctx.restore();
}

/** Red edge pulse on the last life, so danger reads at a glance. */
function drawLowLifePulse(ctx, world) {
  const alpha = 0.16 + 0.12 * Math.sin(world.time * 5);
  ctx.save();
  ctx.strokeStyle = `rgba(255, 93, 122, ${alpha.toFixed(3)})`;
  ctx.lineWidth = 10;
  ctx.strokeRect(ARENA_MARGIN + 5, ARENA_MARGIN + 5, ARENA_WIDTH - ARENA_MARGIN * 2 - 10, ARENA_HEIGHT - ARENA_MARGIN * 2 - 10);
  ctx.restore();
}

function polygonPath(ctx, x, y, radius, sides, rotation) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const angle = rotation + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawShip(ctx, world) {
  const ship = world.ship;
  const blinking = ship.invulnerable > 0 && Math.floor(world.time * 14) % 2 === 0;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  if (ship.shieldTimer > 0) {
    ctx.strokeStyle = PALETTE.shield;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = PALETTE.shield;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(0, 0, SHIP_RADIUS + 9 + Math.sin(world.time * 6) * 1.6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.rotate(ship.angle);
  ctx.globalAlpha = blinking ? 0.35 : 1;
  if (ship.thrusting) {
    const flame = 12 + Math.sin(world.time * 42) * 4;
    ctx.fillStyle = '#ffb347';
    ctx.shadowColor = '#ffb347';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(-SHIP_RADIUS + 2, -5);
    ctx.lineTo(-SHIP_RADIUS - flame, 0);
    ctx.lineTo(-SHIP_RADIUS + 2, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(20, 60, 90, 0.9)';
  ctx.strokeStyle = PALETTE.ship;
  ctx.lineWidth = 2.4;
  ctx.shadowColor = PALETTE.ship;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(SHIP_RADIUS + 5, 0);
  ctx.lineTo(-SHIP_RADIUS, -SHIP_RADIUS * 0.78);
  ctx.lineTo(-SHIP_RADIUS * 0.45, 0);
  ctx.lineTo(-SHIP_RADIUS, SHIP_RADIUS * 0.78);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.shipCore;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(2, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255, 230, 109, 0.4)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  ctx.moveTo(SHIP_RADIUS + 12, 0);
  ctx.lineTo(SHIP_RADIUS + 52, 0);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawEnemies(ctx, world) {
  for (const enemy of world.enemies) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    const color = PALETTE[enemy.kind];
    ctx.strokeStyle = color;
    ctx.fillStyle = 'rgba(10, 8, 28, 0.85)';
    ctx.lineWidth = 2.6;
    ctx.shadowColor = color;
    ctx.shadowBlur = 15;
    if (enemy.kind === 'bloom') {
      polygonPath(ctx, 0, 0, enemy.radius, 6, enemy.rotation);
      ctx.fill();
      ctx.stroke();
      polygonPath(ctx, 0, 0, enemy.radius * 0.5, 6, -enemy.rotation * 1.4);
      ctx.stroke();
    } else if (enemy.kind === 'dart') {
      const heading = Math.atan2(enemy.vy, enemy.vx);
      ctx.rotate(heading);
      ctx.beginPath();
      ctx.moveTo(enemy.radius + 6, 0);
      ctx.lineTo(-enemy.radius, -enemy.radius * 0.7);
      ctx.lineTo(-enemy.radius * 0.4, 0);
      ctx.lineTo(-enemy.radius, enemy.radius * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (enemy.kind === 'split') {
      polygonPath(ctx, 0, 0, enemy.radius, 5, enemy.rotation);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      for (let i = 0; i < 3; i++) {
        const angle = enemy.rotation * 1.6 + (i / 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * enemy.radius * 0.45, Math.sin(angle) * enemy.radius * 0.45, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      if (enemy.hitPoints === 1) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-enemy.radius * 0.6, -enemy.radius * 0.4);
        ctx.lineTo(0, 0);
        ctx.lineTo(enemy.radius * 0.5, enemy.radius * 0.6);
        ctx.stroke();
      }
    } else {
      polygonPath(ctx, 0, 0, enemy.radius, 3, enemy.rotation * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawBullets(ctx, world) {
  ctx.save();
  ctx.strokeStyle = PALETTE.bullet;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.shadowColor = PALETTE.bullet;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  for (const bullet of world.bullets) {
    const speed = Math.hypot(bullet.vx, bullet.vy) || 1;
    ctx.moveTo(bullet.x - (bullet.vx / speed) * 9, bullet.y - (bullet.vy / speed) * 9);
    ctx.lineTo(bullet.x, bullet.y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawPowerups(ctx, world) {
  const glyphs = { shield: 'S', rapid: 'R', spread: 'W', life: '+' };
  for (const powerup of world.powerups) {
    const blink = powerup.life < 2.5 && Math.floor(world.time * 8) % 2 === 0;
    if (blink) continue;
    const color = PALETTE[powerup.kind];
    const pulse = 1 + Math.sin(world.time * 5 + powerup.pulse) * 0.1;
    ctx.save();
    ctx.translate(powerup.x, powerup.y);
    ctx.strokeStyle = color;
    ctx.fillStyle = 'rgba(6, 16, 30, 0.9)';
    ctx.lineWidth = 2.4;
    ctx.shadowColor = color;
    ctx.shadowBlur = 15;
    polygonPath(ctx, 0, 0, POWERUP_RADIUS * pulse, 4, world.time * 1.8 + powerup.pulse);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = `bold 13px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyphs[powerup.kind], 0, 1);
    ctx.restore();
  }
}

function drawParticles(ctx, world) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const particle of world.particles) {
    const alpha = Math.max(0, particle.life / particle.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size * alpha + 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFloaters(ctx, world) {
  ctx.save();
  ctx.font = `bold 17px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  for (const floater of world.floaters) {
    ctx.globalAlpha = Math.max(0, floater.life / floater.maxLife);
    ctx.fillStyle = floater.color;
    ctx.shadowColor = floater.color;
    ctx.shadowBlur = 8;
    ctx.fillText(floater.text, floater.x, floater.y);
  }
  ctx.restore();
}

function drawHud(ctx, world, view) {
  ctx.save();
  ctx.fillStyle = 'rgba(3, 6, 20, 0.55)';
  ctx.fillRect(ARENA_MARGIN, ARENA_MARGIN, ARENA_WIDTH - ARENA_MARGIN * 2, 58);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = `bold 13px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.fillText('SCORE', ARENA_WIDTH / 2, ARENA_MARGIN + 14);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 30px ${FONT_STACK}`;
  ctx.shadowColor = PALETTE.arenaEdge;
  ctx.shadowBlur = 10;
  ctx.fillText(String(world.score).padStart(6, '0'), ARENA_WIDTH / 2, ARENA_MARGIN + 40);
  ctx.shadowBlur = 0;
  if (world.combo > 1) {
    ctx.fillStyle = '#ffe66d';
    ctx.font = `bold 16px ${FONT_STACK}`;
    ctx.fillText(`COMBO x${world.multiplier} · ${world.combo}`, ARENA_WIDTH / 2, ARENA_MARGIN + 74);
    const barWidth = 150;
    const fraction = Math.max(0, world.comboTimer / 2.3);
    ctx.fillStyle = 'rgba(255, 230, 109, 0.25)';
    ctx.fillRect(ARENA_WIDTH / 2 - barWidth / 2, ARENA_MARGIN + 86, barWidth, 5);
    ctx.fillStyle = '#ffe66d';
    ctx.fillRect(ARENA_WIDTH / 2 - barWidth / 2, ARENA_MARGIN + 86, barWidth * fraction, 5);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = `bold 13px ${FONT_STACK}`;
  ctx.fillText('LIVES', ARENA_MARGIN + 14, ARENA_MARGIN + 14);
  for (let i = 0; i < world.ship.lives; i++) {
    drawLifeIcon(ctx, ARENA_MARGIN + 22 + i * 26, ARENA_MARGIN + 40);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.dimText;
  ctx.fillText('WAVE', ARENA_WIDTH - ARENA_MARGIN - 14, ARENA_MARGIN + 14);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 28px ${FONT_STACK}`;
  ctx.fillText(String(world.wave), ARENA_WIDTH - ARENA_MARGIN - 14, ARENA_MARGIN + 40);
  ctx.font = `bold 12px ${FONT_STACK}`;
  ctx.fillStyle = PALETTE.dimText;
  ctx.fillText(`BEST ${view.best}`, ARENA_WIDTH - ARENA_MARGIN - 14, ARENA_MARGIN + 74);
  drawActiveEffects(ctx, world);
  if (view.muted) {
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.dimText;
    ctx.font = `bold 12px ${FONT_STACK}`;
    ctx.fillText('MUTED (M)', ARENA_MARGIN + 14, ARENA_HEIGHT - ARENA_MARGIN - 14);
  }
  ctx.restore();
}

function drawLifeIcon(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  ctx.strokeStyle = PALETTE.ship;
  ctx.fillStyle = 'rgba(20, 60, 90, 0.9)';
  ctx.lineWidth = 1.8;
  ctx.shadowColor = PALETTE.ship;
  ctx.shadowBlur = 7;
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-7, -6);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-7, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawActiveEffects(ctx, world) {
  const effects = [];
  if (world.ship.shieldTimer > 0) effects.push(['SHIELD', PALETTE.shield, world.ship.shieldTimer]);
  if (world.ship.rapidTimer > 0) effects.push(['RAPID', PALETTE.rapid, world.ship.rapidTimer]);
  if (world.ship.spreadTimer > 0) effects.push(['SPREAD', PALETTE.spread, world.ship.spreadTimer]);
  ctx.textAlign = 'left';
  ctx.font = `bold 12px ${FONT_STACK}`;
  effects.forEach(([label, color, seconds], index) => {
    ctx.fillStyle = color;
    ctx.fillText(`${label} ${seconds.toFixed(0)}s`, ARENA_MARGIN + 14, ARENA_MARGIN + 74 + index * 17);
  });
}

function drawWaveBanner(ctx, world) {
  const alpha = Math.min(1, world.bannerTimer / 0.4, (1.6 - world.bannerTimer) / 0.25 + 0.2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 54px ${FONT_STACK}`;
  ctx.shadowColor = PALETTE.arenaEdge;
  ctx.shadowBlur = 22;
  ctx.fillText(`WAVE ${world.wave}`, ARENA_WIDTH / 2, ARENA_HEIGHT / 2 - 20);
  ctx.font = `bold 17px ${FONT_STACK}`;
  ctx.fillStyle = PALETTE.dimText;
  ctx.shadowBlur = 0;
  ctx.fillText(waveHint(world.wave), ARENA_WIDTH / 2, ARENA_HEIGHT / 2 + 24);
  ctx.restore();
}

function waveHint(wave) {
  if (wave === 1) return 'Shatter the blooms. Chain kills to raise your multiplier.';
  if (wave === 2) return 'Darts hunt you down. Keep moving.';
  if (wave === 3) return 'Splits burst into shards. Finish them at range.';
  return 'The void blooms faster. Risk pays: close kills feed the combo.';
}

function drawTitle(ctx, world, view) {
  ctx.save();
  ctx.fillStyle = 'rgba(2, 4, 14, 0.62)';
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff4fd8';
  ctx.font = `bold 92px ${FONT_STACK}`;
  ctx.shadowColor = '#ff4fd8';
  ctx.shadowBlur = 30;
  ctx.fillText('VOIDBLOOM', ARENA_WIDTH / 2, 196);
  ctx.fillStyle = PALETTE.arenaEdge;
  ctx.font = `bold 21px ${FONT_STACK}`;
  ctx.shadowColor = PALETTE.arenaEdge;
  ctx.shadowBlur = 12;
  ctx.fillText('N E O N   A R E N A   S H O O T E R', ARENA_WIDTH / 2, 238);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.text;
  ctx.font = `17px ${FONT_STACK}`;
  const lines = [
    'WASD or arrow keys — thrust with inertia',
    'Mouse — aim · Hold mouse or Space — fire',
    'Chain kills to build your combo multiplier',
    'Grab S shield · R rapid · W spread · + extra life',
    'P pause · M mute · R restart after game over',
  ];
  lines.forEach((line, index) => {
    ctx.fillText(line, ARENA_WIDTH / 2, 306 + index * 30);
  });
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffe66d';
  ctx.font = `bold 24px ${FONT_STACK}`;
  ctx.shadowColor = '#ffe66d';
  ctx.shadowBlur = 14;
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', ARENA_WIDTH / 2, 512);
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = `15px ${FONT_STACK}`;
  ctx.fillText(`Best score this session: ${view.best}`, ARENA_WIDTH / 2, 556);
  ctx.restore();
}

function drawGameOver(ctx, world, view) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 2, 10, 0.66)';
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5d7a';
  ctx.font = `bold 84px ${FONT_STACK}`;
  ctx.shadowColor = '#ff5d7a';
  ctx.shadowBlur = 28;
  ctx.fillText('GAME OVER', ARENA_WIDTH / 2, 224);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = `bold 16px ${FONT_STACK}`;
  ctx.fillText('FINAL SCORE', ARENA_WIDTH / 2, 282);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 64px ${FONT_STACK}`;
  ctx.shadowColor = PALETTE.arenaEdge;
  ctx.shadowBlur = 16;
  ctx.fillText(String(world.score).padStart(6, '0'), ARENA_WIDTH / 2, 340);
  ctx.shadowBlur = 0;
  ctx.font = `18px ${FONT_STACK}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`Reached wave ${world.wave} · ${world.kills} blooms shattered`, ARENA_WIDTH / 2, 398);
  ctx.fillStyle = PALETTE.dimText;
  ctx.fillText(`Best score this session: ${view.best}`, ARENA_WIDTH / 2, 430);
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffe66d';
  ctx.font = `bold 23px ${FONT_STACK}`;
  ctx.shadowColor = '#ffe66d';
  ctx.shadowBlur = 12;
  ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', ARENA_WIDTH / 2, 500);
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(2, 4, 14, 0.55)';
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 56px ${FONT_STACK}`;
  ctx.shadowColor = PALETTE.arenaEdge;
  ctx.shadowBlur = 18;
  ctx.fillText('PAUSED', ARENA_WIDTH / 2, ARENA_HEIGHT / 2 - 8);
  ctx.font = `17px ${FONT_STACK}`;
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.dimText;
  ctx.fillText('Press P to resume', ARENA_WIDTH / 2, ARENA_HEIGHT / 2 + 36);
  ctx.restore();
}
