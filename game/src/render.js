// Ashen Banner — canvas rendering and sidebar DOM. All art is hand-drawn shapes.
(function () {
  'use strict';
  var AB = window.AB = window.AB || {};
  var T = AB.TILE;

  // Deterministic per-tile pseudo random so terrain texture never flickers.
  function seeded(x, y, salt) {
    var n = Math.sin(x * 127.1 + y * 311.7 + (salt || 0) * 74.7) * 43758.5453;
    return n - Math.floor(n);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  var TERRAIN_COLORS = {
    plain: ['#8aa860', '#7d9a54'], forest: ['#5d7f45', '#52733c'],
    hill: ['#a08b5e', '#937f52'], fort: ['#9b8f7a', '#8d8170'],
    village: ['#a3936b', '#96865e'], water: ['#3e6f9e', '#35638d'],
    wall: ['#6e6257', '#60544a']
  };

  function drawTerrain(ctx, G, x, y, time) {
    var terr = AB.terrainAt(G, x, y);
    var px = x * T, py = y * T;
    var colors = TERRAIN_COLORS[terr.key];
    ctx.fillStyle = colors[(x + y) % 2];
    ctx.fillRect(px, py, T, T);
    var i, sx, sy;
    if (terr.key === 'plain' || terr.key === 'village') {
      ctx.strokeStyle = 'rgba(46,74,32,0.45)'; ctx.lineWidth = 1.6;
      for (i = 0; i < 5; i++) {
        sx = px + 8 + seeded(x, y, i) * (T - 16); sy = py + 12 + seeded(x, y, i + 9) * (T - 18);
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 2, sy - 6);
        ctx.moveTo(sx + 3, sy); ctx.lineTo(sx + 5, sy - 7); ctx.stroke();
      }
    }
    if (terr.key === 'forest') {
      for (i = 0; i < 3; i++) {
        sx = px + 14 + seeded(x, y, i + 20) * (T - 28);
        sy = py + 16 + seeded(x, y, i + 30) * (T - 26);
        ctx.fillStyle = '#4a3520'; ctx.fillRect(sx - 2, sy + 6, 4, 8);
        ctx.fillStyle = i % 2 ? '#2f5c33' : '#38683c';
        ctx.beginPath();
        ctx.moveTo(sx, sy - 16); ctx.lineTo(sx - 11, sy + 8); ctx.lineTo(sx + 11, sy + 8);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.13)';
        ctx.beginPath(); ctx.moveTo(sx, sy - 16); ctx.lineTo(sx - 5, sy + 2); ctx.lineTo(sx + 1, sy + 2);
        ctx.closePath(); ctx.fill();
      }
    }
    if (terr.key === 'hill') {
      ctx.fillStyle = '#7d6a45';
      ctx.beginPath();
      ctx.moveTo(px + 6, py + T - 10); ctx.lineTo(px + T / 2, py + 12); ctx.lineTo(px + T - 6, py + T - 10);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c9b98d';
      ctx.beginPath();
      ctx.moveTo(px + T / 2 - 8, py + 24); ctx.lineTo(px + T / 2, py + 12); ctx.lineTo(px + T / 2 + 8, py + 24);
      ctx.lineTo(px + T / 2 + 2, py + 20); ctx.lineTo(px + T / 2 - 3, py + 25);
      ctx.closePath(); ctx.fill();
    }
    if (terr.key === 'water') {
      ctx.strokeStyle = 'rgba(190,225,255,0.55)'; ctx.lineWidth = 2;
      for (i = 0; i < 3; i++) {
        sy = py + 14 + i * 18 + Math.sin(time * 2 + x + i) * 1.5;
        ctx.beginPath();
        for (sx = px + 6; sx < px + T - 6; sx += 4) {
          var yy = sy + Math.sin((sx - px) / 7 + time * 3 + i) * 2;
          if (sx === px + 6) ctx.moveTo(sx, yy); else ctx.lineTo(sx, yy);
        }
        ctx.stroke();
      }
    }
    if (terr.key === 'wall') {
      ctx.fillStyle = '#7a6c5d'; ctx.fillRect(px + 4, py + 10, T - 8, T - 20);
      ctx.strokeStyle = 'rgba(40,32,24,0.6)'; ctx.lineWidth = 1.5;
      for (i = 0; i < 3; i++) {
        sy = py + 10 + i * 15;
        ctx.beginPath(); ctx.moveTo(px + 4, sy); ctx.lineTo(px + T - 4, sy); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(px + 20 + (i % 2) * 14, sy); ctx.lineTo(px + 20 + (i % 2) * 14, sy + 15);
        ctx.moveTo(px + 44 - (i % 2) * 10, sy); ctx.lineTo(px + 44 - (i % 2) * 10, sy + 15);
        ctx.stroke();
      }
      ctx.fillStyle = '#8d7d6a';
      for (i = 0; i < 4; i++) ctx.fillRect(px + 6 + i * 15, py + 4, 10, 8);
    }
    if (terr.key === 'fort') {
      ctx.fillStyle = '#b3a58c'; ctx.fillRect(px + 8, py + 14, T - 16, T - 22);
      ctx.fillStyle = '#8d7d6a';
      for (i = 0; i < 4; i++) ctx.fillRect(px + 8 + i * 13, py + 7, 9, 9);
      ctx.fillStyle = '#5c4a33'; ctx.fillRect(px + T / 2 - 6, py + T - 24, 12, 16);
      ctx.fillStyle = '#c8452c';
      ctx.beginPath(); ctx.moveTo(px + T / 2, py + 2); ctx.lineTo(px + T / 2 + 13, py + 6);
      ctx.lineTo(px + T / 2, py + 11); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#4a3a26'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px + T / 2, py + 2); ctx.lineTo(px + T / 2, py + 16); ctx.stroke();
    }
    if (terr.key === 'village') {
      ctx.fillStyle = '#d9c49a'; ctx.fillRect(px + 14, py + 28, T - 28, T - 36);
      ctx.fillStyle = '#9c4a2e';
      ctx.beginPath(); ctx.moveTo(px + 9, py + 30); ctx.lineTo(px + T / 2, py + 12);
      ctx.lineTo(px + T - 9, py + 30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5c4a33'; ctx.fillRect(px + T / 2 - 5, py + T - 20, 10, 12);
      ctx.fillStyle = '#ffe9a8'; ctx.fillRect(px + 19, py + 36, 7, 7); ctx.fillRect(px + T - 26, py + 36, 7, 7);
    }
    ctx.strokeStyle = 'rgba(30,38,22,0.28)'; ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
  }

  // Small class emblem drawn on the unit disc.
  function drawEmblem(ctx, cls, cx, cy, s, ink) {
    ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath();
    if (cls === 'knight' || cls === 'brigand') { // sword / axe
      ctx.moveTo(cx - 6 * s, cy + 7 * s); ctx.lineTo(cx + 6 * s, cy - 7 * s);
      ctx.moveTo(cx + 2 * s, cy - 8 * s); ctx.lineTo(cx + 7 * s, cy - 3 * s);
      ctx.moveTo(cx - 7 * s, cy + 3 * s); ctx.lineTo(cx - 3 * s, cy + 7 * s);
    } else if (cls === 'archer' || cls === 'bowman') { // bow
      ctx.arc(cx - 2 * s, cy, 8 * s, -1.15, 1.15);
      ctx.moveTo(cx + 3.4 * s, cy - 7.3 * s); ctx.lineTo(cx + 3.4 * s, cy + 7.3 * s);
      ctx.moveTo(cx - 6 * s, cy); ctx.lineTo(cx + 8 * s, cy);
    } else if (cls === 'cavalier' || cls === 'raider') { // lance pennant
      ctx.moveTo(cx - 7 * s, cy + 8 * s); ctx.lineTo(cx + 7 * s, cy - 8 * s);
      ctx.moveTo(cx + 7 * s, cy - 8 * s); ctx.lineTo(cx + 1 * s, cy - 6 * s); ctx.lineTo(cx + 5 * s, cy - 2 * s);
    } else if (cls === 'mage' || cls === 'hexer') { // spark / star
      for (var i = 0; i < 4; i++) {
        var a = i * Math.PI / 2 + 0.4;
        ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 8 * s, cy + Math.sin(a) * 8 * s);
      }
      ctx.moveTo(cx + 3 * s, cy); ctx.arc(cx, cy, 3 * s, 0, Math.PI * 2);
    } else if (cls === 'cleric') { // cross
      ctx.moveTo(cx, cy - 8 * s); ctx.lineTo(cx, cy + 8 * s);
      ctx.moveTo(cx - 6 * s, cy - 2 * s); ctx.lineTo(cx + 6 * s, cy - 2 * s);
    } else { // warlord crown
      ctx.moveTo(cx - 8 * s, cy + 6 * s); ctx.lineTo(cx - 8 * s, cy - 4 * s);
      ctx.lineTo(cx - 3 * s, cy + 1 * s); ctx.lineTo(cx, cy - 7 * s);
      ctx.lineTo(cx + 3 * s, cy + 1 * s); ctx.lineTo(cx + 8 * s, cy - 4 * s);
      ctx.lineTo(cx + 8 * s, cy + 6 * s); ctx.closePath();
    }
    ctx.stroke();
  }

  function drawUnit(ctx, G, u, time) {
    var c = AB.CLASSES[u.cls];
    var bob = (u.side === 'player' && !u.acted && G.phase === 'player')
      ? Math.sin(time * 3 + u.bobSeed) * 1.6 : 0;
    var cx = (u.px + 0.5) * T, cy = (u.py + 0.5) * T + bob;
    ctx.save();
    ctx.globalAlpha = Math.max(0, u.fade);
    // ground shadow
    ctx.fillStyle = 'rgba(20,26,16,0.35)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 20, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
    // body disc
    var r = u.boss ? 23 : 20;
    var grad = ctx.createRadialGradient(cx - 6, cy - 8, 4, cx, cy, r + 4);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.25, c.color);
    grad.addColorStop(1, c.dark);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = u.side === 'player' ? '#f4e3b2' : '#3a1410';
    ctx.stroke();
    if (u.acted && u.side === 'player') {
      ctx.fillStyle = 'rgba(24,26,30,0.55)';
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    }
    if (u.flash > 0) {
      ctx.fillStyle = 'rgba(255,70,50,' + Math.min(0.75, u.flash) + ')';
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    }
    drawEmblem(ctx, u.cls, cx, cy - 1, u.boss ? 1.15 : 1, 'rgba(24,20,16,0.85)');
    // name initial tag
    ctx.font = 'bold 10px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20,16,10,0.75)';
    var label = u.name;
    var w = ctx.measureText(label).width + 8;
    roundRect(ctx, cx - w / 2, cy + r - 4, w, 13, 4); ctx.fill();
    ctx.fillStyle = '#f7ecd2'; ctx.fillText(label, cx, cy + r + 6);
    // HP bar
    var bw = 40, bx = cx - bw / 2, by = cy - r - 11;
    ctx.fillStyle = 'rgba(16,18,14,0.8)'; roundRect(ctx, bx - 1, by - 1, bw + 2, 8, 3); ctx.fill();
    var frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#7ed957' : (frac > 0.25 ? '#f2c14e' : '#ff5e4e');
    if (frac > 0) { roundRect(ctx, bx, by, bw * frac, 6, 3); ctx.fill(); }
    ctx.font = 'bold 9px Georgia, serif'; ctx.fillStyle = '#fff';
    ctx.fillText(u.hp + '', cx, by + 6);
    // level pips for heroes
    if (u.side === 'player' && u.level > 1) {
      ctx.fillStyle = '#ffd94e'; ctx.font = 'bold 10px Georgia, serif';
      ctx.fillText('Lv' + u.level, cx + r - 2, cy - r + 4);
    }
    if (u.guard > 0) {
      ctx.font = '13px Georgia, serif'; ctx.fillText('🛡', cx - r + 2, cy - r + 6);
    }
    if (u.boss) {
      ctx.fillStyle = '#ffd94e'; ctx.font = '15px Georgia, serif';
      ctx.fillText('★', cx, cy - r - 14);
    }
    ctx.restore();
  }

  AB.drawBoard = function (ctx, G) {
    var time = G.time;
    ctx.save();
    if (G.shake > 0) {
      ctx.translate((Math.random() - 0.5) * G.shake * 10, (Math.random() - 0.5) * G.shake * 10);
    }
    var x, y;
    for (y = 0; y < AB.ROWS; y++) for (x = 0; x < AB.COLS; x++) drawTerrain(ctx, G, x, y, time);

    // Movement range highlight.
    if (G.mode === 'move' && G.selected) {
      Object.keys(G.reachable).forEach(function (key) {
        var n = G.reachable[key];
        if (!n.stop) return;
        ctx.fillStyle = 'rgba(84,160,255,0.34)';
        ctx.fillRect(n.x * T + 2, n.y * T + 2, T - 4, T - 4);
        ctx.strokeStyle = 'rgba(160,205,255,0.8)'; ctx.lineWidth = 1.5;
        ctx.strokeRect(n.x * T + 2.5, n.y * T + 2.5, T - 5, T - 5);
      });
      // Attackable-from-here fringe: enemies in range of any reachable tile.
      var fringe = {};
      Object.keys(G.reachable).forEach(function (key) {
        var n = G.reachable[key];
        if (!n.stop) return;
        AB.attackTargetsFrom(G, G.selected, n.x, n.y).forEach(function (e) {
          fringe[e.x + ',' + e.y] = e;
        });
      });
      Object.keys(fringe).forEach(function (key) {
        var e = fringe[key];
        ctx.fillStyle = 'rgba(255,80,60,0.30)';
        ctx.fillRect(e.x * T + 2, e.y * T + 2, T - 4, T - 4);
      });
    }
    // Targeting highlights.
    if ((G.mode === 'target-attack' || G.mode === 'target-skill') && G.targets.length) {
      G.targets.forEach(function (t) {
        var pulse = 0.5 + Math.sin(time * 6) * 0.2;
        ctx.fillStyle = G.mode === 'target-skill' ? 'rgba(190,120,255,' + pulse * 0.55 + ')'
          : 'rgba(255,80,60,' + pulse * 0.55 + ')';
        ctx.fillRect(t.x * T + 2, t.y * T + 2, T - 4, T - 4);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
        ctx.strokeRect(t.x * T + 3, t.y * T + 3, T - 6, T - 6);
      });
    }
    // Path preview dots.
    if (G.pathPreview && G.pathPreview.length > 1) {
      ctx.fillStyle = 'rgba(255,240,190,0.95)';
      G.pathPreview.forEach(function (p, i) {
        if (i === 0) return;
        ctx.beginPath(); ctx.arc((p.x + 0.5) * T, (p.y + 0.5) * T, i === G.pathPreview.length - 1 ? 7 : 4.5, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    // Selected unit ring.
    if (G.selected && !G.selected.dead) {
      var s = G.selected;
      ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc((s.px + 0.5) * T, (s.py + 0.5) * T, 26 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Hover / keyboard cursor.
    var cur = G.hover || G.cursor;
    if (G.screen === 'battle' && cur) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.5;
      var cx = cur.x * T, cy = cur.y * T, L = 14;
      ctx.beginPath();
      [[cx, cy, 1, 1], [cx + T, cy, -1, 1], [cx, cy + T, 1, -1], [cx + T, cy + T, -1, -1]].forEach(function (c) {
        ctx.moveTo(c[0] + c[2] * L, c[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(c[0], c[1] + c[3] * L);
      });
      ctx.stroke();
    }
    // Units, back row first.
    var sorted = G.units.slice().sort(function (a, b) { return a.py - b.py; });
    sorted.forEach(function (u) { if (u.fade > 0) drawUnit(ctx, G, u, time); });
    // Particles.
    G.particles.forEach(function (p) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x * T, p.y * T, p.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    // Floating combat text.
    G.floaters.forEach(function (f) {
      var fy = (f.y + 0.2) * T - f.t * 42;
      ctx.font = 'bold ' + (f.big ? 24 : 19) + 'px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.globalAlpha = Math.max(0, 1 - f.t / 1.25);
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,14,8,0.85)';
      ctx.strokeText(f.text, (f.x + 0.5) * T, fy);
      ctx.fillStyle = f.color; ctx.fillText(f.text, (f.x + 0.5) * T, fy);
    });
    ctx.globalAlpha = 1;
    // Phase banner.
    if (G.banner && G.bannerT > 0) {
      var alpha = Math.min(1, G.bannerT / 0.4, (1.6 - G.bannerT) / 0.25 + 0.2);
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = 'rgba(24,18,12,0.72)';
      ctx.fillRect(0, AB.ROWS * T / 2 - 34, AB.COLS * T, 68);
      ctx.fillStyle = '#f4e3b2'; ctx.font = 'bold 30px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText(G.banner, AB.COLS * T / 2, AB.ROWS * T / 2 + 10);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  };

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  function unitCard(u) {
    var c = AB.CLASSES[u.cls];
    var frac = Math.max(0, Math.round(u.hp / u.maxHp * 100));
    var html = '<div class="unit-head"><span class="unit-dot" style="background:' + c.color + '"></span>' +
      '<div><div class="unit-name">' + esc(u.name) + ' <span class="unit-cls">' + c.name +
      (u.side === 'player' ? ' · Lv ' + u.level : '') + (u.boss ? ' · BOSS' : '') + '</span></div>' +
      '<div class="unit-weapon">' + c.weapon + ' · range ' + (u.range[0] === u.range[1] ? u.range[0] : u.range[0] + '–' + u.range[1]) + '</div></div></div>';
    html += '<div class="hpbar"><div class="hpfill' + (frac <= 25 ? ' low' : frac <= 50 ? ' mid' : '') +
      '" style="width:' + frac + '%"></div><span>' + u.hp + ' / ' + u.maxHp + ' HP</span></div>';
    html += '<div class="stat-grid">' +
      '<span>ATK <b>' + u.atk + '</b></span><span>DEF <b>' + u.def + (u.guard ? ' +' + u.guard + '🛡' : '') + '</b></span>' +
      '<span>SPD <b>' + u.spd + '</b></span><span>MOV <b>' + u.mov + '</b></span>' +
      '<span>HIT <b>' + u.hit + '</b></span><span>CRIT <b>' + u.crit + '%</b></span></div>';
    if (u.side === 'player') {
      html += '<div class="expbar"><div style="width:' + u.exp + '%"></div></div>' +
        '<div class="exp-label">EXP ' + u.exp + ' / 100</div>';
      if (c.skill) {
        html += '<div class="skill-line"><b>' + c.skillName + '</b>' +
          (u.cd > 0 ? ' <span class="cd">ready in ' + u.cd + '</span>' : ' <span class="ready">ready</span>') +
          '<br><span class="dim">' + c.skillBlurb + '</span></div>';
      }
    }
    return html;
  }

  // Sidebar: objective, inspected unit / terrain, forecast, actions, log.
  AB.renderSidebar = function (G, els) {
    var lv = AB.LEVELS[G.levelIdx];
    var foes = AB.alive(G, 'enemy').length;
    var heroes = AB.alive(G, 'player').length;
    var phaseText = G.phase === 'player' ? 'Your phase' : 'Enemy phase';
    if (lv.objective === 'defend') phaseText += ' · hold ' + Math.max(0, lv.defendTurns - G.turn + 1) + ' more turn(s)';
    els.objective.innerHTML = '<div class="obj-title">' + esc(lv.title) + '</div>' +
      '<div class="obj-text">' + esc(lv.objectiveText) + '</div>' +
      '<div class="obj-meta">Turn <b>' + G.turn + '</b> · ' + phaseText +
      ' · Heroes <b>' + heroes + '</b> · Foes <b>' + foes + '</b></div>';

    var focus = G.hover ? AB.unitAt(G, G.hover.x, G.hover.y) : null;
    var shown = (G.forecast && G.forecast.defender) || focus || G.selected;
    var html = '';
    if (shown) html += unitCard(shown);
    var tilePos = G.hover || (shown ? { x: shown.x, y: shown.y } : G.cursor);
    var terr = tilePos && AB.terrainAt(G, tilePos.x, tilePos.y);
    if (terr) {
      html += '<div class="terrain-line"><b>' + terr.name + '</b> <span class="dim">' + terr.blurb + '</span></div>';
    }
    if (!shown && !terr) html = '<div class="dim">Select a hero to command them.</div>';
    els.inspect.innerHTML = html;

    // Forecast panel.
    if (G.forecast) {
      var f = G.forecast;
      var line = function (who, s, target, twice) {
        return '<div class="fc-row"><span>' + esc(who.name) + (twice ? ' ×2' : '') + '</span>' +
          '<span><b>' + s.dmg + '</b> dmg · ' + s.hit + '% hit · ' + s.crit + '% crit</span>' +
          '<span class="dim">→ ' + esc(target.name) + ' ' + Math.max(0, target.hp - s.dmg * (twice ? 2 : 1)) + ' HP</span></div>';
      };
      els.forecast.innerHTML = '<div class="fc-title">⚔ Combat forecast</div>' +
        line(f.attacker, f.strike, f.defender, f.followUp) +
        (f.counter ? line(f.defender, f.counter, f.attacker, f.counterFollow)
                   : '<div class="fc-row dim"><span>' + esc(f.defender.name) + '</span><span>cannot counter</span><span></span></div>');
      els.forecast.style.display = 'block';
    } else {
      els.forecast.style.display = 'none';
      els.forecast.innerHTML = '';
    }

    // Hint line tells the player exactly what the next click does.
    var hints = {
      'idle': 'Click a hero (or Tab) to command them. E ends your turn.',
      'move': 'Blue tiles: move there. Click the hero again to act in place. Esc cancels.',
      'menu': 'Choose Attack, Skill or Wait — or click a highlighted foe.',
      'target-attack': 'Click a highlighted foe to see the forecast.',
      'target-skill': 'Click a highlighted tile to unleash the skill. Esc cancels.',
      'forecast': 'Confirm the strike, or cancel and rethink.'
    };
    els.hint.textContent = G.phase === 'enemy' ? 'Enemy phase — hold the line…'
      : (hints[G.mode] || hints.idle);

    els.log.innerHTML = G.log.slice(0, 7).map(function (l) {
      return '<div class="log-line">' + esc(l) + '</div>';
    }).join('');
  };
})();
