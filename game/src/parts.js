// Crashworks — parts.js
// Part factory: every buildable piece is a matter-js body (or constraint)
// wrapped in a small record {id, kind, body, material, strain} that the
// rest of the game tracks. Nothing here draws; render.js does that.
'use strict';

var nextPartId = 1;

function materialProps(mat) {
  if (mat === 'steel') {
    return { density: 0.004, friction: 0.45, frictionStatic: 0.6, restitution: 0.05 };
  }
  return { density: 0.0012, friction: 0.55, frictionStatic: 0.7, restitution: 0.08 };
}

function baseBody(body, kind, mat) {
  body.label = 'cw-' + kind;
  body.plugin = body.plugin || {};
  body.plugin.cwKind = kind;
  return body;
}

function registerPart(kind, body, mat) {
  var rec = {
    id: nextPartId++,
    kind: kind,
    body: body,
    material: mat || G.material,
    strain: 0,
    strainPeak: 0,
    born: G.time
  };
  G.parts.push(rec);
  G.undoStack.push({ type: 'part', id: rec.id });
  return rec;
}

function partCount() { return G.parts.length; }
function atCap() { return G.parts.length >= PART_CAP; }

function findPartByBody(body) {
  for (var i = 0; i < G.parts.length; i++) {
    if (G.parts[i].body === body) return G.parts[i];
  }
  return null;
}

function findPart(id) {
  for (var i = 0; i < G.parts.length; i++) {
    if (G.parts[i].id === id) return G.parts[i];
  }
  return null;
}

function makeBeam(x, y, angle, mat) {
  var p = materialProps(mat);
  var body = Matter.Bodies.rectangle(x, y, 120, 14, {
    angle: angle || 0, density: p.density, friction: p.friction,
    frictionStatic: p.frictionStatic, restitution: p.restitution,
    chamfer: { radius: 3 }
  });
  baseBody(body, 'beam', mat);
  return registerPart('beam', body, mat);
}

function makePlank(x, y, angle, mat) {
  var p = materialProps(mat);
  var body = Matter.Bodies.rectangle(x, y, 90, 12, {
    angle: angle || 0, density: p.density, friction: p.friction,
    frictionStatic: p.frictionStatic, restitution: p.restitution,
    chamfer: { radius: 3 }
  });
  baseBody(body, 'plank', mat);
  return registerPart('plank', body, mat);
}

function makeBall(x, y, mat) {
  var p = materialProps(mat);
  var body = Matter.Bodies.circle(x, y, 18, {
    density: p.density, friction: 0.25, frictionStatic: 0.3,
    restitution: 0.55, frictionAir: 0.008
  });
  baseBody(body, 'ball', mat);
  return registerPart('ball', body, mat);
}

function makeBox(x, y, angle, mat) {
  var p = materialProps(mat);
  var body = Matter.Bodies.rectangle(x, y, 40, 40, {
    angle: angle || 0, density: p.density, friction: p.friction,
    frictionStatic: p.frictionStatic, restitution: 0.1,
    chamfer: { radius: 4 }
  });
  baseBody(body, 'box', mat);
  return registerPart('box', body, mat);
}

function makeWheel(x, y) {
  var body = Matter.Bodies.circle(x, y, 22, {
    density: 0.0016, friction: 0.9, frictionStatic: 0.9,
    restitution: 0.15, frictionAir: 0.01
  });
  baseBody(body, 'wheel', 'steel');
  return registerPart('wheel', body, 'steel');
}

function makeBomb(x, y) {
  var body = Matter.Bodies.circle(x, y, 16, {
    density: 0.002, friction: 0.4, restitution: 0.2
  });
  baseBody(body, 'bomb', 'steel');
  var rec = registerPart('bomb', body, 'steel');
  rec.fuse = 0; // counts up on hard impact; detonates at 1
  return rec;
}

