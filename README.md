# Senja di Dermaga — Dusk Pier Fishing

![make.fun bounty](https://make.fun/badge/best-fishing-game-20261213-1200.svg)
![rank](https://make.fun/badge/best-fishing-game-20261213-1200/qurniyawand/senja-di-dermaga-fishing/rank.svg)
![reward](https://make.fun/badge/best-fishing-game-20261213-1200/qurniyawand/senja-di-dermaga-fishing/reward.svg)

A complete sunset fishing game in the browser, built for the
[Make the best fishing game](https://make.fun/bounty/best-fishing-game-20261213-1200)
bounty on make.fun.

You fish a wooden pier as the day slides from morning to a burning dusk.
Charge the cast, choose your water, ignore the lying nibbles, strike on the
real bite, then fight the fish on a tension meter that punishes greed:
reel hard while it rests, let go the instant it surges, or hear the line snap.
Every catch lands in the basket and the catch log; at dusk the Pasar Senja
market buys the day's work and sells better rods, line and lures for tomorrow.

## How to play

- **Hold SPACE or mouse** — charge cast power (near / mid / far-deep zones)
- **Mouse height or ← →** — aim the arc; release to cast
- **Watch the bobber** — small dips are nibbles (striking scares the school);
  strike with SPACE / click only when the big red **!** appears
- **Hold to reel, release on SURGE** — red tension snaps the line, total
  slack lets the fish shake free
- **1 / 2 / 3** — switch spot: Dermaga Kayu (pier), Batu Karang (reef rocks),
  Perahu Nelayan (fishing boat). Each spot changes depth, bite speed, cast
  reach and which species live there
- **B** — open the Pasar Senja market: **S** sell the basket,
  **R / L / U** buy rod / line / lure upgrades
- **M** — mute. All sound is synthesized with WebAudio; there are no assets.

Depth to discover: far casts and dusk light raise rare species, the boat
reaches tuna water, reef fish surge harder, and gear genuinely changes the
cast distance, the tension cap and how fast bites come. Eight species from
Teri Senja to the legendary Arwana Emas, each with its own shape, weight,
value and fight.

## Run it

Static files, no build step, no network. Serve the `game/` folder with any
static server and open `index.html` in desktop Chrome, or just open the file.
Screenshot scenes: `?shot=cover`, `?shot=bite`, `?shot=catch`, `?shot=shop`.

Hand-in program (Node 22): `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
copies `game/` + `screenshots/` to `out/` and writes `out/dossier.json`.

## Source layout

- `game/src/main.js` — game state and rules: cast, bite, fight, market
- `game/src/render.js` — all canvas drawing: sky, sea, pier, fish, HUD, shop
- `game/src/fish.js` — species, spots, gear tables and catch rolls
- `game/src/audio.js` — WebAudio synth: surf ambience and every sound effect
- `game/index.html`, `game/style.css` — page frame
- `main.ts` — hand-in program; `vendor/makefun-game.ts` — kit library, unchanged

MIT licensed. Original art, names and sounds; no external assets.
