# Changelog

All notable changes to Side Quest are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- The project is now **Side Quest**: package and plugin id `side-quest`,
  marketplace `side-quest-market`, plugin folder `plugins/side-quest`, and
  docs/sample links at `tolgasumer.github.io/side-quest`. The storage key stays
  `save-v2`.
- One full boss fight per work turn: after XP is added, the engine auto-plays
  three-reel spins until the boss drops or escapes, with a hard safety cap.
  Every work turn ends in a win or an escape, so no half-damaged boss carries
  between turns and an escape leaves a full-health rematch.
- A first-run welcome card in the pane and Desktop GUI: pick Cat, Fox or Owl
  with buttons and name the pet in a field. A new pet's first work turn is a
  warm-up fight that cannot escape and always drops a rare or better charm.
- Boss personality: every boss has a short intro (plus a second intro for later
  cycles) and a visible trait. Slippery bosses escape at 4 counted spins, Steady
  at 5 and Stubborn at 6; a rematch gets +2 counted spins and the escape banner
  shows the boss's HP left.
- Fight medals (`CLUTCH`, `FLAWLESS`, `ONE-SPIN KO`, `TRIPLE THREAT`,
  `OVERKILL`), a visible win streak and a running pet record of wins, escapes,
  best streak, champions and mythics. Cards show the record, and a shared card
  link works as a duel opponent.
- Fight summaries now carry spins played, total damage, the final spin's reels,
  `NEW FORM` and `TRIPLE!` cues on top of the result banner, and deduped charm
  notes. The Desktop GUI renders the final spin as a rolling three-reel slot
  window and the pet panel plays the last fight as a **slot stage**: one spin at
  a time with rolling reels, the hit and damage, result-changing trigger chips
  when a charm rule fires, spin pips for progress, the boss HP bar and a gold
  **FINAL SPIN** light on the counted spin that uses the last allowed spin. A
  **Replay** button plays it again, and triples and jackpots carry badges on a
  gold stage frame. Claude Code and TUI panes list each spin with its reel
  strip, hit or miss, trigger labels, `TRIPLE` and `FINAL SPIN` cues.
- Drops show the payout math: the compare adds average spin damage before and
  after, such as `Avg spin 21 → 27 dmg if equipped · 23 if fused`, using
  the real hit chance and the charm's rules; the equipped charm card shows its
  current average spin.
- Boss win-chance forecast: the boss card and band show the exact chance to
  beat the current boss, and the drop compare shows `Win chance 47% → 63% if
  equipped · 58% if fused`. The number uses the boss's HP, trait
  spin limit, rematch bonus, 40-spin cap and every charm rule (Guard, Lucky,
  Wild, Fetch, Tease, Jingle, Giant, Mark, Fury and hit chance).
- Slot stage polish: each stage frame shows the hit and damage, spin pips, the
  boss HP bar (gold on a kill) and the last counted spin rolls slower for
  suspense with a gold **FINAL SPIN** light. A jackpot triple (4x or 5x power
  from Jingle or Giant) gets a `JACKPOT!` badge and gold stage frame, with
  `✦ JACKPOT! 4x POWER ✦` cues on the fight line and terminal spin rows.
- **Redraw** replaces Discard as the third choice on a drop. It swaps the
  waiting charm for a fresh charm of the same rarity, cycle tier and table
  chance, once per drop, then marks it `Redrawn` so it cannot be redrawn again.
  `/pets redraw` works in Claude Code, the TUI and the Desktop GUI.
- Pet moods now have species flavor: cats stay dry, foxes are eager and owls
  keep calm.
- A balance simulation report for the new cadence: win share, evolved runs and
  first Evolve turn alongside level, depth, cycle, power and loot stats.
- A new cast of 16×16 pixel pets and bosses: cat, owl and 20 bosses from the
  CC0 Tiny Creatures pack by Clint Bellanger, plus a four-form fox line adapted
  from the CC0 HDST Fox sprite. Bosses run from The Sleepy Zombie to The Bone
  King and appear on the card, duel, docs and Desktop GUI (emoji fallback), while
  terminal surfaces keep their emoji or ASCII glyphs.
