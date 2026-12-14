// Ashen Banner — static game data: terrain, unit classes and the three chapters.
// Everything here is plain data; rules live in engine.js.
(function () {
  'use strict';
  var AB = window.AB = window.AB || {};

  // Terrain legend used by the ASCII chapter maps below.
  // move: movement points to enter (99 = impassable)
  // def: flat damage reduction for a defender standing here
  // avo: dodge bonus (subtracted from an attacker's hit chance)
  // atk: attack bonus for a unit attacking from here
  // heal: HP restored at the start of the owner's phase
  AB.TERRAIN = {
    '.': { key: 'plain',  name: 'Plains',  move: 1,  def: 0, avo: 0,  atk: 0, heal: 0,
           blurb: 'Open ground. No bonuses.' },
    'F': { key: 'forest', name: 'Forest',  move: 2,  def: 2, avo: 15, atk: 0, heal: 0,
           blurb: '+2 DEF, +15 dodge. Costs 2 movement.' },
    'H': { key: 'hill',   name: 'Highland', move: 2, def: 1, avo: 5,  atk: 2, heal: 0,
           blurb: '+2 ATK, +1 DEF. Costs 2 movement.' },
    'T': { key: 'fort',   name: 'Fort',    move: 1,  def: 3, avo: 10, atk: 0, heal: 4,
           blurb: '+3 DEF, +10 dodge, restores 4 HP each turn.' },
    'V': { key: 'village', name: 'Village', move: 1, def: 1, avo: 5, atk: 0, heal: 3,
           blurb: '+1 DEF, restores 3 HP each turn.' },
    'W': { key: 'water',  name: 'River',   move: 99, def: 0, avo: 0,  atk: 0, heal: 0,
           blurb: 'Impassable.' },
    '#': { key: 'wall',   name: 'Ruined Wall', move: 99, def: 0, avo: 0, atk: 0, heal: 0,
           blurb: 'Impassable.' }
  };

  // Unit classes. range is [min, max] in Manhattan tiles.
  // skill: id resolved in engine.js; cd = cooldown in own turns.
  AB.CLASSES = {
    knight:   { name: 'Knight',   glyph: 'K', hp: 30, atk: 10, def: 7, spd: 5, mov: 4,
                range: [1, 1], hit: 90, crit: 5,  color: '#7fb2e5', dark: '#2c4a73',
                weapon: 'Oathblade', skill: 'shieldwall', skillName: 'Shield Wall', skillCd: 3,
                skillBlurb: 'Self and adjacent allies gain +4 DEF until your next turn.' },
    archer:   { name: 'Archer',   glyph: 'A', hp: 22, atk: 9,  def: 4, spd: 8, mov: 5,
                range: [2, 2], hit: 88, crit: 15, color: '#9fd67f', dark: '#3d5c2a',
                weapon: 'Yew Longbow', skill: 'pierce', skillName: 'Piercing Shot', skillCd: 3,
                skillBlurb: 'A shot at range 2 that ignores terrain DEF and deals +4 damage.' },
    cavalier: { name: 'Cavalier', glyph: 'C', hp: 27, atk: 10, def: 5, spd: 9, mov: 7,
                range: [1, 1], hit: 88, crit: 10, color: '#f2c14e', dark: '#7a5510',
                weapon: 'Ash Lance', skill: 'charge', skillName: 'Banner Charge', skillCd: 2,
                skillBlurb: 'Strike with +2 damage, or +6 if you moved 3+ tiles this turn.' },
    mage:     { name: 'Mage',     glyph: 'M', hp: 20, atk: 12, def: 3, spd: 7, mov: 4,
                range: [1, 2], hit: 85, crit: 10, color: '#c99df0', dark: '#4c2a73',
                weapon: 'Ember Tome', skill: 'nova', skillName: 'Ember Nova', skillCd: 3,
                skillBlurb: 'Blast a tile within 2: enemies on and beside it take 7 damage.' },
    cleric:   { name: 'Cleric',   glyph: 'S', hp: 21, atk: 6,  def: 4, spd: 6, mov: 5,
                range: [1, 1], hit: 85, crit: 0,  color: '#f5e6c8', dark: '#8a6d2f',
                weapon: 'Pilgrim Staff', skill: 'mend', skillName: 'Mend', skillCd: 1,
                skillBlurb: 'Restore 13 HP to an ally within 2 tiles (not yourself).' },
    brigand:  { name: 'Brigand',  glyph: 'B', hp: 24, atk: 9,  def: 4, spd: 5, mov: 4,
                range: [1, 1], hit: 82, crit: 5,  color: '#e58a7f', dark: '#732c22',
                weapon: 'Rusty Axe', skill: null, skillName: '', skillCd: 0, skillBlurb: '' },
    raider:   { name: 'Raider',   glyph: 'R', hp: 24, atk: 9,  def: 4, spd: 8, mov: 6,
                range: [1, 1], hit: 84, crit: 10, color: '#e5a07f', dark: '#734022',
                weapon: 'Saber', skill: null, skillName: '', skillCd: 0, skillBlurb: '' },
    hexer:    { name: 'Hexer',    glyph: 'X', hp: 19, atk: 11, def: 3, spd: 6, mov: 4,
                range: [1, 2], hit: 82, crit: 5,  color: '#d67fb2', dark: '#5c2a47',
                weapon: 'Hex Tome', skill: null, skillName: '', skillCd: 0, skillBlurb: '' },
    bowman:   { name: 'Bowman',   glyph: 'W', hp: 20, atk: 8,  def: 3, spd: 7, mov: 4,
                range: [2, 2], hit: 84, crit: 10, color: '#e58a9d', dark: '#732c3d',
                weapon: 'Short Bow', skill: null, skillName: '', skillCd: 0, skillBlurb: '' },
    warlord:  { name: 'Warlord',  glyph: '★', hp: 46, atk: 14, def: 8, spd: 7, mov: 5,
                range: [1, 1], hit: 88, crit: 15, color: '#ff6b5e', dark: '#6e1408',
                weapon: 'Cinder Maul', skill: null, skillName: '', skillCd: 0, skillBlurb: '' }
  };

  // The player's company. Levels/EXP persist between chapters.
  AB.HEROES = [
    { id: 'rowan', name: 'Rowan', cls: 'knight' },
    { id: 'wren',  name: 'Wren',  cls: 'archer' },
    { id: 'cass',  name: 'Cass',  cls: 'cavalier' },
    { id: 'mira',  name: 'Mira',  cls: 'mage' },
    { id: 'sella', name: 'Sella', cls: 'cleric' }
  ];

  // Three chapters on a 12x9 board. Objective types: rout / defend / boss.
  AB.LEVELS = [
    {
      title: 'Chapter 1 — Ashes on the Ford',
      objective: 'rout',
      objectiveText: 'Rout the raiders: defeat every enemy.',
      parTurns: 7,
      map: [
        '....FF......',
        '..F....HH...',
        '.....WW.....',
        '.V...WW..F..',
        '.....WW.....',
        '..F..WW..H..',
        '.....WW.....',
        '.H...WW..F..',
        '....FF....T.'
      ],
      heroes: [[1, 7], [0, 5], [2, 8], [1, 4], [0, 8]],
      foes: [
        { cls: 'brigand', name: 'Brigand', x: 8, y: 2 },
        { cls: 'brigand', name: 'Brigand', x: 9, y: 5 },
        { cls: 'bowman',  name: 'Bowman',  x: 10, y: 3 },
        { cls: 'raider',  name: 'Raider',  x: 8, y: 7 },
        { cls: 'brigand', name: 'Brigand', x: 7, y: 4 }
      ],
      intro: 'Raiders burned the ford village at dawn. Rowan raises the ashen banner — drive them off.'
    },
    {
      title: 'Chapter 2 — Hold the Thornward',
      objective: 'defend',
      objectiveText: 'Hold the fort for 6 turns — or rout the attackers.',
      defendTurns: 6,
      parTurns: 6,
      map: [
        'F....##....F',
        '....F....H..',
        '..H......F..',
        '.....TT.....',
        '.F...TT...F.',
        '.....TT.....',
        '..F......H..',
        '....H..F....',
        'F....##....F'
      ],
      heroes: [[5, 4], [4, 3], [6, 5], [6, 3], [5, 5]],
      foes: [
        { cls: 'brigand', name: 'Brigand', x: 1, y: 1 },
        { cls: 'raider',  name: 'Raider',  x: 10, y: 1 },
        { cls: 'bowman',  name: 'Bowman',  x: 10, y: 7 },
        { cls: 'hexer',   name: 'Hexer',   x: 1, y: 7 },
        { cls: 'brigand', name: 'Brigand', x: 5, y: 0 },
        { cls: 'raider',  name: 'Raider',  x: 6, y: 8 }
      ],
      intro: 'The Thornward fort is the only pass left open. Hold its walls until the relief horn sounds.'
    },
    {
      title: 'Chapter 3 — The Cinder Warlord',
      objective: 'boss',
      objectiveText: 'Defeat Warlord Varg. His guard will not yield first.',
      parTurns: 9,
      map: [
        '..F..##..F..',
        '....F..H....',
        '.H....TT..F.',
        '...F..TT....',
        '..WW......H.',
        '..WW..F.....',
        '.F....##..V.',
        '....H.......',
        'V...F....F..'
      ],
      heroes: [[1, 8], [0, 7], [2, 7], [1, 6], [0, 8]],
      foes: [
        { cls: 'warlord', name: 'Varg',    x: 7, y: 2, boss: true },
        { cls: 'brigand', name: 'Brigand', x: 6, y: 3 },
        { cls: 'hexer',   name: 'Hexer',   x: 8, y: 1 },
        { cls: 'bowman',  name: 'Bowman',  x: 9, y: 4 },
        { cls: 'raider',  name: 'Raider',  x: 5, y: 5 },
        { cls: 'brigand', name: 'Brigand', x: 4, y: 2 },
        { cls: 'raider',  name: 'Raider',  x: 8, y: 6 }
      ],
      intro: 'Varg, the Cinder Warlord, waits above the ruined keep. End the burning here.'
    }
  ];

  // Rotating field notes shown on the title screen.
  AB.TIPS = [
    'Forests grant +2 DEF and +15 dodge — bait raiders into attacking you there.',
    'Archers strike at exactly range 2 and cannot be countered by swords.',
    'Check the forecast before you commit: it shows hit, damage and the counter.',
    'A unit 4+ SPD faster than its foe strikes twice. Speed is a weapon.',
    'Forts and villages mend wounds at the start of your turn.',
    'Cass hits hardest after a long ride: move 3+ tiles before Banner Charge.'
  ];

  AB.COLS = 12;
  AB.ROWS = 9;
  AB.TILE = 64;
})();
