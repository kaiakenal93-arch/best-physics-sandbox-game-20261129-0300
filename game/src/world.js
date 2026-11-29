// Crashworks — world.js
// The matter-js engine: creation, fixed-step simulation, terrain per mode,
// strain tracking, wood breaking, balloon buoyancy, TNT/glass/balloon
// impact rules, NaN/out-of-world guards, quake and wind. Particles and
// blasts live in effects.js. This is the only file that calls Engine.update.
'use strict';

var engine = null;
var world = null;

function initWorld() {
  engine = Matter.Engine.create({ enableSleeping: true });
  world = engine.world;
  engine.gravity.y = GRAVITY_NORMAL;
  engine.positionIterations = 8;
  engine.velocityIterations = 6;
  Matter.Events.on(engine, 'collisionStart', onCollisionStart);
}

function clearTerrain() {
  G.terrain.forEach(function (b) { Matter.Composite.remove(world, b); });
  G.terrain = [];
}

function clearDynamic() {
  // Remove every player part, constraint, truck and crane — keep terrain.
  for (var i = G.parts.length - 1; i >= 0; i--) removePart(G.parts[i]);
  for (var j = G.constraints.length - 1; j >= 0; j--) removeConstraint(G.constraints[j]);
  removeTruck();
  removeCrane();
  G.particles = [];
  G.undoStack = [];
  G.banner = null;
  G.testActive = false;
  G.testDone = false;
  G.score = 0;
  G.timer = 0;
}

function clearWorld() {
  clearDynamic();
  clearTerrain();
}

function addTerrain(body, label) {
  body.label = label || 'cw-terrain';
  body.isStatic = true;
  Matter.Composite.add(world, body);
  G.terrain.push(body);
  return body;
}

// Per-mode terrain. Free/tower/vehicle get a full floor; bridge gets two
// cliffs with a 420 px gap the player must span.
function buildTerrain(mode) {
  clearTerrain();
  if (mode === 'bridge') {
    // Left cliff 0..330, right cliff 750..1280, deck level y = 560.
    addTerrain(Matter.Bodies.rectangle(165, 640, 330, 160), 'cw-cliff');
    addTerrain(Matter.Bodies.rectangle(1015, 640, 530, 160), 'cw-cliff');
    // A deep pit floor so a collapsed truck is visibly lost, not bounced.
    addTerrain(Matter.Bodies.rectangle(540, 900, 420, 60), 'cw-pit');
    return;
  }
  addTerrain(Matter.Bodies.rectangle(640, 660, 1280, 80), 'cw-ground');
  if (mode === 'free') {
    // Two anchor pillars the player can pin ropes and beams to.
    addTerrain(Matter.Bodies.rectangle(90, 540, 36, 160), 'cw-pillar');
    addTerrain(Matter.Bodies.rectangle(1190, 540, 36, 160), 'cw-pillar');
  }
  if (mode === 'vehicle') {
    // A launch ramp the home-built vehicle rolls down.
    var ramp = Matter.Bodies.rectangle(700, 590, 260, 18, { angle: -0.32 });
    addTerrain(ramp, 'cw-ramp');
  }
  if (mode === 'domino') {
    // Start pad (tip the first domino here) and the bell post the
    // chain has to reach. The bell itself is drawn by render.js.
    var d = LEVELS.domino;
    addTerrain(Matter.Bodies.rectangle(d.startX, GROUND_Y - 5, 70, 10), 'cw-pad');
    addTerrain(Matter.Bodies.rectangle(d.bellX, GROUND_Y - 45, 10, 90), 'cw-bellpost');
    addTerrain(Matter.Bodies.circle(d.bellX, d.bellY, 18, {}), 'cw-bell');
  }
  if (mode === 'knockdown') {
    // A low platform slab the pre-built tower stands on. 280 wide so
    // the wrecking ball (rest x 870) hangs clear of its right edge.
    addTerrain(Matter.Bodies.rectangle(700, GROUND_Y - 10, 280, 20), 'cw-platform');
  }
}

function applyGravityMode() {
  var g = [GRAVITY_NORMAL, 0.35, 0][G.gravityMode];
  engine.gravity.y = g;
  setMsg('Gravity: ' + G.gravityNames[G.gravityMode], 2);
}

