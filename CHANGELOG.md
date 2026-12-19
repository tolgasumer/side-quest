# Changelog

All notable changes to Vibe Pets are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

Nothing yet.

## [0.1.0] - 2026-12-19

First public release.

### Added

- Work-fed core loop for Claude Code: edits, failed tests, passing tests,
  commits and 100+ line deletes earn XP and land one boss hit per turn, capped
  at 6 XP per turn.
- One pet that levels on its own, grows through Baby, Young, Adult and Elder
  forms, and can be named and given a cat, fox or owl look.
- Three-roll combat with full-power hits, triples, finish-it line and visible
  boss HP and roll counters.
- Procedural charms with 16 accessories, 8 abilities, rarity stats, second
  abilities on epic and mythic charms, and three mythic boons.
- One charm slot with equip, fuse and discard; fusing turns a charm into
  permanent keepsakes that survive Evolve.
- Endless 20-boss cycles with a champion every twentieth boss, including The
  Last Treat, plus charm tiers that rise every cycle.
- Repeatable Evolve at Elder Lv.15: banks level power, resets level and form,
  and adds +10% damage forever with no cap.
- Friendly unranked Duels on the same boss and the same roll seeds, with a
  replay page, rematch button and PNG saving.
- Share cards with `/card`, `/card --footer` and `/card --link`, plus a static
  card page with PNG saving.
- Offline naps: 1 XP per full hour away, capped at 8 XP, with no boss progress.
- OpenCode V2 adapter with server, terminal TUI and experimental Desktop GUI
  sharing the same save and engine.
- Living documentation, sample card, sample duel and a balance simulator in
  `tools/sim_slots.ts`.
- Plain-English copy rules in `AGENTS.md`.

### Changed

- Bosses escape after 5 counted rolls so escapes happen in normal play; the pet
  never dies and the same boss is retried.
- Boss HP now scales with both depth and boss cycles to keep fights around 3 to
  4 turns over long play.
- Evolve now gives +10% damage per star on top of banking level power.
- Fuse values lowered to common +1, rare +1, epic +2, mythic +3, with +1 more
  every two charm tiers.
- Rarity curve is now flatter and fairer: 0.1% mythic on a normal drop, 0.2%
  on an elite drop and 10% on a champion drop.
- Raised save limits for deep endless play while keeping old `save-v2` saves
  compatible.

### Fixed

- The band now paints on a fresh session as soon as the saved pet finishes
  loading.
- Equipping, fusing, discarding, evolving, naming and pane actions save right
  away instead of waiting for the next work turn.
- Fusion no longer dominates every drop by raw stats alone.
- Boss fights no longer collapse into one-hit wins during long play.
- Repeating boss names now lead to visible cycle champions and new tiers.
- Evolve is no longer a weak reset once the pet reaches Elder.
- Mythic drops are no longer rarer than the rarity curve intended.

[Unreleased]: https://github.com/tolgasumer/vibe-pets/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/tolgasumer/vibe-pets/releases/tag/v0.1.0
