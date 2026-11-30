// Keyboard and pointer input. Held keys give a movement vector; one-shot
// presses (start, pause, build, eat) are queued as bit flags and taken once
// by the loop, so a press between two frames is never lost and never counted
// twice. Pointer clicks are queued with their logical field coordinates and
// taken the same way.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_BUILD_FIRE = 4;
export const ACTION_BUILD_SHELTER = 8;
export const ACTION_EAT_BERRY = 16;
export const ACTION_EAT_MEAT = 32;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const FIRE = new Set(['Digit1']);
const SHELTER = new Set(['Digit2']);
const EAT_BERRY = new Set(['KeyQ']);
const EAT_MEAT = new Set(['KeyE']);

/**
 * `toLogical(clientX, clientY)` converts a pointer position to the game's
 * 1280x720 logical coordinates (the renderer owns the scale).
 */
export function createInput(target, toLogical) {
  const held = { up: false, down: false, left: false, right: false };
  let actions = 0;
  const clicks = [];

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (FIRE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_BUILD_FIRE;
    } else if (SHELTER.has(event.code)) {
      if (!event.repeat) actions |= ACTION_BUILD_SHELTER;
    } else if (EAT_BERRY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_EAT_BERRY;
    } else if (EAT_MEAT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_EAT_MEAT;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.up = false;
    held.down = false;
    held.left = false;
    held.right = false;
  });
  target.addEventListener('pointerdown', (event) => {
    const point = toLogical(event.clientX, event.clientY);
    clicks.push(point);
  });

  return {
    /** Movement vector in [-1, 1] each way, from the keys currently held. */
    move() {
      return {
        x: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        y: (held.down ? 1 : 0) - (held.up ? 1 : 0),
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Clicks since the last call, in logical field coordinates. */
    takeClicks() {
      if (clicks.length === 0) return clicks;
      const taken = clicks.slice();
      clicks.length = 0;
      return taken;
    },
  };
}