function onCollisionStart(ev) {
  for (var i = 0; i < ev.pairs.length; i++) {
    var pair = ev.pairs[i];
    var a = pair.bodyA, b = pair.bodyB;
    var speed = Math.max(a.speed, b.speed);
    if (speed < 2.5) continue;
    var rec = findPartByBody(a) || findPartByBody(b);
    var other = rec && rec.body === a ? b : a;
    if (rec) {
      var hit = clamp((speed - 2.5) / 12, 0.1, 1);
      rec.strain = Math.max(rec.strain, hit);
      rec.strainPeak = Math.max(rec.strainPeak, hit);
      if (speed > 9) {
        spawnDust((a.position.x + b.position.x) / 2, (a.position.y + b.position.y) / 2, 6, '#cbb98f', 120);
        if (speed > 13) Sfx.thud(clamp(speed / 18, 0.3, 1));
      }
      // A bomb detonates on a hard hit.
      if (rec.kind === 'bomb' && speed > 7) detonateBomb(rec);
      // A TNT crate goes off on a hard hit against another PART — not
      // on landing on the ground, or a placed crate would blow up the
      // moment it was set down. A truly violent impact (>14) sets it
      // off against anything.
      if (rec.kind === 'tnt' && (speed > 14 || (speed > 8 && other && !other.isStatic))) detonateTnt(rec);
      // Glass never survives a hard hit from another part: it shatters
      // on first impact. Landing on the ground does not count, or a
      // placed pane would shatter before the player could use it.
      if (rec.kind === 'glass' && speed > 6 && other && !other.isStatic) shatterGlass(rec);
      // A balloon pops on a hard hit from another part.
      if (rec.kind === 'balloon' && speed > 9 && other && !other.isStatic) popBalloon(rec);
    }
    // Truck wheels hitting the bridge deck: strain the planks below.
    if (other && other.label === 'cw-truck-wheel' && rec) {
      rec.strain = Math.max(rec.strain, clamp(speed / 14, 0.2, 0.9));
    }
  }
}

// One fixed 1/60 s step. Guards run every step so a bad body can never
// freeze or explode the sim: NaN bodies and bodies far below the world
// are removed, and wood breaks cleanly instead of stretching forever.
function stepWorld() {
  if (G.frozen || G.paused) return;
  Matter.Engine.update(engine, FIXED_DT);
  G.time += FIXED_DT / 1000;

  // Constraint strain: stretch beyond rest length, plus impact strain.
  for (var i = 0; i < G.constraints.length; i++) {
    var cr = G.constraints[i];
    var c = cr.c;
    if (!c.bodyA || !c.bodyB) continue;
    var ax = c.bodyA.position.x + (c.pointA ? c.pointA.x : 0);
    var ay = c.bodyA.position.y + (c.pointA ? c.pointA.y : 0);
    var bx = c.bodyB.position.x + (c.pointB ? c.pointB.x : 0);
    var by = c.bodyB.position.y + (c.pointB ? c.pointB.y : 0);
    var len = Math.sqrt(dist2(ax, ay, bx, by));
    var stretch = cr.rest > 0 ? Math.abs(len - cr.rest) / cr.rest : 0;
    cr.strain = clamp(stretch * 4, 0, 1);
    if (cr.a) cr.a.strain = Math.max(cr.a.strain, cr.strain * 0.8);
    if (cr.b) cr.b.strain = Math.max(cr.b.strain, cr.strain * 0.8);
    // Wood ropes snap under extreme stretch; springs never snap.
    if (cr.kind === 'rope' && stretch > 0.45) {
      snapConstraint(cr, 'Rope snapped!');
    }
  }

  // Per-part strain decay + wood breaking + guards.
  for (var j = G.parts.length - 1; j >= 0; j--) {
    var rec = G.parts[j];
    var b = rec.body;
    if (!isFinite(b.position.x) || !isFinite(b.position.y) ||
        !isFinite(b.speed) || isNaN(b.angle)) {
      removePart(rec);
      continue;
    }
    if (b.position.y > 1100 || b.position.x < -400 || b.position.x > 1700) {
      removePart(rec);
      continue;
    }
    // Balloons rise: a steady upward force a touch stronger than
    // their weight (gravity pulls at 0.001*mass per step in matter
    // units), so they float up gently instead of rocketing away.
    // In zero gravity there is nothing to rise against, so they hover.
    if (rec.kind === 'balloon') {
      var lift = engine.gravity.y > 0 ? 0.00105 * b.mass : 0;
      Matter.Body.applyForce(b, b.position, { x: 0.00004 * G.windDir * b.mass * (G.windT > 0 ? 1 : 0), y: -lift });
      Matter.Sleeping.set(b, false);
      if (rec.strain > 0.5) { popBalloon(rec); continue; }
    }
    rec.strain *= 0.94;
    // Wood beams break when they have been red-hot for a while.
    if (rec.material === 'wood' && (rec.kind === 'beam' || rec.kind === 'plank') &&
        rec.strain > 0.82 && b.speed > 6) {
      breakBeam(rec);
    }
  }

  // Truck drive: spin the wheels while the test runs. A gentle forward
  // push on the chassis keeps it from stalling on a sagging deck.
  if (G.truck && G.truck.driving && !G.truck.done) {
    G.truck.wheels.forEach(function (w) {
      Matter.Body.setAngularVelocity(w, 0.55);
      Matter.Sleeping.set(w, false);
    });
    Matter.Body.applyForce(G.truck.chassis, G.truck.chassis.position, {
      x: 0.00012 * G.truck.chassis.mass, y: 0
    });
    Matter.Body.setAngularVelocity(G.truck.chassis, 0);
    G.truck.maxX = Math.max(G.truck.maxX, G.truck.chassis.position.x);
  }

  // Wind gusts push light bodies sideways — a steady push, not a blast,
  // so a well-built tower leans but a sloppy one topples. The force
  // pulses (a gust envelope) so a good tower can sway and recover
  // between gusts instead of being shoved over in one long push.
  if (G.windT > 0) {
    G.windT -= FIXED_DT / 1000;
    var gust = 0.5 + 0.5 * Math.sin(G.time * 3);
    var bodies = Matter.Composite.allBodies(world);
    bodies.forEach(function (b) {
      if (!b.isStatic && b.mass < 4) {
        Matter.Body.applyForce(b, b.position, { x: 0.00004 * gust * b.mass * G.windDir, y: 0 });
        Matter.Sleeping.set(b, false);
      }
    });
  }

  updateParticles(FIXED_DT / 1000);
  if (G.shake > 0) G.shake = Math.max(0, G.shake - 0.6);
  if (G.msgT > 0) G.msgT -= FIXED_DT / 1000;
}

