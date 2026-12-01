// The screenshot scenes behind ?shot=start|play|action|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (chase the nearest bloom, keep clear of close ones, fire always), so the
// frame is what a real game looks like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 22;
const ACTION_WAVE = 3;
const ACTION_EXTRA_SECONDS = 4;
const END_PLAY_SECONDS = 14;
const END_LIMIT_SECONDS = 300;

/** Steer the ship: chase the nearest bloom, back off when one gets too close. */
function autopilot(state) {
  const p = state.player;
  let target = null;
  let targetD2 = Infinity;
  for (const b of state.blooms) {
    if (!b.active) continue;
    const dx = b.x - p.x;
    const dy = b.y - p.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < targetD2) { targetD2 = d2; target = b; }
  }
  if (target === null) {
    return { thrust: { x: 0, y: 0 }, aim: { x: FIELD.width / 2, y: FIELD.height / 2 - 100 }, firing: false };
  }
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const d = Math.sqrt(targetD2) || 1;
  // Too close: back away. Otherwise close in, but never hug the walls.
  let tx = dx / d;
  let ty = dy / d;
  if (d < 140) { tx = -tx; ty = -ty; }
  if (p.x < 90) tx = Math.abs(tx);
  if (p.x > FIELD.width - 90) tx = -Math.abs(tx);
  if (p.y < 90) ty = Math.abs(ty);
  if (p.y > FIELD.height - 90) ty = -Math.abs(ty);
  const len = Math.hypot(tx, ty) || 1;
  return { thrust: { x: tx / len, y: ty / len }, aim: { x: target.x, y: target.y }, firing: true };
}

const IDLE = { thrust: { x: 0, y: 0 }, aim: { x: FIELD.width / 2, y: FIELD.height / 2 - 100 }, firing: false };

/**
 * Set `world` to the named scene (start, play, action or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'action' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, IDLE, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      if (world.step(STEP, autopilot(world.state), false) & EVENT_OVER) break;
    }
    const over = world.state.lives === 0;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'action') {
    // Play until wave 3, then hand the ship spread shot and rapid fire and let
    // the field fill up: the busiest honest frame the game can show.
    for (let i = 0; i < 150 / STEP; i += 1) {
      if (world.state.wave >= ACTION_WAVE) break;
      if (world.step(STEP, autopilot(world.state), false) & EVENT_OVER) break;
    }
    world.state.spreadTimer = 10;
    world.state.rapidTimer = 8;
    for (let i = 0; i < ACTION_EXTRA_SECONDS / STEP; i += 1) {
      if (world.step(STEP, autopilot(world.state), false) & EVENT_OVER) break;
    }
    const over = world.state.lives === 0;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  // end: play well long enough to earn a score, then stop flying and let the
  // blooms finish the ship, as a careless player would.
  for (let i = 0; i < END_PLAY_SECONDS / STEP; i += 1) {
    if (world.step(STEP, autopilot(world.state), false) & EVENT_OVER) break;
  }
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    if (world.step(STEP, IDLE, false) & EVENT_OVER) break;
  }
  return { screen: SCREEN_OVER, best: world.state.score };
}
