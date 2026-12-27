# Side Quest for OpenCode

The OpenCode V2 adapter. It shares the same pet, boss, charm and save engine as
the Claude Code plugin.

## What it does

- Watches OpenCode `bash`, `edit`, `write`, `patch` and `multiedit` calls.
- Turns meaningful work into XP and one full boss fight per turn.
- Awards XP by work kind: edits 1, failed tests 1, passing tests 2, commits and
  big deletes 3. Each distinct kind counts once; the turn caps at 6.
- Levels the pet automatically at +2 power per level, with +1 extra power and a
  new form at levels 5, 10 and 15. Early levels are quick, so the first Evolve
  arrives in a few sessions.
- Plays each fight as a series of three-reel spins until the boss drops or
  escapes. Each hit deals full power; a miss deals nothing and three hits deal
  3x power. A new pet wins its first fight as a warm-up with a rare or better
  charm.
- Keeps one visible boss with an HP bar, hits-left counter, short intro (and a
  second intro for later cycles) and a visible trait. Slippery escapes at 4
  counted spins, Steady at 5, Stubborn at 6; a rematch adds +2 spins. Defeat it
  to drop a charm and move on. The first boss always drops rare or better. Every
  turn ends with a win or an escape, never a half-damaged boss.
- If the boss survives its counted spins it escapes. No charm, same full-health
  boss retried; the escape banner shows the HP it had left and `rematch +2
  spins`. Guard misses and Lucky triples do not advance the count, and a hard cap
  keeps every fight finite. The pet never dies.
- Makes every fifth boss an elite with a guaranteed rare or better drop. Every 20th boss is a cycle champion with extra HP and a special drop; cycles never end and repeat a five-cycle theme (Frosted, Moonlit, Ember, Emerald) with a themed boss title.
- Tracks a record of wins, escapes, win streak, best streak, champions and
  mythics. Fight medals such as CLUTCH, FLAWLESS, ONE-SPIN KO, TRIPLE THREAT and
  OVERKILL appear on the fight line and the card carries the record.
- Drops one random charm from 16 charm names: one to three stats, one or two abilities, and a mythic boon at the top rarity. Charms found in later cycles are stronger.
- Keeps one charm slot. Equip, fuse or redraw the waiting charm. Equipping
  also fuses the old charm for its fuse value, so changing charms never wastes
  it. Redraw swaps the drop for a fresh charm of the same rarity and cycle,
  once per drop. Fusing gives permanent fused power: common +1, rare +1, epic
  +2, mythic +3, plus +1 every two cycles. Work done while a charm waits is
  saved one turn at a time (up to 8 held turns, shown as `N work turns
  waiting`) and played oldest first when you equip or fuse the charm; a redraw
  leaves the new charm waiting, and a new drop pauses the rest for your next
  choice.
- Lets you Evolve at Elder Lv.15 once no charm is waiting. It goes back to Lv.1
  Baby, resets XP, saves the current level power for good, adds a star for +10%
  damage forever, and keeps boss progress, fused power, charm, name and species.
  Evolve can repeat with no cap.
- Gives a nap reward of 1 XP per full hour away, capped at 8 XP, with no boss
  progress.
- Shows one result banner per fight: boss/elite/champion down or escape. The
  fight line beside it carries `N spins · X dmg`, the final spin's reels, medals,
  a win streak at 2+, XP, `LEVEL UP · Lv.N`, a `NEW FORM` cue, a `TRIPLE!` cue
  and deduped charm notes.
- Shows a boss win-chance forecast on the boss card and in the drop compare:
  `Win chance 46% → 61% if equipped · 54% if fused`. The number
  is exact for the current boss's HP, trait spin limit, rematch bonus and
  every charm rule, so Guard, Lucky, Fetch, Tease, Wild, Jingle, Giant, Mark
  and Fury all count. Equipping includes the old charm's fuse value.
- Compares a drop with the equipped charm on stats alone: BETTER STATS, MIXED
  STATS, WEAKER STATS, SAME STATS or FIRST CHARM, with NEW ABILITY when the
  ability pair differs, or BOON when the mythic boon differs. Labels judge stats
  only; shows only the stat moves and keeps the Equip, Fuse and Redraw keys easy
  to reach. The compare also shows the average spin damage:
  `Avg spin 7 → 9 dmg if equipped · 8 if fused`, and the win chance:
  `Win chance 72% → 81% if equipped · 78% if fused`. Redraw swaps the charm for
  a new one of the same rarity and cycle, once per drop, and the charm then
  shows `Redraw used`.
