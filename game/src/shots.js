// The screenshot scenes behind ?shot=start|play|build|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a simple autopilot (walk to the nearest resource and chop it, build a fire
// when affordable, run from wolves at night), so the frame is what a short
// game really looks like and the same seed always gives the same frame.
import { DAY_LENGTH, DAY_SECONDS, FIELD, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 18;
const BUILD_SECONDS = 100;
const END_LIMIT_SECONDS = 600;

/** Nearest node the autopilot wants: a tree, rock or bush with something left. */
function nearestResource(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  const consider = (x, y, kind, left) => {
    if (left <= 0) return;
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < bestD) {
      bestD = d;
      best = { x, y, kind };
    }
  };
  for (const t of state.trees) consider(t.x, t.y, 'tree', t.chops);
  for (const r of state.rocks) consider(r.x, r.y, 'rock', r.chops);
  for (const b of state.bushes) consider(b.x, b.y, 'bush', b.berries);
  return best;
}

function nearestWolf(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const w of state.wolves) {
    if (w.hp <= 0) continue;
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return { wolf: best, dist: bestD };
}

function autopilot(state, build) {
  const p = state.player;
  const { wolf, dist: wolfDist } = nearestWolf(state);
  // Flee a close wolf; fight it only with a spear and full health.
  if (wolf && wolfDist < 130 && !(p.hasSpear && p.hp > 70)) {
    const a = Math.atan2(p.y - wolf.y, p.x - wolf.x);
    return { move: { x: Math.cos(a), y: Math.sin(a) }, aim: { x: wolf.x, y: wolf.y }, attack: wolfDist < 70 };
  }
  if (build && state.inv.wood >= 5 && state.inv.stone >= 3 && state.structures.filter((s) => s.kind === 'fire').length === 0) {
    return { move: { x: 0, y: 0 }, aim: { x: p.x, y: p.y - 60 }, attack: false, craftFire: true };
  }
  if (build && p.hasSpear === false && state.inv.wood >= 3 && state.inv.stone >= 2 && state.structures.length > 0) {
    return { move: { x: 0, y: 0 }, aim: { x: p.x, y: p.y - 60 }, attack: false, craftSpear: true };
  }
  const target = nearestResource(state);
  if (!target) return { move: { x: 0, y: 0 }, aim: { x: p.x, y: p.y - 60 }, attack: false };
  const d = Math.hypot(target.x - p.x, target.y - p.y);
  const a = Math.atan2(target.y - p.y, target.x - p.x);
  return {
    move: d > 46 ? { x: Math.cos(a), y: Math.sin(a) } : { x: 0, y: 0 },
    aim: { x: target.x, y: target.y },
    attack: d <= 70,
  };
}

function runFor(world, seconds, build) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const s = world.state;
    const act = autopilot(s, build);
    let actions = 0;
    if (act.attack) actions |= 1;
    if (act.craftFire) actions |= 16;
    if (act.craftSpear) actions |= 64;
    // Eat a berry when hungry.
    if (s.player.hunger < 55 && s.inv.berry > 0) actions |= 2;
    const events = world.step(STEP, act.move, act.aim, actions);
    if (events & (EVENT_OVER | EVENT_WIN)) break;
  }
}

/**
 * Set `world` to the named scene (start, play, build or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'build' && name !== 'end') {
    runFor(world, START_SECONDS, false);
    // Title over a calm dawn vale: reset the clock so the sun is up.
    world.state.time = 10;
    return { screen: SCREEN_TITLE, best: 0, bestDays: 0 };
  }
  if (name === 'play') {
    runFor(world, PLAY_SECONDS, false);
    return { screen: SCREEN_PLAY, best: world.state.score, bestDays: 1 };
  }
  if (name === 'build') {
    runFor(world, BUILD_SECONDS, true);
    // By now night has fallen: the campfire, the palisade and the wolves
    // closing in are all in frame. Leave the clock where the sim put it.
    return { screen: SCREEN_PLAY, best: world.state.score, bestDays: 1 };
  }
  // End: a careless pilot that never builds and walks into wolves at night.
  const steps = Math.floor(END_LIMIT_SECONDS / STEP);
  for (let i = 0; i < steps; i += 1) {
    const s = world.state;
    const act = autopilot(s, false);
    let actions = 0;
    if (act.attack) actions |= 1;
    const events = world.step(STEP, act.move, act.aim, actions);
    if (events & (EVENT_OVER | EVENT_WIN)) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score, bestDays: world.state.day };
}