- An arcade hero scene on the docs landing page, a bundled Jersey 15
  display face, an animated duel arena with rolling reels and HP bars, and
  richer field cards with cycle borders, rarity ribbons, mythic foil, record
  medal chips and a boss portrait tile.
- A Cartridge + Field Card visual pass across the landing, field card and
  duel pages: flat plum panels with keylines and hard offset shadows, a warm
  card-stock field card, a solid gold duel result banner, Atkinson
  Hyperlegible for reading copy next to Jersey 15, and build facts moved into
  the footer. Tokens and rules are written down in `DESIGN.md`.
- Cycle and champion visuals: per-cycle accent color and chip, five-cycle theme
  titles (Frosted, Moonlit, Ember, Emerald) with themed boss names, crown on
  champion bosses, a champion-down splash card, and a cycle milestone line in the
  pane and panel.
- More Desktop GUI play feel: a 20-boss cycle ladder in the boss card with
  elite marks and a champion spot, a close escape `SO CLOSE` badge, a
  `REMATCH +2` badge on the next boss card, and a bright win streak line at 3,
  5 and 10 wins.
- Desktop GUI feedback: live HP and XP meters in the header band and panel,
  color-graded win chance, and reduced-motion support that shows the settled
  final spin.
- Champion kills get their own moment: `CHAMPION DOWN · boss · Cycle N begins`.
- Structured charm compare helpers and compact charm summaries for tight panes.
- A GUI smoke test covering the Psychoscript setup, commands, panel and
  slot-stage playback, plus pixel sprite tests.

### Changed

- Added a dev-only Playtest Lab inside the OpenCode Desktop pet panel, enabled
  with the `playtest: true` plugin option. It uses a separate
  `save-v2-playtest` save, adds one-click turn presets (edit, test, commit,
  mixed), fixed-seed scenarios for jackpots, free spins, close escapes, level
  ups, new forms, Evolve, streaks, mythic drops, champion kills and queued
  charms, plus profile presets and reset. The normal plugin path, real save and
  RPC list stay unchanged when the option is off.
- Unfinished-project cleanup: removed legacy save-envelope fallback, old duel
  codes without a pet stage, and the multi-shape GUI RPC unwrapper. Added the
  no-backwards-compatibility rule to `AGENTS.md`.
- Desktop GUI slot-stage juice pass: rolling reels now cycle through slot
  symbols and settle one at a time with a pop, the hit or miss result pops in,
  every triple or jackpot gets a gold stage frame, jackpots get a gold tint,
  free-spin pips are blue, and a Skip button shows the final result during
  playback. The last spin of a fight still rolls slower for suspense. Core
  mechanics and rewards are unchanged.
- Full game-juice pass, still with no core rules or reward changes:
  - Desktop GUI: pixel pet and boss sprites (with an emoji fallback); a short
    `FIGHT!` intro before spin one; a near-miss pause before the last reel and a
    longer final-reel pause; boss flinches, HP pulses, pet hops and droops, and
    a `FINISH IT` stage cue at one hit left. Free spins show a blue `FREE SPIN`
    cue and pulse pip, and trigger chips pop in one at a time.
  - Desktop GUI payoff: a three-step jackpot flash, shake and star burst that is
    bigger for `5x POWER` than `4x POWER`; a kill flash before the result banner;
    live spin history rows as spins land; and a short beat before the charm
    choice arrives, with a slide-in and a brief gold shimmer for mythic drops.
  - Desktop GUI moments: the header band pulses at the result, the composer pill
    shows `FIGHT!` during playback and pulses when a charm or Evolve is ready,
    `LEVEL UP` and streak milestones pop, and an Evolve star rises from the pet
    sprite.
  - Static pages: a duel `CLASH!` beat when both pets triple on the same spin
    and a `PHOTO FINISH` cue when a damage tiebreak decides the winner. The card
    page rises in on load, staggers its record chips and shimmers once for a
    mythic card; Save PNG still waits for the settled card.