- Calls out `★ Evolve ready` in the band and pill, and shows a line when the
  next boss is the cycle champion.
- Greets a returning owner with the nap reward after a long break.
- Shows a short pet mood line in the panel after turns, with a little species
  flavor: a cat stays dry, a fox is eager and an owl is calm.
- Lets you duel a friend's pet with `/pets duel` and `/pets duel <code or card link>`. The duel page has replay, rematch and PNG saving.
- Gives a new save a welcome card in the panel: pick Cat, Fox or Owl with
  buttons and name the pet with a prompt. The look locks after the first work
  turn.
- Lets you name the pet with `/pets name Mochi`; the name is shown in the band,
  pane, pill and card.
- Shows a one-line band and a pet panel in the TUI, with welcome hints for a new
  pet and boss intro/trait lines.
- Ships the Desktop GUI as a Psychoscript plugin: a compact header band with
  the pet, boss, last fight and result banner, a compact composer pill (pet
  name, level and any charm or Evolve cue) whose popover has quick Equip, Fuse,
  Redraw, Evolve and species actions, the pet panel, `/pets` and `/card`.
  `/pets` has a default `mod+alt+p` keybind. The GUI draws the same 16×16 pixel
  pet and boss sprites as the static card and duel pages (from the CC0 Tiny
  Creatures pack and the adapted HDST fox), with an emoji fallback, or plain
  letters in `ascii` mode; terminal surfaces keep their emoji glyphs.
- Gives the GUI lively but calm feedback: live HP and XP meters in the header
  band and panel, and a slot stage in the panel that plays the last fight one
  spin at a time. A short `FIGHT!` intro opens the stage when the panel is
  open. Rolling reels cycle through slot symbols and settle one at a time with a
  pop; when the first two reels hit, the last reel waits for a near-miss beat
  (both missing releases it faster). On a hit the pet hops, the boss flinches
  and its HP bar pulses; on a miss the pet droops and the boss settles. Each
  settled spin is added to a live history list, with the current row
  highlighted. The stage shows the hit or damage, a short chip only when a
  charm rule changed the spin (such as `JINGLE ×4` or `GUARD didn't count`),
  trigger chips popping in one at a time, a blue `FREE SPIN` cue, spin pips with
  a pulsing current pip, `FINISH IT` when the boss has one hit left, and the
  boss HP bar. A counted spin that uses the last allowed spin gets a gold
  **FINAL SPIN** light, rolls slower and holds longer before its last reel.
  Every triple or jackpot gets a gold stage frame. A jackpot flashes the frame,
  shakes, and pops `JACKPOT! 4x POWER` or `JACKPOT! 5x POWER` with a larger pop
  and burst for 5x; a boss kill flashes the stage before the banner. One result
  banner announces a win or escape; the stage does not repeat it. The boss-down
  banner lands for a beat before the charm choice slides in, with a brief gold
  shimmer for mythic drops. `LEVEL UP`, streak milestones and a new Evolve star
  bounce or rise into view. The header band pulses at the result. The composer
  pill shows `FIGHT!` during playback and pulses when a charm or Evolve is
  ready, and opens quick Equip, Fuse, Redraw and Evolve actions. Win chance is
  color-graded (green, gold, coral) for a quick read. A **Skip** button shows the
  final result during playback, and **Replay** plays the stage again. Drops show
  a compact choice: charm name, verdict, stat moves, changed rules, the
  shortened average-spin and win-chance lines, and the action keys, with the
  Equip, Fuse, Redraw and Evolve help on hover. The helper footer appears only
  before the first fight. The boss card carries a 20-boss cycle ladder with
  elite marks and a champion spot. A close escape gets a `SO CLOSE` badge and
  the next boss card shows `REMATCH +2`. The equipped charm is a compact row you
  can open for rules, drop chance and average spin; the Evolve line stays
  hidden until Lv.13 or after an Evolve. Reduced-motion shows the settled final
  spin and loot without rolling. The TUI pane lists the same spin history as
  text rows with trigger labels, `JACKPOT` and a `FINAL SPIN` cue.
- Keeps one versioned save in OpenCode's plugin storage under the `side-quest`
  plugin ID and the `save-v2` key.
- Stores held work in `queuedTurns` (oldest first, capped at 8).
- Works out the boss win chance exactly from the real rules: each spin's
  outcome table feeds a small dynamic program over boss HP, counted spins and
  the 40-spin safety cap. It matches the seeded fights in tests.
- Uses no model calls and no tokens. The plugin itself makes no network request;
  the optional share card is a static file.
