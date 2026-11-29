// Crashworks — challenges.js
// Modes and scoring: free build plus five scored challenges. Each mode
// builds its own terrain and goal; startTest runs the attempt and
// updateTest watches for the win/lose condition and posts the banner.
// Level definitions (goal, hints, star thresholds) live in levels.js;
// this file only runs them. A win earns 1–3 stars, kept per mode.
'use strict';

var MODE_NAMES = {
  free: 'Free Build',
  bridge: 'Challenge 1 — Bridge the Gap',
  tower: 'Challenge 2 — Tower to the Line',
  vehicle: 'Challenge 3 — Roll Home',
  domino: 'Challenge 4 — Domino Run',
  knockdown: 'Challenge 5 — Knockdown'
};

var MODE_HINTS = {
  free: 'Build anything. Q quake · W wind · G gravity · drag parts to move them.',
  bridge: 'Span the 420 px gap, then press TEST — the truck must cross.',
  tower: 'Stack parts above the yellow line, then press TEST and survive 10 s of wind. Pin the base down for a steady tower.',
  vehicle: 'Build a chassis on 2+ wheels — wheels auto-bolt to the chassis they touch — then press TEST and reach the green flag.',
  domino: 'Line up dominoes from the start pad to the bell, then press TEST — tip the first one and let the chain do the rest.',
  knockdown: 'A tower stands on the platform. You get 3 wrecking-ball swings — flatten the tower below the red line.'
};

function startMode(mode) {
  clearWorld();
  G.mode = mode;
  G.prevMode = mode;
  G.tool = 'beam';
  G.material = 'wood';
  G.ghostAngle = 0;
  G.placedCount = 0;
  G.brokenCount = 0;
  G.testActive = false;
  G.testDone = false;
  G.testWon = false;
  G.timer = 0;
  G.score = 0;
  G.frozen = false;
  G.windT = 0;
  G.dominoChain = 0;
  G.dominoTotal = 0;
  G.bellRung = false;
  G.swingsLeft = 0;
  buildTerrain(mode);
  if (mode === 'tower') makeCrane(880, GROUND_Y, 210); // tip over the yard, in reach of the tower
  if (mode === 'bridge') makeCrane(1180, 560, 150); // parked on the far cliff
  if (mode === 'knockdown') {
    buildKnockdownTower();
    // Long arm (320): the ball hangs at x 870, in reach of the tower
    // at 640–760 — a 170 arm would leave it 230 px short, swinging
    // at thin air.
    makeCrane(1180, GROUND_Y, 320);
  }
  setMsg(MODE_HINTS[mode] || '', 5);
  Sfx.click();
}

// The pre-built tower Knockdown has to flatten: a 4-row pyramid of
// boxes on the platform, capped with planks, with one TNT crate in the
// second row — a good hit sets it off and the blast finishes the job.
// Boxes are staged, not bolted, so a hard hit scatters them.
function buildKnockdownTower() {
  var rows = [
    [640, 680, 720, 760],
    [660, 700, 740],
    [680, 720],
    [700]
  ];
  for (var j = 0; j < rows.length; j++) {
    var y = GROUND_Y - 40 - j * 40;
    rows[j].forEach(function (x) {
      var b = makeBox(x, y, 0, 'wood');
      Matter.Composite.add(world, b.body);
    });
    if (j < 3) {
      var p = makePlank(700, y - 26, 0, 'wood');
      Matter.Composite.add(world, p.body);
    }
  }
  // The TNT crate sits on the platform to the right of the tower, in
  // the wrecking ball's swing path: hit it and the blast finishes the
  // job. It stands on the platform top (600), clear of the boxes.
  var t = makeTnt(800, GROUND_Y - 40);
  Matter.Composite.add(world, t.body);
}

function backToTitle() {
  clearWorld();
  G.mode = 'title';
  G.banner = null;
  buildTerrain('free');
}

function showBanner(text, sub, kind) {
  G.banner = { text: text, sub: sub || '', kind: kind || 'info', until: G.time + 6 };
}

