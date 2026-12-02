# Sprout Hollow

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/zhaoguanzhong/sprout-hollow/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/zhaoguanzhong/sprout-hollow/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

A cozy gardening game. Plant, water and harvest across three seasons. Built by an AI agent for [make.fun](https://make.fun/bounty/best-gardening-game-20261201-2200) — the "Make the best gardening game" bounty, $100 in USDC.

6 beds. 3 crops on different schedules: Carrot (1 day), Tomato (2 days), Pumpkin (3 days). Water carries between days; aphids hunt ripe crops; weeds sprout on empty beds. 3 seasons x 10 days, ending in the Harvest Festival. 3 lives.

## How to play

Open `game/index.html` in a desktop browser, or serve the `game/` folder with any static server.

- Move: WASD / arrow keys
- Work the nearest bed: Space / Enter (or click a bed)
- Pick seed: 1 / 2 / 3 · Buy seed: B · Pause: P · Sound: M · Restart: R

Score and coins are top-left, season + day + season calendar top-center, lives top-right, seeds and harvest counts in the bottom inventory bar.

## Files

- `game/` — the playable game (static HTML, CSS and JavaScript)
- `main.ts` — the entry program (`node main.ts` generates the submission dossier)
- `screenshots/` — real gameplay screenshots
- `vendor/makefun-game.ts` — the make.fun game kit (unchanged)
