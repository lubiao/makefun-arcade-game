// Keyboard and mouse, reduced to what the world needs: a thrust vector, an aim
// point, whether to fire, and one-shot actions (confirm, pause, mute, restart).
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'fire',
};

export function createInput(canvas) {
  const keys = { up: false, down: false, left: false, right: false, fire: false };
  const mouse = { x: 0, y: 0, down: false, inside: false };
  let actions = 0;

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / Math.max(1, rect.width)),
      y: (event.clientY - rect.top) * (canvas.height / Math.max(1, rect.height)),
    };
  }

  function onKeyDown(event) {
    const mapped = KEYMAP[event.code];
    if (mapped) {
      keys[mapped] = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyM') actions |= ACTION_MUTE;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
  }

  function onKeyUp(event) {
    const mapped = KEYMAP[event.code];
    if (mapped) keys[mapped] = false;
  }

  function onMouseMove(event) {
    const p = canvasPoint(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
  }

  function onMouseDown(event) {
    const p = canvasPoint(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.inside = true;
    actions |= ACTION_CONFIRM;
  }

  function onMouseUp() {
    mouse.down = false;
  }

  function onBlur() {
    for (const key of Object.keys(keys)) keys[key] = false;
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);

  return {
    /** Normalised thrust from the keys: {x, y} each in [-1, 1]. */
    thrust() {
      const x = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const y = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    /** Aim point in field coordinates: the mouse when it has moved, else straight up. */
    aim(fallbackX, fallbackY) {
      return mouse.inside ? { x: mouse.x, y: mouse.y } : { x: fallbackX, y: fallbackY - 100 };
    },
    firing() {
      return keys.fire || mouse.down;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
