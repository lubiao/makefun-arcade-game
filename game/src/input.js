// VOIDBLOOM input: keyboard thrust, mouse aim and fire, plus one-shot
// presses (start, pause, mute, restart) that main.js polls each frame.

import { ARENA_HEIGHT, ARENA_WIDTH } from './config.js';

const THRUST_KEYS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
};

/** Creates the input tracker and wires it to the window and canvas. */
export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const state = {
    aimX: ARENA_WIDTH / 2,
    aimY: ARENA_HEIGHT / 3,
    mouseDown: false,
    pointerSeen: false,
  };

  function toArenaCoords(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = ARENA_WIDTH / rect.width;
    const scaleY = ARENA_HEIGHT / rect.height;
    state.aimX = (event.clientX - rect.left) * scaleX;
    state.aimY = (event.clientY - rect.top) * scaleY;
    state.pointerSeen = true;
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
    state.mouseDown = false;
  });
  canvas.addEventListener('mousemove', toArenaCoords);
  canvas.addEventListener('mousedown', (event) => {
    toArenaCoords(event);
    state.mouseDown = true;
    pressed.add('MousePrimary');
  });
  window.addEventListener('mouseup', () => {
    state.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function axisHeld(codes) {
    return codes.some((code) => held.has(code)) ? 1 : 0;
  }

  return {
    /** Snapshot for one simulation step: thrust vector, aim point, firing. */
    snapshot() {
      return {
        moveX: axisHeld(THRUST_KEYS.right) - axisHeld(THRUST_KEYS.left),
        moveY: axisHeld(THRUST_KEYS.down) - axisHeld(THRUST_KEYS.up),
        aimX: state.aimX,
        aimY: state.aimY,
        firing: state.mouseDown || held.has('Space'),
      };
    },
    /** True once per physical press of a code, then consumed. */
    consumePress(code) {
      if (!pressed.has(code)) return false;
      pressed.delete(code);
      return true;
    },
    /** Any of several codes pressed since the last frame; consumes them. */
    consumeAnyPress(codes) {
      let hit = false;
      for (const code of codes) {
        if (pressed.has(code)) {
          pressed.delete(code);
          hit = true;
        }
      }
      return hit;
    },
    /** Drops stale presses, e.g. right after a screen change. */
    clearPresses() {
      pressed.clear();
    },
  };
}
