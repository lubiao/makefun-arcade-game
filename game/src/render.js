// All drawing: the neon field, the ship, the blooms, the HUD and the screens.
// draw() is pure given (state, screen, best, time): the same state always paints
// the same frame, so staged screenshots are reproducible.
import { BLOOM, FIELD, PALETTE, FONT } from './config.js';
import { KIND_DART, KIND_HEX, KIND_SHARD, KIND_SPLIT } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

const POWER_LABEL = { shield: 'S', rapid: 'R', spread: 'W', life: '♥' };
const POWER_COLOUR = { shield: '#4fc3f7', rapid: '#ffb02e', spread: '#b06bff', life: '#4ff2e4' };

function polygon(ctx, x, y, radius, sides, angle) {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = angle + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function shipPath(ctx, x, y, angle, radius) {
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(angle) * radius * 1.4, y + Math.sin(angle) * radius * 1.4);
  ctx.lineTo(x + Math.cos(angle + 2.5) * radius, y + Math.sin(angle + 2.5) * radius);
  ctx.lineTo(x + Math.cos(angle + Math.PI) * radius * 0.6, y + Math.sin(angle + Math.PI) * radius * 0.6);
  ctx.lineTo(x + Math.cos(angle - 2.5) * radius, y + Math.sin(angle - 2.5) * radius);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  // Background: three nebula blobs and 110 stars, painted once to an offscreen canvas.
  const bg = document.createElement('canvas');
  bg.width = FIELD.width;
  bg.height = FIELD.height;
  {
    const b = bg.getContext('2d');
    b.fillStyle = PALETTE.backdrop;
    b.fillRect(0, 0, FIELD.width, FIELD.height);
    const blobs = [
      { x: 220, y: 160, r: 340, c: PALETTE.nebulaA },
      { x: 1080, y: 120, r: 300, c: PALETTE.nebulaB },
      { x: 900, y: 620, r: 360, c: PALETTE.nebulaC },
    ];
    for (const blob of blobs) {
      const g = b.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.r);
      g.addColorStop(0, blob.c);
      g.addColorStop(1, 'rgba(7,6,15,0)');
      b.fillStyle = g;
      b.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    // Stars: fixed positions from a cheap hash so the backdrop never changes.
    for (let i = 0; i < 110; i += 1) {
      const h = Math.sin(i * 127.1 + 311.7) * 43758.5453;
      const x = (h - Math.floor(h)) * FIELD.width;
      const h2 = Math.sin(i * 269.5 + 183.3) * 28001.8384;
      const y = (h2 - Math.floor(h2)) * FIELD.height;
      const r = 0.6 + ((h * 7.3) % 1 + 1) * 0.9;
      b.fillStyle = PALETTE.star;
      b.globalAlpha = 0.35 + ((h2 * 3.1) % 1 + 1) * 0.3;
      b.beginPath();
      b.arc(x, y, r, 0, Math.PI * 2);
      b.fill();
    }
    b.globalAlpha = 1;
  }

  function drawBloom(b) {
    const def = BLOOM[b.kind];
    const hpFrac = b.hp / def.hp;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.shadowColor = def.colour;
    ctx.shadowBlur = 18;
    ctx.fillStyle = def.colour;
    ctx.globalAlpha = 0.16 + 0.2 * hpFrac;
    polygon(ctx, 0, 0, b.radius, def.sides, 0);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = def.colour;
    ctx.lineWidth = 2.5;
    polygon(ctx, 0, 0, b.radius, def.sides, 0);
    ctx.stroke();
    // Inner core brightens with remaining health.
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.25 + 0.55 * hpFrac;
    polygon(ctx, 0, 0, b.radius * 0.34, def.sides, 0.5);
    ctx.fill();
    ctx.restore();
  }

  function drawShip(p, time) {
    if (p.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) return; // blink while invulnerable
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.shadowColor = PALETTE.player;
    ctx.shadowBlur = 20;
    ctx.fillStyle = PALETTE.player;
    shipPath(ctx, 0, 0, p.angle, 14);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.playerCore;
    ctx.beginPath();
    ctx.arc(Math.cos(p.angle) * 5, Math.sin(p.angle) * 5, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawHud(state, time) {
    const p = state.player;
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    // Score, top centre.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText('SCORE', FIELD.width / 2, 30);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 34px ${FONT}`;
    ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 64);
    // Combo, under the score.
    if (state.combo >= 2) {
      const frac = Math.max(0, state.comboTimer / 2.5);
      ctx.fillStyle = '#f2c94c';
      ctx.font = `800 18px ${FONT}`;
      ctx.fillText(`COMBO x${state.combo}`, FIELD.width / 2, 90);
      ctx.fillStyle = 'rgba(242,201,76,0.35)';
      ctx.fillRect(FIELD.width / 2 - 50, 98, 100, 4);
      ctx.fillStyle = '#f2c94c';
      ctx.fillRect(FIELD.width / 2 - 50, 98, 100 * frac, 4);
    }
    // Lives, top left: little ships.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText('SHIPS', 24, 30);
    for (let i = 0; i < state.lives; i += 1) {
      ctx.save();
      ctx.translate(34 + i * 30, 52);
      ctx.fillStyle = PALETTE.player;
      ctx.shadowColor = PALETTE.player;
      ctx.shadowBlur = 8;
      shipPath(ctx, 0, 0, -Math.PI / 2, 10);
      ctx.fill();
      ctx.restore();
    }
    // Wave, top right.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText('WAVE', FIELD.width - 24, 30);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 34px ${FONT}`;
    ctx.fillText(String(state.wave), FIELD.width - 24, 64);
    // Active power-ups, bottom left, with time bars.
    let py = FIELD.height - 24;
    const powers = [];
    if (state.shield) powers.push(['SHIELD', '#4fc3f7', 1]);
    if (state.rapidTimer > 0) powers.push(['RAPID', '#ffb02e', state.rapidTimer / 8]);
    if (state.spreadTimer > 0) powers.push(['SPREAD', '#b06bff', state.spreadTimer / 10]);
    ctx.textAlign = 'left';
    for (const [label, colour, frac] of powers) {
      ctx.fillStyle = colour;
      ctx.font = `700 15px ${FONT}`;
      ctx.fillText(label, 24, py);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(110, py - 11, 90, 5);
      ctx.fillStyle = colour;
      ctx.fillRect(110, py - 11, 90 * Math.max(0, Math.min(1, frac)), 5);
      py -= 26;
    }
    // Wave banner.
    if (state.bannerTimer > 0 && state.waveState !== 'fighting') {
      const alpha = Math.min(1, state.bannerTimer / 0.4);
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.font = `800 54px ${FONT}`;
      ctx.shadowColor = PALETTE.accent;
      ctx.shadowBlur = 30;
      const label = state.waveState === 'clear' ? `WAVE ${state.wave} CLEAR` : `WAVE ${state.wave}`;
      ctx.fillText(label, FIELD.width / 2, FIELD.height / 2 - 120);
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
    void time;
    void p;
    ctx.restore();
  }

  function drawWorld(state, time) {
    ctx.save();
    if (state.shake > 0.5) {
      const s = state.shake;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    for (const p of state.powers) {
      if (!p.active) continue;
      const pulse = 0.7 + 0.3 * Math.sin(time * 6 + p.x);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.globalAlpha = pulse;
      ctx.shadowColor = POWER_COLOUR[p.kind];
      ctx.shadowBlur = 16;
      ctx.fillStyle = POWER_COLOUR[p.kind];
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0a0a14';
      ctx.font = `800 16px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(POWER_LABEL[p.kind], 0, 1);
      ctx.restore();
    }
    for (const b of state.blooms) if (b.active) drawBloom(b);
    for (const b of state.bullets) {
      if (!b.active) continue;
      ctx.save();
      ctx.strokeStyle = PALETTE.bullet;
      ctx.shadowColor = PALETTE.bullet;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
    }
    if (state.player.alive) drawShip(state.player, time);
    if (state.shield && state.player.alive) {
      ctx.save();
      ctx.translate(state.player.x, state.player.y);
      ctx.strokeStyle = 'rgba(79,195,247,0.85)';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#4fc3f7';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(0, 0, 26 + 2 * Math.sin(time * 5), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const p of state.particles) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const t of state.texts) {
      if (!t.active) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life / 0.5));
      ctx.fillStyle = t.colour;
      ctx.font = `800 ${t.size}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t.str, t.x, t.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function overlay(title, lines, accent) {
    ctx.save();
    ctx.fillStyle = 'rgba(7,6,15,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 34;
    ctx.font = `800 72px ${FONT}`;
    ctx.fillText(title, FIELD.width / 2, FIELD.height / 2 - 90);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.text;
    let y = FIELD.height / 2 - 10;
    for (const line of lines) {
      ctx.font = line.big ? `800 30px ${FONT}` : `500 20px ${FONT}`;
      ctx.fillStyle = line.colour ?? PALETTE.text;
      ctx.fillText(line.text, FIELD.width / 2, y);
      y += line.big ? 44 : 32;
    }
    ctx.restore();
  }

  function draw(state, screen, best, time) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    ctx.drawImage(bg, 0, 0);
    drawWorld(state, time);
    if (screen === SCREEN_TITLE) {
      overlay('VOIDBLOOM', [
        { text: 'a neon arena shooter', colour: PALETTE.muted },
        { text: '' },
        { text: 'WASD / arrows to fly  ·  mouse to aim  ·  click or Space to fire' },
        { text: 'Blast the blooms, chain combos, grab power-ups, survive the waves' },
        { text: '' },
        { text: `BEST  ${String(best).padStart(6, '0')}`, big: true, colour: '#f2c94c' },
        { text: '' },
        { text: 'CLICK OR PRESS ENTER TO START', big: true },
      ], PALETTE.accent);
      return;
    }
    drawHud(state, time);
    if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', [
        { text: 'press P or click to resume' },
        { text: 'M mutes the sound' },
      ], PALETTE.muted);
    } else if (screen === SCREEN_OVER) {
      overlay('GAME OVER', [
        { text: `FINAL SCORE  ${String(state.score).padStart(6, '0')}`, big: true, colour: '#f2c94c' },
        { text: `BEST  ${String(best).padStart(6, '0')}`, big: true },
        { text: `WAVE REACHED  ${state.wave}   ·   BLOOMS DOWN  ${state.kills}` },
        { text: '' },
        { text: 'PRESS R OR CLICK TO PLAY AGAIN', big: true },
      ], PALETTE.accent);
    }
  }

  return { draw };
}