- The OpenCode Desktop GUI now loads as a Psychoscript plugin for OpenCode
  2.6.7: `opencode/gui/plugin.toml` and `opencode/gui/init.js` replace the old
  prebuilt `.cjs` bundle and Vite build. It keeps the header band, composer
  pill, pet panel, `/pets` and `/card`, and talks to the server through the
  `side-quest` RPC contract. Reload plugins or restart OpenCode Desktop after
  updating the plugin. The OpenCode requirement is now V2 2.6.7 or later.
- The static duel replay is now a proper little slot fight: scrolling reel strips
  stop one at a time, the two sides settle in turn, triples pop `TRIPLE!` damage
  with a shake and glow, holds are longer, and the last spin gets a gold `FINAL
  SPIN` cue and slower roll. The winner banner, final score and fighter cards
  stay neutral (`Duel!`) while the replay runs, then reveal with a pop, a winning
  pet hop and a slumped boss. Skip to result still jumps to the final frame.
- The docs sample duel is now a close six-spin champion fight instead of a
  one-spin one-shot: Mochi (power 53) and Biscuit (power 54) both face The Bone
  King at 544 HP, both triple on the last spin, and Mochi wins 689–540 while
  Biscuit leaves the boss at 4 HP.
- Second Desktop GUI polish pass: the equipped charm is a compact collapsible
  row (title, ability names; open it for rules, drop chance and average spin),
  the Evolve line stays hidden until Lv.13 or after an Evolve, a boss kill turns
  the stage HP bar gold, and the win chance is color-graded (green, gold, coral)
  for a quick read. The demo media and docs match.
- Quiet Desktop GUI pass: the fight stage shows spin pips, keeps one result
  banner (the stage no longer repeats `BOSS DOWN` / `BOSS ESCAPED`), shows one
  `JACKPOT!` badge without a second `TRIPLE!`, and only shows rule chips that
  changed the spin (`WILD locked` and `SNACK +2 XP` stay in text histories). The
  boss card puts its intro line on hover; the drop choice drops the repeated
  full charm card and long helper lines in favor of the charm name, stat moves,
  changed rules, the compact `Avg spin` and `Win chance` lines, and hover tips
  on the action keys.
  Share previews drop "vs this boss" and the repeated `dmg`, the work helper
  footer appears only before the first fight, and the header band's drop row
  keeps just the charm name, verdict and win-chance preview. The demo clip,
  poster and docs are re-rendered to match.
- Equipping a new charm now also fuses your old charm for its fuse value, so
  changing charms never wastes the one it replaces. The average-spin and
  win-chance "if equipped" previews include that fused power.
- Mechanics and feel polish: a rematch now gives +2 spins and the escape
  banner shows the boss's HP left; charm compares judge stats only
  (`BETTER STATS` / `MIXED STATS` / `WEAKER STATS` / `SAME STATS`) with rule
  changes listed beside them and highlighted; work done while a charm waits is
  held one turn at a time (up to 8, oldest first, marked `(full)` at the cap,
  pausing when a new charm drops) instead of merging into one turn; and later
  cycles repeat a five-cycle theme (`Frosted`, `Moonlit`, `Ember`, `Emerald`)
  with themed boss titles and a second intro per boss.
- Plain-language pass on terms and rules: Fuse turns a charm into **fused
  power** (no separate keepsake stat), charms from later cycles show `cycle N`
  instead of `tier N`, charm rules and docs say `power` for hit multipliers
  (4x power, 3x power), waiting-charm and Evolve prompts spell out the next
  step and the Lv.1 Baby reset, a fresh pet no longer earns nap XP before its
  first work turn, and the duel page labels the duel boss HP and counts spins.
