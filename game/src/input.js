// Keyboard and mouse input. Held keys give a move direction; one-shot
// presses (attack, craft, eat, pause, mute) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost or counted twice.
// The mouse position is tracked in playfield coordinates for aiming.
import { FIELD } from './config.js';

export const ACTION_ATTACK = 1;
export const ACTION_EAT = 2;
export const ACTION_PAUSE = 4;
export const ACTION_MUTE = 8;
export const ACTION_CRAFT_FIRE = 16;
export const ACTION_CRAFT_WALL = 32;
export const ACTION_CRAFT_SPEAR = 64;
export const ACTION_COOK = 128;
export const ACTION_CONFIRM = 256;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const ATTACK_KEYS = new Set(['Space']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas, toField) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  const mouse = { x: FIELD.width / 2, y: FIELD.height / 2, inside: false };

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (ATTACK_KEYS.has(event.code)) {
      // Space both starts (or restarts) the game and swings the tool; the
      // loop ignores the confirm flag while playing, and the attack flag
      // while on a menu screen.
      if (!event.repeat) actions |= ACTION_ATTACK | ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyF') {
      if (!event.repeat) actions |= ACTION_EAT;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (event.code === 'Digit1') {
      if (!event.repeat) actions |= ACTION_CRAFT_FIRE;
    } else if (event.code === 'Digit2') {
      if (!event.repeat) actions |= ACTION_CRAFT_WALL;
    } else if (event.code === 'Digit3') {
      if (!event.repeat) actions |= ACTION_CRAFT_SPEAR;
    } else if (event.code === 'Digit4' || event.code === 'KeyC') {
      if (!event.repeat) actions |= ACTION_COOK;
    } else if (event.code === 'Enter') {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  window.addEventListener('blur', () => {
    up = down = left = right = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toField(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toField(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
    actions |= ACTION_ATTACK;
  });

  return {
    mouse,
    direction() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
