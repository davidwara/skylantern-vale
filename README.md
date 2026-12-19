# Skylantern Vale — Dawn Courier

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/davidwara/skylantern-vale/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/davidwara/skylantern-vale/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![license](https://img.shields.io/badge/license-MIT-green)](LICENSE)

You are the valley's dawn courier. Before the sun clears the ridge, the
lantern-lit mail plane **MV-3 "Mothlight"** carries first light from village
to village over a terraced valley — threading glowing lantern rings, riding
thermals, minding fuel and hull, and bringing her home to the Valefield grass
runway.

![Threading a lantern ring over the vale](screenshots/2-flight.jpg)

## Play

Open `game/index.html` in a desktop browser — plain static files, no build
step, no network. Or serve it:

```sh
node serve.ts   # then open http://localhost:8080
```

## The flying

- **Campaign** — five sorties: First Light, River Post, Ridge Mail, Storm
  Lanterns, The Long Dawn. Each adds rings, wind, gusts and a tighter tank.
- **Lantern Trial** — ten rings against the stopwatch.
- **Free Flight** — the whole vale, no clock.
- **Daily Route** — a fresh eight-ring circuit every day.

Throttle and turn discipline matter: she stalls if you haul her nose up slow,
thermals over the sunlit terraces lift you for free, a crosswind leans on
final approach, and a hard arrival bends the hull. Scoring rewards centred
rings, a greased landing, fuel in the tank and time under par.

Instruments are all live: airspeed and altitude tapes, heading compass
ribbon, artificial horizon, throttle/fuel/hull gauges, next-ring pointer and
a valley chart. Chase, cockpit and tower cameras; synthesised engine, wind,
ring chimes and dawn music.

## Controls

| Keys | Action |
| --- | --- |
| W / S or Shift / Ctrl | throttle |
| ← → or A / D | bank |
| ↑ ↓ | stick (nose down / up) |
| Q / E | rudder |
| B / G | air brake / landing gear |
| C | camera: chase / cockpit / tower |
| Space | drop a dawn flare |
| P / M / R / Esc | pause / mute / restart / menu |

Mouse held down also steers.

## Screenshots

| Title | Ring run |
| --- | --- |
| ![Title](screenshots/1-title.jpg) | ![Flight](screenshots/2-flight.jpg) |
| **Cockpit final approach** | **Sortie debrief** |
| ![Cockpit](screenshots/3-cockpit.jpg) | ![Debrief](screenshots/4-debrief.jpg) |

## Source map

- `game/src/config.js` — sorties, palette, aircraft tuning
- `game/src/world.js` — terrain, river, villages, thermals, ring circuits
- `game/src/flight.js` — flight model, ring threading, landings, scoring
- `game/src/render.js` — hand-rolled perspective renderer, the Mothlight
- `game/src/hud.js` — instruments, minimap, title/briefing/debrief screens
- `game/src/audio.js` — synthesised engine, wind, chimes, music
- `game/src/input.js`, `game/src/shots.js`, `game/src/main.js`

`main.ts` hands the game in: it copies `game/` and `screenshots/` to
`/output` and writes the dossier with the vendored make.fun library.

MIT licensed. Original idea, art, names and sound — built from zero.
