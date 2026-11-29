// Crashworks — random.js
// Seeded RNG (mulberry32) so screenshot staging and challenge setups are
// deterministic from a seed. Gameplay randomness always goes through here.
'use strict';

function mulberry32(seed) {
  var a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

var rng = mulberry32(1);

function reseed(seed) {
  G.seed = seed >>> 0 || 1;
  rng = mulberry32(G.seed);
}

function rnd(a, b) {
  if (a === undefined) return rng();
  if (b === undefined) { b = a; a = 0; }
  return a + rng() * (b - a);
}

function rndInt(a, b) {
  return Math.floor(rnd(a, b + 1));
}

function pick(arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function chance(p) {
  return rng() < p;
}

// A jittered value around `base`, used for dust and shake variation.
function jitter(base, amount) {
  return base + (rng() - 0.5) * 2 * amount;
}
