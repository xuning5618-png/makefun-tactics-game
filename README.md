# Ashen Banner
[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/xuning5618-png/makefun-tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/xuning5618-png/makefun-tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Ashen Banner** is a turn-based tactics game in three chapters. Raiders burned
the ford at dawn; five heroes — Rowan the Knight, Wren the Archer, Cass the
Cavalier, Mira the Mage and Sella the Cleric — raise a scorched banner and
march from the river crossing to the Cinder Warlord's keep.

## How to play

- **Your phase:** click (or tap) a hero. Blue tiles show where they can move —
  forests and highlands cost 2 movement, rivers and ruined walls block it.
  Click a tile to move, then choose **Attack**, **Skill** or **Wait**.
- **Combat forecast:** clicking a foe in range shows damage, hit %, crit % and
  the counter-attack before you commit. Defenders in range strike back; a unit
  4+ SPD faster strikes twice. Archers hit at exactly range 2.
- **Terrain:** forest +2 DEF / +15 dodge, highland +2 ATK, fort +3 DEF and
  heals 4 HP per turn, village heals 3 HP.
- **Skills** (with cooldowns): Shield Wall, Piercing Shot, Banner Charge,
  Ember Nova (splash damage) and Mend (heal). Heroes gain EXP, level up, and
  keep their growth between chapters.
- **Chapters:** 1) rout the raiders at the ford, 2) hold the Thornward fort
  for 6 turns, 3) defeat Warlord Varg. Star ratings, chapter unlocks and best
  turn counts persist in `localStorage`.
- **Enemy AI** prices every reachable strike — it secures kills, finishes the
  wounded, hunts fragile casters, prefers defensive ground and avoids suicidal
  counters.
- **Keys:** WASD/arrows move the cursor, Enter confirms, Tab cycles heroes,
  E ends the turn, Esc cancels/pauses, M mutes. Sound is synthesized WebAudio;
  there are no assets and no network calls.

## Run it

```sh
node serve.ts          # http://localhost:8095
```

Or open `game/index.html` directly in a desktop browser — everything is
static, offline and dependency-free. A `?setup=battle|forecast|skill|victory`
query parameter jumps to staged scenes (used for screenshots).

## Layout

- `game/index.html` — page structure and all CSS
- `game/src/data.js` — terrain, unit classes, the three chapter maps
- `game/src/audio.js` — synthesized WebAudio sound effects
- `game/src/engine.js` — movement BFS, combat math, EXP, enemy AI
- `game/src/render.js` — canvas board/unit art and the sidebar
- `game/src/main.js` — input, turn state machine, combat resolution, screens
- `main.ts` — copies `game/` and `screenshots/` to `MAKEFUN_OUTPUT_DIR`
  (default `/output`) and writes `dossier.json` via `vendor/makefun-game.ts`
- `serve.ts` — tiny static preview server (default port 8095)
- `screenshots/` — 1280×800 renders of the game

## Design notes

Every number is shown before it is rolled: the forecast panel is the heart of
the game, and terrain is a resource — a knight in a fort is a wall, the same
knight on open plains is a target. Chapters are tuned so that par turns and a
full surviving company earn three stars.

## License

MIT — see `LICENSE`.
