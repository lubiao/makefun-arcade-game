[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/lubiao/makefun-arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/lubiao/makefun-arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# VOIDBLOOM — Neon Arena Shooter

VOIDBLOOM is a fast neon arena shooter built for the make.fun arcade bounty
[best-arcade-game-20261201-2000](https://make.fun/bounty/best-arcade-game-20261201-2000).
You pilot a lone ship inside a glowing arena while void blooms drift in from
the edges: plain hexagon blooms, darts that hunt you down, and splits that
burst into three shards when shattered. Chain kills quickly to grow a combo
multiplier, clear waves for bonus points, and grab the powerups the blooms
drop — shield, rapid fire, spread shot, and extra lives. Three hits end the
run; the game-over screen shows your final score, the wave you reached, and
how many blooms you shattered.

## Run it

The game is plain static files with no build step and no network requests.
Serve the `game/` folder with any static HTTP server and open it in a desktop
browser, for example:

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Opening `game/index.html` directly from disk also works in desktop Chrome.

## How it is built

- `game/src/world.js` — the deterministic simulation: waves, enemies,
  collisions, combo scoring, powerups, particles. No DOM access.
- `game/src/render.js` — canvas drawing: neon sprites, HUD with score,
  lives and wave, title and game-over screens.
- `game/src/input.js` — WASD/arrows thrust, mouse aim, mouse or Space fire.
- `game/src/audio.js` — WebAudio synth effects, no audio files.
- `game/src/shots.js` — seeded screenshot scenes (`?shot=title|play|action|gameover&seed=1`).
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the kit library.

All randomness flows through a seeded generator and the simulation advances
in fixed 1/60 steps, so the same seed always replays the same run.

## Controls

| Input | Action |
| --- | --- |
| WASD or arrow keys | Thrust (the ship drifts with inertia) |
| Mouse | Aim |
| Hold mouse button or Space | Fire |
| P or Esc | Pause / resume |
| M | Mute / unmute |
| Enter or click | Launch from the title screen |
| R, Enter, or click | Restart instantly after game over |

## Scoring

- Bloom 100 · Dart 150 · Split 200 · Shard 50, each multiplied by your
  current combo multiplier (up to x5).
- Every kill refreshes the combo timer; letting it lapse resets the chain.
- Clearing a wave pays 200 + 50 per wave number.
- An extra-life pickup at full lives converts to 500 points instead.

## Screenshots

The four entry screenshots in `screenshots/` are real renders of the game,
captured from its seeded screenshot scenes: `01-action.jpg` (cover — wave 4
combat with combo, spread and shield active), `02-play.jpg` (wave 2 in
progress), `03-title.jpg` (title screen with controls), and
`04-gameover.jpg` (final score screen). Append
`?shot=title|play|action|gameover&seed=1` to the game URL to reproduce them.
