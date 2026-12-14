// Ashen Banner — input, turn state machine, combat resolution and screens.
(function () {
  'use strict';
  var AB = window.AB = window.AB || {};

  var G = AB.newGame();
  AB.G = G;
  var savedHeroes = null; // hero growth carried between chapters
  var els = {};
  var ctx = null;
  var lastTs = 0;

  function $(id) { return document.getElementById(id); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // ---- UI refresh ---------------------------------------------------------
  function refresh() {
    AB.renderSidebar(G, els);
    var inBattle = G.screen === 'battle';
    var myTurn = inBattle && G.phase === 'player' && !G.busy && !G.paused;
    var sel = G.selected;
    var menuish = myTurn && sel && (G.mode === 'menu' || G.mode === 'move' ||
      G.mode === 'target-attack' || G.mode === 'target-skill' || G.mode === 'forecast');
    els.btnAttack.style.display = menuish ? '' : 'none';
    els.btnSkill.style.display = menuish ? '' : 'none';
    els.btnWait.style.display = menuish ? '' : 'none';
    els.btnConfirm.style.display = (myTurn && G.mode === 'forecast') ? '' : 'none';
    els.btnCancel.style.display = menuish ? '' : 'none';
    if (sel) {
      var c = AB.CLASSES[sel.cls];
      var canAttack = AB.attackTargetsFrom(G, sel).length > 0;
      els.btnAttack.disabled = !canAttack || G.mode === 'forecast';
      els.btnAttack.textContent = '⚔ Attack';
      els.btnSkill.textContent = '✦ ' + c.skillName + (sel.cd > 0 ? ' (' + sel.cd + ')' : '');
      els.btnSkill.disabled = sel.cd > 0 || G.mode === 'forecast' ||
        (c.skill !== 'shieldwall' && AB.skillTiles(G, sel).length === 0);
    }
    els.btnEndTurn.disabled = !myTurn;
    els.btnMute.textContent = AB.muted ? '🔇 Sound off' : '🔊 Sound on';
    els.turnBadge.textContent = inBattle
      ? 'Turn ' + G.turn + ' · ' + (G.phase === 'player' ? 'Your phase' : 'Enemy phase')
      : 'Ashen Banner';
  }

  function showOverlay(id) {
    ['overlay-title', 'overlay-help', 'overlay-pause', 'overlay-result'].forEach(function (o) {
      $(o).style.display = o === id ? 'flex' : 'none';
    });
  }

  function refreshTitle() {
    var save = AB.loadProgress();
    var html = '';
    AB.LEVELS.forEach(function (lv, i) {
      var locked = i > save.unlocked;
      var stars = save.stars[i] ? ' ' + '★'.repeat(save.stars[i]) + '☆'.repeat(3 - save.stars[i]) : '';
      html += '<button class="chapter-btn" data-level="' + i + '"' + (locked ? ' disabled' : '') + '>' +
        (locked ? '🔒 ' : '') + lv.title + stars + '</button>';
    });
    $('chapter-list').innerHTML = html;
    Array.prototype.forEach.call(document.querySelectorAll('.chapter-btn'), function (b) {
      b.addEventListener('click', function () {
        AB.unlockAudio(); AB.sfx.select();
        beginCampaign(parseInt(b.getAttribute('data-level'), 10));
      });
    });
    $('title-tip').textContent = 'Field note: ' + AB.TIPS[Math.floor(Math.random() * AB.TIPS.length)];
  }

  function toTitle() {
    G = AB.newGame(); AB.G = G; savedHeroes = null;
    // Paint an atmospheric board behind the title.
    AB.startLevel(G, 0, null);
    G.screen = 'title'; G.banner = null; G.bannerT = 0; G.log = [];
    refreshTitle(); showOverlay('overlay-title'); refresh();
  }

  function beginCampaign(levelIdx) {
    savedHeroes = null;
    G = AB.newGame(); AB.G = G;
    AB.startLevel(G, levelIdx, null);
    AB.log(G, AB.LEVELS[levelIdx].intro);
    showOverlay(null); refresh();
  }

  // ---- Selection and movement ---------------------------------------------
  function selectUnit(u) {
    G.selected = u;
    G.mode = 'move';
    G.reachable = AB.reachableTiles(G, u);
    G.pathPreview = [];
    G.forecast = null;
    G.cursor = { x: u.x, y: u.y };
    AB.sfx.select();
    refresh();
  }

  function deselect() {
    G.selected = null; G.mode = 'idle'; G.reachable = {};
    G.pathPreview = []; G.targets = []; G.forecast = null;
    refresh();
  }

  function openMenu() {
    G.mode = 'menu';
    G.reachable = {}; G.pathPreview = [];
    G.targets = AB.attackTargetsFrom(G, G.selected).map(function (e) { return { x: e.x, y: e.y }; });
    refresh();
  }

  // Slide a unit along a tile path, one tile at a time.
  function animatePath(u, path) {
    return new Promise(function (resolve) {
      if (!path || path.length <= 1) { u.px = u.x; u.py = u.y; resolve(); return; }
      AB.sfx.move();
      var i = 1;
      function step() {
        if (i >= path.length) { u.px = u.x; u.py = u.y; resolve(); return; }
        var from = { x: u.px, y: u.py }, to = path[i];
        var t0 = performance.now(), dur = 130;
        function frame(now) {
          var k = Math.min(1, (now - t0) / dur);
          u.px = from.x + (to.x - from.x) * k;
          u.py = from.y + (to.y - from.y) * k;
          if (k < 1) requestAnimationFrame(frame);
          else { i++; step(); }
        }
        requestAnimationFrame(frame);
      }
      step();
    });
  }

  function moveSelectedTo(x, y) {
    var u = G.selected;
    var path = AB.pathTo(G.reachable, x, y);
    if (!path) return;
    G.busy = true; G.pathPreview = []; refresh();
    var steps = path.length - 1;
    u.x = x; u.y = y; u.movedTiles = steps;
    animatePath(u, path).then(function () {
      G.busy = false;
      AB.log(G, u.name + ' moved to ' + AB.terrainAt(G, x, y).name + '.');
      openMenu();
    });
  }

  // ---- Combat ---------------------------------------------------------------
  function applyDamage(attacker, defender, math) {
    var roll = Math.random() * 100;
    if (roll >= math.hit) {
      AB.addFloater(G, defender.x, defender.y, 'MISS', '#cfd8e3');
      AB.log(G, attacker.name + ' missed ' + defender.name + '.');
      AB.sfx.miss();
      return { hit: false, dmg: 0, killed: false };
    }
    var crit = Math.random() * 100 < math.crit;
    var dmg = crit ? Math.floor(math.dmg * 1.6) : math.dmg;
    defender.hp = Math.max(0, defender.hp - dmg);
    defender.flash = 0.8;
    G.shake = crit ? 0.7 : 0.35;
    AB.addFloater(G, defender.x, defender.y, (crit ? 'CRIT ' : '') + '-' + dmg,
      crit ? '#ffd94e' : '#ff8a70', crit);
    AB.burst(G, defender.x, defender.y, crit ? '#ffd94e' : '#ff7a5e', crit ? 20 : 12);
    if (crit) AB.sfx.crit();
    else if (attacker.cls === 'archer' || attacker.cls === 'bowman') AB.sfx.bow();
    else if (attacker.cls === 'mage' || attacker.cls === 'hexer') AB.sfx.magic();
    else AB.sfx.sword();
    AB.sfx.hurt();
    AB.log(G, attacker.name + ' hit ' + defender.name + ' for ' + dmg + (crit ? ' (critical!)' : '') +
      '. ' + defender.name + ' HP ' + defender.hp + '/' + defender.maxHp + '.');
    return { hit: true, dmg: dmg, killed: defender.hp <= 0 };
  }

  function killUnit(u, killer) {
    u.dead = true;
    AB.burst(G, u.x, u.y, AB.CLASSES[u.cls].color, 26);
    AB.addFloater(G, u.x, u.y, u.side === 'enemy' ? 'FALLEN' : 'DOWN!', '#ffffff', true);
    AB.log(G, u.name + ' has fallen' + (killer ? ' to ' + killer.name : '') + '.');
    AB.sfx.die();
    if (u.side === 'enemy') G.stats.kills++; else G.stats.losses++;
    // Fade the body out over the next second (render loop decrements fade).
    var iv = setInterval(function () {
      u.fade -= 0.08;
      if (u.fade <= 0) { u.fade = 0; clearInterval(iv); }
    }, 50);
  }

  // Resolve a forecast: strike, counter, follow-ups, EXP, deaths.
  function resolveCombat(f) {
    G.busy = true; G.forecast = null; G.targets = []; refresh();
    var atk = f.attacker, def = f.defender;
    var seq = [];
    seq.push({ from: atk, to: def, math: f.strike });
    if (f.counter) seq.push({ from: def, to: atk, math: f.counter });
    if (f.followUp) seq.push({ from: atk, to: def, math: f.strike });
    if (f.counterFollow) seq.push({ from: def, to: atk, math: f.counter });
    var chain = Promise.resolve();
    seq.forEach(function (s) {
      chain = chain.then(function () {
        if (s.from.dead || s.to.dead) return null;
        // Lunge toward the target and back.
        var ox = s.from.px, oy = s.from.py;
        s.from.px += (s.to.x - s.from.x) * 0.28;
        s.from.py += (s.to.y - s.from.y) * 0.28;
        return sleep(150).then(function () {
          var res = applyDamage(s.from, s.to, s.math);
          s.from.px = ox; s.from.py = oy;
          if (res.killed) killUnit(s.to, s.from);
          refresh();
          return sleep(420);
        });
      });
    });
    return chain.then(function () {
      if (atk.side === 'player') {
        AB.gainExp(G, atk, def.dead ? 45 : 18);
      }
      if (def.side === 'player' && !def.dead && f.counter) AB.gainExp(G, def, 10);
      G.busy = false;
      refresh();
    });
  }

  function finishUnit(u) {
    u.acted = true;
    deselect();
    if (checkChapterEnd()) return;
    var remaining = AB.alive(G, 'player').filter(function (h) { return !h.acted; });
    if (!remaining.length && G.phase === 'player') {
      AB.log(G, 'All heroes have acted — enemy phase.');
      setTimeout(function () { if (G.screen === 'battle' && G.phase === 'player') endPlayerTurn(); }, 650);
    }
    refresh();
  }

  function useSkillOnTile(x, y) {
    var u = G.selected;
    var skill = AB.CLASSES[u.cls].skill;
    u.cd = AB.CLASSES[u.cls].skillCd;
    G.targets = [];
    if (skill === 'pierce' || skill === 'charge') {
      var foe = AB.unitAt(G, x, y);
      var opts = skill === 'pierce'
        ? { bonus: 4, ignoreTerrainDef: true }
        : { bonus: u.movedTiles >= 3 ? 6 : 2 };
      AB.log(G, u.name + ' uses ' + AB.CLASSES[u.cls].skillName + '!');
      var f = AB.forecast(G, u, foe, opts);
      resolveCombat(f).then(function () { finishUnit(u); });
      return;
    }
    if (skill === 'nova') {
      G.busy = true; refresh();
      AB.sfx.nova(); G.shake = 0.8;
      AB.burst(G, x, y, '#ff9a3e', 34);
      AB.addFloater(G, x, y, 'EMBER NOVA', '#ffb35e', true);
      var victims = AB.alive(G, 'enemy').filter(function (e) {
        return AB.dist(x, y, e.x, e.y) <= 1;
      });
      victims.forEach(function (e) {
        e.hp = Math.max(0, e.hp - 7); e.flash = 0.8;
        AB.addFloater(G, e.x, e.y, '-7', '#ffb35e');
        AB.log(G, 'Ember Nova scorched ' + e.name + ' for 7. HP ' + e.hp + '/' + e.maxHp + '.');
        if (e.hp <= 0) killUnit(e, u);
      });
      if (!victims.length) AB.log(G, 'Ember Nova burned empty ground.');
      AB.gainExp(G, u, victims.length ? 24 : 6);
      setTimeout(function () { G.busy = false; finishUnit(u); }, 650);
      return;
    }
    if (skill === 'mend') {
      var ally = AB.unitAt(G, x, y);
      var healed = Math.min(13, ally.maxHp - ally.hp);
      ally.hp += healed;
      AB.sfx.heal();
      AB.addFloater(G, ally.x, ally.y, '+' + healed, '#8dff9a', true);
      AB.burst(G, ally.x, ally.y, '#8dff9a', 16);
      AB.log(G, u.name + ' mended ' + ally.name + ' for ' + healed + ' HP.');
      AB.gainExp(G, u, 22);
      finishUnit(u);
    }
  }

  function useShieldWall() {
    var u = G.selected;
    u.cd = AB.CLASSES[u.cls].skillCd;
    var buffed = AB.alive(G, 'player').filter(function (h) {
      return AB.dist(u.x, u.y, h.x, h.y) <= 1;
    });
    buffed.forEach(function (h) {
      h.guard = 4;
      AB.addFloater(G, h.x, h.y, '🛡 +4 DEF', '#a8d8ff');
    });
    AB.sfx.shield();
    AB.log(G, u.name + ' raised a Shield Wall over ' + buffed.map(function (h) { return h.name; }).join(', ') + '.');
    AB.gainExp(G, u, 14);
    finishUnit(u);
  }

  // ---- Enemy phase ----------------------------------------------------------
  function endPlayerTurn() {
    if (G.phase !== 'player' || G.busy) return;
    deselect();
    G.phase = 'enemy'; G.busy = true;
    AB.showBanner(G, 'Enemy phase');
    AB.sfx.enemy();
    refresh();
    sleep(750).then(runEnemyPhase);
  }

  function runEnemyPhase() {
    var foes = AB.alive(G, 'enemy');
    var chain = Promise.resolve();
    foes.forEach(function (foe) {
      chain = chain.then(function () {
        if (foe.dead || G.screen !== 'battle') return null;
        if (AB.checkEnd(G)) return null;
        var plan = AB.planEnemyMove(G, foe);
        var path = plan.path;
        foe.x = plan.x; foe.y = plan.y;
        foe.movedTiles = path ? path.length - 1 : 0;
        G.cursor = { x: foe.x, y: foe.y };
        return animatePath(foe, path).then(function () {
          refresh();
          if (plan.target && !plan.target.dead) {
            var f = AB.forecast(G, foe, plan.target);
            return resolveCombat(f).then(function () { return sleep(200); });
          }
          return sleep(220);
        });
      });
    });
    chain.then(function () {
      G.busy = false;
      if (checkChapterEnd()) return;
      startPlayerTurn();
    });
  }

  function startPlayerTurn() {
    G.turn++;
    G.stats.turnsTotal++;
    G.phase = 'player';
    AB.alive(G, 'player').forEach(function (h) {
      h.acted = false; h.movedTiles = 0;
      if (h.cd > 0) h.cd--;
      h.guard = 0;
      var terr = AB.terrainAt(G, h.x, h.y);
      if (terr && terr.heal > 0 && h.hp < h.maxHp) {
        var healed = Math.min(terr.heal, h.maxHp - h.hp);
        h.hp += healed;
        AB.addFloater(G, h.x, h.y, '+' + healed, '#8dff9a');
        AB.log(G, h.name + ' recovered ' + healed + ' HP at the ' + terr.name + '.');
      }
    });
    AB.alive(G, 'enemy').forEach(function (e) { e.guard = 0; });
    if (checkChapterEnd()) return;
    AB.showBanner(G, 'Turn ' + G.turn + ' — Your move');
    AB.sfx.turn();
    var first = AB.alive(G, 'player')[0];
    if (first) G.cursor = { x: first.x, y: first.y };
    refresh();
  }

  // ---- Chapter end ------------------------------------------------------------
  function snapshotHeroes() {
    var snap = {};
    G.units.filter(function (u) { return u.side === 'player'; }).forEach(function (u) {
      snap[u.id] = {
        level: u.level, exp: u.exp, maxHp: u.maxHp, hp: Math.max(1, u.hp),
        atk: u.atk, def: u.def, spd: u.spd
      };
    });
    return snap;
  }

  function checkChapterEnd() {
    var end = AB.checkEnd(G);
    if (!end) return false;
    G.busy = false;
    var lv = AB.LEVELS[G.levelIdx];
    if (end === 'win') {
      var stars = AB.starRating(G);
      AB.saveProgress(G);
      savedHeroes = snapshotHeroes();
      var last = G.levelIdx >= AB.LEVELS.length - 1;
      G.screen = last ? 'victory' : 'clear';
      $('result-title').textContent = last ? '🏆 The Banner Stands' : '★ Chapter Clear';
      $('result-body').innerHTML =
        '<p>' + lv.title + ' — won in <b>' + G.turn + ' turns</b> (par ' + lv.parTurns + ').</p>' +
        '<p class="stars">' + '★'.repeat(stars) + '☆'.repeat(3 - stars) + '</p>' +
        '<p>Heroes standing: <b>' + AB.alive(G, 'player').length + ' / 5</b> · Foes felled: <b>' +
        G.stats.kills + '</b></p>' +
        (last ? '<p>Varg is ash, the ford is free, and the ashen banner flies over a quiet field. Thank you for playing.</p>'
              : '<p>The company rests, mends its wounds, and marches on — levels and EXP carry over.</p>');
      $('btn-next').style.display = last ? 'none' : '';
      if (!last) {
        $('btn-next').textContent = 'March to ' + AB.LEVELS[G.levelIdx + 1].title.split('—')[0].trim() + ' →';
      }
      AB.sfx.win();
    } else {
      G.screen = 'over';
      $('result-title').textContent = '☠ The Banner Falls';
      $('result-body').innerHTML = '<p>' + lv.title + ' — the company was wiped out on turn ' + G.turn + '.</p>' +
        '<p>Use forests and forts, check every forecast, and let Sella keep the line alive.</p>';
      $('btn-next').style.display = 'none';
      AB.sfx.lose();
    }
    showOverlay('overlay-result');
    refresh();
    return true;
  }

  // ---- Tile input ---------------------------------------------------------------
  function clickTile(x, y) {
    AB.unlockAudio();
    if (G.screen !== 'battle' || G.paused || G.busy || G.phase !== 'player') return;
    G.cursor = { x: x, y: y };
    var clicked = AB.unitAt(G, x, y);
    var sel = G.selected;

    if (G.mode === 'forecast' && G.forecast) {
      if (clicked === G.forecast.defender) { confirmForecast(); return; }
      G.forecast = null; openMenu(); return;
    }
    if (G.mode === 'target-attack' && sel) {
      if (clicked && clicked.side === 'enemy' &&
          AB.attackTargetsFrom(G, sel).indexOf(clicked) >= 0) {
        G.forecast = AB.forecast(G, sel, clicked);
        G.mode = 'forecast'; AB.sfx.select(); refresh(); return;
      }
      openMenu(); return;
    }
    if (G.mode === 'target-skill' && sel) {
      var ok = G.targets.some(function (t) { return t.x === x && t.y === y; });
      if (ok) { useSkillOnTile(x, y); return; }
      AB.sfx.denied(); openMenu(); return;
    }
    if (G.mode === 'menu' && sel) {
      if (clicked && clicked.side === 'enemy' &&
          AB.attackTargetsFrom(G, sel).indexOf(clicked) >= 0) {
        G.forecast = AB.forecast(G, sel, clicked);
        G.mode = 'forecast'; AB.sfx.select(); refresh(); return;
      }
      return; // must pick Attack / Skill / Wait (or Cancel)
    }
    if (G.mode === 'move' && sel) {
      if (clicked === sel) { openMenu(); return; }
      if (clicked && clicked.side === 'enemy' &&
          AB.attackTargetsFrom(G, sel).indexOf(clicked) >= 0) {
        G.forecast = AB.forecast(G, sel, clicked);
        G.mode = 'forecast'; G.reachable = {}; AB.sfx.select(); refresh(); return;
      }
      if (clicked && clicked.side === 'player' && !clicked.acted) { selectUnit(clicked); return; }
      if (G.reachable[x + ',' + y] && G.reachable[x + ',' + y].stop) { moveSelectedTo(x, y); return; }
      AB.sfx.denied();
      return;
    }
    // idle
    if (clicked && clicked.side === 'player' && !clicked.acted) selectUnit(clicked);
    else refresh();
  }

  function confirmForecast() {
    var f = G.forecast;
    if (!f) return;
    var attacker = f.attacker;
    resolveCombat(f).then(function () { finishUnit(attacker); });
  }

  function cancelAction() {
    if (G.busy || G.phase !== 'player') return;
    if (G.mode === 'forecast') { G.forecast = null; openMenu(); }
    else if (G.mode === 'target-attack' || G.mode === 'target-skill') openMenu();
    else if (G.mode === 'menu' || G.mode === 'move') deselect();
  }

  // ---- Wiring -------------------------------------------------------------------
  function tileFromEvent(ev) {
    var rect = els.canvas.getBoundingClientRect();
    var x = Math.floor((ev.clientX - rect.left) / rect.width * AB.COLS);
    var y = Math.floor((ev.clientY - rect.top) / rect.height * AB.ROWS);
    if (x < 0 || y < 0 || x >= AB.COLS || y >= AB.ROWS) return null;
    return { x: x, y: y };
  }

  function init() {
    els = {
      canvas: $('board'), objective: $('objective'), inspect: $('inspect'),
      forecast: $('forecast'), hint: $('hint'), log: $('log'),
      btnAttack: $('btn-attack'), btnSkill: $('btn-skill'), btnWait: $('btn-wait'),
      btnConfirm: $('btn-confirm'), btnCancel: $('btn-cancel'),
      btnEndTurn: $('btn-endturn'), btnMute: $('btn-mute'), turnBadge: $('turn-badge')
    };
    ctx = els.canvas.getContext('2d');

    els.canvas.addEventListener('click', function (ev) {
      var t = tileFromEvent(ev);
      if (t) clickTile(t.x, t.y);
    });
    els.canvas.addEventListener('mousemove', function (ev) {
      var t = tileFromEvent(ev);
      var changed = JSON.stringify(t) !== JSON.stringify(G.hover);
      G.hover = t;
      if (t) G.cursor = t;
      if (G.mode === 'move' && G.selected && t && G.reachable[t.x + ',' + t.y]) {
        G.pathPreview = AB.pathTo(G.reachable, t.x, t.y) || [];
      } else if (G.mode === 'move') G.pathPreview = [];
      if (changed && G.screen === 'battle') refresh();
    });
    els.canvas.addEventListener('mouseleave', function () { G.hover = null; G.pathPreview = []; refresh(); });
    els.canvas.addEventListener('touchstart', function (ev) {
      var touch = ev.touches[0];
      var t = tileFromEvent(touch);
      if (t) { G.hover = t; clickTile(t.x, t.y); }
      ev.preventDefault();
    }, { passive: false });

    els.btnAttack.addEventListener('click', function () {
      if (!G.selected) return;
      G.mode = 'target-attack';
      G.targets = AB.attackTargetsFrom(G, G.selected).map(function (e) { return { x: e.x, y: e.y }; });
      AB.sfx.select(); refresh();
    });
    els.btnSkill.addEventListener('click', function () {
      if (!G.selected || G.selected.cd > 0) return;
      if (AB.CLASSES[G.selected.cls].skill === 'shieldwall') { useShieldWall(); return; }
      G.mode = 'target-skill';
      G.targets = AB.skillTiles(G, G.selected);
      AB.sfx.select(); refresh();
    });
    els.btnWait.addEventListener('click', function () {
      if (G.selected) { AB.log(G, G.selected.name + ' waits.'); finishUnit(G.selected); }
    });
    els.btnConfirm.addEventListener('click', confirmForecast);
    els.btnCancel.addEventListener('click', cancelAction);
    els.btnEndTurn.addEventListener('click', function () { AB.unlockAudio(); endPlayerTurn(); });
    els.btnMute.addEventListener('click', function () { AB.toggleMute(); refresh(); });
    $('btn-pause').addEventListener('click', togglePause);
    $('btn-help').addEventListener('click', function () {
      if (G.screen === 'battle') { G.paused = true; }
      showOverlay('overlay-help');
    });
    $('btn-start').addEventListener('click', function () {
      AB.unlockAudio(); AB.sfx.turn(); beginCampaign(0);
    });
    $('btn-how').addEventListener('click', function () { showOverlay('overlay-help'); });
    $('btn-help-close').addEventListener('click', function () {
      if (G.screen === 'battle') { G.paused = false; showOverlay(null); }
      else showOverlay('overlay-title');
      refresh();
    });
    $('btn-resume').addEventListener('click', togglePause);
    $('btn-restart').addEventListener('click', function () {
      G.paused = false; showOverlay(null); beginCampaign(G.levelIdx);
    });
    $('btn-quit').addEventListener('click', function () { G.paused = false; toTitle(); });
    $('btn-next').addEventListener('click', function () {
      var next = G.levelIdx + 1;
      var keep = savedHeroes;
      G = AB.newGame(); AB.G = G;
      AB.startLevel(G, next, keep);
      AB.log(G, AB.LEVELS[next].intro);
      showOverlay(null); refresh();
    });
    $('btn-retry').addEventListener('click', function () { beginCampaign(G.levelIdx); });
    $('btn-title2').addEventListener('click', toTitle);

    document.addEventListener('keydown', onKey);
    applySetup();
    requestAnimationFrame(loop);
  }

  function togglePause() {
    if (G.screen !== 'battle') return;
    G.paused = !G.paused;
    showOverlay(G.paused ? 'overlay-pause' : null);
    refresh();
  }

  function onKey(ev) {
    var k = ev.key;
    if (k === 'm' || k === 'M') { AB.toggleMute(); refresh(); return; }
    if (G.screen === 'title' && (k === 'Enter' || k === ' ')) {
      AB.unlockAudio(); beginCampaign(0); ev.preventDefault(); return;
    }
    if (G.screen !== 'battle') return;
    if (k === 'Escape') {
      if (G.paused) togglePause();
      else if (G.mode !== 'idle') cancelAction();
      else togglePause();
      return;
    }
    if (G.paused || G.busy || G.phase !== 'player') return;
    var moved = true;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') G.cursor.x = Math.max(0, G.cursor.x - 1);
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') G.cursor.x = Math.min(AB.COLS - 1, G.cursor.x + 1);
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') G.cursor.y = Math.max(0, G.cursor.y - 1);
    else if (k === 'ArrowDown' || k === 's' || k === 'S') G.cursor.y = Math.min(AB.ROWS - 1, G.cursor.y + 1);
    else moved = false;
    if (moved) {
      G.hover = null;
      if (G.mode === 'move' && G.selected && G.reachable[G.cursor.x + ',' + G.cursor.y]) {
        G.pathPreview = AB.pathTo(G.reachable, G.cursor.x, G.cursor.y) || [];
      }
      AB.sfx.cursor(); refresh(); ev.preventDefault(); return;
    }
    if (k === 'Enter' || k === ' ') { clickTile(G.cursor.x, G.cursor.y); ev.preventDefault(); }
    else if (k === 'Tab') {
      var ready = AB.alive(G, 'player').filter(function (h) { return !h.acted; });
      if (ready.length) {
        var idx = G.selected ? ready.indexOf(G.selected) : -1;
        selectUnit(ready[(idx + 1) % ready.length]);
      }
      ev.preventDefault();
    }
    else if (k === 'e' || k === 'E') endPlayerTurn();
    else if (k === 'p' || k === 'P') togglePause();
  }

  // Debug / screenshot setups, e.g. ?setup=forecast. Harmless in normal play.
  function applySetup() {
    var setup = new URLSearchParams(location.search).get('setup');
    if (!setup) { toTitle(); return; }
    if (setup === 'title') { toTitle(); return; }
    var level = setup === 'level2' ? 1 : (setup === 'boss' || setup === 'victory') ? 2 : 0;
    beginCampaign(level);
    G.banner = null; G.bannerT = 0;
    function place(id, x, y) {
      var u = G.units.filter(function (n) { return n.id === id; })[0];
      if (u) { u.x = x; u.y = y; u.px = x; u.py = y; }
      return u;
    }
    if (setup === 'battle' || setup === 'forecast') {
      var rowan = place('rowan', 7, 4);
      place('wren', 4, 3); place('cass', 4, 6); place('mira', 4, 5); place('sella', 3, 6);
      var foe = AB.alive(G, 'enemy')[4]; // the mid-map brigand
      foe.x = 8; foe.y = 4; foe.px = 8; foe.py = 4;
      G.turn = 3;
      selectUnit(rowan);
      if (setup === 'forecast') {
        G.forecast = AB.forecast(G, rowan, foe);
        G.mode = 'forecast'; G.reachable = {};
        G.hover = { x: 8, y: 4 };
      } else {
        G.hover = { x: 9, y: 4 };
        G.pathPreview = AB.pathTo(G.reachable, 9, 4) || [];
      }
      refresh();
    } else if (setup === 'skill') {
      var mira = place('mira', 7, 4);
      place('rowan', 7, 5); place('wren', 4, 3); place('cass', 7, 7); place('sella', 4, 6);
      var foes = AB.alive(G, 'enemy');
      foes[0].x = 9; foes[0].y = 4; foes[0].px = 9; foes[0].py = 4;
      foes[4].x = 9; foes[4].y = 5; foes[4].px = 9; foes[4].py = 5;
      G.turn = 4;
      selectUnit(mira);
      G.mode = 'target-skill';
      G.targets = AB.skillTiles(G, mira);
      G.reachable = {};
      G.hover = { x: 9, y: 4 };
      AB.log(G, 'Mira gathers embers — Ember Nova is ready.');
      refresh();
    } else if (setup === 'victory') {
      G.turn = 8;
      AB.alive(G, 'enemy').forEach(function (e) { if (!e.boss) { e.dead = true; e.fade = 0; } });
      var boss = AB.alive(G, 'enemy')[0];
      if (boss) { boss.dead = true; boss.fade = 0; }
      G.stats.kills = 7;
      checkChapterEnd();
    } else {
      refresh();
    }
  }

  // ---- Frame loop ---------------------------------------------------------------
  function loop(ts) {
    var dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
    lastTs = ts;
    if (!G.paused) {
      G.time += dt;
      if (G.bannerT > 0) G.bannerT -= dt;
      if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 2.2);
      G.units.forEach(function (u) { if (u.flash > 0) u.flash -= dt * 2.4; });
      G.floaters = G.floaters.filter(function (f) { f.t += dt; return f.t < 1.25; });
      G.particles = G.particles.filter(function (p) {
        p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3.2 * dt;
        return p.t < p.life;
      });
    }
    if (ctx) AB.drawBoard(ctx, G);
    requestAnimationFrame(loop);
  }

  // Right-click cancels the current action instead of opening a menu.
  document.addEventListener('contextmenu', function (ev) {
    if (ev.target === els.canvas) { ev.preventDefault(); cancelAction(); }
  });

  // Small programmatic surface for headless playtests.
  AB.api = {
    clickTile: clickTile, selectUnit: selectUnit, endPlayerTurn: endPlayerTurn,
    beginCampaign: beginCampaign, confirmForecast: confirmForecast
  };

  document.addEventListener('DOMContentLoaded', init);
})();
