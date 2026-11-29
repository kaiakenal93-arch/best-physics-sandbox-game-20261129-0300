# Crashworks — Build It. Break It.

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/kaiakenal93-arch/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/kaiakenal93-arch/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A 2D construction physics sandbox for the [best physics sandbox game bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).
Build bridges, towers and vehicles from beams, planks, balls, boxes,
wheels, dominoes, balloons, TNT crates and glass panes, joined by
ropes and springs — then test them: drive a truck across your bridge,
swing the wrecking ball, trigger an earthquake, run a domino chain
into the bell, flatten a tower in 3 swings, or roll a home-built
vehicle to the flag. Every build can be broken and improved; every
challenge pays 1–3 stars.

## Play

Serve it locally and open http://localhost:8080:

```sh
node serve.ts
```

No build step, no network requests — everything is static files under
`game/`. Physics by [matter-js](https://brm.io/matter-js/) 0.20.0 (MIT),
vendored as `game/vendor/matter.min.js`. All art is procedural canvas
drawing; all sound is WebAudio synthesis.

## Modes

- **Free Build** — open yard with two anchor pillars, unlimited parts
  up to the 150-part cap.
- **Challenge 1 — Bridge the Gap** — span a 420 px gap; the truck must
  cross. Score = 1000 − 5×parts − 10×seconds.
- **Challenge 2 — Tower to the Line** — stack above the yellow line
  and survive 10 s of wind gusts.
- **Challenge 3 — Roll Home** — build a vehicle on 2+ wheels and roll
  it to the green flag.
- **Challenge 4 — Domino Run** — line up dominoes from the start pad
  to the bell; TEST tips the first one and the chain must ring it.
- **Challenge 5 — Knockdown** — a pre-built tower stands on the
  platform; flatten it below the red line in 3 wrecking-ball swings.

Beams glow yellow → red as strain rises and show cracks past 70%;
wood breaks under extreme load; ropes snap; bombs detonate with a
radial blast; TNT crates chain-detonate; glass shatters on its first
hard hit; balloons rise and pop. Best stars per challenge are kept
on the title screen.

## Controls

- Mouse: place / drag parts / draw ropes and springs (drag from one
  part to another) · wheel or R: rotate · 1–0, D/B/T/L: toolbar tools
  (D domino · B balloon · T TNT · L glass)
- TEST: run the challenge · Q: earthquake · W: wind gust ·
  G: gravity cycle (normal / low / zero) · F: freeze · Space: pause ·
  Del: delete part under cursor · Backspace: reset mode · Esc: menu ·
  M: mute

## Layout

```
main.ts            # hands the entry in (copies game/ + screenshots/, writes dossier.json)
serve.ts           # local static server
vendor/            # makefun-game.ts, kit copy unchanged
game/
  index.html       # 1280×720 canvas, script tags only
  vendor/matter.min.js
  src/config.js    # constants, palette, global state
  src/random.js    # seeded RNG
  src/levels.js    # challenge definitions table + star ratings
  src/effects.js   # dust, splinters, shards, shockwave rings, blasts
  src/parts.js     # part factory: beam/plank/ball/box/wheel/domino/balloon/TNT/glass/rope/spring/pin/bomb/truck/crane
  src/world.js     # matter-js engine, stepping, strain, breaking, buoyancy, quake/wind
  src/tools.js     # toolbar, placement, drag, erase, undo
  src/challenges.js# modes, tests, scoring, stars, banners
  src/render.js    # canvas drawing, skyline, shadows, HUD, toolbar, title screen
  src/sound.js     # WebAudio synth effects
  src/shots.js     # deterministic ?shot= screenshot staging
  src/input.js     # mouse + keyboard
  src/main.js      # fixed-timestep loop and wiring
screenshots/       # 4 real Chromium renders of the game
```

## License

MIT — see [LICENSE](LICENSE). matter-js is MIT, (c) Liam Brummitt.
