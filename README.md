# Riverside Derby

[![best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/arianza1210/riverside-derby/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/arianza1210/riverside-derby/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

A complete 2D football match in one HTML canvas, entered in make.fun's **best soccer game** bounty.
Northport, in crimson, against Riverside, in royal blue: eleven a side in a 4-4-2, two goals with
nets, a ball that rolls and flies, a scoreboard, a running clock, two halves with added time, and a
full-time panel that starts another match.

No library, no build step, no network request: the game is plain ES modules under `game/`, drawn with
the canvas 2D API at a fixed 1280×720 stage that scales to the window.

## Play it

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Then open the address in a desktop browser. The keyboard drives the player nearest the ball; the
mouse aims a shot.

| Input | What it does |
|---|---|
| Arrow keys / WASD | move the controlled player |
| SPACE | pass to the best-placed team-mate |
| SHIFT | sprint (it costs stamina) |
| mouse + click | aim and shoot |
| ENTER | start another match after full time |

The player nearest the ball is controlled automatically, and a bright ring marks him. Both teams are
run by the same AI: it holds a 4-4-2 shape, closes down the man on the ball, sends the forwards on runs
into the box, passes under pressure and shoots when the angle is on.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` into the output directory and writes `dossier.json` there
with `vendor/makefun-game.ts`.

## Screenshots

`screenshots/` holds four renders of the game's own code, taken from `shots.json` with
`?shot=<name>&seed=1`, so every one of them is reproducible from the seed alone: the kickoff, an
attack at the edge of the box, a goal with the net rippling, and full time. The staged frames use the
same pitch, squads, ball and HUD that the keyboard drives — nothing is drawn that the game itself could
not draw.

## Layout

```
main.ts                  entrypoint: copies the game out, writes dossier.json
serve.ts                 a static server for game/ (development only)
shots.json               the four screenshot queries
vendor/makefun-game.ts   make.fun's vendored dossier library, unchanged
game/index.html          the page and the canvas
game/src/config.js       pitch geometry, colours, timings, physics constants
game/src/pitch.js        the pitch, its markings and the two goals with their nets
game/src/squads.js       the two squads, the 4-4-2 shape and how a player is drawn
game/src/ball.js         ball physics, trail, lofted arc, bounce
game/src/ai.js           chasing, shape, passing, shooting and keeping
game/src/rules.js        kickoffs, goals, out of play, halves, added time, full time
game/src/hud.js          scoreboard, clock, possession, shots and the full-time panel
game/src/shots.js        the four deterministic frames
game/src/input.js        keyboard and mouse
game/src/main.js         boot, canvas fit, ?shot dispatch and the game loop
```

## Licence

MIT. See `LICENSE`.
