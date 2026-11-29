// Crashworks — main.js
// Wiring and the game loop: fixed-timestep simulation (1/60 s), render
// every animation frame, test updates, and the debug hooks the playtest
// driver uses (window.__game, render_game_to_text, advanceTime).
'use strict';

var canvasEl = null;
var lastTs = 0;
var accumulator = 0;

function init() {
  canvasEl = document.getElementById('game');
  initRender(canvasEl);
  initWorld();
  initMouse(canvasEl);
  initInput();
  loadBest();
  loadStars();
  buildTerrain('free');
  setMsg('Click a mode, or press 1–4', 5);

  // Expose the live state for the playtest driver.
  window.__game = G;
  window.render_game_to_text = render_game_to_text;
  window.advanceTime = function (ms) {
    var steps = Math.round(ms / FIXED_DT);
    for (var i = 0; i < steps; i++) {
      stepWorld();
      updateTest();
    }
    draw();
  };

  var params = shotParam();
  if (params.shot) {
    // Screenshot mode: stage the scene synchronously, then stop the loop
    // so the frame stays exactly as staged. No rAF loop runs at all.
    runShot(params.shot, params.seed);
    return;
  }

  requestAnimationFrame(frame);
}

function frame(ts) {
  if (!lastTs) lastTs = ts;
  var dt = Math.min(100, ts - lastTs);
  lastTs = ts;
  accumulator += dt;
  var steps = 0;
  while (accumulator >= FIXED_DT && steps < 5) {
    stepWorld();
    updateTest();
    accumulator -= FIXED_DT;
    steps++;
  }
  if (steps === 5) accumulator = 0; // drop backlog rather than spiral
  draw();
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
