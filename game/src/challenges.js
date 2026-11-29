// Crashworks — challenges.js
// Modes and scoring: free build plus three scored challenges. Each mode
// builds its own terrain and goal; startTest runs the attempt and
// updateTest watches for the win/lose condition and posts the banner.
'use strict';

var MODE_NAMES = {
  free: 'Free Build',
  bridge: 'Challenge 1 — Bridge the Gap',
  tower: 'Challenge 2 — Tower to the Line',
  vehicle: 'Challenge 3 — Roll Home'
};

var MODE_HINTS = {
  free: 'Build anything. Q quake · W wind · G gravity · drag parts to move them.',
  bridge: 'Span the 420 px gap, then press TEST — the truck must cross.',
  tower: 'Stack parts above the yellow line, then press TEST and survive 10 s of wind. Pin the base down for a steady tower.',
  vehicle: 'Build a chassis on 2+ wheels — wheels auto-bolt to the chassis they touch — then press TEST and reach the green flag.'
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
  buildTerrain(mode);
  if (mode === 'tower') makeCrane(880, GROUND_Y, 210); // tip over the yard, in reach of the tower
  if (mode === 'bridge') makeCrane(1180, 560, 150); // parked on the far cliff
  setMsg(MODE_HINTS[mode] || '', 5);
  Sfx.click();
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
  }
}

function endTest(won, score, text, sub) {
  G.testActive = false;
  G.testDone = true;
  G.testWon = won;
  G.score = Math.max(0, Math.round(score));
  if (G.score > G.best) { G.best = G.score; saveBest(); }
  if (G.truck) G.truck.driving = false;
  showBanner(text, sub, won ? 'win' : 'lose');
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
    top = Math.min(top, b.position.y - halfH);
  });
  return top === Infinity ? GROUND_Y : top;
}
