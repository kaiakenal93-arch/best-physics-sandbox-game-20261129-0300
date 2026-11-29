// Crashworks — effects.js
// Every visual effect that is not a body: dust, splinters, glass
// shards, shockwave rings, screen shake. world.js and parts.js call
// into here; render.js draws what this file spawns. Nothing here
// touches the physics engine — effects are visual only, so they can
// never destabilise a test.
'use strict';

function addShake(n) {
  G.shake = Math.max(G.shake, n);
}

// A puff of dust: soft round particles that rise a little, then fall.
function spawnDust(x, y, n, color, speed) {
  for (var i = 0; i < n; i++) {
    var a = rnd(0, Math.PI * 2);
    var s = rnd(20, speed || 120);
    G.particles.push({
      x: x, y: y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
      life: rnd(0.4, 0.9), max: 0.9,
      size: rnd(2, 6), color: color, grav: 160
    });
  }
  trimParticles();
}

// Wood/steel splinters: small spinning rectangles with heavy gravity.
function spawnSplinters(x, y, color, n) {
  for (var i = 0; i < n; i++) {
    var a = rnd(0, Math.PI * 2);
    var s = rnd(60, 240);
    G.particles.push({
      x: x, y: y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120,
      life: rnd(0.5, 1.1), max: 1.1,
      size: rnd(2, 5), color: color, grav: 420, splinter: true
    });
  }
  trimParticles();
}

// Glass shards: flat blue slivers that glint (pale) and fall fast.
// Used when a glass pane shatters on its first hard impact.
function spawnShards(x, y, n) {
  for (var i = 0; i < (n || 8); i++) {
    var a = rnd(0, Math.PI * 2);
    var s = rnd(80, 300);
    G.particles.push({
      x: x, y: y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 160,
      life: rnd(0.6, 1.2), max: 1.2,
      size: rnd(3, 7), color: '#bfe6fb', grav: 520, shard: true
    });
  }
  trimParticles();
}

// A balloon pop: a fast expanding ring plus a burst of red confetti.
function spawnPop(x, y) {
  spawnShockwave(x, y, 90, '#ff5a4d');
  for (var i = 0; i < 14; i++) {
    var a = rnd(0, Math.PI * 2);
    var s = rnd(120, 320);
    G.particles.push({
      x: x, y: y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80,
      life: rnd(0.4, 0.8), max: 0.8,
      size: rnd(2, 4), color: '#ff5a4d', grav: 300, splinter: true
    });
  }
  trimParticles();
}

// An expanding shockwave ring: drawn as a stroked circle that grows
// and fades. The ring is a particle with kind 'ring' so the normal
// particle update moves it and render.js draws it.
function spawnShockwave(x, y, maxR, color) {
  G.particles.push({
    x: x, y: y, vx: 0, vy: 0,
    life: 0.55, max: 0.55, size: 0,
    color: color || '#ffffff', grav: 0, ring: true, maxR: maxR || 220
  });
  trimParticles();
}

// A white flash ring for big blasts (TNT): a second, wider ring.
function spawnBlastFlash(x, y) {
  spawnShockwave(x, y, 260, '#ffffff');
  spawnShockwave(x, y, 170, '#ffb347');
  spawnDust(x, y, 30, '#8a8a8a', 300);
  spawnDust(x, y, 14, '#ffb347', 240);
}

// Radial impulse + dust. Used by bombs and TNT crates; the impulse
// falls off with distance and lifts bodies slightly, so a blast
// scatters a tower instead of punching one hole through it.
function spawnExplosion(x, y, radius, power) {
  var bodies = Matter.Composite.allBodies(engine.world);
  bodies.forEach(function (b) {
    if (b.isStatic) return;
    var d = Math.sqrt(dist2(x, y, b.position.x, b.position.y));
    if (d < radius && d > 1) {
      var f = (1 - d / radius) * power * 0.001 * b.mass;
      var ang = Math.atan2(b.position.y - y, b.position.x - x);
      Matter.Body.applyForce(b, b.position, {
        x: Math.cos(ang) * f, y: Math.sin(ang) * f - f * 0.35
      });
      Matter.Sleeping.set(b, false);
    }
  });
  spawnDust(x, y, 26, '#8a8a8a', 260);
  spawnDust(x, y, 12, '#ffb347', 200);
}

function trimParticles() {
  if (G.particles.length > 400) G.particles.splice(0, G.particles.length - 400);
}

// Step every particle once per fixed step: age it, gravity, drag.
// Rings do not move; they only age (render.js sizes them by age).
function updateParticles(dt) {
  for (var i = G.particles.length - 1; i >= 0; i--) {
    var p = G.particles[i];
    p.life -= dt;
    if (p.life <= 0) { G.particles.splice(i, 1); continue; }
    if (p.ring) continue;
    p.vy += p.grav * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
  }
}