function addConstraint(kind, c, aRec, bRec) {
  var rec = {
    id: nextPartId++,
    kind: kind,
    c: c,
    a: aRec || null,
    b: bRec || null,
    rest: c.length,
    strain: 0
  };
  G.constraints.push(rec);
  G.undoStack.push({ type: 'constraint', id: rec.id });
  return rec;
}

// Rope: a stiff constraint between two bodies (or a body and a world point).
function makeRope(aBody, aPoint, bBody, bPoint) {
  var len = Math.sqrt(dist2(aPoint.x, aPoint.y, bPoint.x, bPoint.y));
  var c = Matter.Constraint.create({
    bodyA: aBody, pointA: aPoint,
    bodyB: bBody || undefined, pointB: bPoint,
    length: Math.max(20, len), stiffness: 0.9, damping: 0.05
  });
  // With no second body the rope anchors to a fixed world point.
  Matter.Composite.add(engine.world, c);
  var aRec = aBody ? findPartByBody(aBody) : null;
  var bRec = bBody ? findPartByBody(bBody) : null;
  return addConstraint('rope', c, aRec, bRec);
}

// Spring: a soft, bouncy constraint between two bodies.
function makeSpring(aBody, aPoint, bBody, bPoint) {
  var len = Math.sqrt(dist2(aPoint.x, aPoint.y, bPoint.x, bPoint.y));
  var c = Matter.Constraint.create({
    bodyA: aBody, pointA: aPoint,
    bodyB: bBody, pointB: bPoint,
    length: Math.max(24, len), stiffness: 0.04, damping: 0.12
  });
  Matter.Composite.add(engine.world, c);
  return addConstraint('spring', c, findPartByBody(aBody), findPartByBody(bBody));
}

// Pin: weld one body to a fixed world point (an anchor bolt). The
// constraint holds the body's local point at the world point exactly.
function makePin(body, point) {
  var local = Matter.Vector.rotate(
    { x: point.x - body.position.x, y: point.y - body.position.y }, -body.angle);
  var c = Matter.Constraint.create({
    bodyA: body, pointA: local,
    pointB: { x: point.x, y: point.y },
    length: 0, stiffness: 1, damping: 0.1
  });
  Matter.Composite.add(engine.world, c);
  return addConstraint('pin', c, findPartByBody(body), null);
}

// Bolt a fresh beam/plank/box to the neighbours it nearly touches: two
// stiff length-0 constraints at two points on the shared edge, so the
// joint resists rotation as well as separation. This is what makes a
// player-built bridge act like one structure instead of loose sticks —
// beams bolt to beams they touch. At most three neighbours per part.
// The two-point form matters: one point is a hinge, two make a joint.
function boltPart(rec) {
  if (rec.kind === 'wheel') { axleWheel(rec); return; }
  if (rec.kind !== 'beam' && rec.kind !== 'plank' && rec.kind !== 'box') return;
  var count = 0;
  for (var i = 0; i < G.parts.length && count < 3; i++) {
    var o = G.parts[i];
    if (o === rec) continue;
    if (o.kind !== 'beam' && o.kind !== 'plank' && o.kind !== 'box') continue;
    if (!boundsNear(rec.body.bounds, o.body.bounds, 6)) continue;
    var dx = o.body.position.x - rec.body.position.x;
    var dy = o.body.position.y - rec.body.position.y;
    var horiz = Math.abs(dx) >= Math.abs(dy);
    var offs = horiz ? [{ x: 0, y: -5 }, { x: 0, y: 5 }] : [{ x: -5, y: 0 }, { x: 5, y: 0 }];
    offs.forEach(function (off) {
      var mx = (rec.body.position.x + o.body.position.x) / 2 + off.x;
      var my = (rec.body.position.y + o.body.position.y) / 2 + off.y;
      var pa = Matter.Vector.rotate({ x: mx - rec.body.position.x, y: my - rec.body.position.y }, -rec.body.angle);
      var pb = Matter.Vector.rotate({ x: mx - o.body.position.x, y: my - o.body.position.y }, -o.body.angle);
      var c = Matter.Constraint.create({
        bodyA: rec.body, pointA: pa, bodyB: o.body, pointB: pb,
        length: 0, stiffness: 0.9, damping: 0.3
      });
      Matter.Composite.add(engine.world, c);
      addConstraint('bolt', c, rec, o);
    });
    count++;
  }
  // A chassis placed over wheels axles them, just as a wheel placed
  // under a chassis does (see axleWheel below).
  for (var j = 0; j < G.parts.length; j++) {
    if (G.parts[j].kind === 'wheel' && boundsNear(rec.body.bounds, G.parts[j].body.bounds, 6)) {
      axleWheel(G.parts[j]);
    }
  }
}

