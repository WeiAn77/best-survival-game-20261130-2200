// The game's rules and state, with no drawing and no browser in it: the
// player, the vale's trees/rocks/bushes, wolves, campfires and palisades,
// hunger and health, crafting, day/night, score and win/lose. step() advances
// one fixed step and returns what happened as bit flags, so the caller can
// react (and play sounds) without the world knowing about screens.
import {
  CAMPFIRE_SCARE,
  CRAFT,
  DAY_LENGTH,
  DAY_SECONDS,
  FIELD,
  FOOD,
  PLAYER,
  RESOURCES,
  SCORE,
  WALL_HP,
  WIN_DAY,
  WOLF,
} from './config.js';

export const EVENT_GATHER = 1;
export const EVENT_HURT = 2;
export const EVENT_WOLF_DIE = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;
export const EVENT_DAWN = 32;
export const EVENT_DUSK = 64;
export const EVENT_EAT = 128;
export const EVENT_CRAFT = 256;
export const EVENT_DENIED = 512;
export const EVENT_SWING = 1024;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function scatter(random, count, margin, minGap, placed) {
  const pts = [];
  let guard = 0;
  while (pts.length < count && guard < 4000) {
    guard += 1;
    const x = margin + random() * (FIELD.width - margin * 2);
    const y = 90 + random() * (FIELD.height - 90 - margin);
    let ok = true;
    for (const p of placed) {
      if (dist(x, y, p.x, p.y) < minGap) {
        ok = false;
        break;
      }
    }
    if (ok) {
      pts.push({ x, y });
      placed.push({ x, y });
    }
  }
  return pts;
}

