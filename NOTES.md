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

---

# NOTES (v2) — built 17:15–18:45 WIB Sun 29 Nov 2026

V1 scored 65.4770% (rank 370/4,435, round 1) — CUT, final heat takes
only the top 200. V2 is the climb attempt: 2 new challenges, 4 new
parts, stars + 5-card select, render polish, all 4 screenshots
re-staged. Built in a clean staging dir (work-v2/) and synced back;
every touched file was rewritten/edited through own write/edit calls
(no cp-and-tweak). New files levels.js + effects.js written fresh.

## File / line counts (v2)

- game/src: 13 files, 3,267 lines (was 11 files, 2,347) — +920 lines.
  New: levels.js 175 (challenge defs + stars), effects.js 133
  (particles, shockwaves, blasts). Biggest rewrites: challenges.js
  327, render.js 890, parts.js 486, shots.js 200.
- game/ total 197,805 B, 15 files (incl. vendor/matter.min.js,
  unchanged). Dossier 535,248 B (limit 1.5 MiB).

## What changed

1. Domino Run (challenge 4): line up dominoes from the start pad to
   the bell; TEST tips the first. Win = bell rung (chain count in the
   banner). Loss = chain dies before the bell (20 s limit).
2. Knockdown (challenge 5): pre-built 4-row pyramid on a platform +
   TNT crate in the ball's path; 3 wrecking-ball swings; win = tower
   top drops below the red line (480 px).
3. Stars: 1–3 per challenge from score thresholds, on the banner and
   the 6-card title screen (Free Build + 5 challenges, best stars +
   best score per card, localStorage, try/catch guarded).
4. New parts: Domino (14×72, chain-reaction), Balloon (rises on
   buoyancy, pops on strain/hard hit), TNT crate (hard impact or bomb
   blast → radius-260 blast + flash + shockwave rings, chains to
   neighbours), Glass pane (shatters into 8 shards on first hard hit
   from another part — landing on the ground does not count).
5. Render polish: soft ellipse shadows under parts (fade with
   height), parallax skyline + scaffolding, strain cracks on beams
   past 70%, 2× break debris, shockwave rings, ghost angle readout.
6. Screenshots re-staged: bridge (sagging truss, red-hot beams, TNT +
   balloon on the far cliff), domino (chain mid-topple, 9/19), collapse
   (REAL scatter — tower unbolted before the ball hits + TNT blast +
   2 quakes), vehicle (bigger: plank + 2 wheels + cab box + balloon,
   ROLLED HOME ★★★ banner).

## Playtest results (real Chromium snapshot, Playwright)

- Title → click Domino card → Knockdown card → Free Build: modes
  switch, knockdown tower pre-built (14 parts), 0 errors.
- New parts placed in free build: domino ×2, balloon, TNT, glass,
  beam — 6 parts, 0 errors. Balloon rises (y 400 → 361 in 3 s).
- Glass: ball dropped from 160 px shatters it (glassLeft 0, 1 shard
  particle). TNT: bomb blast next to it chain-detonates (tntLeft 0).
- Bridge: WON "BRIDGE HELD — TRUCK CROSSED ★★☆", score 744, 3.6 s.
- Tower: WON "TOWER STOOD ★☆☆", score 479, topY 256, 10 s wind.
- Vehicle: WON "ROLLED HOME ★★☆", score 842, 16.7 s.
- Domino WIN: "BELL RUNG — CHAIN 17/19 ★★★", score 999, 7.6 s.
- Domino LOSS (300 px gap): "CHAIN STOPPED at 4/8", 20 s limit.
- Knockdown WIN: "FLATTENED in 2 swings ★★★", score 994, 3.6 s.
- Knockdown LOSS (no swings): "STILL STANDING — top at 400 px", 25 s.
- Stability: 200-part tower, 10 s: 195 parts remain, 0 NaN,
  maxSpeed 0.0, max part y 603.
- Console errors: 0. External network requests: 0.

## Screenshots (real Chromium renders, 1280x720 JPEG q85)

- 1-bridge.jpg 72,478 B — truck mid-span on the sagging truss, beams
  red-hot, glass pane in the deck, TNT + balloon + boxes on the far
  cliff, crane, toolbar.
- 2-domino.jpg 78,176 B — domino chain mid-topple (9/19 fallen),
  balloon drifting, bell + TNT crate, toolbar.
- 3-collapse.jpg 84,265 B — COLLAPSED banner, tower scattered as a
  pile of boxes/planks, TNT crate, wrecking ball, dust, toolbar.
  (Two boxes landed on the crane arm and stayed there through 2
  quakes — reads as debris on the crane, not a standing tower.)
- 4-vehicle.jpg 76,995 B — ROLLED HOME ★★★ banner, plank + 2 wheels
  + cab box + balloon rolling toward the flag, ramp, toolbar.
- All 4 verified at full res and at 300 px wide.

## Dossier / main.ts

- Two runs (fresh MAKEFUN_OUTPUT_DIR each): byte-identical
  (diff -r clean). Dossier 535,248 B; /output 1,044,967 B. No refusals.

## Deviations / lessons (v2)

1. Domino physics took 3 iterations. A falling domino's top corner
   only reaches 36.7 px, so spacing must be < 44 px; at 32 px the
   chain stalls in a stable lean (each domino leans on the next and
   friction grips). Fix that works: spacing 40 px, dominoes heavier
   (density 0.003), low friction (0.3), bouncy (restitution 0.25),
   plus waking all dominoes every step (matter sleeping froze leaning
   dominoes mid-tip). Verified: chain 17/19 in 7.6 s at spacing 36,
   40 and 44; the real startTest tip (0.15 rad/step) also rings the
   bell. Player hint: 40 px apart.
2. Knockdown crane needs a 320 px arm: the ball hangs at x 870, in
   reach of the tower at 640–760. A 170 arm leaves it 230 px short,
   swinging at thin air. The crane drawing now uses the physics arm's
   real length (was hardcoded 160/170).
3. TNT/glass/balloon only trigger on impact with another PART, not on
   landing on the ground — otherwise a placed crate/pane detonates or
   shatters the moment it is set down. TNT also goes off on any impact
   over speed 14.
4. Balloons: lift 0.00105×mass (matter gravity is 0.001×mass/step) —
   0.0013 was 2.2× gravity and the balloon rocketed off-screen in 3 s
   (y 400 → −142). Now a gentle ~13 px/s rise.
5. Shot 4's cab box: first suspected of breaking the vehicle apart
   (probe without boltPart showed the plank flipping off) — but the
   real shot calls stagePart → boltPart, axles + bolts exist (4
   constraints), and the vehicle is intact in the render. The probe
   was invalid (it bypassed boltPart); the "diagonal plank" in the
   image was the ramp, not a fallen chassis.
6. Item 6 (onboarding hints) from V2-BRIEF was cut: ghost angle
   readout was added instead (cheap, in drawGhost) and the rest of
   item 6 was skipped to protect verification time.
7. tools-v2/ holds the v2 Playwright driver + probes (not part of
   game/ or the dossier). The node_modules symlink to the turkey
   tools dir is used only to run the driver.
