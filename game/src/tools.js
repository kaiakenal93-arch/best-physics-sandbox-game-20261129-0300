// Crashworks — tools.js
// Toolbar state and placement: which tool is active, where a click lands,
// drag-to-move via the mouse constraint, rope/spring drawing, erasing,
// undo and clear. All coordinates are canvas pixels.
'use strict';

var mouseConstraint = null;
var dragEnabled = true;

function initMouse(canvas) {
  var mouse = Matter.Mouse.create(canvas);
  mouseConstraint = Matter.MouseConstraint.create({
    engine: engine,
    mouse: mouse,
    constraint: { stiffness: 0.2, render: { visible: false } }
  });
  Matter.Composite.add(world, mouseConstraint);
  // Keep the mouse constraint out of the part/constraint lists.
  return mouseConstraint;
}

function setDragEnabled(on) {
  dragEnabled = on;
  if (mouseConstraint) mouseConstraint.constraint.stiffness = on ? 0.2 : 0.0001;
}

function selectTool(id) {
  G.tool = id;
  G.linkFrom = null;
  setDragEnabled(id !== 'erase' && id !== 'rope' && id !== 'spring' && id !== 'pin');
  Sfx.click();
}

function toggleMaterial() {
  G.material = G.material === 'wood' ? 'steel' : 'wood';
  Sfx.click();
  setMsg('Material: ' + G.material.toUpperCase(), 2);
}

function snapCoord(v) {
  return Math.round(v / 10) * 10;
}

function bodyAt(x, y) {
  var bodies = Matter.Composite.allBodies(world);
  var found = Matter.Query.point(bodies, { x: x, y: y });
  for (var i = 0; i < found.length; i++) {
    if (!found[i].isStatic || found[i].label === 'cw-crane') {
      // Static terrain is not selectable; the wrecking ball is.
      if (found[i].isStatic && found[i].label !== 'cw-wreckball') continue;
      return found[i];
    }
  }
  return null;
}

function nearestPart(x, y, maxDist) {
  var best = null, bestD = maxDist * maxDist;
  G.parts.forEach(function (rec) {
    var d = dist2(x, y, rec.body.position.x, rec.body.position.y);
    if (d < bestD) { bestD = d; best = rec; }
  });
  return best;
}

// A click in the yard: place, erase, pin, or start/end a rope/spring link.
function yardMouseDown(x, y, shiftKey) {
  if (G.mode === 'title') return;
  Sfx.resume();
  var tool = G.tool;
  var sx = shiftKey ? x : snapCoord(x);
  var sy = shiftKey ? y : snapCoord(y);

  if (tool === 'erase') {
    var hit = bodyAt(x, y);
    if (hit) {
      var rec = findPartByBody(hit);
      if (rec) { removePart(rec); Sfx.click(); setMsg('Part removed', 1); return; }
      if (hit.label === 'cw-wreckball') { setMsg('The wrecking ball is bolted on', 1.5); return; }
    }
    return;
  }

  if (tool === 'rope' || tool === 'spring') {
    var target = bodyAt(x, y);
    if (!target) { setMsg('Start the ' + tool + ' on a part', 1.5); return; }
    if (!G.linkFrom) {
      G.linkFrom = { body: target, x: x, y: y };
      setMsg('Now click the other end', 2);
    } else {
      var from = G.linkFrom;
      var aLocal = { x: from.x - from.body.position.x, y: from.y - from.body.position.y };
      var bLocal = { x: x - target.position.x, y: y - target.position.y };
      // Rotate local offsets into body space.
      aLocal = Matter.Vector.rotate(aLocal, -from.body.angle);
      bLocal = Matter.Vector.rotate(bLocal, -target.angle);
      if (tool === 'rope') makeRope(from.body, aLocal, target, bLocal);
      else makeSpring(from.body, aLocal, target, bLocal);
      G.linkFrom = null;
      Sfx.place();
      setMsg(tool === 'rope' ? 'Rope tied' : 'Spring attached', 1.5);
    }
    return;
  }

  if (tool === 'pin') {
    var pinBody = bodyAt(x, y);
    if (!pinBody) { setMsg('Pin needs a part to bolt down', 1.5); return; }
    makePin(pinBody, { x: x, y: y });
    Sfx.place();
    setMsg('Pinned to the ground', 1.5);
    return;
  }

  if (tool === 'wreck') {
    swingWreck(16);
    return;
  }

  if (tool === 'bomb') {
    var near = bodyAt(x, y);
    if (near && near.label === 'cw-bomb') {
      var bombRec = findPartByBody(near);
      detonateBomb(bombRec);
      return;
    }
  }

  // Placement tools: never spawn on top of an existing body — the mouse
  // constraint is dragging that body instead, so skip the place. Bombs
  // are the exception: clicking one detonates it (handled above).
  if (bodyAt(x, y)) return;
  if (y > TOOLBAR_Y - 20) return; // keep parts out of the toolbar strip
  if (atCap()) { setMsg('Part cap reached (' + PART_CAP + ')', 2); return; }

  var rec = null;
  var a = G.ghostAngle;
  if (tool === 'beam') rec = makeBeam(sx, sy, a, G.material);
  else if (tool === 'plank') rec = makePlank(sx, sy, a, G.material);
  else if (tool === 'ball') rec = makeBall(sx, sy, G.material);
  else if (tool === 'box') rec = makeBox(sx, sy, a, G.material);
  else if (tool === 'wheel') rec = makeWheel(sx, sy);
  else if (tool === 'bomb') rec = makeBomb(sx, sy);
  else if (tool === 'domino') rec = makeDomino(sx, sy);
  else if (tool === 'balloon') rec = makeBalloon(sx, sy);
  else if (tool === 'tnt') rec = makeTnt(sx, sy);
  else if (tool === 'glass') rec = makeGlass(sx, sy, a);
  if (rec) {
    Matter.Composite.add(world, rec.body);
    boltPart(rec);
    G.placedCount++;
    Sfx.place();
  }
}

