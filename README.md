# Sunset Coast Grand Prix

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/xi-lu-zou/xiaoxin-racing-game-20261202/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/xi-lu-zou/xiaoxin-racing-game-20261202/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A complete, original top-down racing game that plays offline in a desktop browser. Race 3 laps around the Sunset Coast circuit — a beach straight, a hairpin, and S-curves through the palms — against three AI rivals (AZU, KIM, LEO). Off-track sand slows you down, the handbrake slides the tail out, and the chequered line decides it.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server). No network needed.

- **W / ↑** accelerate · **S / ↓** brake & reverse · **A D / ← →** steer
- **Space** handbrake · **R** reset the car onto the track · **P** pause · **M** mute
- Click **START RACE**, beat the countdown, and finish 3 laps first.

The HUD shows the lap counter, your position, race / best / last lap times, a live speed readout in km/h, and a minimap of the whole circuit.

## Files

- `game/` — the playable game (static files only: `index.html`, `style.css`, `src/*.js`)
- `screenshots/` — real renders of the game running in a browser (the first is the cover)
- `main.ts` — copies `game/` and `screenshots/` to the output directory and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
