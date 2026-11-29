// Crashworks — Build It. Break It.
// config.js — shared constants, palette, helpers and the global game state.
// Every other src/*.js file reads and writes the single state object `G` here.
'use strict';

var W = 1280;
var H = 720;
var GROUND_Y = 620;      // top of the yard floor in free/tower/vehicle modes
var TOOLBAR_Y = 640;     // toolbar strip occupies y 640..720
var TOOLBAR_H = 80;
var PART_CAP = 150;      // max dynamic parts on screen at once
var FIXED_DT = 1000 / 60;
var GRAVITY_NORMAL = 1;
var TOOLBAR_MAX_PARTS_HINT = PART_CAP; // toolbar greys out past the cap

var PALETTE = {
  skyTop: '#7ec8f2',
  skyMid: '#bfe6fb',
  skyBot: '#ffe9b8',
  sun: '#ffd94d',
  cloud: '#ffffff',
  ground: '#8a6b46',
  groundTop: '#a8875e',
  grass: '#7fae56',
  cliff: '#9c7a52',
  cliffEdge: '#c9a06a',
  wood: '#c98f4e',
  woodDark: '#9a6a33',
  woodLight: '#e0aa68',
  steel: '#7d8aa0',
  steelDark: '#55627a',
  steelLight: '#aab6c8',
  rope: '#d8c49a',
  spring: '#e05252',
  wheel: '#2e2a26',
  wheelHub: '#d8d8d8',
  ball: '#e05252',
  bomb: '#222222',
  truck: '#e8802e',
  truckDark: '#b95e14',
  crane: '#f2b705',
  flag: '#2fae5f',
  domino: '#efe9dc',
  dominoEdge: '#b9ac8f',
  balloon: '#ff5a4d',
  balloonString: '#8a7a5a',
  tnt: '#c0392b',
  tntDark: '#7e241a',
  glass: '#9fd8ef',
  glassEdge: '#5aa8cc',
  skyline: '#5d7ea6',
  skylineFar: '#7ba0c4',
  ink: '#22303c',
  panel: '#22303c',
  panelEdge: '#3d5568',
  accent: '#ffd94d',
  danger: '#ff3b30',
  ok: '#2fae5f'
};

var TOOL_DEFS = [
  { id: 'beam',    label: 'Beam',    key: '1' },
  { id: 'plank',   label: 'Plank',   key: '2' },
  { id: 'ball',    label: 'Ball',    key: '3' },
  { id: 'box',     label: 'Box',     key: '4' },
  { id: 'wheel',   label: 'Wheel',   key: '5' },
  { id: 'domino',  label: 'Domino',  key: 'D' },
  { id: 'balloon', label: 'Balloon', key: 'B' },
  { id: 'tnt',     label: 'TNT',     key: 'T' },
  { id: 'glass',   label: 'Glass',   key: 'L' },
  { id: 'rope',    label: 'Rope',    key: '6' },
  { id: 'spring',  label: 'Spring',  key: '7' },
  { id: 'pin',     label: 'Pin',     key: '8' },
  { id: 'bomb',    label: 'Bomb',    key: '9' },
  { id: 'wreck',   label: 'Wreck',   key: '0' },
  { id: 'erase',   label: 'Eraser',  key: 'E' }
];

var ACTION_DEFS = [
  { id: 'test',    label: 'TEST' },
  { id: 'quake',   label: 'Quake' },
  { id: 'wind',    label: 'Wind' },
  { id: 'gravity', label: 'Gravity' },
  { id: 'freeze',  label: 'Freeze' },
  { id: 'clear',   label: 'Clear' },
  { id: 'undo',    label: 'Undo' }
];

// The one global state object. main.js owns the loop; world.js owns the
// engine; tools.js owns placement; challenges.js owns modes and scoring.
var G = {
  mode: 'title',        // title | free | bridge | tower | vehicle
  prevMode: 'free',
  tool: 'beam',
  material: 'wood',     // wood | steel
  ghostAngle: 0,
  parts: [],            // {id, kind, body, material, strain, born}
  constraints: [],      // {id, kind, c (Matter.Constraint), a, b, rest, strain}
  terrain: [],          // static bodies (ground, cliffs, pillars, ramp)
  particles: [],        // {x,y,vx,vy,life,max,size,color,grav}
  truck: null,          // {chassis, wheels:[], cons:[], driving, done}
  crane: null,          // {arm, ball, rope, baseX, baseY}
  banner: null,         // {text, sub, kind, until}
  score: 0,
  best: 0,
  timer: 0,             // test clock (seconds)
  testActive: false,
  testWon: false,
  testDone: false,
  testStart: 0,
  partsUsedAtTest: 0,
  paused: false,
  frozen: false,
  muted: false,
  gravityMode: 0,       // 0 normal, 1 low, 2 zero
  gravityNames: ['Normal', 'Low', 'Zero-G'],
  windT: 0,             // remaining wind gust seconds
  windDir: 1,
  shake: 0,
  mouse: { x: 0, y: 0, down: false },
  linkFrom: null,       // {body, x, y} while drawing a rope/spring
  undoStack: [],        // part/constraint ids in placement order
  placedCount: 0,
  brokenCount: 0,
  seed: 1,
  time: 0,              // seconds since load
  titleSel: 0,          // highlighted title button
  msg: '',              // one-line help/status text
  msgT: 0,
  stats: { quakes: 0, bombs: 0, tests: 0 },
  dominoChain: 0,   // dominoes fallen in the current domino test
  dominoTotal: 0,   // dominoes placed when the domino test started
  bellRung: false,  // domino test: the chain reached the bell
  swingsLeft: 0     // knockdown test: wrecking-ball swings remaining
};

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function dist2(x1, y1, x2, y2) {
  var dx = x2 - x1, dy = y2 - y1;
  return dx * dx + dy * dy;
}
function fmtTime(s) {
  var m = Math.floor(s / 60);
  var r = (s - m * 60).toFixed(1);
  return m + ':' + (r < 10 ? '0' : '') + r;
}
function strainColor(strain) {
  // 0 = calm wood/steel tint, 0.5 = yellow, 1 = glowing red.
  var t = clamp(strain, 0, 1);
  if (t < 0.5) {
    var u = t / 0.5;
    return 'rgb(' + Math.round(lerp(220, 255, u)) + ',' +
      Math.round(lerp(190, 200, u)) + ',' + Math.round(lerp(90, 40, u)) + ')';
  }
  var v = (t - 0.5) / 0.5;
  return 'rgb(255,' + Math.round(lerp(200, 59, v)) + ',' +
    Math.round(lerp(40, 48, v)) + ')';
}
function setMsg(text, seconds) {
  G.msg = text;
  G.msgT = seconds || 3;
}
function loadBest() {
  try {
    var v = window.localStorage.getItem('crashworks-best');
    G.best = v ? parseInt(v, 10) || 0 : 0;
  } catch (e) { G.best = 0; }
}
function saveBest() {
  try { window.localStorage.setItem('crashworks-best', String(G.best)); } catch (e) { /* storage unavailable */ }
}
