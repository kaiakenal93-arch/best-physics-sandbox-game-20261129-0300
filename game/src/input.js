// Crashworks — input.js
// Mouse + keyboard. All coordinates are canvas pixels (the canvas is a
// fixed 1280x720, displayed 1:1). Title buttons are hit-tested here too.
'use strict';

var TITLE_BUTTONS = [
  { id: 'free', y: 306 },
  { id: 'bridge', y: 358 },
  { id: 'tower', y: 410 },
  { id: 'vehicle', y: 462 },
  { id: 'domino', y: 514 },
  { id: 'knockdown', y: 566 }
];

function canvasPos(ev) {
  var r = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - r.left) * (W / r.width),
    y: (ev.clientY - r.top) * (H / r.height)
  };
}

function initInput() {
  canvas.addEventListener('mousemove', function (ev) {
    var p = canvasPos(ev);
    G.mouse.x = p.x;
    G.mouse.y = p.y;
  });

  canvas.addEventListener('mousedown', function (ev) {
    var p = canvasPos(ev);
    G.mouse.x = p.x;
    G.mouse.y = p.y;
    G.mouse.down = true;
    Sfx.resume();
    handleClick(p.x, p.y, ev.shiftKey);
  });

  window.addEventListener('mouseup', function () { G.mouse.down = false; });

  canvas.addEventListener('wheel', function (ev) {
    ev.preventDefault();
    rotateGhost(ev.deltaY > 0 ? Math.PI / 12 : -Math.PI / 12);
  }, { passive: false });

  canvas.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });

  window.addEventListener('keydown', function (ev) {
    if (ev.repeat) return;
    handleKey(ev);
  });
}

function handleClick(x, y, shiftKey) {
  // Toolbar always wins, even on the title screen.
  if (y >= TOOLBAR_Y) {
    var hit = toolbarHit(x, y);
    if (!hit) return;
    if (hit === 'mat') { toggleMaterial(); return; }
    var parts = hit.split(':');
    if (parts[0] === 'tool') selectTool(parts[1]);
    else if (parts[0] === 'action') runAction(parts[1]);
    return;
  }
  if (G.mode === 'title') {
    for (var i = 0; i < TITLE_BUTTONS.length; i++) {
      var b = TITLE_BUTTONS[i];
      if (x >= W / 2 - 260 && x <= W / 2 + 260 && y >= b.y && y <= b.y + 44) {
        startMode(b.id);
        return;
      }
    }
    return;
  }
  yardMouseDown(x, y, shiftKey);
}

function handleKey(ev) {
  var k = ev.key;
  Sfx.resume();
  // Mute works everywhere, even on the title screen.
  if (k === 'm' || k === 'M') {
    G.muted = !G.muted;
    setMsg(G.muted ? 'Muted' : 'Sound on', 1.5);
    return;
  }

  if (G.mode === 'title') {
    if (k >= '1' && k <= '6') {
      startMode(CHALLENGE_ORDER[parseInt(k, 10) - 1]);
      return;
    }
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      G.titleSel = (G.titleSel + (k === 'ArrowDown' ? 1 : 5)) % 6;
      return;
    }
    if (k === 'Enter' || k === ' ') {
      startMode(CHALLENGE_ORDER[G.titleSel]);
      return;
    }
    return;
  }

  if (k === 'Escape') { backToTitle(); return; }
  if (k === ' ' || k === 'Spacebar') {
    ev.preventDefault();
    G.paused = !G.paused;
    setMsg(G.paused ? 'Paused — Space to resume' : 'Running', 1.5);
    return;
  }
  if (k === 'm' || k === 'M') {
    G.muted = !G.muted;
    setMsg(G.muted ? 'Muted' : 'Sound on', 1.5);
    return;
  }
  if (k === 'f' || k === 'F') {
    G.frozen = !G.frozen;
    setMsg(G.frozen ? 'Simulation frozen' : 'Simulation running', 1.5);
    return;
  }
  if (k === 'g' || k === 'G') {
    G.gravityMode = (G.gravityMode + 1) % 3;
    applyGravityMode();
    return;
  }
  if (k === 'q' || k === 'Q') { triggerQuake(); return; }
  if (k === 'w' || k === 'W') { triggerWind(); return; }
  if (k === 'r' || k === 'R') { rotateGhost(Math.PI / 12); return; }
  if (k === 'Delete' || k === 'Backspace') {
    if (k === 'Backspace') { startMode(G.mode); return; }
    var hit = bodyAt(G.mouse.x, G.mouse.y);
    if (hit) {
      var rec = findPartByBody(hit);
      if (rec) removePart(rec);
    }
    return;
  }
  if (k === 'z' && (ev.ctrlKey || ev.metaKey)) { undoLast(); return; }
  if (k === 'e' || k === 'E') { selectTool('erase'); return; }
  if (k === '0') { selectTool('wreck'); return; }

  // Number keys 1-9 select toolbar tools; letter keys (D/B/T/L) too,
  // matched case-insensitively so Shift is not required.
  for (var i = 0; i < TOOL_DEFS.length; i++) {
    if (TOOL_DEFS[i].key.toLowerCase() === k.toLowerCase()) { selectTool(TOOL_DEFS[i].id); return; }
  }
}