// A wheel auto-axles to the beam/plank/box it touches: a length-0
// constraint from the wheel centre to its point on the chassis, the
// same pattern as the truck's axles. So a player builds a working
// vehicle just by placing wheels under a plank — no axle tool needed.
function axleWheel(wheelRec) {
  for (var i = 0; i < G.parts.length; i++) {
    var o = G.parts[i];
    if (o === wheelRec) continue;
    if (o.kind !== 'beam' && o.kind !== 'plank' && o.kind !== 'box') continue;
    if (!boundsNear(wheelRec.body.bounds, o.body.bounds, 6)) continue;
    // Already axled to this chassis?
    var done = false;
    for (var k = 0; k < G.constraints.length; k++) {
      var cr = G.constraints[k];
      if (cr.kind === 'axle' && cr.c.bodyB === wheelRec.body && cr.c.bodyA === o.body) { done = true; break; }
    }
    if (done) return;
    var local = Matter.Vector.rotate(
      { x: wheelRec.body.position.x - o.body.position.x, y: wheelRec.body.position.y - o.body.position.y },
      -o.body.angle);
    var c = Matter.Constraint.create({
      bodyA: o.body, pointA: local,
      bodyB: wheelRec.body, pointB: { x: 0, y: 0 },
      length: 0, stiffness: 1, damping: 0.3
    });
    Matter.Composite.add(engine.world, c);
    addConstraint('axle', c, o, wheelRec);
    return;
  }
}

// Do two bounds touch or come within `pad` px? (Exact-contact parts
// have bounds that merely touch, which plain overlaps() can miss.)
function boundsNear(a, b, pad) {
  return a.min.x - pad <= b.max.x && a.max.x + pad >= b.min.x &&
    a.min.y - pad <= b.max.y && a.max.y + pad >= b.min.y;
}

function removePart(rec) {
  if (!rec) return;
  Matter.Composite.remove(engine.world, rec.body);
  var i = G.parts.indexOf(rec);
  if (i >= 0) G.parts.splice(i, 1);
  // Drop any constraint touching this part.
  for (var j = G.constraints.length - 1; j >= 0; j--) {
    var cr = G.constraints[j];
    if (cr.c.bodyA === rec.body || cr.c.bodyB === rec.body) {
      Matter.Composite.remove(engine.world, cr.c);
      G.constraints.splice(j, 1);
    }
  }
}

function removeConstraint(rec) {
  if (!rec) return;
  Matter.Composite.remove(engine.world, rec.c);
  var i = G.constraints.indexOf(rec);
  if (i >= 0) G.constraints.splice(i, 1);
}