- Result banners are now just the fight outcome: boss/elite/champion down or
  escape. Level-up, new-form, triple and big-turn feedback lives on the fight
  line instead of replacing the banner.
- The early XP curve now starts at 4 and rises by 1 each level, and boss HP
  scales by 16 per depth, so the first Young form and first Evolve arrive in a
  few sessions while fights stay tense.
- Player-facing words are now `spin` for one three-reel spin and `reel` for one
  reel. The tagline is "One pet. One charm. One boss. Three reels." Abilities,
  fight lines, docs and tests follow the same words.
- Snack gives +2 XP for every missed spin in a fight. Guard misses and Lucky
  triples do not advance the escape count, so both can extend a fight within
  the same work turn. A rematch adds two spins.
- The Desktop composer pill is a compact pet name, level and charm/Evolve cue
  instead of a second band, and its popover now offers quick Equip, Fuse,
  Redraw, Evolve, species and Open panel actions. `/pets` has a default
  `mod+alt+p` keybind in OpenCode.
- The Desktop GUI boss card shows a boss sprite, intro and trait line; the card
  and duel pages show boss sprites and the card shows record stats.
- Pane and TUI keep the Equip, Fuse and Redraw keys (or `Redraw used`) above
  the compact charm card and hide the long help copy while a drop is waiting.
- Drop lines stop repeating the boss-down word already shown in the moment
  banner; labels use `NEW <RARITY> CHARM` and `LEVEL UP · Lv.N`.
- Evolve-ready cues appear in the bands and pill, and panes show the next
  champion goal.

### Fixed

- Hardened share and duel codes against malformed UTF-8 and oversized input, so
  bad links show the empty state instead of crashing the page or command. The
  card page also validates charm rarity, and the landing page escapes commit
  subjects before showing them.
- Made OpenCode save actions run in order, sync newer storage before changing
  it, keep each session's work separate, and reject changes while a newer save
  version is open. Card and duel commands now include offline nap progress.
- Fixed queued turns dropping XP-bearing actions after many Bash commands,
  starter pet choices being lost after a temporary storage read failure,
  unsanitized charm names from saves, the GUI name-cancel and Evolve messages,
  missing Evolve stars in the TUI ASCII pet mark, and the champion label in
  duel result text. Docs checks now include the OpenCode adapter.
- Opening `card.html` or `duel.html` without a `?d=` code now shows the sample
  card or sample duel, so plain links like the README's sample links work; a
  broken code still shows the empty state.
- The Desktop GUI replay button now restarts the slot stage, and the stage,
  cycle ladder and streak cues update live after a battle.
- Merging two saves now keeps a pending charm and its held work turns
  together: held turns are only carried from the save whose pending charm
  survives, so a newer charm with queued work is never paired with an empty
  queue or with another save's held turns. Rule-changing drops now also use the
  highlighted rule tone in the Claude band, matching the pane and TUI.
- The three reels now roll independently: reel seeds got a fixed suffix so
  their hashes no longer move together. Before, an all-miss or all-hit roll
  was far too common, which secretly boosted Jingle, Giant and Fetch, weakened
  Mark and Fury, and made the average-spin and win-chance previews drift from
  real rolls. Charm stat picks use the same fix, so power, XP and hit chance
  appear evenly. Duel and docs sample results were refreshed.
- Passing and failing test commands now pay XP when runner options come
  before `test`, such as `npm --prefix opencode test`, `npm -w pkg test`,
  `yarn --cwd dir test`, `pnpm -C dir test` and `pnpm --filter app test`.
  `python -m unittest` counts too.
- Merging saves on equal progress now prefers the newer save, and records keep
  the best wins, escapes, best streak, champions and mythics from both saves.
- The champion splash and fight banners no longer repeat on every state
  refresh, and the GUI panel no longer repeats the old raw charm notes under
  the spin trigger chips.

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

[Unreleased]: https://github.com/tolgasumer/side-quest/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/tolgasumer/side-quest/releases/tag/v0.1.0
