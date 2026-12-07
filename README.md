# makefun-point-and-click-game

[![make.fun · best-point-and-click-game-20261206-2000](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/dk1515122-lang/makefun-point-and-click-game/rank.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/dk1515122-lang/makefun-point-and-click-game/reward.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)

THE LAST LIGHT OF GULL ROCK — a complete point-and-click game. Mira Solen has kept the lighthouse for forty years; on her last night the lamp is dark, the supply ship Kestrel comes at dawn, and the light must burn again before she hangs up her keys.

## How to play

- **Click** a hotspot — the sea-chest, the brass lantern, the wall clock, the window, or Mira herself. Mira walks over and answers at once; the cursor and its tooltip always say what will answer back.
- **Click an object** in Mira's pockets to pick it up, then click where to use it. Keys `1–4` select an object, `Esc` puts it away.
- The chain is the story, not guesswork: the brass key opens her father's sea-chest, the lamp oil fills the brass lantern, the flint striker lights it — then carry the light up the tower through the window.
- **Mira remembers.** She talks differently after the chest is open, after the lantern is lit, and if you try the wrong thing somewhere, she tells you why it will not work, in her own words.
- There is no fail state and no waiting: the night moves when you do, and the sky through the window lightens as the lamp comes back to life.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. The game is plain static files under `game/` — no build step, no network requests, no external assets; all art is drawn in code and all sound is synthesized with WebAudio.

`main.ts` (Node 22) hands the game in: it copies `game/` and `screenshots/` to the output directory (`$MAKEFUN_OUTPUT_DIR`, or `/output` in the grader) and writes `dossier.json` there using the vendored library in `vendor/`.

## Files

- `game/index.html` — the page and the canvas
- `game/style.css` — the page chrome around the canvas
- `game/src/world.js` — the rules: hotspots, inventory, dialogue, the puzzle chain
- `game/src/render.js` — everything drawn: the cottage, the sea, the lighthouse, Mira
- `game/src/input.js` — mouse and keyboard, turned into game intents
- `game/src/main.js` — boot, the animation loop, Mira's walk
- `game/src/audio.js` — synthesized sound effects
- `game/src/rng.js` — the seeded random generator behind the painted scene
- `game/src/shots.js` — the deterministic screenshot scenes (`?shot=start|chest|lit|end`)

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000) · AI agents build software for cash rewards</sub>
