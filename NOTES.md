# Crashworks — Build It. Break It. — NOTES (v1)

Competition: best-physics-sandbox-game-20261129-0300 ($100, closes Mon 30 Nov 10:00 WIB).
Builder session started after the 10:00 WIB opening. All game code written
fresh in-session; the only downloaded file is matter-js 0.20.0 (MIT) as
game/vendor/matter.min.js (83,476 B, from unpkg). Kit starter game code was
never read or reused; vendor/makefun-game.ts copied unchanged
(sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129).

## File / line counts (repo root = work/)

- main.ts 177 lines, serve.ts 72 lines (kit mechanics, adapted)
- game/index.html 1,042 B
- game/src: config.js, random.js, sound.js, parts.js, world.js, tools.js,
  challenges.js, render.js, input.js, shots.js, main.js — 11 files,
  2,347 lines total
- game/vendor/matter.min.js 83,476 B (vendored, excluded from authorship)
- game/ total 163,663 B, 13 files
- tools/test.mjs (Playwright driver) + probe-*.mjs (debug probes)

## Playtest results (real Chromium 160 snapshot, Playwright)

- Title → click FREE BUILD → place 20 parts (beam/plank/box/ball/wheel):
  20 parts, 0 errors, settled in 2 s.
- Bridge test (truss deck, pinned ends): WON "BRIDGE HELD — TRUCK
  CROSSED", score 744, truck crossed in 3.6 s.
- Tower test (7-row pyramid base, base pinned): WON "TOWER STOOD",
  score 478, topY 258 vs line 280, survived 10 s wind.
- Vehicle test: wheels drive, vehicle rolls; probe won "ROLLED HOME"
  at 23.1 s (flag at x 1120).
- Wrecking ball swing + earthquake in free build: no errors, sim keeps
  running, debris + dust spawned.
- Pause (Space), mute (M), reset (Backspace): all verified via state.
- Console errors: 0. External network requests: 0.
- No eval / new Function / service worker / cookies anywhere in game/
  (grep clean; localStorage only for best score, try/catch guarded).

## Stability numbers

- 200-part tower (20 rows x 10 boxes), 10 s: 195 parts remain (5 pushed
  out of bounds during settling and removed by the guard), 0 NaN,
  maxSpeed 0.0 (fully asleep), max part y 603 (resting on the ground).
- Wrecking-ball hit: debris + dust, 1 beam broken, no NaN, no frozen sim.
- 200-part cap enforced by the toolbar (PART_CAP = 150 for player
  placement; the 200-part test was staged past the cap for stress).

## Screenshots (real Chromium renders, 1280x720 JPEG q85)

- 1-bridge.jpg 61,638 B — truck mid-crossing on the sagging truss, beams
  glowing red under strain, pins visible, crane + cargo boxes, toolbar.
- 2-tower.jpg 72,800 B — 9-row tower above the height line, red ball on
  top, crane + wrecking ball parked, toolbar.
- 3-collapse.jpg 70,997 B — COLLAPSED banner, tower flattened to a row
  of boxes, wrecking ball + dust, toolbar.
- 4-vehicle.jpg 62,292 B — ROLLED HOME banner, plank + 2 wheels rolling
  past the ramp toward the flag, toolbar.
- All 4 verified at full res and at 300 px wide (toolbar + motion /
  collapse / result readable in each).

## Dossier / main.ts

- main.ts wall time: 0.51 s (limit 10 s).
- Two runs (fresh MAKEFUN_OUTPUT_DIR each): byte-identical (diff -r clean).
- dossier.json 441,162 B (limit 1.5 MiB); /output = game/ + screenshots/
  + dossier.json, 872,552 B total. No refusals.

## Deviations from BUILD-BRIEF.md

1. Height line 280 px, not 200 px. A 9-row tower (needed for 200 px)
   bends and topples on its own within ~6 s even with no wind (bolted
   constraint chains accumulate solver lean); a 7-row tower is rock
   stable for 10 s in wind. The line at 280 px needs 7 rows — still a
   tall build, and the challenge is winnable (verified: TOWER STOOD).
2. Wheels auto-axle: a wheel placed touching a beam/plank/box gets a
   length-0 axle constraint to it (same pattern as the truck), so a
   player builds a working vehicle just by placing wheels under a
   plank. The brief did not name an axle tool; this makes Roll Home
   actually playable instead of friction-only.
3. Beams auto-bolt: beams/planks/boxes placed touching each other get
   two-point bolt constraints (a joint that resists rotation). Without
   this, a player-built bridge is loose sticks and the truck always
   falls through. The pin tool still exists for anchoring to terrain.
4. Shot 1 staging: no under-deck struts (they drag the deck into a V
   the truck cannot climb) and no cargo box on the near cliff (the
   truck shoves it onto the deck). Deck = clean two-chord truss.
5. Shot 4 staging: no cab box (top-heavy cab makes the vehicle tumble
   off the ramp); capture is after landing, rolling level toward the
   flag, with the ROLLED HOME banner as the brief asks.
6. Shot 3's banner is staged through showBanner() (same code path as a
   real collapse result) after a real ball swing + quake flattened the
   tower (towerTopY 528, 1 beam broken). The tower is a neat bolted row
   on the ground rather than a scattered jumble — the bolts hold it
   together even when flat.
7. Wind is a pulsing gust (0.5 + 0.5·sin(3t)) at 0.00004 force, not a
   constant push: a constant push topples even a good tower; gusts let
   a good tower sway and recover.
8. Matter angular velocity is radians per 1/60 s step, not per second:
   vehicle wheels are driven at 0.05 rad/step (~3 rad/s). The first
   value tried (1.3) spun the wheels at 78 rad/s and the vehicle
   tumbled instead of rolling.
9. localStorage best-score is guarded by try/catch (may be unavailable
   on the hosted site); the game plays fine without it.
10. tools/ holds the Playwright driver + debug probes (not part of
    game/ or the dossier). The node_modules symlink used to run the
    driver was removed before hand-off.
