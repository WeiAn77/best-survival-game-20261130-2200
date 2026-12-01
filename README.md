# best-survival-game-20261130-2200

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/WeiAn77/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/WeiAn77/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Stranded in the Hollow Vale. Gather by day, build a campfire, and outlast the wolves by night.**

WILDLIGHT is a complete top-down survival game in plain static files — no
build step, no network, no assets. You are a wayfarer stranded in a
procedural vale: chop trees, mine stone, pick berries, raise a campfire and
palisades, craft a stone spear, cook the meat of the wolves you slay — and
survive to the dawn of day 6 to win. Hunger gnaws, night falls, and every
night brings more wolves than the last.

## How to play

| Control | Action |
|---|---|
| WASD / Arrow keys | Move |
| Mouse | Aim |
| Click / Space | Chop, mine, pick — and fight |
| 1 | Build campfire (5 wood, 3 stone) — light, warmth, wolf-repellent |
| 2 | Raise palisade (4 wood) — blocks wolves |
| 3 | Craft stone spear (3 wood, 2 stone) — double damage, longer reach |
| 4 / C | Cook raw meat at a campfire |
| F | Eat (cooked meat, then berries, then raw meat) |
| P / Esc | Pause |
| M | Mute |
| Enter / Space | Start / restart |

## The game

- **Day/night cycle** — 75 seconds of daylight to gather, 45 seconds of
  night to endure; a sun/moon dial tracks the day, and the dark closes in
  around your firelight.
- **Gathering** — trees give wood, rocks give stone, bushes give berries
  (and fruit again the next day); every chop, pickup and kill scores.
- **Crafting & building** — campfires heal you when you are fed and scare
  wolves off; palisades block them until they are smashed; the spear turns
  the hunt around.
- **Hunger & health** — hunger drains faster at night; starve and your
  health drains too. Eat berries, cook meat, rest by the fire.
- **Wolves** — more of them every night, faster and harder-hitting; they
  drop raw meat. Slay them, cook, and keep going.
- **Win & lose properly** — survive to the dawn of day 6 for the victory
  screen; fall and the game-over screen shows your days, kills, gathers
  and best score (kept in your browser).
- **Feel** — screen shake, floating pickups, particles, a damage blink,
  firelight flicker, and a fully synthesised WebAudio soundscape: chops,
  pickups, growls and howls, crafting chimes, and a generative ambient
  pad. No audio files.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Or serve `game/` with
any static file server — `game/index.html` is the entrypoint.

## Screenshots

`screenshots/` holds four renders of the game's own code, staged by
`game/src/shots.js` (`?shot=start|play|build|end` with a fixed seed): the
title screen, a daylight gathering frame, the night camp with its campfire
and a wolf closing in, and the game-over screen. The first by name is the
cover.

## Structure

- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to the
  output and writes `dossier.json` with the kit's `buildDossier`.
- `game/index.html` — the page; `game/src/` is the game (config, seeded
  RNG, world rules, canvas renderer, input, WebAudio sound, screenshot
  staging). No libraries, no network requests.
- `vendor/makefun-game.ts` — the kit's vendored library, unchanged.
- `serve.ts` — a tiny static server for local play-testing.

---

<sub>Entered on [make.fun](https://make.fun/?ref=weian77&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
