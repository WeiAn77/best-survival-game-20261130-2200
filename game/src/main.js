// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. Screens: title,
// play, paused, game over and victory. Sounds are synthesised (WebAudio).
//
// ?seed=N fixes the vale. ?shot=start|play|build|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_DAYS_KEY, BEST_KEY, PLAYER, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CRAFT, EVENT_DAWN, EVENT_DENIED, EVENT_DUSK, EVENT_EAT, EVENT_GATHER, EVENT_HURT, EVENT_OVER, EVENT_SWING, EVENT_WIN, EVENT_WOLF_DIE } from './world.js';
import {
  ACTION_ATTACK,
  ACTION_CONFIRM,
  ACTION_COOK,
  ACTION_CRAFT_FIRE,
  ACTION_CRAFT_SPEAR,
  ACTION_CRAFT_WALL,
  ACTION_EAT,
  ACTION_MUTE,
  ACTION_PAUSE,
  createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest(key) {
  try {
    return Number.parseInt(window.localStorage.getItem(key) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, scene.bestDays, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (cx, cy) => renderer.toField(cx, cy));
  let screen = SCREEN_TITLE;
  let best = readBest(BEST_KEY);
  let bestDays = readBest(BEST_DAYS_KEY);
  let accumulator = 0;
  let last = performance.now();
  let muted = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    sound.unlock();
    sound.startAmbience();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood and stone before dark.');
  }

  function finishRun() {
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(BEST_KEY, best);
    }
    if (world.state.day > bestDays) {
      bestDays = world.state.day;
      saveBest(BEST_DAYS_KEY, bestDays);
    }
  }

  function endGame(won) {
    finishRun();
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (won) sound.win();
    else sound.lose();
    sound.stopAmbience();
    announce(won ? `Victory! Score ${world.state.score}.` : `Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_GATHER) sound.chop();
    if (events & EVENT_SWING) sound.swing();
    if (events & EVENT_HURT) sound.hurt();
    if (events & EVENT_WOLF_DIE) sound.wolfDie();
    if (events & EVENT_EAT) sound.eat();
    if (events & EVENT_CRAFT) sound.craft();
    if (events & EVENT_DENIED) sound.denied();
    if (events & EVENT_DAWN) sound.dawn();
    if (events & EVENT_DUSK) sound.howl();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = !muted;
      sound.setMuted(muted);
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY && screen !== SCREEN_PAUSED) return;
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (screen === SCREEN_PLAY) {
      const worldActions =
        (actions & ACTION_ATTACK ? 1 : 0) |
        (actions & ACTION_EAT ? 2 : 0) |
        (actions & ACTION_CRAFT_FIRE ? 16 : 0) |
        (actions & ACTION_CRAFT_WALL ? 32 : 0) |
        (actions & ACTION_CRAFT_SPEAR ? 64 : 0) |
        (actions & ACTION_COOK ? 128 : 0);
      pendingActions |= worldActions;
    }
  }

  let pendingActions = 0;

  function step() {
    if (screen === SCREEN_TITLE) return;
    const dir = input.direction();
    const aim = input.mouse.inside ? input.mouse : { x: world.state.player.x, y: world.state.player.y - 60 };
    const events = world.step(STEP, dir, aim, pendingActions);
    pendingActions = 0;
    handleEvents(events);
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
    else if (events & EVENT_HURT) {
      announce(`A wolf bit you! Health ${Math.round(world.state.player.hp)}.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, bestDays, muted);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Wildlight. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
