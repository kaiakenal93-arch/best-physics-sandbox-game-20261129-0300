// Crashworks — levels.js
// Challenge definitions: one table drives every mode — its terrain,
// goal text, scoring, star thresholds and goal marks. challenges.js
// runs the test; this file only says what each level IS, so adding a
// mode means adding one row here, not touching the test loop.
'use strict';

// Modes in title-screen order. `free` is not a challenge (no test,
// no stars) but it lives here so the select screen is one list.
var CHALLENGE_ORDER = ['free', 'bridge', 'tower', 'vehicle', 'domino', 'knockdown'];

var LEVELS = {
  free: {
    num: 0,
    title: 'FREE BUILD',
    sub: 'open yard, no score',
    hint: 'Build anything. Q quake · W wind · G gravity · drag parts to move them.',
    terrain: 'free',
    goal: '',
    stars: null
  },
  bridge: {
    num: 1,
    title: 'BRIDGE THE GAP',
    sub: 'truck must cross',
    hint: 'Span the 420 px gap, then press TEST — the truck must cross.',
    terrain: 'bridge',
    goal: 'Truck crosses the gap',
    stars: [850, 650, 100],
    winText: 'BRIDGE HELD — TRUCK CROSSED',
    loseText: 'COLLAPSED'
  },
  tower: {
    num: 2,
    title: 'TOWER TO THE LINE',
    sub: 'survive 10 s of wind',
    hint: 'Stack parts above the yellow line, then press TEST and survive 10 s of wind. Pin the base down for a steady tower.',
    terrain: 'tower',
    goal: 'Top stays above the line for 10 s',
    stars: [800, 550, 100],
    winText: 'TOWER STOOD',
    loseText: 'FELL'
  },
  vehicle: {
    num: 3,
    title: 'ROLL HOME',
    sub: 'reach the flag',
    hint: 'Build a chassis on 2+ wheels — wheels auto-bolt to the chassis they touch — then press TEST and reach the green flag.',
    terrain: 'vehicle',
    goal: 'Roll to the flag, 900 px away',
    stars: [900, 700, 100],
    winText: 'ROLLED HOME',
    loseText: 'DID NOT REACH THE FLAG'
  },
  domino: {
    num: 4,
    title: 'DOMINO RUN',
    sub: 'ring the bell',
    hint: 'Line up dominoes from the start pad to the bell, then press TEST — tip the first one and let the chain do the rest.',
    terrain: 'domino',
    goal: 'Chain-reaction reaches the bell',
    stars: [950, 750, 100],
    winText: 'BELL RUNG',
    loseText: 'CHAIN STOPPED',
    // The chain runs left to right: start pad here, bell here.
    startX: 230,
    bellX: 1010,
    bellY: GROUND_Y - 90,
    // A domino counts as fallen once it has tipped past this angle.
    fallAngle: 0.55,
    timeLimit: 20
  },
  knockdown: {
    num: 5,
    title: 'KNOCKDOWN',
    sub: 'flatten it in 3 swings',
    hint: 'A tower stands on the platform. You get 3 wrecking-ball swings — flatten the tower below the red line.',
    terrain: 'knockdown',
    goal: 'Flatten the tower below the red line',
    stars: [950, 750, 100],
    winText: 'FLATTENED',
    loseText: 'STILL STANDING',
    // Win once the tower top drops below this y (the tower starts
    // at ~200 px; flat rubble sits at ~560 px).
    flatLineY: 480,
    swings: 3,
    timeLimit: 25
  }
};

function levelDef(mode) {
  return LEVELS[mode] || LEVELS.free;
}

function isChallenge(mode) {
  return mode !== 'free' && mode !== 'title' && !!LEVELS[mode];
}

// 1–3 stars from the score, using the level's own thresholds:
// [threeStar, twoStar, oneStar]. A win always earns at least one.
function starsFor(mode, score) {
  var def = LEVELS[mode];
  if (!def || !def.stars) return 0;
  if (score >= def.stars[0]) return 3;
  if (score >= def.stars[1]) return 2;
  if (score >= def.stars[2]) return 1;
  return 1;
}

function starString(n) {
  var s = '';
  for (var i = 0; i < 3; i++) s += i < n ? '★' : '☆';
  return s;
}

// ---- per-challenge best stars + best score, persisted locally ----

var G_stars = {};   // mode -> {stars, score}
var G_starsLoaded = false;

function loadStars() {
  G_stars = {};
  try {
    var raw = window.localStorage.getItem('crashworks-stars');
    if (raw) {
      var parsed = JSON.parse(raw);
      CHALLENGE_ORDER.forEach(function (m) {
        if (parsed[m] && typeof parsed[m].stars === 'number') {
          G_stars[m] = {
            stars: clamp(parsed[m].stars, 0, 3),
            score: parsed[m].score || 0
          };
        }
      });
    }
  } catch (e) { G_stars = {}; }
  G_starsLoaded = true;
}

function saveStars() {
  try { window.localStorage.setItem('crashworks-stars', JSON.stringify(G_stars)); } catch (e) { /* storage unavailable */ }
}

// Record a finished challenge: keep the best star count and the best
// score per mode. Returns the stars earned this run.
function recordStars(mode, score) {
  var n = starsFor(mode, score);
  var prev = G_stars[mode] || { stars: 0, score: 0 };
  if (n > prev.stars || score > prev.score) {
    G_stars[mode] = { stars: Math.max(n, prev.stars), score: Math.max(score, prev.score) };
    saveStars();
  }
  return n;
}

function bestStars(mode) {
  var b = G_stars[mode];
  return b ? b.stars : 0;
}

function bestScore(mode) {
  var b = G_stars[mode];
  return b ? b.score : 0;
}

// ---- goal marks the renderer draws per level ----

function dominoBell() {
  var d = LEVELS.domino;
  return { x: d.bellX, y: d.bellY };
}

function knockdownLineY() {
  return LEVELS.knockdown.flatLineY;
}