function snapConstraint(cr, msg) {
  var mid = { x: 0, y: 0 };
  if (cr.c.bodyA && cr.c.bodyB) {
    mid.x = (cr.c.bodyA.position.x + cr.c.bodyB.position.x) / 2;
    mid.y = (cr.c.bodyA.position.y + cr.c.bodyB.position.y) / 2;
    spawnDust(mid.x, mid.y, 8, '#d8c49a', 140);
  }
  removeConstraint(cr);
  Sfx.snap();
  if (msg) setMsg(msg, 2);
}

function breakBeam(rec) {
  var p = rec.body.position;
  // Twice the debris of v1: a break should read as a break.
  spawnSplinters(p.x, p.y, rec.material === 'steel' ? '#7d8aa0' : '#c98f4e', 20);
  spawnDust(p.x, p.y, 16, '#b89a6a', 160);
  removePart(rec);
  G.brokenCount++;
  Sfx.snap();
  addShake(4);
}

// Earthquake: a sideways jolt through every body plus screen shake.
function triggerQuake() {
  if (G.mode === 'title') return;
  var bodies = Matter.Composite.allBodies(world);
  bodies.forEach(function (b) {
    if (b.isStatic) return;
    var dir = b.position.x < 640 ? 1 : -1;
    Matter.Body.applyForce(b, b.position, {
      x: dir * 0.0012 * b.mass, y: -0.0009 * b.mass
    });
    Matter.Body.setAngularVelocity(b, (rnd() - 0.5) * 0.3);
    Matter.Sleeping.set(b, false);
  });
  addShake(14);
  G.stats.quakes++;
  Sfx.crash();
  spawnDust(640, GROUND_Y, 20, '#9a8a6a', 200);
  setMsg('EARTHQUAKE!', 2);
}

function triggerWind() {
  if (G.mode === 'title') return;
  G.windT = 2.5;
  G.windDir = chance(0.5) ? 1 : -1;
  Sfx.creak();
  setMsg('Wind gust ' + (G.windDir > 0 ? '→' : '←') + ' for 2.5 s', 2);
}

// ---- particles live in effects.js now ----
// spawnDust / spawnSplinters / spawnShards / spawnShockwave /
// spawnExplosion / updateParticles are defined in effects.js and
// called from here. This file only owns the engine and the rules.
