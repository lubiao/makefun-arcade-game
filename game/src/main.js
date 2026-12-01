// VOIDBLOOM entry point: wires input, simulation, rendering and sound
// into one fixed-step loop, owns the title / playing / paused / game-over
// screens, and serves the deterministic ?shot= scenes for screenshots.

import { createAudio } from './audio.js';
import { STEP_SECONDS } from './config.js';
import { createInput } from './input.js';
import { drawScene } from './render.js';
import { SHOT_NAMES, buildShotScene } from './shots.js';
import { createWorld, stepWorld, takeEvents } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotSeed = Number.parseInt(params.get('seed') ?? '1', 10) || 1;

let screen = 'title';
let world = null;
let bestScore = 0;
let accumulator = 0;
let lastTimestamp = 0;

function startRun() {
  world = createWorld(Math.floor(Math.random() * 1000000000) + 1);
  screen = 'playing';
  accumulator = 0;
  input.clearPresses();
  audio.unlock();
  audio.wave();
}

function showTitle() {
  const scene = buildShotScene('title', 7);
  world = scene.world;
  world.ship.invulnerable = 999;
  screen = 'title';
}

function viewState() {
  return { screen, best: bestScore, muted: audio.isMuted() };
}

function playEventSounds(events) {
  for (const event of events) {
    if (event.type === 'shoot') audio.shoot();
    else if (event.type === 'boom') audio.boom();
    else if (event.type === 'chip') audio.chip();
    else if (event.type === 'hit') audio.hit();
    else if (event.type === 'shieldPop') audio.shieldPop();
    else if (event.type === 'pickup') audio.pickup();
    else if (event.type === 'multiplier') audio.pickup();
    else if (event.type === 'wave') audio.wave();
    else if (event.type === 'clear') audio.clear();
    else if (event.type === 'gameover') audio.gameover();
  }
}

function handleScreenKeys() {
  if (input.consumePress('KeyM')) audio.toggleMute();
  if (screen === 'title') {
    if (input.consumeAnyPress(['Enter', 'Space', 'MousePrimary'])) startRun();
  } else if (screen === 'playing') {
    if (input.consumeAnyPress(['KeyP', 'Escape'])) screen = 'paused';
  } else if (screen === 'paused') {
    if (input.consumeAnyPress(['KeyP', 'Escape', 'Enter'])) screen = 'playing';
  } else if (screen === 'gameover') {
    if (input.consumeAnyPress(['KeyR', 'Enter', 'Space', 'MousePrimary'])) startRun();
  }
}

function frame(timestamp) {
  requestAnimationFrame(frame);
  if (lastTimestamp === 0) lastTimestamp = timestamp;
  let elapsed = (timestamp - lastTimestamp) / 1000;
  lastTimestamp = timestamp;
  if (elapsed > 0.25) elapsed = 0.25;
  handleScreenKeys();
  if (screen === 'playing') {
    accumulator += elapsed;
    const snapshot = input.snapshot();
    while (accumulator >= STEP_SECONDS) {
      stepWorld(world, snapshot, STEP_SECONDS);
      accumulator -= STEP_SECONDS;
      playEventSounds(takeEvents(world));
      if (world.gameOver) {
        screen = 'gameover';
        bestScore = Math.max(bestScore, world.score);
        accumulator = 0;
        break;
      }
    }
  } else if (screen === 'title' || screen === 'gameover') {
    accumulator += elapsed;
    const idle = { moveX: 0, moveY: 0, aimX: world.ship.x, aimY: world.ship.y - 100, firing: false };
    while (accumulator >= STEP_SECONDS) {
      stepWorld(world, idle, STEP_SECONDS);
      accumulator -= STEP_SECONDS;
      takeEvents(world);
    }
    if (screen === 'title' && world.gameOver) showTitle();
  }
  drawScene(ctx, world, viewState());
}

function runShotMode(name, seed) {
  const scene = buildShotScene(name, seed);
  world = scene.world;
  screen = scene.screen;
  bestScore = Math.max(bestScore, world.score);
  drawScene(ctx, world, viewState());
  window.__voidbloomReady = true;
  const redraw = () => {
    drawScene(ctx, world, viewState());
    requestAnimationFrame(redraw);
  };
  requestAnimationFrame(redraw);
}

canvas.addEventListener('mousedown', () => audio.unlock());
window.addEventListener('keydown', () => audio.unlock());

if (shotName !== null && SHOT_NAMES.includes(shotName)) {
  runShotMode(shotName, shotSeed);
} else {
  showTitle();
  requestAnimationFrame(frame);
}