export function createWorld(random) {
  const state = {
    day: 1,
    time: 8, // seconds into the current day (0 = dawn)
    elapsed: 0,
    score: 0,
    kills: 0,
    gathered: 0,
    built: 0,
    over: false,
    won: false,
    toast: '',
    toastTimer: 0,
    shake: 0,
    player: {
      x: FIELD.width / 2,
      y: FIELD.height / 2,
      angle: -Math.PI / 2,
      hp: PLAYER.maxHp,
      hunger: PLAYER.maxHunger,
      attackTimer: 0,
      swingTimer: 0,
      swingAngle: 0,
      hurtTimer: 0,
      hasSpear: false,
    },
    inv: { wood: 0, stone: 0, berry: 0, raw: 0, cooked: 0 },
    trees: [],
    rocks: [],
    bushes: [],
    wolves: [],
    structures: [], // {kind:'fire'|'wall', x, y, hp, lit}
    pickups: [], // {kind:'meat', x, y, vx, vy}
    particles: [], // {x,y,vx,vy,life,maxLife,color,size}
    floats: [], // {x,y,life,text,color}
    grass: [],
    nightSpawned: 0,
    wasNight: false,
  };

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, life: 1.1, text, color });
  }

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      const a = random() * Math.PI * 2;
      const s = speed * (0.4 + random() * 0.8);
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.5 + random() * 0.4,
        maxLife: 0.9,
        color,
        size: 2 + random() * 3,
      });
    }
  }

  function reset() {
    state.day = 1;
    state.time = 8;
    state.elapsed = 0;
    state.score = 0;
    state.kills = 0;
    state.gathered = 0;
    state.built = 0;
    state.over = false;
    state.won = false;
    state.toast = 'Gather wood and stone before dark.';
    state.toastTimer = 5;
    state.shake = 0;
    const p = state.player;
    p.x = FIELD.width / 2;
    p.y = FIELD.height / 2;
    p.angle = -Math.PI / 2;
    p.hp = PLAYER.maxHp;
    p.hunger = PLAYER.maxHunger;
    p.attackTimer = 0;
    p.swingTimer = 0;
    p.hurtTimer = 0;
    p.hasSpear = false;
    state.inv = { wood: 0, stone: 0, berry: 0, raw: 0, cooked: 0 };
    state.wolves = [];
    state.structures = [];
    state.pickups = [];
    state.particles = [];
    state.floats = [];
    state.nightSpawned = 0;
    state.wasNight = false;
    const placed = [{ x: p.x, y: p.y }];
    state.grass = [];
    for (let i = 0; i < 90; i += 1) {
      state.grass.push({
        x: random() * FIELD.width,
        y: random() * FIELD.height,
        s: 2 + random() * 4,
        shade: random(),
      });
    }
    state.trees = scatter(random, RESOURCES.trees, 50, 70, placed).map((pt) => ({
      ...pt,
      chops: RESOURCES.treeChops,
      sway: random() * Math.PI * 2,
    }));
    state.rocks = scatter(random, RESOURCES.rocks, 50, 80, placed).map((pt) => ({
      ...pt,
      chops: RESOURCES.rockChops,
      r: 16 + random() * 8,
    }));
    state.bushes = scatter(random, RESOURCES.bushes, 50, 70, placed).map((pt) => ({
      ...pt,
      berries: RESOURCES.bushBerries,
      regrowIn: 0,
    }));
  }

  function isNight() {
    return state.time >= DAY_SECONDS;
  }

  function nightNumber() {
    return state.day; // night of day N is the Nth night
  }

  function nearestFire(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const s of state.structures) {
      if (s.kind !== 'fire') continue;
      const d = dist(x, y, s.x, s.y);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return { fire: best, dist: bestD };
  }

  function canAfford(cost) {
    return state.inv.wood >= cost.wood && state.inv.stone >= cost.stone;
  }

  function pay(cost) {
    state.inv.wood -= cost.wood;
    state.inv.stone -= cost.stone;
  }

  function craft(kind) {
    const p = state.player;
    if (kind === 'fire' || kind === 'wall') {
      const cost = kind === 'fire' ? CRAFT.campfire : CRAFT.wall;
      if (!canAfford(cost)) return EVENT_DENIED;
      pay(cost);
      const a = p.angle;
      const x = Math.max(30, Math.min(FIELD.width - 30, p.x + Math.cos(a) * 52));
      const y = Math.max(90, Math.min(FIELD.height - 30, p.y + Math.sin(a) * 52));
      state.structures.push({ kind, x, y, hp: kind === 'wall' ? WALL_HP : Infinity, lit: true });
      state.built += 1;
      state.score += SCORE.perBuild;
      burst(x, y, kind === 'fire' ? '#ffb347' : '#c9a06a', 14, 90);
      addFloat(x, y - 24, kind === 'fire' ? 'Campfire built!' : 'Palisade raised!', '#ffd23e');
      return EVENT_CRAFT;
    }
    if (kind === 'spear') {
      if (p.hasSpear) return EVENT_DENIED;
      if (!canAfford(CRAFT.spear)) return EVENT_DENIED;
      pay(CRAFT.spear);
      p.hasSpear = true;
      state.built += 1;
      state.score += SCORE.perBuild;
      addFloat(p.x, p.y - 30, 'Stone Spear crafted!', '#ffd23e');
      return EVENT_CRAFT;
    }
    return EVENT_DENIED;
  }

  function cook() {
    const p = state.player;
    if (state.inv.raw <= 0) return EVENT_DENIED;
    const near = nearestFire(p.x, p.y);
    if (!near.fire || near.dist > 120) return EVENT_DENIED;
    state.inv.raw -= 1;
    state.inv.cooked += 1;
    burst(p.x, p.y - 10, '#ff9a2e', 10, 60);
    addFloat(p.x, p.y - 30, 'Cooked meat +1', '#ffb347');
    return EVENT_CRAFT;
  }

  function eat() {
    const p = state.player;
    if (p.hunger >= PLAYER.maxHunger && p.hp >= PLAYER.maxHp) return EVENT_DENIED;
    if (state.inv.cooked > 0) {
      state.inv.cooked -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.cookedHunger);
      p.hp = Math.min(PLAYER.maxHp, p.hp + FOOD.cookedHp);
      addFloat(p.x, p.y - 30, 'Ate cooked meat', '#8dff7a');
      return EVENT_EAT;
    }
    if (state.inv.berry > 0) {
      state.inv.berry -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.berryHunger);
      addFloat(p.x, p.y - 30, 'Ate berries', '#8dff7a');
      return EVENT_EAT;
    }
    if (state.inv.raw > 0) {
      state.inv.raw -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.rawHunger);
      p.hp = Math.max(0, p.hp + FOOD.rawHp);
      addFloat(p.x, p.y - 30, 'Ate raw meat…', '#ff9d7a');
      return EVENT_EAT;
    }
    return EVENT_DENIED;
  }

  // The player's swing: chops the nearest resource in the arc, or hurts wolves.
  function swing() {
    const p = state.player;
    if (p.attackTimer > 0) return 0;
    p.attackTimer = PLAYER.attackCooldown;
    p.swingTimer = 0.22;
    p.swingAngle = p.angle;
    let events = EVENT_SWING;
    const range = PLAYER.attackRange + (p.hasSpear ? 22 : 0);
    const damage = p.hasSpear ? PLAYER.spearDamage : PLAYER.baseDamage;
    const tx = p.x + Math.cos(p.angle) * range * 0.6;
    const ty = p.y + Math.sin(p.angle) * range * 0.6;

    const inArc = (x, y, r) => {
      const d = dist(p.x, p.y, x, y);
      if (d > range + r) return false;
      const a = Math.atan2(y - p.y, x - p.x);
      let diff = Math.abs(a - p.angle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      return diff < PLAYER.attackArc;
    };

    // Wolves first: a swing that hits a wolf never also chops a tree.
    let hitWolf = false;
    for (const w of state.wolves) {
      if (w.hp > 0 && inArc(w.x, w.y, w.radius)) {
        w.hp -= damage;
        w.flash = 0.15;
        const ka = Math.atan2(w.y - p.y, w.x - p.x);
        w.x += Math.cos(ka) * 14;
        w.y += Math.sin(ka) * 14;
        burst(w.x, w.y, '#ff5d47', 8, 110);
        addFloat(w.x, w.y - 20, `-${damage}`, '#ff8d7a');
        if (w.hp <= 0) {
          state.kills += 1;
          state.score += SCORE.perKill;
          events |= EVENT_WOLF_DIE;
          for (let i = 0; i < WOLF.meatDrop; i += 1) {
            state.pickups.push({
              kind: 'meat',
              x: w.x + (random() - 0.5) * 30,
              y: w.y + (random() - 0.5) * 30,
            });
          }
          addFloat(w.x, w.y - 34, 'Wolf down! +meat', '#ffd23e');
        }
        hitWolf = true;
      }
    }
    if (hitWolf) return events;

    const gather = (list, kind, yieldFn) => {
      for (const node of list) {
        const r = kind === 'tree' ? 26 : kind === 'rock' ? 22 : 20;
        if (node.chops > 0 || kind === 'bush') {
          if (kind === 'bush' && node.berries <= 0) continue;
          if (inArc(node.x, node.y, r)) {
            yieldFn(node);
            return true;
          }
        }
      }
      return false;
    };

    if (
      gather(state.trees, 'tree', (node) => {
        node.chops -= 1;
        state.inv.wood += RESOURCES.treeWood;
        state.gathered += 1;
        state.score += SCORE.perGather;
        burst(node.x, node.y, '#7ec850', 8, 80);
        addFloat(node.x, node.y - 30, `+${RESOURCES.treeWood} wood`, '#a8e07a');
        if (node.chops <= 0) addFloat(node.x, node.y - 48, 'Tree felled!', '#ffd23e');
      })
    ) {
      return events | EVENT_GATHER;
    }
    if (
      gather(state.rocks, 'rock', (node) => {
        node.chops -= 1;
        state.inv.stone += RESOURCES.rockStone;
        state.gathered += 1;
        state.score += SCORE.perGather;
        burst(node.x, node.y, '#c9ced6', 8, 80);
        addFloat(node.x, node.y - 30, `+${RESOURCES.rockStone} stone`, '#dfe3e8');
      })
    ) {
      return events | EVENT_GATHER;
    }
    if (
      gather(state.bushes, 'bush', (node) => {
        node.berries -= 1;
        state.inv.berry += 1;
        state.gathered += 1;
        state.score += SCORE.perGather;
        burst(node.x, node.y, '#d94f6b', 6, 60);
        addFloat(node.x, node.y - 30, '+1 berry', '#ff8da3');
        if (node.berries <= 0) node.regrowIn = RESOURCES.bushRegrowDay;
      })
    ) {
      return events | EVENT_GATHER;
    }
    // Swung at nothing: a faint whoosh only.
    void tx;
    void ty;
    return events;
  }

  function spawnWolves() {
    const n = nightNumber();
    const want = Math.min(WOLF.maxWolves, 1 + n * WOLF.spawnPerNight);
    const toSpawn = want - state.nightSpawned;
    for (let i = 0; i < toSpawn; i += 1) {
      const edge = Math.floor(random() * 4);
      let x;
      let y;
      if (edge === 0) {
        x = random() * FIELD.width;
        y = 80;
      } else if (edge === 1) {
        x = random() * FIELD.width;
        y = FIELD.height - 10;
      } else if (edge === 2) {
        x = 10;
        y = 90 + random() * (FIELD.height - 100);
      } else {
        x = FIELD.width - 10;
        y = 90 + random() * (FIELD.height - 100);
      }
      state.wolves.push({
        x,
        y,
        radius: WOLF.radius,
        hp: WOLF.hp + WOLF.hpPerNight * (n - 1),
        maxHp: WOLF.hp + WOLF.hpPerNight * (n - 1),
        speed: WOLF.speed + WOLF.speedPerNight * (n - 1),
        damage: WOLF.damage + WOLF.damagePerNight * (n - 1),
        attackTimer: 0,
        flash: 0,
        phase: random() * Math.PI * 2,
      });
      state.nightSpawned += 1;
    }
  }

  function stepWolves(dt) {
    const p = state.player;
    for (const w of state.wolves) {
      if (w.hp <= 0) continue;
      if (w.flash > 0) w.flash -= dt;
      if (w.attackTimer > 0) w.attackTimer -= dt;
      const d = dist(w.x, w.y, p.x, p.y);
      // Wolves shy away from a lit campfire.
      let tx = p.x;
      let ty = p.y;
      const near = nearestFire(w.x, w.y);
      if (near.fire && near.dist < CAMPFIRE_SCARE) {
        const a = Math.atan2(w.y - near.fire.y, w.x - near.fire.x);
        tx = w.x + Math.cos(a) * 100;
        ty = w.y + Math.sin(a) * 100;
      }
      const a = Math.atan2(ty - w.y, tx - w.x);
      const stepLen = w.speed * dt;
      let nx = w.x + Math.cos(a) * stepLen;
      let ny = w.y + Math.sin(a) * stepLen;
      // Walls block wolves.
      for (const s of state.structures) {
        if (s.kind !== 'wall') continue;
        if (dist(nx, ny, s.x, s.y) < w.radius + 20) {
          nx = w.x;
          ny = w.y;
          if (w.attackTimer <= 0) {
            w.attackTimer = 1;
            s.hp -= w.damage;
            burst(s.x, s.y, '#c9a06a', 5, 60);
            if (s.hp <= 0) {
              state.structures.splice(state.structures.indexOf(s), 1);
              addFloat(s.x, s.y - 24, 'Palisade broken!', '#ff8d7a');
            }
          }
          break;
        }
      }
      w.x = Math.max(10, Math.min(FIELD.width - 10, nx));
      w.y = Math.max(80, Math.min(FIELD.height - 10, ny));
      w.phase += dt * 6;
      if (d < WOLF.attackRange && w.attackTimer <= 0) {
        w.attackTimer = WOLF.attackCooldown;
        p.hp -= w.damage;
        p.hurtTimer = 0.4;
        state.shake = 6;
        burst(p.x, p.y, '#ff5d47', 10, 120);
        return EVENT_HURT;
      }
    }
    return 0;
  }

  function step(dt, move, aim, actions) {
    let events = 0;
    if (state.over || state.won) return events;
    state.elapsed += dt;
    const prevTime = state.time;
    state.time += dt;
    if (state.time >= DAY_LENGTH) {
      state.time -= DAY_LENGTH;
      state.day += 1;
      state.nightSpawned = 0;
      state.score += SCORE.perDay;
      events |= EVENT_DAWN;
      addFloat(state.player.x, state.player.y - 40, `Day ${state.day}`, '#ffd23e');
      if (state.day >= WIN_DAY) {
        state.won = true;
        return events | EVENT_WIN;
      }
      for (const b of state.bushes) {
        if (b.regrowIn > 0) {
          b.regrowIn -= 1;
          if (b.regrowIn <= 0) b.berries = RESOURCES.bushBerries;
        }
      }
    }
    const night = isNight();
    if (night && !state.wasNight) {
      events |= EVENT_DUSK;
      state.toast = `Night ${nightNumber()} — wolves hunt. Stay near firelight!`;
      state.toastTimer = 5;
      spawnWolves();
    }
    if (!night && state.wasNight) state.nightSpawned = 0;
    state.wasNight = night;
    void prevTime;

    const p = state.player;
    // Movement.
    const len = Math.hypot(move.x, move.y);
    if (len > 0) {
      const nx = p.x + (move.x / len) * PLAYER.speed * dt;
      const ny = p.y + (move.y / len) * PLAYER.speed * dt;
      p.x = Math.max(18, Math.min(FIELD.width - 18, nx));
      p.y = Math.max(92, Math.min(FIELD.height - 18, ny));
      // Soft collision with walls and trees.
      for (const s of state.structures) {
        if (s.kind !== 'wall') continue;
        const d = dist(p.x, p.y, s.x, s.y);
        if (d < PLAYER.radius + 18 && d > 0.01) {
          const a = Math.atan2(p.y - s.y, p.x - s.x);
          p.x = s.x + Math.cos(a) * (PLAYER.radius + 18);
          p.y = s.y + Math.sin(a) * (PLAYER.radius + 18);
        }
      }
    }
    p.angle = Math.atan2(aim.y - p.y, aim.x - p.x);
    if (p.attackTimer > 0) p.attackTimer -= dt;
    if (p.swingTimer > 0) p.swingTimer -= dt;
    if (p.hurtTimer > 0) p.hurtTimer -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 20);
    if (state.toastTimer > 0) state.toastTimer -= dt;

    // Hunger, health.
    p.hunger -= (night ? PLAYER.hungerDrainNight : PLAYER.hungerDrainDay) * dt;
    if (p.hunger <= 0) {
      p.hunger = 0;
      p.hp -= PLAYER.starveDps * dt;
    }
    const near = nearestFire(p.x, p.y);
    if (near.fire && near.dist < 130 && p.hunger > 25 && p.hp < PLAYER.maxHp) {
      p.hp = Math.min(PLAYER.maxHp, p.hp + PLAYER.regenPerSec * dt);
    }
    if (p.hp <= 0) {
      p.hp = 0;
      state.over = true;
      return events | EVENT_OVER;
    }

    // Actions.
    if (actions & 1) events |= swing(); // ACTION_ATTACK
    if (actions & 2) events |= eat();
    if (actions & 16) events |= craft('fire');
    if (actions & 32) events |= craft('wall');
    if (actions & 64) events |= craft('spear');
    if (actions & 128) events |= cook();

    // Wolves.
    if (night) {
      if (state.wolves.filter((w) => w.hp > 0).length === 0 && state.nightSpawned > 0) {
        // All tonight's wolves are dead; a couple more may stalk in late.
        if (random() < dt * 0.02) spawnWolves();
      }
      events |= stepWolves(dt);
      if (state.over) return events | EVENT_OVER;
    }
    state.wolves = state.wolves.filter((w) => w.hp > 0);

    // Pickups: walk over meat to collect it.
    for (let i = state.pickups.length - 1; i >= 0; i -= 1) {
      const pk = state.pickups[i];
      if (dist(p.x, p.y, pk.x, pk.y) < PLAYER.radius + 14) {
        state.inv.raw += 1;
        addFloat(pk.x, pk.y - 18, '+1 raw meat', '#ff9d7a');
        state.pickups.splice(i, 1);
        events |= EVENT_GATHER;
      }
    }

    // Particles and floating text.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floats.length - 1; i >= 0; i -= 1) {
      const f = state.floats[i];
      f.life -= dt;
      f.y -= 22 * dt;
      if (f.life <= 0) state.floats.splice(i, 1);
    }
    return events;
  }

  reset();
  return { state, reset, step, isNight, craft, cook, eat };
}
