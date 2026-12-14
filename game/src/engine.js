// Ashen Banner — rules engine: board, movement BFS, combat math, EXP, enemy AI.
// Pure logic where possible; animation and DOM live in render.js / main.js.
(function () {
  'use strict';
  var AB = window.AB = window.AB || {};

  var uid = 1;

  function makeUnit(spec, side, x, y, saved) {
    var c = AB.CLASSES[spec.cls];
    var u = {
      uid: uid++, id: spec.id || (spec.cls + '-' + uid), name: spec.name, cls: spec.cls,
      side: side, x: x, y: y, px: x, py: y, // px/py are render positions in tiles
      level: 1, exp: 0,
      maxHp: c.hp, hp: c.hp, atk: c.atk, def: c.def, spd: c.spd, mov: c.mov,
      range: c.range.slice(), hit: c.hit, crit: c.crit,
      acted: false, movedTiles: 0, cd: 0, guard: 0, boss: !!spec.boss,
      flash: 0, fade: 1, dead: false, bobSeed: Math.random() * Math.PI * 2
    };
    if (saved) { // carry a hero's growth between chapters
      u.level = saved.level; u.exp = saved.exp;
      u.maxHp = saved.maxHp; u.atk = saved.atk; u.def = saved.def; u.spd = saved.spd;
      u.hp = Math.min(u.maxHp, saved.hp + Math.ceil(u.maxHp * 0.5)); // camp rest
    }
    return u;
  }

  AB.newGame = function () {
    return {
      screen: 'title', // title | help | battle | clear | over | victory
      levelIdx: 0, turn: 1, phase: 'player', // player | enemy | anim
      units: [], map: [], selected: null, cursor: { x: 0, y: 0 }, hover: null,
      mode: 'idle', // idle | move | menu | target-attack | target-skill | forecast
      reachable: {}, pathPreview: [], targets: [], forecast: null,
      log: [], floaters: [], particles: [], banner: null, bannerT: 0,
      paused: false, busy: false, result: null, shake: 0, time: 0,
      stats: { kills: 0, losses: 0, turnsTotal: 0 }
    };
  };

  AB.startLevel = function (G, idx, savedHeroes) {
    var lv = AB.LEVELS[idx];
    G.levelIdx = idx; G.turn = 1; G.phase = 'player'; G.mode = 'idle';
    G.selected = null; G.forecast = null; G.targets = []; G.reachable = {};
    G.floaters = []; G.particles = []; G.result = null; G.busy = false; G.paused = false;
    G.map = lv.map.map(function (row) { return row.split(''); });
    G.units = [];
    AB.HEROES.forEach(function (h, i) {
      var pos = lv.heroes[i];
      G.units.push(makeUnit(h, 'player', pos[0], pos[1], savedHeroes && savedHeroes[h.id]));
    });
    lv.foes.forEach(function (f) { G.units.push(makeUnit(f, 'enemy', f.x, f.y, null)); });
    G.cursor = { x: lv.heroes[0][0], y: lv.heroes[0][1] };
    G.screen = 'battle';
    AB.log(G, lv.title + ' — ' + lv.objectiveText);
    AB.showBanner(G, 'Turn 1 — Your move');
    return G;
  };

  AB.terrainAt = function (G, x, y) {
    if (x < 0 || y < 0 || x >= AB.COLS || y >= AB.ROWS) return null;
    return AB.TERRAIN[G.map[y][x]];
  };

  AB.unitAt = function (G, x, y) {
    for (var i = 0; i < G.units.length; i++) {
      var u = G.units[i];
      if (!u.dead && u.x === x && u.y === y) return u;
    }
    return null;
  };

  AB.alive = function (G, side) {
    return G.units.filter(function (u) { return !u.dead && u.side === side; });
  };

  AB.dist = function (ax, ay, bx, by) { return Math.abs(ax - bx) + Math.abs(ay - by); };

  // Dijkstra over terrain movement costs. Allies can be passed through but not
  // stopped on; enemies block entirely. Returns {"x,y": {cost, prev}}.
  AB.reachableTiles = function (G, unit) {
    var start = unit.x + ',' + unit.y;
    var best = {}; best[start] = { cost: 0, prev: null, x: unit.x, y: unit.y };
    var queue = [best[start]];
    while (queue.length) {
      queue.sort(function (a, b) { return a.cost - b.cost; });
      var cur = queue.shift();
      var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (var d = 0; d < 4; d++) {
        var nx = cur.x + dirs[d][0], ny = cur.y + dirs[d][1];
        var t = AB.terrainAt(G, nx, ny);
        if (!t || t.move >= 99) continue;
        var occ = AB.unitAt(G, nx, ny);
        if (occ && occ.side !== unit.side) continue;
        var cost = cur.cost + t.move;
        if (cost > unit.mov) continue;
        var key = nx + ',' + ny;
        if (!best[key] || cost < best[key].cost) {
          best[key] = { cost: cost, prev: cur.x + ',' + cur.y, x: nx, y: ny };
          queue.push(best[key]);
        }
      }
    }
    // Allies can be passed through (so paths may route via their tile) but a
    // move cannot end on an occupied tile: mark those nodes stop=false.
    Object.keys(best).forEach(function (key) {
      var n = best[key];
      var occ = AB.unitAt(G, n.x, n.y);
      n.stop = !(occ && occ !== unit);
    });
    return best;
  };

  AB.pathTo = function (reachable, x, y) {
    var key = x + ',' + y;
    if (!reachable[key]) return null;
    var path = [];
    while (key && reachable[key]) {
      var n = reachable[key];
      path.unshift({ x: n.x, y: n.y });
      key = n.prev;
    }
    return path;
  };

  // Enemies a unit could strike from a given tile (defaults to its own tile).
  AB.attackTargetsFrom = function (G, unit, x, y) {
    var fx = (x === undefined ? unit.x : x), fy = (y === undefined ? unit.y : y);
    return AB.alive(G, unit.side === 'player' ? 'enemy' : 'player').filter(function (e) {
      var d = AB.dist(fx, fy, e.x, e.y);
      return d >= unit.range[0] && d <= unit.range[1];
    });
  };

  // One strike's numbers, before dice. opts: {bonus, ignoreTerrainDef}
  AB.strikeMath = function (G, attacker, defender, opts) {
    opts = opts || {};
    var aTerr = AB.terrainAt(G, attacker.x, attacker.y);
    var dTerr = AB.terrainAt(G, defender.x, defender.y);
    var dmg = attacker.atk + (aTerr ? aTerr.atk : 0) + (opts.bonus || 0)
      - defender.def - (defender.guard || 0)
      - (opts.ignoreTerrainDef ? 0 : (dTerr ? dTerr.def : 0));
    dmg = Math.max(1, dmg);
    var hit = attacker.hit + (attacker.spd - defender.spd) * 2 - (dTerr ? dTerr.avo : 0);
    hit = Math.max(30, Math.min(100, hit));
    var crit = Math.max(0, Math.min(60, attacker.crit + Math.max(0, attacker.spd - defender.spd)));
    return { dmg: dmg, hit: hit, crit: crit };
  };

  // Full forecast: attacker strikes, defender counters if in range, and a
  // unit 4+ SPD faster follows up with a second strike.
  AB.forecast = function (G, attacker, defender, opts) {
    var a = AB.strikeMath(G, attacker, defender, opts);
    var d = AB.dist(attacker.x, attacker.y, defender.x, defender.y);
    var canCounter = d >= defender.range[0] && d <= defender.range[1];
    var counter = canCounter ? AB.strikeMath(G, defender, attacker) : null;
    var followUp = attacker.spd - defender.spd >= 4;
    var counterFollow = canCounter && defender.spd - attacker.spd >= 4;
    return {
      attacker: attacker, defender: defender, strike: a, counter: counter,
      followUp: followUp, counterFollow: counterFollow, opts: opts || {}
    };
  };

  AB.log = function (G, text) {
    G.log.unshift(text);
    if (G.log.length > 40) G.log.length = 40;
  };

  AB.showBanner = function (G, text) { G.banner = text; G.bannerT = 1.6; };

  AB.addFloater = function (G, x, y, text, color, big) {
    G.floaters.push({ x: x, y: y, text: text, color: color || '#fff', t: 0, big: !!big });
  };

  AB.burst = function (G, x, y, color, n) {
    for (var i = 0; i < (n || 14); i++) {
      var a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 2.2;
      G.particles.push({
        x: x + 0.5, y: y + 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1,
        t: 0, life: 0.45 + Math.random() * 0.4, color: color, r: 2 + Math.random() * 3
      });
    }
  };

  // EXP and level-ups. Returns true when the unit levelled.
  AB.gainExp = function (G, unit, amount) {
    if (unit.side !== 'player' || unit.dead) return false;
    unit.exp += amount;
    var levelled = false;
    while (unit.exp >= 100) {
      unit.exp -= 100; unit.level++; levelled = true;
      unit.maxHp += 3; unit.hp = Math.min(unit.maxHp, unit.hp + 8);
      unit.atk += 1; if (unit.level % 2 === 0) unit.def += 1;
      if (unit.level % 3 === 0) unit.spd += 1;
    }
    if (levelled) {
      AB.addFloater(G, unit.x, unit.y, 'LEVEL ' + unit.level + '!', '#ffd94e', true);
      AB.burst(G, unit.x, unit.y, '#ffd94e', 22);
      AB.log(G, unit.name + ' reached level ' + unit.level + '!');
      AB.sfx.levelup();
    }
    return levelled;
  };

  // ---- Enemy AI -----------------------------------------------------------
  // Scores every (destination, target) pair the unit can reach this turn and
  // picks the best: kills first, then expected damage, preferring soft and
  // wounded targets and defensive ground, avoiding suicidal counters.
  AB.planEnemyMove = function (G, unit) {
    var reach = AB.reachableTiles(G, unit);
    var best = null;
    Object.keys(reach).forEach(function (key) {
      var tile = reach[key];
      if (!tile.stop) return;
      var terr = AB.terrainAt(G, tile.x, tile.y);
      var groundScore = terr.def * 1.2 + terr.avo * 0.04;
      // Temporarily stand on the tile to price strikes honestly.
      var ox = unit.x, oy = unit.y;
      unit.x = tile.x; unit.y = tile.y;
      var targets = AB.attackTargetsFrom(G, unit);
      targets.forEach(function (target) {
        var f = AB.forecast(G, unit, target);
        var strikes = f.followUp ? 2 : 1;
        var expected = f.strike.dmg * strikes * f.strike.hit / 100;
        var score = expected * 2 + groundScore;
        if (f.strike.dmg * strikes >= target.hp) score += 60;      // secure the kill
        score += (1 - target.hp / target.maxHp) * 10;              // finish the wounded
        if (target.cls === 'cleric' || target.cls === 'mage') score += 6; // hunt the fragile
        if (f.counter) {
          var counterStrikes = f.counterFollow ? 2 : 1;
          var counterExpected = f.counter.dmg * counterStrikes * f.counter.hit / 100;
          score -= counterExpected * 0.9;
          if (f.counter.dmg * counterStrikes >= unit.hp) score -= 45; // do not suicide
        }
        if (!best || score > best.score) {
          best = { score: score, x: tile.x, y: tile.y, target: target, path: AB.pathTo(reach, tile.x, tile.y) };
        }
      });
      unit.x = ox; unit.y = oy;
    });
    if (best) return best;
    // No attack available: advance toward the nearest hero (or the fort when
    // defending chapter), ending on the safest reachable tile.
    var heroes = AB.alive(G, 'player');
    if (!heroes.length) return { x: unit.x, y: unit.y, target: null, path: [{ x: unit.x, y: unit.y }] };
    var goal = heroes[0], goalDist = 1e9;
    heroes.forEach(function (h) {
      var d = AB.dist(unit.x, unit.y, h.x, h.y);
      if (d < goalDist) { goalDist = d; goal = h; }
    });
    var advance = null;
    Object.keys(reach).forEach(function (key) {
      var tile = reach[key];
      if (!tile.stop) return;
      var terr = AB.terrainAt(G, tile.x, tile.y);
      var d = AB.dist(tile.x, tile.y, goal.x, goal.y);
      var score = -d * 3 + terr.def * 1.5 + terr.avo * 0.05;
      if (!advance || score > advance.score) {
        advance = { score: score, x: tile.x, y: tile.y, target: null, path: AB.pathTo(reach, tile.x, tile.y) };
      }
    });
    return advance;
  };

  // Chapter end checks. Returns 'win' | 'lose' | null.
  AB.checkEnd = function (G) {
    var heroes = AB.alive(G, 'player');
    var foes = AB.alive(G, 'enemy');
    if (!heroes.length) return 'lose';
    var lv = AB.LEVELS[G.levelIdx];
    if (lv.objective === 'rout' && !foes.length) return 'win';
    if (lv.objective === 'boss' && !foes.some(function (f) { return f.boss; })) return 'win';
    if (lv.objective === 'defend' && (!foes.length || G.turn > lv.defendTurns)) return 'win';
    return null;
  };

  AB.starRating = function (G) {
    var lv = AB.LEVELS[G.levelIdx];
    var survivors = AB.alive(G, 'player').length;
    var stars = 1;
    if (survivors >= 4) stars++;
    if (G.turn <= lv.parTurns && survivors === 5) stars++;
    return Math.min(3, stars);
  };

  AB.saveProgress = function (G) {
    try {
      var raw = localStorage.getItem('ashen-banner-progress');
      var save = raw ? JSON.parse(raw) : { unlocked: 0, stars: {}, bestTurns: {} };
      var idx = G.levelIdx;
      save.unlocked = Math.max(save.unlocked, Math.min(AB.LEVELS.length - 1, idx + 1));
      save.stars[idx] = Math.max(save.stars[idx] || 0, AB.starRating(G));
      if (!save.bestTurns[idx] || G.turn < save.bestTurns[idx]) save.bestTurns[idx] = G.turn;
      localStorage.setItem('ashen-banner-progress', JSON.stringify(save));
      return save;
    } catch (e) { return null; }
  };

  // Tiles a skill can be aimed at, by skill id. Used for targeting highlights.
  AB.skillTiles = function (G, unit) {
    var skill = AB.CLASSES[unit.cls].skill;
    var tiles = [];
    for (var y = 0; y < AB.ROWS; y++) for (var x = 0; x < AB.COLS; x++) {
      var d = AB.dist(unit.x, unit.y, x, y);
      if (skill === 'nova' && d >= 1 && d <= 2) tiles.push({ x: x, y: y });
      if (skill === 'mend' && d >= 1 && d <= 2) {
        var ally = AB.unitAt(G, x, y);
        if (ally && ally.side === 'player' && ally.hp < ally.maxHp) tiles.push({ x: x, y: y });
      }
      if ((skill === 'pierce' && d === 2) || (skill === 'charge' && d === 1)) {
        var foe = AB.unitAt(G, x, y);
        if (foe && foe.side === 'enemy') tiles.push({ x: x, y: y });
      }
    }
    return tiles;
  };

  AB.loadProgress = function () {
    try {
      var raw = localStorage.getItem('ashen-banner-progress');
      return raw ? JSON.parse(raw) : { unlocked: 0, stars: {}, bestTurns: {} };
    } catch (e) { return { unlocked: 0, stars: {}, bestTurns: {} }; }
  };
})();
