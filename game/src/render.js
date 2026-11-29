// Crashworks — render.js
// All canvas drawing: sky and yard, terrain, parts with material texture
// and strain glow, truck and crane, particles, ghost preview, toolbar,
// HUD, banners and the title screen. Plus render_game_to_text(), the
// machine-readable state summary the playtest driver reads.
'use strict';

var ctx = null;
var canvas = null;

function initRender(c) {
  canvas = c;
  ctx = c.getContext('2d');
}

function draw() {
  if (!ctx) return;
  ctx.save();
  if (G.shake > 0.3) {
    ctx.translate(rnd(-G.shake, G.shake) * 0.5, rnd(-G.shake, G.shake) * 0.5);
  }
  drawSky();
  drawTerrain();
  drawGoalMarks();
  drawCrane();
  drawParts();
  drawTruck();
  drawParticles();
  drawGhost();
  drawLinkLine();
  ctx.restore();
  drawToolbar();
  drawHUD();
  drawBanner();
  if (G.mode === 'title') drawTitle();
}

function drawSky() {
  var g = ctx.createLinearGradient(0, 0, 0, TOOLBAR_Y);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.6, PALETTE.skyMid);
  g.addColorStop(1, PALETTE.skyBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, TOOLBAR_Y);
  // Sun.
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(1120, 80, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.5)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(1120, 80, 46, 0, Math.PI * 2);
  ctx.stroke();
  // Drifting clouds.
  ctx.fillStyle = PALETTE.cloud;
  var t = G.time * 6;
  drawCloud(200 + (t % 1400), 90, 1);
  drawCloud(700 + (t * 0.7 % 1300), 150, 0.7);
  drawCloud(1050 + (t * 0.5 % 1200), 60, 0.85);
}

function drawCloud(x, y, s) {
  var cx = x % 1450 - 80;
  ctx.beginPath();
  ctx.arc(cx, y, 26 * s, 0, Math.PI * 2);
  ctx.arc(cx + 28 * s, y + 6 * s, 20 * s, 0, Math.PI * 2);
  ctx.arc(cx - 28 * s, y + 8 * s, 18 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawTerrain() {
  G.terrain.forEach(function (b) {
    // Matter bodies carry no width/height: measure the rectangle from
    // its first two edges (rotation-safe, works for the ramp too).
    var v = b.vertices;
    var w = Math.round(Math.sqrt(dist2(v[0].x, v[0].y, v[1].x, v[1].y)));
    var h = Math.round(Math.sqrt(dist2(v[1].x, v[1].y, v[2].x, v[2].y)));
    ctx.save();
    ctx.translate(b.position.x, b.position.y);
    ctx.rotate(b.angle);
    if (b.label === 'cw-ground') {
      ctx.fillStyle = PALETTE.ground;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = PALETTE.grass;
      ctx.fillRect(-w / 2, -h / 2, w, 12);
      ctx.fillStyle = PALETTE.groundTop;
      ctx.fillRect(-w / 2, -h / 2 + 12, w, 5);
    } else if (b.label === 'cw-cliff') {
      ctx.fillStyle = PALETTE.cliff;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = PALETTE.cliffEdge;
      ctx.fillRect(-w / 2, -h / 2, w, 14);
      // Rock strata lines.
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2;
      for (var i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 8, -h / 2 + i * 34);
        ctx.lineTo(w / 2 - 8, -h / 2 + i * 34 + 6);
        ctx.stroke();
      }
    } else if (b.label === 'cw-pillar') {
      ctx.fillStyle = '#b9b2a4';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = '#8f887a';
      ctx.fillRect(-w / 2, -h / 2, w, 10);
      ctx.fillStyle = '#6f685c';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ANCHOR', 0, 0);
    } else if (b.label === 'cw-ramp') {
      ctx.fillStyle = '#c9a06a';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = '#8a6b46';
      ctx.fillRect(-w / 2, -h / 2, w, 5);
    } else {
      ctx.fillStyle = PALETTE.ground;
      ctx.fillRect(-w / 2, -h / 2, w, h);
    }
    ctx.restore();
  });
}

function drawGoalMarks() {
  if (G.mode === 'tower') {
    // The height line the tower must reach. 280 px needs a 7-row
    // tower: tall enough to impress, short enough to stand (a 9-row
    // bolted tower bends under its own solver error and topples).
    ctx.save();
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(60, 280);
    ctx.lineTo(1020, 280);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#7a5c00';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('▲ HEIGHT LINE — stack above this', 70, 268);
    ctx.restore();
  }
  if (G.mode === 'vehicle') {
    // The flag at the far end.
    ctx.save();
    ctx.strokeStyle = '#22303c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(1150, GROUND_Y);
    ctx.lineTo(1150, GROUND_Y - 130);
    ctx.stroke();
    ctx.fillStyle = PALETTE.flag;
    ctx.beginPath();
    ctx.moveTo(1150, GROUND_Y - 130);
    ctx.lineTo(1200, GROUND_Y - 112);
    ctx.lineTo(1150, GROUND_Y - 94);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1d5c33';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FLAG', 1175, GROUND_Y - 140);
    // Start line.
    ctx.strokeStyle = 'rgba(34,48,60,0.5)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(180, GROUND_Y - 2);
    ctx.lineTo(180, GROUND_Y - 60);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#22303c';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('START', 180, GROUND_Y - 66);
    ctx.restore();
  }
  if (G.mode === 'bridge') {
    ctx.save();
    ctx.fillStyle = '#7a5c00';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▼ GAP 420 px — build a bridge, then TEST ▼', 540, 505);
    // Pit warning stripes on the cliff edges.
    ctx.fillStyle = 'rgba(255,59,48,0.85)';
    ctx.fillRect(322, 556, 8, 10);
    ctx.fillRect(742, 556, 8, 10);
    ctx.restore();
  }
}

