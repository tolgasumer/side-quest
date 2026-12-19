# Vibe Pets v0.1.0

![Vibe Pets demo](https://raw.githubusercontent.com/tolgasumer/vibe-pets/main/assets/demo.gif)

*38 second clip captured in Claude Code v2.1.337 with Vibe Pets loaded.*

Your coding work feeds a pet that fights bosses and drops loot.

Vibe Pets is a tiny game for Claude Code and OpenCode. Edits, tests, commits and
big deletes earn XP and land one boss hit per work turn. Defeated bosses drop
procedural charms. Equip one in your single slot or fuse it into permanent
power. Bosses run in endless cycles, and every Evolve star gives +10% damage
forever.

Free, open source, MIT. No model calls, no network during play, no tokens spent
on the game.

## Install

**Claude Code** (2.1.299 or later):

```text
/plugin marketplace add tolgasumer/vibe-pets
/plugin install vibe-pets@vibe-pets-market
```

Restart the session, then type `/pets`.

**OpenCode** (V2 2.5.1 or later):

```sh
opencode plugin add vibe-pets
```

The package includes the server, terminal TUI and Desktop GUI.

## Highlights

- **Work is the clock:** edits 1 XP, failed tests 1, passing tests 2, commits and
  100+ line deletes 3. Each kind counts once, capped at 6 XP per turn.
- **Three rolls per turn:** each hit deals your full power, and a triple deals
  3x. The boss has a visible HP bar, a finish line and 5 counted rolls before it
  escapes. The pet never dies.
- **Endless bosses:** 20 boss cycles with a champion every twentieth boss,
  including The Last Treat. Every cycle raises boss HP and charm tier. There is
  no final boss.
- **Charms with real choices:** 16 accessories, 8 abilities, rarity stats, a
  second ability on epic and mythic drops and mythic boons. One slot: equip,
  fuse or discard. Fusing gives permanent keepsakes.
- **Repeatable Evolve:** at Elder Lv.15, reset level and form, bank your level
  power and gain +10% damage forever. No cap.
- **Friendly Duels and cards:** race a friend on the same boss and the same 8
  roll seeds. Share a card or duel replay link and save either as a PNG.
- **OpenCode Desktop and TUI:** the same save and engine draw a compact band, a
  pet panel, `/pets` and `/card`.

## Checks

- 87 Claude Code plugin tests pass.
- TypeScript is clean.
- OpenCode server, property, GUI and page tests pass.
- Plugin validation passes.

## Good to know

- The OpenCode Desktop GUI API is still experimental.
- `/card --link` and duel replay links open static pages on GitHub Pages, so
  they need the Pages site to be public.
- Duel codes are self-reported and meant for fun with friends, not a ranked
  ladder.
- Old `save-v2` saves are kept compatible.

## Links

- Source: https://github.com/tolgasumer/vibe-pets
- Docs and live samples: https://tolgasumer.github.io/vibe-pets/
- Issues and ideas: https://github.com/tolgasumer/vibe-pets/issues

If Vibe Pets makes your workday a little nicer, a star or a bug report helps a
lot. Tips are optional at https://ko-fi.com/48070.
