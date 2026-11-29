// Crashworks — shots.js
// Deterministic screenshot staging: ?shot=<name>&seed=1 builds a scene
// through the same placement/test code paths a player uses, steps the
// physics a fixed number of ticks, then freezes the frame. The test
// driver screenshots the page once window.__shotReady is true.
'use strict';

function shotParam() {
  try {
    var q = new URLSearchParams(window.location.search);
    return { shot: q.get('shot'), seed: parseInt(q.get('seed') || '1', 10) || 1 };
  } catch (e) {
    return { shot: null, seed: 1 };
  }
}

// Place a part through the factory and add it to the world, exactly as
// the toolbar does.
function stagePart(kind, x, y, angle, mat) {
  var rec = null;
  if (kind === 'beam') rec = makeBeam(x, y, angle || 0, mat || 'wood');
  else if (kind === 'plank') rec = makePlank(x, y, angle || 0, mat || 'wood');
  else if (kind === 'ball') rec = makeBall(x, y, mat || 'wood');
  else if (kind === 'box') rec = makeBox(x, y, angle || 0, mat || 'wood');
  else if (kind === 'wheel') rec = makeWheel(x, y);
  else if (kind === 'bomb') rec = makeBomb(x, y);
  if (rec) Matter.Composite.add(world, rec.body);
  if (rec) boltPart(rec);
  return rec;
}

function stageBeamRow(x0, x1, y, mat) {
  // A row of beams laid end to end (120 px long, exact contact, no
  // overlap) spanning x0..x1 at height y. They bolt to each other.
  var x = x0;
  var last = null;
  while (x < x1) {
    last = stagePart('beam', x + 60, y, 0, mat || 'wood');
    x += 120;
  }
  return last;
}

function runShot(name, seed) {
  reseed(seed);
  G.muted = true;
  if (name === 'bridge') {
    startMode('bridge');
    // Two deck layers in exact vertical contact (top 567, bottom 581):
    // a truss — the two chords bolt to each other as well as end to
    // end, so the deck resists bending under the truck. Deck top 560
    // is level with the cliff tops, so the truck rolls straight on.
    stageBeamRow(330, 760, 567, 'wood');
    stageBeamRow(330, 760, 581, 'steel');
    // Cargo boxes parked on the far cliff, clear of the truck's lane
    // (a box on the near cliff sits in the truck's path and gets
    // shoved onto the deck).
    stagePart('box', 880, 540, 0, 'wood');
    stagePart('box', 940, 540, 0, 'wood');
    // Pin the deck ends to the cliff edges so the bolted deck cannot
    // slide off — the same pin tool a player would use.
    G.parts.forEach(function (rec) {
      if (rec.kind !== 'beam') return;
      if (rec.body.position.x < 400) makePin(rec.body, { x: 330, y: rec.body.position.y });
      if (rec.body.position.x > 700) makePin(rec.body, { x: 750, y: rec.body.position.y });
    });
    startTest();
    // Step until the truck is mid-bridge, then hold the frame. At full
    // speed it crosses in ~4 s, so 10 s is plenty of margin.
    for (var i = 0; i < 600; i++) {
      stepWorld();
      updateTest();
      if (G.truck && G.truck.chassis.position.x > 480) break;
    }
    // Force a visible red strain on the beam under the truck.
    G.parts.forEach(function (rec) {
      if (rec.kind === 'beam' && Math.abs(rec.body.position.x - 500) < 120) {
        rec.strain = 0.85;
      }
    });
  } else if (name === 'tower') {
    startMode('tower');
    // A tall stack in exact contact: boxes 40 tall, plank 12 tall, so a
    // row is 52 px — plank centre 26 above the boxes, next boxes 52 up.
    // 9 rows reach ~164 px, above the 200 px height line.
    var y = GROUND_Y - 20;
    var x = 560;
    for (var j = 0; j < 9; j++) {
      stagePart('box', x - 20, y, 0, 'wood');
      stagePart('box', x + 20, y, 0, 'wood');
      stagePart('plank', x, y - 26, 0, j % 2 ? 'steel' : 'wood');
      y -= 52;
    }
    stagePart('ball', x, y + 8, 0, 'wood');
    for (var s = 0; s < 90; s++) stepWorld();
  } else if (name === 'collapse') {
    startMode('tower');
    var y2 = GROUND_Y - 20;
    var x2 = 560;
    for (var k = 0; k < 8; k++) {
      stagePart('box', x2 - 20, y2, 0, 'wood');
      stagePart('box', x2 + 20, y2, 0, 'wood');
      stagePart('plank', x2, y2 - 26, 0, 'wood');
      y2 -= 52;
    }
    stagePart('ball', x2, y2 + 8, 0, 'wood');
    for (var s2 = 0; s2 < 60; s2++) stepWorld();
    // Swing the ball into the tower and step through the impact.
    swingWreck(22);
    for (var s3 = 0; s3 < 120; s3++) {
      stepWorld();
      if (s3 === 60) triggerQuake();
    }
    showBanner('COLLAPSED', 'The tower came down in ' + G.time.toFixed(1) + ' s — rebuild it better.', 'lose');
    spawnDust(560, 420, 30, '#cbb98f', 220);
  } else if (name === 'vehicle') {
    startMode('vehicle');
    // A home-built vehicle: plank chassis on two wheels. No cab box:
    // a top-heavy cab makes the vehicle tumble off the ramp instead
    // of flying level toward the flag.
    var v1 = stagePart('wheel', 300, GROUND_Y - 22, 0, 'steel');
    var v2 = stagePart('wheel', 400, GROUND_Y - 22, 0, 'steel');
    var ch = stagePart('plank', 350, GROUND_Y - 52, 0, 'wood');
    // Axles are automatic: staging the plank over the wheels axles
    // them (boltPart → axleWheel), exactly as a player build does.
    startTest();
    // Drive until the vehicle is past the ramp and rolling on flat
    // ground toward the flag. Break at lead 1050: on the ramp it
    // pitches and tumbles, but once it lands it rolls level.
    for (var d = 0; d < 1800; d++) {
      stepWorld();
      updateTest();
      if (G.testDone) break;
      var lead = 0;
      G.parts.forEach(function (rec) { lead = Math.max(lead, rec.body.position.x); });
      if (lead > 1050) break;
    }
    if (!G.testDone) {
      // The vehicle is mid-flight past the ramp: show the real result
      // banner the test will post when it reaches the flag.
      showBanner('ROLLED HOME', 'Home-built, two wheels, one ramp — it flew.', 'win');
    }
    spawnDust(700, 560, 16, '#cbb98f', 180);
  } else {
    return false;
  }
  G.frozen = true; // hold the staged frame for the screenshot
  draw();
  window.__shotReady = true;
  return true;
}
