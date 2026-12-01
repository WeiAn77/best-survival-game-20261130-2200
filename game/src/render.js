// Drawing only: the vale, its day/night sky, the player, wolves, fires and
// walls, particles, and every screen — title, play HUD, pause, game over and
// victory. The 1280x720 playfield is scaled to fit the window and centred.
import { DAY_LENGTH, DAY_SECONDS, FIELD, FONT, PALETTE, PLAYER, WIN_DAY } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const PANEL = { width: 640, line: 32 };

function skyColors(time) {
  // Returns [top, horizon] for the sky at this moment of the day.
  const dayFrac = Math.min(1, time / DAY_SECONDS);
  const nightFrac = Math.max(0, (time - DAY_SECONDS) / (DAY_LENGTH - DAY_SECONDS));
  if (time < DAY_SECONDS) {
    // Dawn gold -> midday blue -> dusk orange.
    if (dayFrac < 0.12) return ['#e8a35c', '#f7cf8a'];
    if (dayFrac > 0.88) return ['#c96a4a', '#e8a35c'];
    return ['#7ec8e8', '#bfe6f2'];
  }
  if (nightFrac < 0.12) return ['#3a2f5e', '#c96a4a'];
  return ['#0d1530', '#1c2a4d'];
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const nightCanvas = document.createElement('canvas');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align = 'left', baseline = null) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    if (baseline) context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function bar(x, y, w, h, frac, color) {
    context.fillStyle = PALETTE.barBg;
    context.fillRect(x, y, w, h);
    context.fillStyle = color;
    context.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.min(1, Math.max(0, frac))), h - 4);
  }

  function drawGround(state, time) {
    const [top, horizon] = skyColors(time);
    const g = context.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, top);
    g.addColorStop(1, horizon);
    context.fillStyle = g;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Ground: the vale floor fills the field; the sky shows as a band at top.
    context.fillStyle = time < DAY_SECONDS ? PALETTE.grassA : '#2c4a28';
    context.fillRect(0, 84, FIELD.width, FIELD.height - 84);
    // Grass tufts and dirt patches.
    for (const tuft of state.grass) {
      context.fillStyle = tuft.shade > 0.5 ? PALETTE.grassB : '#46763a';
      context.fillRect(tuft.x, tuft.y, tuft.s, tuft.s + 2);
    }
    // Dirt patches: a few small ones, never a giant blank blob.
    context.fillStyle = 'rgba(107, 81, 54, 0.45)';
    context.beginPath();
    context.ellipse(640, 420, 130, 46, 0.3, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.ellipse(240, 560, 80, 32, -0.4, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.ellipse(1020, 300, 90, 36, 0.2, 0, Math.PI * 2);
    context.fill();
    // Sun / moon.
    if (time < DAY_SECONDS) {
      const f = time / DAY_SECONDS;
      circle(1100 - f * 500, 60 + Math.sin(f * Math.PI) * 40, 26, '#ffd23e');
      circle(1100 - f * 500, 60 + Math.sin(f * Math.PI) * 40, 34, 'rgba(255, 210, 62, 0.25)');
    } else {
      const f = (time - DAY_SECONDS) / (DAY_LENGTH - DAY_SECONDS);
      circle(200 + f * 600, 56, 20, '#e8e4d0');
      circle(192 + f * 600, 50, 16, 'rgba(13, 21, 48, 0.5)');
      // Stars.
      context.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 40; i += 1) {
        const sx = (i * 173) % FIELD.width;
        const sy = 8 + ((i * 97) % 70);
        context.fillRect(sx, sy, 2, 2);
      }
    }
  }

  function drawResources(state, elapsed) {
    for (const t of state.trees) {
      if (t.chops <= 0) {
        // Stump.
        context.fillStyle = PALETTE.treeTrunk;
        context.fillRect(t.x - 10, t.y - 4, 20, 8);
        continue;
      }
      const sway = Math.sin(elapsed * 1.2 + t.sway) * 2;
      context.fillStyle = PALETTE.treeTrunk;
      context.fillRect(t.x - 4, t.y - 6, 8, 22);
      context.fillStyle = PALETTE.tree;
      context.beginPath();
      context.moveTo(t.x + sway, t.y - 52);
      context.lineTo(t.x - 24 + sway, t.y - 6);
      context.lineTo(t.x + 24 + sway, t.y - 6);
      context.closePath();
      context.fill();
      context.fillStyle = '#356b2e';
      context.beginPath();
      context.moveTo(t.x + sway, t.y - 66);
      context.lineTo(t.x - 16 + sway, t.y - 30);
      context.lineTo(t.x + 16 + sway, t.y - 30);
      context.closePath();
      context.fill();
    }
    for (const r of state.rocks) {
      if (r.chops <= 0) continue;
      context.fillStyle = PALETTE.rockDark;
      context.beginPath();
      context.arc(r.x, r.y + 3, r.r, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.rock;
      context.beginPath();
      context.arc(r.x - 3, r.y - 2, r.r * 0.8, 0, Math.PI * 2);
      context.fill();
    }
    for (const b of state.bushes) {
      context.fillStyle = PALETTE.bush;
      context.beginPath();
      context.arc(b.x - 10, b.y, 13, 0, Math.PI * 2);
      context.arc(b.x + 10, b.y, 13, 0, Math.PI * 2);
      context.arc(b.x, b.y - 8, 14, 0, Math.PI * 2);
      context.fill();
      if (b.berries > 0) {
        for (let i = 0; i < b.berries; i += 1) {
          circle(b.x - 12 + i * 10, b.y - 6 + (i % 2) * 8, 3.5, PALETTE.berry);
        }
      }
    }
  }

  function drawStructures(state, elapsed) {
    for (const s of state.structures) {
      if (s.kind === 'wall') {
        context.fillStyle = PALETTE.wall;
        context.fillRect(s.x - 22, s.y - 16, 44, 32);
        context.fillStyle = '#8f6d42';
        context.fillRect(s.x - 22, s.y - 16, 44, 8);
        context.fillStyle = '#5d4526';
        for (let i = -1; i <= 1; i += 1) context.fillRect(s.x + i * 14 - 1, s.y - 16, 2, 32);
        if (s.hp < 45) {
          context.fillStyle = PALETTE.hp;
          context.fillRect(s.x - 20, s.y - 24, 40 * (s.hp / 45), 4);
        }
      } else {
        // Campfire: stone ring, logs, flame.
        context.fillStyle = PALETTE.rock;
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * Math.PI * 2;
          circle(s.x + Math.cos(a) * 18, s.y + Math.sin(a) * 14, 5, PALETTE.rock);
        }
        context.fillStyle = PALETTE.treeTrunk;
        context.fillRect(s.x - 12, s.y - 3, 24, 5);
        const flick = Math.sin(elapsed * 9 + s.x) * 3;
        context.fillStyle = PALETTE.fire;
        context.beginPath();
        context.moveTo(s.x - 10, s.y);
        context.quadraticCurveTo(s.x - 6, s.y - 26 - flick, s.x, s.y - 30 - flick);
        context.quadraticCurveTo(s.x + 6, s.y - 26 + flick, s.x + 10, s.y);
        context.closePath();
        context.fill();
        context.fillStyle = PALETTE.fireCore;
        context.beginPath();
        context.moveTo(s.x - 5, s.y);
        context.quadraticCurveTo(s.x, s.y - 16 - flick, s.x + 5, s.y);
        context.closePath();
        context.fill();
      }
    }
  }

  function drawPickups(state) {
    for (const pk of state.pickups) {
      context.fillStyle = '#c65a4a';
      context.beginPath();
      context.ellipse(pk.x, pk.y, 10, 7, 0.4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#e8b4a8';
      context.fillRect(pk.x - 6, pk.y - 2, 12, 3);
    }
  }

  function drawWolves(state) {
    for (const w of state.wolves) {
      const bob = Math.sin(w.phase) * 2;
      context.fillStyle = w.flash > 0 ? '#ff8d7a' : PALETTE.wolf;
      context.beginPath();
      context.ellipse(w.x, w.y + bob, 20, 12, 0, 0, Math.PI * 2);
      context.fill();
      const dir = Math.atan2(state.player.y - w.y, state.player.x - w.x);
      const hx = w.x + Math.cos(dir) * 18;
      const hy = w.y + Math.sin(dir) * 10 + bob;
      circle(hx, hy, 9, w.flash > 0 ? '#ff8d7a' : '#6b7480');
      // Ears.
      context.beginPath();
      context.moveTo(hx - 6, hy - 6);
      context.lineTo(hx - 9, hy - 14);
      context.lineTo(hx - 2, hy - 9);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(hx + 6, hy - 6);
      context.lineTo(hx + 9, hy - 14);
      context.lineTo(hx + 2, hy - 9);
      context.closePath();
      context.fill();
      // Eyes glow at night.
      circle(hx + Math.cos(dir) * 4 - 3, hy - 2, 2, PALETTE.wolfEye);
      circle(hx + Math.cos(dir) * 4 + 3, hy - 2, 2, PALETTE.wolfEye);
      // Tail.
      context.strokeStyle = PALETTE.wolf;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(w.x - Math.cos(dir) * 18, w.y + bob);
      context.lineTo(w.x - Math.cos(dir) * 30, w.y + bob - 6);
      context.stroke();
      if (w.hp < w.maxHp) {
        context.fillStyle = PALETTE.barBg;
        context.fillRect(w.x - 16, w.y - 26, 32, 5);
        context.fillStyle = PALETTE.hp;
        context.fillRect(w.x - 15, w.y - 25, 30 * (w.hp / w.maxHp), 3);
      }
    }
  }

  function drawPlayer(state) {
    const p = state.player;
    const blink = p.hurtTimer > 0 && Math.floor(p.hurtTimer * 12) % 2 === 0;
    if (blink) return;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(p.x, p.y + 14, 16, 6, 0, 0, Math.PI * 2);
    context.fill();
    // Body: hooded wayfarer.
    circle(p.x, p.y, PLAYER.radius, PALETTE.player);
    circle(p.x, p.y, PLAYER.radius - 5, '#f7cd6b');
    // Hood point and face toward aim.
    const fx = p.x + Math.cos(p.angle) * 8;
    const fy = p.y + Math.sin(p.angle) * 8;
    circle(fx, fy, 6, PALETTE.playerDark);
    // Tool in hand: spear or axe.
    const hx = p.x + Math.cos(p.angle) * 20;
    const hy = p.y + Math.sin(p.angle) * 20;
    context.strokeStyle = p.hasSpear ? '#c9ced6' : '#8a6a42';
    context.lineWidth = p.hasSpear ? 3 : 5;
    context.beginPath();
    context.moveTo(p.x + Math.cos(p.angle) * 6, p.y + Math.sin(p.angle) * 6);
    context.lineTo(hx, hy);
    context.stroke();
    // Swing arc.
    if (p.swingTimer > 0) {
      const a0 = p.swingAngle - 0.9;
      const a1 = p.swingAngle + 0.9;
      context.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      context.lineWidth = 4;
      context.beginPath();
      context.arc(p.x, p.y, 44, a0, a1);
      context.stroke();
    }
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      context.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      circle(pt.x, pt.y, pt.size, pt.color);
    }
    context.globalAlpha = 1;
    for (const f of state.floats) {
      context.globalAlpha = Math.min(1, f.life);
      text(f.text, f.x, f.y, 16, f.color, 'center');
    }
    context.globalAlpha = 1;
  }

  function drawNight(state) {
    const time = state.time;
    if (time < DAY_SECONDS) return;
    const f = Math.min(1, (time - DAY_SECONDS) / 8);
    // The dark is painted on an offscreen canvas so the light holes cut
    // through the dark only — never through the scene underneath.
    nightCanvas.width = FIELD.width;
    nightCanvas.height = FIELD.height;
    const nctx = nightCanvas.getContext('2d');
    nctx.clearRect(0, 0, FIELD.width, FIELD.height);
    nctx.fillStyle = `rgba(6, 10, 26, ${0.55 * f})`;
    nctx.fillRect(0, 0, FIELD.width, FIELD.height);
    nctx.save();
    nctx.globalCompositeOperation = 'destination-out';
    const lights = [{ x: state.player.x, y: state.player.y, r: 150 }];
    for (const s of state.structures) {
      if (s.kind === 'fire') lights.push({ x: s.x, y: s.y, r: 190 });
    }
    for (const l of lights) {
      const g = nctx.createRadialGradient(l.x, l.y, 10, l.x, l.y, l.r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      nctx.fillStyle = g;
      nctx.beginPath();
      nctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      nctx.fill();
    }
    nctx.restore();
    context.drawImage(nightCanvas, 0, 0);
    // Warm glow around fires.
    for (const s of state.structures) {
      if (s.kind !== 'fire') continue;
      const g = context.createRadialGradient(s.x, s.y, 5, s.x, s.y, 120);
      g.addColorStop(0, 'rgba(255, 154, 46, 0.35)');
      g.addColorStop(1, 'rgba(255, 154, 46, 0)');
      context.fillStyle = g;
      context.beginPath();
      context.arc(s.x, s.y, 120, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHud(state, muted) {
    const p = state.player;
    const night = state.time >= DAY_SECONDS;
    context.textBaseline = 'top';
    // Health / hunger panel.
    context.fillStyle = PALETTE.panel;
    context.fillRect(12, 12, 250, 66);
    text('Health', 22, 20, 16, PALETTE.text);
    bar(96, 20, 150, 14, p.hp / PLAYER.maxHp, PALETTE.hp);
    text('Hunger', 22, 44, 16, PALETTE.text);
    bar(96, 44, 150, 14, p.hunger / PLAYER.maxHunger, PALETTE.hunger);
    // Day + clock.
    const dayLabel = night ? `Night ${state.day}` : `Day ${state.day}`;
    text(dayLabel, FIELD.width / 2, 16, 26, PALETTE.text, 'center');
    const frac = state.time / DAY_LENGTH;
    context.fillStyle = PALETTE.barBg;
    context.fillRect(FIELD.width / 2 - 110, 48, 220, 8);
    context.fillStyle = night ? '#8fa3d9' : '#ffd23e';
    context.fillRect(FIELD.width / 2 - 110, 48, 220 * frac, 8);
    text(night ? 'Night - wolves hunt' : 'Daylight - gather!', FIELD.width / 2, 60, 14, PALETTE.muted, 'center');
    // Score.
    text(`Score ${state.score}`, FIELD.width - 16, 16, 22, PALETTE.text, 'right');
    text(`Days ${state.day}/${WIN_DAY} - Kills ${state.kills}`, FIELD.width - 16, 44, 15, PALETTE.muted, 'right');
    // Inventory bar.
    const inv = state.inv;
    const items = [
      ['Wood', inv.wood],
      ['Stone', inv.stone],
      ['Berry', inv.berry],
      ['Raw meat', inv.raw],
      ['Cooked', inv.cooked],
    ];
    const bw = 118;
    const bx = (FIELD.width - items.length * bw) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(bx - 8, FIELD.height - 52, items.length * bw + 16, 42);
    items.forEach(([name, count], i) => {
      text(name, bx + i * bw + 10, FIELD.height - 44, 12, PALETTE.muted);
      text(String(count), bx + i * bw + 10, FIELD.height - 28, 20, PALETTE.text);
    });
    // Crafting hints.
    const hints = [
      '1 Campfire (5 wood 3 stone)',
      '2 Palisade (4 wood)',
      '3 Spear (3 wood 2 stone)',
      '4 Cook near fire',
      'F Eat - P Pause' + (muted ? ' - M Unmute' : ' - M Mute'),
    ];
    context.fillStyle = PALETTE.panel;
    context.fillRect(12, FIELD.height - 52 - hints.length * 20 - 8, 250, hints.length * 20 + 8);
    hints.forEach((h, i) => text(h, 22, FIELD.height - 52 - hints.length * 20 + i * 20, 14, PALETTE.muted));
    // Toast.
    if (state.toastTimer > 0) {
      context.fillStyle = PALETTE.panel;
      const w = 460;
      context.fillRect((FIELD.width - w) / 2, 96, w, 34);
      text(state.toast, FIELD.width / 2, 105, 16, '#ffd23e', 'center');
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = 150 + lines.length * PANEL.line + 60;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = 'rgba(242, 237, 224, 0.25)';
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 46, PALETTE.text, 'center');
    lines.forEach((line, i) => text(line, FIELD.width / 2, y + 128 + i * PANEL.line, 20, PALETTE.muted, 'center'));
    text(prompt, FIELD.width / 2, y + height - 30, 22, '#ffd23e', 'center');
  }

  function draw(state, screen, best, bestDays, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawGround(state, state.time);
    drawResources(state, state.elapsed);
    drawStructures(state, state.elapsed);
    drawPickups(state);
    drawWolves(state);
    drawPlayer(state);
    drawParticles(state);
    drawNight(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('WILDLIGHT', [
        'Stranded in the Hollow Vale. Gather by day,',
        'build a campfire, and outlast the wolves by night.',
        'Survive to the dawn of day 6 to win.',
        `Best: ${best} pts · ${bestDays} days`,
        '',
        'WASD / Arrows — move · Mouse — aim · Click / Space — chop & fight',
        '1 Campfire · 2 Palisade · 3 Spear · 4 Cook · F Eat · P Pause',
      ], 'Press Space or click to begin');
      return;
    }
    drawHud(state, muted);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The vale waits for you.', 'Your fire keeps burning.'], 'Press P to keep surviving');
    } else if (screen === SCREEN_OVER) {
      drawPanel('The vale claims you', [
        `You survived ${state.day} day${state.day === 1 ? '' : 's'} · Score ${state.score}`,
        `Kills ${state.kills} · Gathered ${state.gathered} · Built ${state.built}`,
        `Best score ${best} · Best run ${bestDays} days`,
        '',
        'Tip: raise a campfire before dusk — wolves fear its light.',
      ], 'Press Space or click to try again');
    } else if (screen === SCREEN_WIN) {
      drawPanel('You endured the vale!', [
        `Dawn of day ${WIN_DAY} breaks over your campfire.`,
        `Score ${state.score} · Kills ${state.kills} · Built ${state.built}`,
        `Best score ${best} · Best run ${bestDays} days`,
      ], 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    toField(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - view.x / (window.devicePixelRatio || 1)) / view.scale,
        y: (clientY - rect.top - view.y / (window.devicePixelRatio || 1)) / view.scale,
      };
    },
  };
}