function rotateGhost(delta) {
  G.ghostAngle += delta;
  if (G.ghostAngle > Math.PI) G.ghostAngle -= Math.PI * 2;
  if (G.ghostAngle < -Math.PI) G.ghostAngle += Math.PI * 2;
}

function undoLast() {
  var entry = G.undoStack.pop();
  if (!entry) { setMsg('Nothing to undo', 1.5); return; }
  if (entry.type === 'part') {
    var rec = findPart(entry.id);
    if (rec) removePart(rec);
  } else {
    for (var i = 0; i < G.constraints.length; i++) {
      if (G.constraints[i].id === entry.id) { removeConstraint(G.constraints[i]); break; }
    }
  }
  Sfx.click();
}

function clearBuild() {
  clearDynamic();
  buildTerrain(G.mode);
  Sfx.click();
  setMsg('Cleared — build again', 2);
}

// Toolbar hit-testing. Returns 'tool:<id>', 'action:<id>', 'mat' or null.
// Buttons are 48 px wide with a 3 px gap: 15 tools + 7 actions fit in
// 1280 px. drawToolbar in render.js uses the same numbers — keep them
// in step or clicks land on the wrong button.
function toolbarHit(x, y) {
  if (y < TOOLBAR_Y) return null;
  var bx = 8, by = TOOLBAR_Y + 8, bw = 48, bh = 30, gap = 3;
  for (var i = 0; i < TOOL_DEFS.length; i++) {
    if (x >= bx + i * (bw + gap) && x < bx + (i + 1) * (bw + gap) - gap &&
        y >= by && y < by + bh) return 'tool:' + TOOL_DEFS[i].id;
  }
  var ax = bx + TOOL_DEFS.length * (bw + gap) + 8;
  for (var j = 0; j < ACTION_DEFS.length; j++) {
    if (x >= ax + j * (bw + gap) && x < ax + (j + 1) * (bw + gap) - gap &&
        y >= by && y < by + bh) return 'action:' + ACTION_DEFS[j].id;
  }
  // Material toggle sits under the tools, second row.
  if (x >= bx && x < bx + 130 && y >= by + 34 && y < by + 62) return 'mat';
  return null;
}

function runAction(id) {
  if (id === 'test') startTest();
  else if (id === 'quake') triggerQuake();
  else if (id === 'wind') triggerWind();
  else if (id === 'gravity') {
    G.gravityMode = (G.gravityMode + 1) % 3;
    applyGravityMode();
  } else if (id === 'freeze') {
    G.frozen = !G.frozen;
    setMsg(G.frozen ? 'Simulation frozen' : 'Simulation running', 1.5);
  } else if (id === 'clear') clearBuild();
  else if (id === 'undo') undoLast();
  Sfx.click();
}
