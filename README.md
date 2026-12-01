[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/lubiao/makefun-arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/lubiao/makefun-arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# VOIDBLOOM — Neon Arena Shooter

VOIDBLOOM is a fast neon arena shooter for the desktop browser. You pilot a lone ship in a 1280×720 arena and blast waves of geometric blooms — drifting hexagons, darting triangles that home in on you, and diamonds that split into fast shards. Chain kills to raise your combo multiplier, grab shield / rapid-fire / spread-shot / extra-ship power-ups, and survive escalating waves. The HUD shows your score at the top, your remaining ships in the corner, and the current wave number; the game-over screen shows your final score, best score, wave reached and blooms downed.

## How to play

- **WASD / arrow keys** — fly
- **Mouse** — aim
- **Click or Space** — fire
- **Enter / click** — start; **P / Esc** — pause; **M** — mute; **R** — play again after game over

Kills inside the combo window raise the multiplier (up to ×8), so risky close-range play pays. Clearing a wave awards a bonus. You have 3 ships; a shield absorbs one hit.

## How to run

The game is plain static files under `game/` with no build step and no network requests. Serve `game/` with any static HTTP server and open `index.html` in a desktop browser, for example:

```sh
npx serve game
# or: python3 -m http.server --directory game 8080
```

Then open the served page (e.g. `http://localhost:8080/`). Add `?seed=N` to replay a fixed pattern.

## Entry

This is an entry for the make.fun bounty [best-arcade-game-20261201-2000](https://make.fun/bounty/best-arcade-game-20261201-2000). The hand-in program is `main.ts` (Node 22, standard library only): it copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots in `screenshots/` are real renders of the game staged via `?shot=start|play|action|end&seed=N`.

## License

MIT — see `LICENSE`.