// The truck: a chassis plus two driven wheels on axle constraints.
// It is one "part" for the cap, but its bodies are tracked in G.truck.
function makeTruck(x, y) {
  var chassis = Matter.Bodies.rectangle(x, y, 110, 26, {
    density: 0.0012, friction: 0.3, chamfer: { radius: 6 }
  });
  chassis.label = 'cw-truck';
  var wheelOpts = { density: 0.0015, friction: 0.9, restitution: 0.1 };
  var w1 = Matter.Bodies.circle(x - 34, y + 16, 20, wheelOpts);
  var w2 = Matter.Bodies.circle(x + 34, y + 16, 20, wheelOpts);
  w1.label = 'cw-truck-wheel';
  w2.label = 'cw-truck-wheel';
  var c1 = Matter.Constraint.create({
    bodyA: chassis, pointA: { x: -34, y: 10 },
    bodyB: w1, pointB: { x: 0, y: 0 }, length: 0, stiffness: 0.9, damping: 0.2
  });
  var c2 = Matter.Constraint.create({
    bodyA: chassis, pointA: { x: 34, y: 10 },
    bodyB: w2, pointB: { x: 0, y: 0 }, length: 0, stiffness: 0.9, damping: 0.2
  });
  Matter.Composite.add(engine.world, [chassis, w1, w2, c1, c2]);
  G.truck = {
    chassis: chassis, wheels: [w1, w2], cons: [c1, c2],
    driving: false, done: false, startX: x, maxX: x
  };
  return G.truck;
}

function removeTruck() {
  if (!G.truck) return;
  Matter.Composite.remove(engine.world, G.truck.chassis);
  G.truck.wheels.forEach(function (w) { Matter.Composite.remove(engine.world, w); });
  G.truck.cons.forEach(function (c) { Matter.Composite.remove(engine.world, c); });
  G.truck = null;
}

// Crane + wrecking ball. The ball hangs from the crane tip on a rope;
// the player drags it back and lets go, or presses Wreck to swing it.
function makeCrane(baseX, baseY, armLen) {
  var arm = Matter.Bodies.rectangle(baseX - armLen / 2, baseY - 150, armLen, 12, {
    isStatic: true, angle: 0
  });
  arm.label = 'cw-crane';
  var mast = Matter.Bodies.rectangle(baseX, baseY - 75, 16, 150, { isStatic: true });
  mast.label = 'cw-crane';
  var tipX = baseX - armLen + 10;
  var ball = Matter.Bodies.circle(tipX, baseY - 40, 34, {
    density: 0.006, friction: 0.3, restitution: 0.15, frictionAir: 0.004
  });
  ball.label = 'cw-wreckball';
  var rope = Matter.Constraint.create({
    bodyA: arm, pointA: { x: tipX - (baseX - armLen / 2), y: 0 },
    bodyB: ball, pointB: { x: 0, y: 0 },
    length: 110, stiffness: 1, damping: 0.02
  });
  Matter.Composite.add(engine.world, [arm, mast, ball, rope]);
  G.crane = { arm: arm, mast: mast, ball: ball, rope: rope, tipX: tipX, baseX: baseX, baseY: baseY };
  return G.crane;
}

function removeCrane() {
  if (!G.crane) return;
  Matter.Composite.remove(engine.world, G.crane.arm);
  Matter.Composite.remove(engine.world, G.crane.mast);
  Matter.Composite.remove(engine.world, G.crane.ball);
  Matter.Composite.remove(engine.world, G.crane.rope);
  G.crane = null;
}

// Swing the wrecking ball: a sideways impulse at the ball.
function swingWreck(power) {
  if (!G.crane) return;
  var b = G.crane.ball;
  Matter.Body.setVelocity(b, { x: (power || 14) * (b.position.x < G.crane.tipX + 40 ? -1 : 1), y: -4 });
  Matter.Sleeping.set(b, false);
  Sfx.creak();
  setMsg('Wrecking ball swinging!', 2);
}

function detonateBomb(rec) {
  if (!rec) return;
  var p = rec.body.position;
  spawnExplosion(p.x, p.y, 170, 26);
  removePart(rec);
  G.stats.bombs++;
  G.shake = Math.max(G.shake, 10);
  Sfx.boom();
}

// Radial impulse + dust + debris. Used by bombs and big collapses.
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
