# Vibe Pets for OpenCode

The OpenCode V2 adapter. It shares the same pet, boss, charm and save engine as
the Claude Code plugin.

## What it does

- Watches OpenCode `bash`, `edit`, `write`, `patch` and `multiedit` calls.
- Turns meaningful work into XP and one boss hit per turn.
- Awards XP by work kind: edits 1, failed tests 1, passing tests 2, commits and
  big deletes 3. Each distinct kind counts once; the turn caps at 6.
- Levels the pet automatically at +2 power per level, with +1 extra power and a
  new form at levels 5, 10 and 15.
- Rolls three times each work turn. Each hit deals full power; a miss deals
  nothing and a triple deals triple.
- Keeps one visible boss with an HP bar. Defeat it to drop a charm and advance.
- A boss escapes after 8 rolls. No charm, same boss retried; the pet never dies.
- Makes every fifth boss an elite with a guaranteed rare or better drop.
- Drops one procedural charm with an accessory ability, a cosmetic hit symbol, rarity, stats and stored chance.
- Keeps one charm slot. Equip, fuse or discard the waiting charm. Fusing gives
  permanent power: common +1, rare +2, epic +3, mythic +5.
- Unlocks manual Evolve at Elder Lv.15. It resets level, XP and form, banks the
  current level power permanently, adds a star, and keeps boss depth, keepsakes,
  charm, name and species.
- Gives a nap reward of 1 XP per full hour away, capped at 8 XP, with no boss
  progress.
- Shows one priority moment per turn: boss down, elite down, mythic, escape,
  new form, triple, finish it, rematch or big turn.
- Compares a drop to the equipped charm with an upgrade, sidegrade or downgrade
  verdict, and a new-ability verdict when the ability differs.
- Greets a returning owner with the nap reward after a long break.
- Lets you choose the pet look before the first work turn, then locks it.
- Lets you name the pet with `/pets name Mochi`; the name is shown in the band,
  pane, pill and card.
- Shows a one-line band and a pet panel in the TUI.
- Ships the Desktop GUI: a compact header band with the pet, boss, last hit and
  moment, a composer pill, the pet panel, `/pets` and `/card`.
- Keeps one versioned save in OpenCode's plugin storage under the `vibe-pets`
  plugin ID and the `save-v2` key. The old Vibe Pets collection save at the
  `save` key is untouched.
- Uses no model calls and no tokens. The plugin itself makes no network request;
  the optional share card is a static file.

## Install

From a checkout of this project, add the local package to the project's
`opencode.json(c)`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["./opencode"]
}
```

The package exports the server at `.`, the TUI at `./tui` and the prebuilt
Desktop GUI at `./gui-experimental`. OpenCode V2 2.5.1 or later is the tested
target. The GUI API is experimental.

Then use:

```text
/pets
/pets equip
/pets fuse
/pets discard
/pets evolve
/pets pet cat|fox|owl
/pets name Mochi
/card
/card --footer
/card --link
```

`/pets` opens the pane. `/pets equip`, `/pets fuse` and `/pets discard` resolve
the waiting charm. `/pets evolve` unlocks at Elder Lv.15. `/pets pet` changes
the cosmetic pet look. `/card --footer` copies the one-line footer in the
Desktop GUI and shows it in a TUI toast. `/card --link` copies the static share
card URL when the Pages site is public.

## Charm abilities

Each accessory carries one ability:

| Accessory | Ability |
|---|---|
| Collar | Guard: a miss doesn't advance the escape counter |
| Bell | Jingle: triples deal 4× |
| Toy | Fetch: a miss rerolls all three reels once |
| Treat | Snack: a miss gives +2 XP |
| Feather | Tease: reroll one blank on every roll |
| Tag | Mark: a single hit deals double |
| Medallion | Lucky: a triple buys one extra roll before escape |
| Bandana | Wild: the first reel is always a hit |

Sword, Dagger and Spark are cosmetic hit symbols. Every hit deals your full
power; a miss deals nothing and three hits deal triple. The ability headlines
the charm; power, work XP and hit chance are the supporting stats.

A mythic charm is a **0.007%** rarity chance from a normal boss and **0.05%** from
an elite. The card shows the rarity chance and a one-in-N drops line.

## Fuse, Evolve and naps

| Rarity | Fuse power |
|---|---:|
| Common | +1 |
| Rare | +2 |
| Epic | +3 |
| Mythic | +5 |

Fusing absorbs the waiting charm into permanent pet power. The equipped charm
stays put, and the keepsakes add to every hit and survive Evolve.

At **Elder Lv.15**, once no charm is waiting, the pane shows an Evolve button (or
use `/pets evolve`):

- Resets level to 1, XP to 0 and form to Baby.
- Banks the current level power: `Evolved Power += pet power`.
- Keeps boss depth, keepsakes, equipped charm, name and species.
- Adds one permanent star to the glyph and card.

Away from the game, the pet naps for **1 XP per full hour**, capped at **8 XP**.
The return greeting shows the reward. Naps never advance or damage the boss.

## Scope

This is the server, TUI and Desktop GUI adapter. The GUI bundle is one prebuilt
CommonJS file at `dist/gui-experimental.cjs`; rebuild it after GUI changes.
`patch` is counted as an edit for deletion credit (the prior files are not read
for a multi-file patch).

For the Desktop GUI, add the package to the **global** `opencode.json(c)`; the
project config is not read for GUI parts. A project config still loads the
server and TUI.

## Develop

```sh
cd opencode
npm install
npm run typecheck
npm test
npm run build:gui
```

`npm test` bundles the server against small `@opencode/plugin` stubs and runs a
fake-context test for edits, idle XP, boss damage, charm pending/equip and the
card. It then builds the GUI bundle and smoke-tests its registrations against stub
host APIs.
