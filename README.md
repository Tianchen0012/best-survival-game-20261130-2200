# Ember Hollow

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Tianchen0012/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Tianchen0012/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A small original survival game, built for the make.fun best-survival-game
bounty. You are a lone survivor in a hollow of pine and stone. Gather by day,
build before dark, and hold the night against the wolves.

## The game

- **A tile world with a day/night cycle.** Each day lasts 90 seconds: bright
  daylight, a short dusk, then a dark night lit by the moon, the stars, and
  your campfire.
- **Health and hunger.** Hunger drains through the day; eat berries or meat
  to stay fed. Starve and your health slips away. Standing by a campfire or
  inside a shelter slowly mends you.
- **A small inventory.** Wood, stone, berries and meat, shown in the HUD.
- **Gathering.** Click a tree to chop wood, a rock to mine stone, a bush to
  pick berries. Nodes wear down and vanish, and new ones sprout each dawn.
- **Building.** A campfire (5 wood, 3 stone) lights the night, heals you
  nearby, and holds wolves at its edge. A shelter (8 wood, 4 stone) is a
  safe place to mend. Build with the HUD buttons or keys 1 and 2.
- **A threat on screen.** Wolves hunt at night in a pack that grows each
  day. Click a wolf to swing your axe at it; a driven-off wolf drops meat.
  At dawn the pack flees.
- **Score.** Gathering, building, driving off wolves, and each day survived
  all add to your score. Your best score is kept in the browser.

Rain sometimes falls, clouds drift, and every sound — chop, pickup, build,
howl, dawn chime — is synthesized in code with WebAudio. No files are loaded
from the network: the whole game is static files under `game/`.

## Controls

| Input | Does |
| --- | --- |
| WASD / arrow keys | Move |
| Click a tree, rock or bush | Gather from it |
| Click a wolf | Swing your axe at it |
| Click the Campfire / Shelter buttons, or press 1 / 2 | Build (needs wood and stone) |
| Click the Berry / Meat chips, or press Q / E | Eat |
| Space / Enter | Start, restart |
| P / Esc | Pause |

## How to run it

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome. With Node.js installed, from this directory:

```sh
node serve.ts
# then open http://localhost:8080
```

Screenshot scenes (deterministic, same seed gives the same frame):

- `?shot=start&seed=1` — the title screen on a fresh morning
- `?shot=play&seed=1` — mid-game: a built campfire, gathered supplies, a wolf at night
- `?shot=end&seed=1` — the night that ends the run

The three screenshots in `screenshots/` are real renders of the game in a
desktop browser, taken at 1280×720 with `?shot=start|play|end&seed=1`; the
first by name is the cover.

## Handing it in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `/output/dossier.json`
with the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Files

- `game/index.html` — the page, one canvas and the module entry
- `game/src/config.js` — every tuning number and colour
- `game/src/random.js` — the seeded random stream
- `game/src/world.js` — the rules: gathering, building, day/night, wolves
- `game/src/input.js` — keyboard and pointer input
- `game/src/render.js` — all the drawing: world, night, HUD, screens
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/shots.js` — the deterministic screenshot scenes and autopilot
- `game/src/main.js` — boot, the fixed-step loop, screens
- `main.ts` — the hand-in program
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
