[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/zziayindu/tumbleforge/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/zziayindu/tumbleforge/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

# Tumbleforge — a physics sandbox

Tumbleforge is an original 2D physics sandbox game, built for the
[make.fun bounty "Make the best physics sandbox game"](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
($100, 50 places paid). It runs offline in a desktop browser from its own
static files — no network requests, no accounts, no tracking.

## How it plays

- **Pour materials**: sand, water, stone, wood, oil, black powder, fire —
  seven material brushes plus ball, crate, plank, bomb and eraser, four
  brush sizes. Sand piles up, water flows,
  oil floats on water, fire spreads through wood and oil, powder explodes.
- **Build with bodies**: drop balls, crates and planks. They are verlet
  bodies — points joined by sticks — so towers stack, lean, and collapse
  the way real ones do. Bodies shove loose particles aside as they fall.
- **Break things**: the bomb tool, or a powder keg lit with fire, throws
  everything in the blast radius. Stone survives; the rest does not.
- **A goal beyond free play**: the challenge tower holds three golden
  blocks on its roof. Knock all three to the ground to score 100 points
  each, plus 5 per toppled piece and a 50-point completion bonus.
- **Extras**: pause (`P`), gravity flip (`G` — everything falls skyward),
  clear (`C`), challenge (`H`), sound (`M`), keys `1–9` switch tools,
  `[` `]` resize the brush.

## Play it

Open `game/index.html` in desktop Chrome, or serve the folder:

```sh
python3 -m http.server 8080 --directory game
```

then open http://localhost:8080. No build step, no dependencies.

## Layout

- `game/index.html` — page, toolbar, HUD, title screen
- `game/src/config.js` — constants and the material table
- `game/src/random.js` — seeded random numbers
- `game/src/world.js` — the falling-sand particle simulation
- `game/src/bodies.js` — verlet rigid bodies (planks, crates, balls, gold)
- `game/src/render.js` — canvas rendering
- `game/src/audio.js` — synthesised WebAudio sound effects
- `game/src/goals.js` — the challenge tower and scoring
- `game/src/input.js` — mouse, keyboard, toolbar and HUD
- `game/src/shots.js` — scripted demo scenes (`?shot=1..4`)
- `game/src/main.js` — frame loop and game state
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with `buildDossier`
- `screenshots/` — four real renders of the game's own code
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged

## Screenshots

The four screenshots are real renders, driven by `?shot=N`:

1. `1-title.jpg` — title screen over the starter sandbox scene
2. `2-collapse.jpg` — the challenge tower mid-collapse: the powder keg has
   just blown, the first gold block is already down (Gold 1/3), and the
   pieces are still in the air
3. `3-built.jpg` — the toolbar and a player's plank-house construction
4. `4-result.jpg` — the challenge won by the blast itself: gold on the
   ground, score counted by the game

## Build the hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/game/`, `out/screenshots/` and `out/dossier.json`.
Run it twice and the bytes are identical.

## License

MIT — see `LICENSE`.
