// Crashworks — sound.js
// WebAudio synth effects only. No audio files, no network. Every call is
// guarded so a missing AudioContext (or a headless screenshot run) can
// never break the game loop.
'use strict';

var Sfx = {
  ctx: null,
  master: null,

  ensure: function () {
    if (this.ctx || G.muted) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.22;
      this.master.connect(this.ctx.destination);
    } catch (e) { this.ctx = null; }
  },

  resume: function () {
    this.ensure();
    try {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) { /* ignore */ }
  },

  // One short oscillator blip with an exponential decay envelope.
  tone: function (freq, dur, type, vol, slideTo) {
    if (G.muted || !this.ctx) return;
    try {
      var t0 = this.ctx.currentTime;
      var osc = this.ctx.createOscillator();
      var gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(vol || 0.5, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch (e) { /* ignore */ }
  },

  // Filtered noise burst (impacts, crashes) built from a scratch buffer.
  noise: function (dur, vol, cutoff) {
    if (G.muted || !this.ctx) return;
    try {
      var len = Math.floor(this.ctx.sampleRate * dur);
      var buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = this.ctx.createBufferSource();
      src.buffer = buf;
      var filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = cutoff || 900;
      var gain = this.ctx.createGain();
      gain.gain.value = vol || 0.5;
      src.connect(filt);
      filt.connect(gain);
      gain.connect(this.master);
      src.start();
    } catch (e) { /* ignore */ }
  },

  click: function () { this.tone(660, 0.06, 'square', 0.18); },
  place: function () { this.tone(320, 0.09, 'triangle', 0.35, 210); },
  thud: function (v) { this.tone(90, 0.16, 'sine', 0.25 + 0.45 * v, 45); this.noise(0.08, 0.12 * v, 500); },
  creak: function () { this.tone(140, 0.28, 'sawtooth', 0.10, 95); },
  snap: function () { this.noise(0.18, 0.5, 2400); this.tone(180, 0.12, 'square', 0.25, 60); },
  crash: function () { this.noise(0.5, 0.7, 1400); this.tone(70, 0.4, 'sine', 0.5, 35); },
  boom: function () { this.noise(0.7, 0.9, 700); this.tone(55, 0.6, 'sine', 0.7, 28); },
  fanfare: function () {
    var self = this;
    [523, 659, 784, 1047].forEach(function (f, i) {
      setTimeout(function () { self.tone(f, 0.22, 'triangle', 0.4); }, i * 110);
    });
  },
  fail: function () {
    var self = this;
    [330, 262, 196].forEach(function (f, i) {
      setTimeout(function () { self.tone(f, 0.25, 'sawtooth', 0.18); }, i * 130);
    });
  },
  // A short rising blip when a test starts.
  go: function () { this.tone(440, 0.12, 'triangle', 0.3, 880); }
};
