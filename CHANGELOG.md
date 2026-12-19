# Changelog

All notable changes to Vibe Pets are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- One full boss fight per work turn: after XP is added, the engine auto-plays
  three-reel rolls until the boss drops or escapes, with a hard safety cap.
  Every work turn ends in a win or an escape, so no half-damaged boss carries
  between turns and an escape leaves a full-health rematch.
- Fight summaries now carry rounds played, total damage, the final roll's reels,
  `NEW FORM` and `TRIPLE!` cues on top of the result banner, and deduped charm
  notes. The Desktop GUI panel lists every roll as a small chip, with the final
  roll highlighted and staggered in.
- A balance simulation report for the new cadence: win share, evolved runs and
  first Evolve turn alongside level, depth, cycle, power and loot stats.
- Pixel pet sprites for cat, fox and owl across all four forms in the Desktop
  GUI, card, duel and docs pages; terminal surfaces keep their emoji or ASCII
  glyphs.
- Cycle and champion visuals: per-cycle accent color and chip, crown on champion
  bosses, a champion-down splash card, and a cycle milestone line in the pane
  and panel.
- Desktop GUI feedback: live HP and XP meters, hit flash, reel pop, level-up
  pop, drop slide-in, mythic glow and an Evolve-ready pulse, with
  reduced-motion support.
- Champion kills get their own moment: `CHAMPION DOWN · boss · Cycle N begins`.
- Structured charm compare helpers and compact charm summaries for tight panes.
- A GUI render smoke test and pixel sprite tests.

### Changed

- Result banners are now just the fight outcome: boss/elite/champion down or
  escape. Level-up, new-form, triple and big-turn feedback lives on the fight
  line instead of replacing the banner.
- Snack gives +2 XP for every missed roll in a fight. Guard misses and Lucky
  triples do not advance the 5-roll escape count, so both can extend a fight
  within the same work turn.
- The Desktop composer pill is a compact pet name, level and charm/Evolve cue
  instead of a second band.
- Pane and TUI keep the Equip, Fuse and Discard keys above the compact charm
  card and hide the long help copy while a drop is waiting.
- Drop lines stop repeating the boss-down word already shown in the moment
  banner; labels use `NEW <RARITY> CHARM` and `LEVEL UP · Lv.N`.
- Evolve-ready cues appear in the bands and pill, and panes show the next
  champion goal.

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