- Dev playtest mode: `playtest: true` plugin option switches to the separate
  `save-v2-playtest` key and adds a Playtest card inside the pet panel with real
  turn presets, deterministic scenarios, profile presets and reset. Normal
  mode shows no playtest controls and registers no playtest RPC.

## Install

From GitHub (until the npm package is published):

```sh
opencode plugin add github:tolgasumer/side-quest
```

Once the npm package is published, `opencode plugin add side-quest` is the shorter
form. The repo root is the publishable npm package for OpenCode. It exports the
server, TUI, GUI and RPC parts and includes the shared engine.

From a checkout of this project, add the local package to the project's
`opencode.json(c)`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["./opencode"]
}
```

The package exports the server at `.`, the TUI at `./tui`, the Psychoscript
Desktop GUI at `./gui-experimental` (pointing at `gui/plugin.toml`) and the RPC
contract at `./rpc`. OpenCode V2 2.6.7 or later is the tested target. The GUI
plugin API is experimental. For the Desktop GUI, add the package to the
**global** `opencode.json(c)`; the project config loads only the server and TUI.
After changing the GUI files, reload plugins in Settings > Extensions > Plugins
or restart OpenCode Desktop.

Then use:

```text
/pets
/pets equip
/pets fuse
/pets redraw
/pets evolve
/pets pet cat|fox|owl
/pets name Mochi
/pets duel
/pets duel <code>
/card
/card --footer
/card --link
```

`/pets` opens the pane. `/pets equip`, `/pets fuse` and `/pets redraw` handle
the waiting charm; redraw works once per drop. `/pets evolve` works at Elder
Lv.15 once no charm is waiting.
`/pets pet` changes the pet's look (only for show). `/pets duel` copies your duel
code in the Desktop GUI (or shows it in a TUI toast). `/pets duel <code or card
link>` runs the duel and copies the result link. `/card --footer` copies the one-line footer
in the Desktop GUI and shows it in a TUI toast. `/card --link` copies the static
share card URL when the Pages site is public.

## Duel

Both pets fight the same middle boss with the same eight spins. First to beat
the boss wins. If both beat it on the same spin, or neither does, more total
damage wins. Equal totals are a draw. Both pets use the boss at the middle of
their two boss numbers. A shared card link works as a duel opponent too.

Duel is friendly and unranked. Duel codes carry a self-reported pet snapshot and
are easy to edit. No accounts, no network call and no rewards. The static duel
page replays the same fight from the result link: scrolling reels stop one at a
time, triples pop `TRIPLE!` with a shake and glow, and the two pets settle in
turn. When both pets triple on the same spin, a gold `CLASH!` beats across the
arena. The winner banner and final score stay hidden until the last spin, which
gets a gold `FINAL SPIN` cue and a slower roll, then reveal with a pop, a
winning pet hop and a slumped boss (with Skip to result still available). A
damage tiebreak adds a short `PHOTO FINISH` cue with the reveal. The card page
rises in on load, staggers its record chips and shimmers once for a mythic card;
saving a PNG waits for those animations to settle first. The card and duel pages
can save a PNG in the browser.

Duel rules come from the shared engine. `tools/build_docs.mjs` bundles it into
`docs/duel-engine.js`, so the plugin and the web page use one simulation.

## Charms

One charm slot. There are 16 charms across 8 abilities:

| Charm | Ability |
|---|---|
| Collar / Harness | Guard: a missed spin doesn't count toward escape |
| Bell / Rattle | Jingle: a triple deals 4x power |
| Toy / Ball | Fetch: after a miss, spin all three reels again once |
| Treat / Biscuit | Snack: every missed spin gives +2 XP |
| Feather / Ribbon | Tease: one missed reel gets a second chance every spin |
| Tag / Badge | Mark: a single hit deals 2x power |
| Medallion / Clover | Lucky: a triple gives one extra spin before escape |
| Bandana / Sock | Wild: the first reel is always a hit |

Rarity adds more than stats:

| Rarity | Abilities | Extra stats | Extra |
|---|---|---|---|
| Common | 1 | 1 | - |
| Rare | 1 | 2 | - |
| Epic | 2 | 2 | - |
| Mythic | 2 | 3 | 1 boon |

Mythic boons:

| Boon | Rule |
|---|---|
| Fury | two hits deal 3x power instead of 2x |
| Giant | a triple deals +1x power |
| Bounty | fuses for +2 extra power |

Names match the stats. Strong is +power, Keen is +hit chance, Wise is +work XP,
and suffixes like of the Fox or of Learning match the same stats. Each stat
appears at most once per charm.

Sword, Dagger and Spark are only hit icons. Each reel has a 50% base hit chance,
and the charm's hit chance adds to that roll (up to 75% per reel). Every hit
deals your full power; a miss deals nothing and three hits deal 3x power.
Jingle and Giant add +1x power each.

Charms found in later cycles are stronger: each cycle adds +1 power per power
stat and +1% hit chance (hit chance caps at +25%), plus +1 fuse power every two
cycles. A normal drop has a **0.1%** chance to be mythic; an elite drop has
**0.2%**; a cycle champion has **10%**. The card shows the drop chance, like 1
in 1,000.

## Fuse, Evolve and naps

| Rarity | Fuse power |
|---|---:|
| Common | +1 |
| Rare | +1 |
| Epic | +2 |
| Mythic | +3 |

Fusing turns the waiting charm into permanent pet power. The equipped charm
stays in place, and **fused power** (shown as `Fused` on the card and panel)
adds to every hit and survives Evolve.

At **Elder Lv.15**, once no charm is waiting, the pane shows an Evolve button (or
use `/pets evolve`):

- Goes back to Lv.1 Baby, with XP reset to 0.
- Saves the current level power for good: `Evolved Power += pet power`.
- Keeps boss progress, fused power, equipped charm, name and species.
- Adds one permanent star to the glyph and card, for +10% damage forever.

Away from the game, the pet naps for **1 XP per full hour**, capped at **8 XP**.
The return greeting shows the reward. Naps never advance or damage the boss, and
start after the first work turn so a new pet keeps its welcome card and warm-up.

## Playtest Lab

For local tuning, turn on the Desktop GUI playtest mode with plugin options:

```jsonc
{
  "plugins": [
    {
      "package": "./path/to/side-quest/opencode",
      "options": { "playtest": true },
    },
  ],
}
```

When `playtest` is true:

- The server uses the separate `save-v2-playtest` key. Your real `save-v2` pet
  is never read or changed.
- `side-quest-playtest` RPC is registered next to the normal `side-quest` RPC.
- The pet panel shows a `PLAYTEST` badge and a **Playtest** card.
- **Turn presets** (`Small turn`, `Test turn`, `Commit turn`, `Mixed turn`) use
  the real work-turn path. If a charm is waiting, the turn goes into the queue
  just like real work.
- **Scenarios** reset the playtest save and play a fixed, repeatable engine
  turn for moments like the 4x and 5x jackpots, a close escape, free spin, level
  up, new form, Evolve star, streaks, mythic drop, champion down, waiting charm
  and queued turns.
- **Profiles** and **Reset** start from a fresh pet, mid game, Evolve-ready
  elder, champion boss or Cycle 2 boss.

Turn it off by removing the option (or setting `"playtest": false`) and
reloading the plugin. Normal mode exposes no playtest RPC and no extra panel
controls.

## Scope

This is the server, TUI and Desktop GUI adapter. The Desktop GUI is a
Psychoscript plugin: `gui/plugin.toml` holds the manifest (contract 1.22,
`server-rpc` capability) and `gui/init.js` holds the CommonJS window code. There
is no build step; the host loads `@opencode/plugin` and `@opencode/ui` itself.
`gui/sprites/*.svg` holds the pixel pet and boss art, generated by
`tools/make_pets.py` with the docs PNGs.
The plugin asks for the `server-rpc` capability so it can call the server RPC
contract `side-quest`. `patch` is counted as an edit for deletion credit (the
prior files are not read for a multi-file patch).

For the Desktop GUI, add the package to the **global** `opencode.json(c)`; the
project config is not read for GUI parts. A project config still loads the
server and TUI. OpenCode 2.6.7 reads the package's `./gui-experimental` export
and loads `gui/plugin.toml`. Reload the plugin in Settings > Extensions > Plugins
or restart OpenCode Desktop after the manifest or script changes.

## Develop

```sh
cd opencode
npm install
npm run typecheck
npm test
```

`npm run typecheck` checks the TypeScript server/TUI/RPC code and the GUI script
against the host's Psychoscript contract types. `npm test` bundles the server
with small `@opencode/plugin` test stubs and checks edits, idle XP, boss damage,
charm equip/fuse, Evolve, naps, duels and the card. It runs property tests with
`fast-check`, syntax-checks the GUI script, exercises the GUI setup, commands,
panel, slot-stage playback and the Playtest Lab controls with stubbed host
APIs; server tests cover the isolated playtest save, turn presets and every
fixed scenario. It also runs page smoke tests with `happy-dom` for the card and
duel pages. Static pages are bundled against the same duel engine with `esbuild`
when docs are built (`node tools/build_docs.mjs`).