function drawCrane() {
  if (!G.crane) return;
  var c = G.crane;
  ctx.save();
  // Mast + jib.
  ctx.fillStyle = PALETTE.crane;
  ctx.fillRect(c.baseX - 10, c.baseY - 160, 20, 160);
  ctx.fillRect(c.baseX - 160, c.baseY - 166, 170, 14);
  ctx.fillStyle = '#c78f00';
  ctx.fillRect(c.baseX - 10, c.baseY - 166, 20, 14);
  // Counterweight + cab.
  ctx.fillStyle = '#8a6b46';
  ctx.fillRect(c.baseX + 8, c.baseY - 158, 26, 22);
  // Rope from tip to ball.
  ctx.strokeStyle = PALETTE.rope;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(c.tipX, c.baseY - 152);
  ctx.lineTo(c.ball.position.x, c.ball.position.y);
  ctx.stroke();
  // Ball.
  ctx.fillStyle = '#3a3a3a';
  ctx.beginPath();
  ctx.arc(c.ball.position.x, c.ball.position.y, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a5a5a';
  ctx.beginPath();
  ctx.arc(c.ball.position.x - 10, c.ball.position.y - 10, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('10t', c.ball.position.x, c.ball.position.y + 5);
  ctx.restore();
}

function drawParts() {
  G.parts.forEach(function (rec) {
    var b = rec.body;
    ctx.save();
    ctx.translate(b.position.x, b.position.y);
    ctx.rotate(b.angle);
    var strain = rec.strain;
    if (rec.kind === 'beam' || rec.kind === 'plank') {
      var w = rec.kind === 'beam' ? 120 : 90;
      var h = rec.kind === 'beam' ? 14 : 12;
      if (strain > 0.12) {
        ctx.shadowColor = strainColor(strain);
        ctx.shadowBlur = 6 + strain * 18;
      }
      ctx.fillStyle = rec.material === 'steel' ? PALETTE.steel : strainColor(Math.max(strain * 0.7, 0));
      if (rec.material === 'steel' && strain <= 0.12) ctx.fillStyle = PALETTE.steel;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.shadowBlur = 0;
      // Grain / rivets.
      ctx.strokeStyle = rec.material === 'steel' ? 'rgba(255,255,255,0.35)' : 'rgba(90,50,10,0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 6, 0);
      ctx.lineTo(w / 2 - 6, 0);
      ctx.stroke();
      if (rec.material === 'steel') {
        ctx.fillStyle = PALETTE.steelLight;
        [-w / 2 + 10, w / 2 - 10].forEach(function (x) {
          ctx.beginPath(); ctx.arc(x, 0, 2.5, 0, Math.PI * 2); ctx.fill();
        });
      } else {
        ctx.fillStyle = 'rgba(90,50,10,0.5)';
        [-w / 2 + 8, w / 2 - 8].forEach(function (x) {
          ctx.beginPath(); ctx.arc(x, 0, 2, 0, Math.PI * 2); ctx.fill();
        });
      }
      // Strain heat bar on top of the beam.
      if (strain > 0.25) {
        ctx.fillStyle = strainColor(strain);
        ctx.fillRect(-w / 2, -h / 2 - 5, w * strain, 3);
      }
    } else if (rec.kind === 'ball') {
      if (strain > 0.3) { ctx.shadowColor = '#ff6b5e'; ctx.shadowBlur = 10; }
      ctx.fillStyle = PALETTE.ball;
      ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(-6, -6, 5, 0, Math.PI * 2); ctx.fill();
    } else if (rec.kind === 'box') {
      ctx.fillStyle = rec.material === 'steel' ? PALETTE.steel : PALETTE.wood;
      ctx.fillRect(-20, -20, 40, 40);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(-20, -20, 40, 40);
      ctx.beginPath();
      ctx.moveTo(-20, -20); ctx.lineTo(20, 20);
      ctx.moveTo(20, -20); ctx.lineTo(-20, 20);
      ctx.stroke();
    } else if (rec.kind === 'wheel') {
      ctx.fillStyle = PALETTE.wheel;
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#888';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = PALETTE.wheelHub;
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ccc';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(15, 0); ctx.stroke();
    } else if (rec.kind === 'bomb') {
      ctx.fillStyle = PALETTE.bomb;
      ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffb347';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -16); ctx.quadraticCurveTo(6, -24, 12, -20); ctx.stroke();
      ctx.fillStyle = '#ffb347';
      ctx.beginPath(); ctx.arc(12, -20, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  });

  // Constraints: ropes, springs and pins.
  G.constraints.forEach(function (cr) {
    var c = cr.c;
    if (!c.bodyA) return;
    var ax = c.bodyA.position.x + (c.pointA ? c.pointA.x : 0);
    var ay = c.bodyA.position.y + (c.pointA ? c.pointA.y : 0);
    var bx, by;
    if (c.bodyB) {
      bx = c.bodyB.position.x + (c.pointB ? c.pointB.x : 0);
      by = c.bodyB.position.y + (c.pointB ? c.pointB.y : 0);
    } else {
      bx = c.pointB.x; by = c.pointB.y;
    }
    ctx.save();
    if (cr.kind === 'rope') {
      ctx.strokeStyle = cr.strain > 0.4 ? strainColor(cr.strain) : PALETTE.rope;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    } else if (cr.kind === 'spring') {
      ctx.strokeStyle = PALETTE.spring;
      ctx.lineWidth = 3;
      ctx.beginPath();
      var segs = 8;
      for (var i = 0; i <= segs; i++) {
        var t = i / segs;
        var px = lerp(ax, bx, t);
        var py = lerp(ay, by, t) + (i % 2 === 0 ? -7 : 7) * (i > 0 && i < segs ? 1 : 0);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    } else if (cr.kind === 'pin') {
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath(); ctx.arc(bx, by, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#22303c';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(bx, by, 7, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    } else if (cr.kind === 'bolt') {
      // A bolt where two parts were joined: a small dark rivet.
      ctx.fillStyle = '#3a2c14';
      ctx.beginPath(); ctx.arc((ax + bx) / 2, (ay + by) / 2, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath(); ctx.arc((ax + bx) / 2, (ay + by) / 2, 1.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  });
}

function drawTruck() {
  if (!G.truck) return;
  var t = G.truck;
  var ch = t.chassis;
  ctx.save();
  ctx.translate(ch.position.x, ch.position.y);
  ctx.rotate(ch.angle);
  ctx.fillStyle = PALETTE.truck;
  ctx.fillRect(-55, -16, 110, 26);
  ctx.fillStyle = PALETTE.truckDark;
  ctx.fillRect(-55, 4, 110, 6);
  // Cab + window.
  ctx.fillStyle = '#f2a35e';
  ctx.fillRect(28, -30, 26, 18);
  ctx.fillStyle = '#bfe6fb';
  ctx.fillRect(34, -27, 14, 12);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TRUCK', -8, 2);
  ctx.restore();
  t.wheels.forEach(function (w) {
    ctx.save();
    ctx.translate(w.position.x, w.position.y);
    ctx.rotate(w.angle);
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#888';
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ccc';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(14, 0); ctx.stroke();
    ctx.restore();
  });
}

function drawParticles() {
  G.particles.forEach(function (p) {
    ctx.save();
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    if (p.splinter) {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life * 6);
      ctx.fillRect(-p.size, -p.size / 3, p.size * 2, p.size / 1.5);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });
}

function drawGhost() {
  if (G.mode === 'title') return;
  var tool = G.tool;
  if (tool === 'rope' || tool === 'spring' || tool === 'pin' || tool === 'wreck' || tool === 'erase') return;
  var x = G.mouse.x, y = G.mouse.y;
  if (y > TOOLBAR_Y - 10 || x < 0 || x > W) return;
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.translate(x, y);
  ctx.rotate(G.ghostAngle);
  ctx.fillStyle = G.material === 'steel' ? PALETTE.steel : PALETTE.wood;
  if (tool === 'beam') ctx.fillRect(-60, -7, 120, 14);
  else if (tool === 'plank') ctx.fillRect(-45, -6, 90, 12);
  else if (tool === 'ball') { ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill(); }
  else if (tool === 'box') ctx.fillRect(-20, -20, 40, 40);
  else if (tool === 'wheel') { ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill(); }
  else if (tool === 'bomb') { ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  // Snap grid dot.
  ctx.fillStyle = 'rgba(34,48,60,0.6)';
  ctx.beginPath();
  ctx.arc(snapCoord(x), snapCoord(y), 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawLinkLine() {
  if (!G.linkFrom) return;
  ctx.save();
  ctx.strokeStyle = G.tool === 'rope' ? PALETTE.rope : PALETTE.spring;
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(G.linkFrom.x, G.linkFrom.y);
  ctx.lineTo(G.mouse.x, G.mouse.y);
  ctx.stroke();
  ctx.restore();
}

function drawToolbar() {
  ctx.save();
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, TOOLBAR_Y, W, TOOLBAR_H);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, TOOLBAR_Y, W, 3);
  var bx = 8, by = TOOLBAR_Y + 8, bw = 62, bh = 30, gap = 4;
  TOOL_DEFS.forEach(function (t, i) {
    var x = bx + i * (bw + gap);
    var active = G.tool === t.id;
    ctx.fillStyle = active ? PALETTE.accent : '#33475c';
    ctx.fillRect(x, by, bw, bh);
    ctx.strokeStyle = active ? '#fff' : '#556d84';
    ctx.lineWidth = active ? 2 : 1;
    ctx.strokeRect(x, by, bw, bh);
    ctx.fillStyle = active ? '#22303c' : '#e8eef4';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.label, x + bw / 2, by + 13);
    ctx.fillStyle = active ? '#5a4a00' : '#8fa5b8';
    ctx.font = '9px sans-serif';
    ctx.fillText('[' + t.key + ']', x + bw / 2, by + 25);
  });
  var ax = bx + TOOL_DEFS.length * (bw + gap) + 8;
  ACTION_DEFS.forEach(function (a, j) {
    var x = ax + j * (bw + gap);
    var hot = a.id === 'test' && G.testActive;
    ctx.fillStyle = a.id === 'test' ? (hot ? '#7a5c00' : PALETTE.ok) : '#4a6076';
    ctx.fillRect(x, by, bw, bh);
    ctx.strokeStyle = '#6d859c';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, by, bw, bh);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(a.label, x + bw / 2, by + 19);
  });
  // Second row: material toggle + status line.
  ctx.fillStyle = G.material === 'steel' ? PALETTE.steelLight : PALETTE.woodLight;
  ctx.fillRect(bx, by + 34, 130, 28);
  ctx.strokeStyle = '#556d84';
  ctx.strokeRect(bx, by + 34, 130, 28);
  ctx.fillStyle = '#22303c';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Material: ' + G.material.toUpperCase() + '  [M]', bx + 65, by + 53);
  ctx.fillStyle = '#cfe0ee';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  var status = G.msgT > 0 ? G.msg : (MODE_HINTS[G.mode] || '');
  ctx.fillText(status, 150, by + 53);
  ctx.textAlign = 'right';
  ctx.fillText('Parts ' + G.parts.length + '/' + PART_CAP +
    '   Broken ' + G.brokenCount + '   Gravity ' + G.gravityNames[G.gravityMode] +
    (G.frozen ? '   FROZEN' : ''), W - 10, by + 53);
  ctx.restore();
}

function drawHUD() {
  if (G.mode === 'title') return;
  ctx.save();
  ctx.fillStyle = 'rgba(34,48,60,0.85)';
  ctx.fillRect(8, 8, 330, 64);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CRASHWORKS', 18, 30);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(MODE_NAMES[G.mode] || G.mode, 18, 50);
  ctx.fillStyle = '#cfe0ee';
  ctx.font = '12px sans-serif';
  ctx.fillText('Score ' + G.score + '   Best ' + G.best +
    (G.testActive ? '   ⏱ ' + G.timer.toFixed(1) + ' s' : ''), 18, 66);
  // Wind indicator while a gust runs.
  if (G.windT > 0) {
    ctx.fillStyle = '#bfe6fb';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(G.windDir > 0 ? 'WIND →→→' : '←←← WIND', 640, 40);
  }
  ctx.restore();
}

function drawBanner() {
  if (!G.banner || G.time > G.banner.until) return;
  var b = G.banner;
  ctx.save();
  ctx.fillStyle = b.kind === 'win' ? 'rgba(47,174,95,0.92)' : 'rgba(224,82,82,0.92)';
  var w = 620, h = 92;
  ctx.fillRect((W - w) / 2, 200, w, h);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.strokeRect((W - w) / 2, 200, w, h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(b.text, W / 2, 242);
  ctx.font = '14px sans-serif';
  ctx.fillText(b.sub, W / 2, 272);
  ctx.restore();
}

function drawTitle() {
  ctx.save();
  ctx.fillStyle = 'rgba(20,32,44,0.55)';
  ctx.fillRect(0, 0, W, TOOLBAR_Y);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('CRASHWORKS', W / 2, 150);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Build It. Break It.', W / 2, 192);
  ctx.fillStyle = '#e8eef4';
  ctx.font = '16px sans-serif';
  ctx.fillText('Build bridges, towers and vehicles from beams, planks, balls, wheels,', W / 2, 232);
  ctx.fillText('ropes and springs — then drive a truck over them, swing the wrecking', W / 2, 256);
  ctx.fillText('ball, or shake them with an earthquake. Every build can be broken.', W / 2, 280);
  // Mode buttons.
  var modes = [
    { id: 'free', label: 'FREE BUILD', sub: 'open yard, no score' },
    { id: 'bridge', label: '1 · BRIDGE THE GAP', sub: 'truck must cross' },
    { id: 'tower', label: '2 · TOWER TO THE LINE', sub: 'survive 10 s of wind' },
    { id: 'vehicle', label: '3 · ROLL HOME', sub: 'reach the flag' }
  ];
  modes.forEach(function (m, i) {
    var y = 320 + i * 62;
    var hot = G.titleSel === i;
    ctx.fillStyle = hot ? PALETTE.accent : 'rgba(34,48,60,0.9)';
    ctx.fillRect(W / 2 - 260, y, 520, 50);
    ctx.strokeStyle = hot ? '#fff' : '#556d84';
    ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - 260, y, 520, 50);
    ctx.fillStyle = hot ? '#22303c' : '#fff';
    ctx.font = 'bold 19px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(m.label, W / 2 - 240, y + 24);
    ctx.fillStyle = hot ? '#5a4a00' : '#9fb2c4';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(m.sub, W / 2 + 240, y + 24);
  });
  ctx.fillStyle = '#cfe0ee';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Click a mode or press 1–4 · Place with mouse · R rotate · Q quake · W wind · G gravity · F freeze · M mute · Esc menu', W / 2, 600);
  ctx.restore();
}

// Machine-readable state for the playtest driver (never drawn).
function render_game_to_text() {
  var topY = G.mode === 'tower' ? towerTopY() : null;
  return JSON.stringify({
    mode: G.mode,
    tool: G.tool,
    material: G.material,
    parts: G.parts.length,
    constraints: G.constraints.length,
    broken: G.brokenCount,
    placed: G.placedCount,
    score: G.score,
    best: G.best,
    timer: Math.round(G.timer * 10) / 10,
    testActive: G.testActive,
    testDone: G.testDone,
    testWon: G.testWon,
    banner: G.banner ? G.banner.text : null,
    truckX: G.truck ? Math.round(G.truck.chassis.position.x) : null,
    truckY: G.truck ? Math.round(G.truck.chassis.position.y) : null,
    towerTopY: topY === null ? null : Math.round(topY),
    ballX: G.crane ? Math.round(G.crane.ball.position.x) : null,
    frozen: G.frozen,
    paused: G.paused,
    time: Math.round(G.time * 10) / 10
  });
}