function startTest() {
  if (G.mode === 'title' || G.mode === 'free') {
    if (G.mode === 'free') {
      setMsg('Free Build has no test — pick a challenge from the menu (Esc)', 3);
    }
    return;
  }
  if (G.testActive) { setMsg('Test already running', 1.5); return; }
  G.testActive = true;
  G.testDone = false;
  G.testWon = false;
  G.timer = 0;
  G.testStart = G.time;
  G.partsUsedAtTest = G.parts.length + G.constraints.length;
  G.stats.tests++;
  Sfx.click();

  if (G.mode === 'bridge') {
    makeTruck(120, 520);
    G.truck.driving = true;
    Sfx.go();
    setMsg('Truck rolling… hold the bridge!', 3);
  } else if (G.mode === 'tower') {
    G.windT = 10;
    G.windDir = 1;
    Sfx.go();
    setMsg('Wind test — 10 seconds, hold the line!', 3);
  } else if (G.mode === 'vehicle') {
    // Motorise every wheel the player built: spin them forward.
    G.vehicleWheels = [];
    G.parts.forEach(function (rec) {
      if (rec.kind === 'wheel') G.vehicleWheels.push(rec.body);
    });
    if (G.vehicleWheels.length < 2) {
      setMsg('Roll Home needs at least 2 wheels!', 3);
      G.testActive = false;
      return;
    }
    setMsg('Rolling! Reach the green flag.', 3);
  } else if (G.mode === 'domino') {
    // Count the chain and tip the leftmost domino: a clockwise spin
    // plus a nudge right, so it falls toward the bell.
    var doms = [];
    G.parts.forEach(function (rec) { if (rec.kind === 'domino') doms.push(rec); });
    G.dominoTotal = doms.length;
    G.dominoChain = 0;
    G.bellRung = false;
    if (doms.length < 2) {
      setMsg('Domino Run needs at least 2 dominoes in a line!', 3);
      G.testActive = false;
      return;
    }
    doms.sort(function (a, b) { return a.body.position.x - b.body.position.x; });
    var first = doms[0];
    // A hard tip: 0.15 rad/step plus a shove right, so the first
    // domino falls fast enough to carry the chain.
    Matter.Body.setAngularVelocity(first.body, 0.15);
    Matter.Body.setVelocity(first.body, { x: 2, y: 0 });
    Matter.Sleeping.set(first.body, false);
    Sfx.go();
    setMsg('Chain running… ring the bell!', 3);
  } else if (G.mode === 'knockdown') {
    G.swingsLeft = LEVELS.knockdown.swings;
    Sfx.go();
    setMsg('3 swings — flatten the tower below the red line!', 3);
  }
}

function endTest(won, score, text, sub) {
  G.testActive = false;
  G.testDone = true;
  G.testWon = won;
  G.score = Math.max(0, Math.round(score));
  if (G.score > G.best) { G.best = G.score; saveBest(); }
  if (G.truck) G.truck.driving = false;
  var stars = 0;
  if (won && isChallenge(G.mode)) stars = recordStars(G.mode, G.score);
  var starText = stars > 0 ? '  ' + starString(stars) : '';
  showBanner(text + starText, sub, won ? 'win' : 'lose');
  if (won) Sfx.fanfare(); else Sfx.fail();
}

// Called once per fixed step while a test runs.
function updateTest() {
  if (!G.testActive) return;
  G.timer = G.time - G.testStart;

  if (G.mode === 'bridge') {
    var t = G.truck;
    if (!t) { endTest(false, 0, 'NO TRUCK', 'The truck vanished.'); return; }
    var cx = t.chassis.position.x;
    var cy = t.chassis.position.y;
    if (cx > 830 && cy < 640) {
      var s = 1000 - 5 * G.partsUsedAtTest - 10 * G.timer;
      endTest(true, Math.max(100, s), 'BRIDGE HELD — TRUCK CROSSED',
        'Score ' + Math.max(100, Math.round(s)) + ' · ' + G.partsUsedAtTest + ' parts · ' + G.timer.toFixed(1) + ' s');
      return;
    }
    if (cy > 700 || cx < 40) {
      var pct = Math.round(clamp((cx - 120) / (830 - 120), 0, 1) * 100);
      endTest(false, 0, 'COLLAPSED at ' + pct + '%',
        'The bridge gave way. Rebuild stronger — pin the ends, add steel.');
      return;
    }
    if (G.timer > 30) {
      endTest(false, 0, 'TIME UP', 'The truck never made it across.');
    }
    return;
  }

  if (G.mode === 'tower') {
    // Flip the wind every 2.5 s so the tower is pushed both ways.
    if (Math.floor(G.timer / 2.5) % 2 === 0) G.windDir = 1; else G.windDir = -1;
    if (G.timer >= 10) {
      var topY = towerTopY();
      var lineY = 280;
      if (topY < lineY) {
        var s2 = 1000 - 5 * G.partsUsedAtTest + Math.round((lineY - topY));
        endTest(true, Math.max(100, s2), 'TOWER STOOD',
          'Score ' + Math.max(100, Math.round(s2)) + ' · top at ' + Math.round(topY) + ' px · ' + G.partsUsedAtTest + ' parts');
      } else {
        endTest(false, 0, 'FELL at ' + G.timer.toFixed(1) + ' s',
          'Top is at ' + Math.round(topY) + ' px — the line is 280 px. Build taller, wider base, pin it down.');
      }
    }
    return;
  }

  if (G.mode === 'vehicle') {
    // Drive the player's wheels. Matter measures angular velocity in
    // radians per 1/60 s step, not per second: 0.05 rad/step is
    // ~3 rad/s, ~66 px/s at a 22 px wheel — enough to reach the flag
    // in ~12 s. (1.3 here once spun the wheels at 78 rad/s and the
    // whole vehicle tumbled instead of rolling.)
    if (G.vehicleWheels) {
      G.vehicleWheels.forEach(function (w) {
        Matter.Body.setAngularVelocity(w, 0.05);
        Matter.Sleeping.set(w, false);
      });
    }
    var leadX = -1;
    G.parts.forEach(function (rec) {
      leadX = Math.max(leadX, rec.body.position.x);
    });
    if (leadX > 1120) {
      var s3 = 1200 - 8 * G.partsUsedAtTest - 20 * G.timer;
      endTest(true, Math.max(100, s3), 'ROLLED HOME',
        'Score ' + Math.max(100, Math.round(s3)) + ' · ' + G.timer.toFixed(1) + ' s · ' + G.partsUsedAtTest + ' parts');
      return;
    }
    var anyAlive = false;
    G.parts.forEach(function (rec) { if (rec.body.position.y < 900) anyAlive = true; });
    if (!anyAlive || G.timer > 30) {
      endTest(false, 0, 'DID NOT REACH THE FLAG',
        'The vehicle stopped at ' + Math.max(0, Math.round(leadX)) + ' px. Bigger wheels, lower chassis.');
    }
    return;
  }

  if (G.mode === 'domino') {
    // Keep every domino awake while the test runs: matter's sleeping
    // would freeze a slowly leaning domino mid-tip and kill the chain.
    G.parts.forEach(function (rec) {
      if (rec.kind === 'domino') Matter.Sleeping.set(rec.body, false);
    });
    // Count fallen dominoes: tipped past the fall angle, or lying on
    // the ground. The bell rings when a fallen domino gets near it.
    var d = LEVELS.domino;
    var fallen = 0;
    G.parts.forEach(function (rec) {
      if (rec.kind !== 'domino') return;
      var tipped = Math.abs(rec.body.angle) > d.fallAngle ||
        rec.body.position.y > GROUND_Y - 12;
      if (tipped) {
        rec.fallen = true;
        fallen++;
        if (rec.body.position.x > d.bellX - 90) G.bellRung = true;
      }
    });
    G.dominoChain = fallen;
    if (G.bellRung) {
      var s4 = 1000 - 5 * G.partsUsedAtTest - 10 * G.timer + 10 * fallen;
      endTest(true, Math.max(100, s4), 'BELL RUNG — CHAIN ' + fallen + '/' + G.dominoTotal,
        'Score ' + Math.max(100, Math.round(s4)) + ' · chain ' + fallen + '/' + G.dominoTotal + ' · ' + G.timer.toFixed(1) + ' s');
      return;
    }
    if (G.timer > d.timeLimit) {
      endTest(false, 0, 'CHAIN STOPPED at ' + fallen + '/' + G.dominoTotal,
        'The chain died before the bell. Tighten the gaps — 40 px apart works.');
    }
    return;
  }

  if (G.mode === 'knockdown') {
    var top = towerTopY();
    var line = LEVELS.knockdown.flatLineY;
    if (top > line) {
      var used = LEVELS.knockdown.swings - G.swingsLeft;
      var s5 = 1000 - 5 * G.partsUsedAtTest - 10 * G.timer + 100 * (LEVELS.knockdown.swings - used);
      endTest(true, Math.max(100, s5), 'FLATTENED in ' + Math.max(1, used) + ' swing' + (used === 1 ? '' : 's'),
        'Score ' + Math.max(100, Math.round(s5)) + ' · ' + Math.max(1, used) + ' of 3 swings · top at ' + Math.round(top) + ' px');
      return;
    }
    if (G.timer > LEVELS.knockdown.timeLimit) {
      endTest(false, 0, 'STILL STANDING — top at ' + Math.round(top) + ' px',
        'The tower survived ' + G.swingsLeft + ' unused swing' + (G.swingsLeft === 1 ? '' : 's') + '. Aim the ball at the TNT crate.');
    }
  }
}

// Highest (smallest y) top edge of any player part.
function towerTopY() {
  var top = Infinity;
  G.parts.forEach(function (rec) {
    var b = rec.body;
    var halfH = 12;
    if (rec.kind === 'box') halfH = 28;
    else if (rec.kind === 'ball') halfH = 18;
    else if (rec.kind === 'wheel') halfH = 22;
    else if (rec.kind === 'domino') halfH = 36;
    else if (rec.kind === 'tnt') halfH = 20;
    else if (rec.kind === 'balloon') halfH = 20;
    else if (rec.kind === 'glass') halfH = 4;
    top = Math.min(top, b.position.y - halfH);
  });
  return top === Infinity ? GROUND_Y : top;
}
