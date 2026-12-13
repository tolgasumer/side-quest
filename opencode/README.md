# Vibe Guild for OpenCode

The OpenCode V2 adapter. It shares the same pet, boss, charm and save engine as
the Claude Code plugin.

## What it does

- Watches OpenCode `bash`, `edit`, `write`, `patch` and `multiedit` calls.
- Turns meaningful work into XP and one boss hit per turn.
- Awards XP by work kind: edits 1, failed tests 1, passing tests 2, commits and
  big deletes 3. Each distinct kind counts once; the turn caps at 6.
- Levels the pet automatically at +2 power per level, with evolutions at 5, 10
  and 15.
- Keeps one visible boss with an HP bar. Defeat it to drop a charm and advance.
- Makes every fifth boss an elite with a guaranteed rare or better drop.
- Drops one procedural charm with a style, rarity, stats and stored chance.
- Keeps one charm slot. Equip or discard the waiting charm.
- Shows a one-line band and a guild panel in the TUI.
- Ships the Desktop GUI: a composer pill, the guild panel, `/guild` and `/card`.
- Keeps one versioned save in OpenCode's plugin storage under the `vibe-guild`
  plugin ID. Earlier saves use a different plugin ID and stay untouched.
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
/guild
/guild equip
/guild discard
/guild pet cat|fox|owl
/card
/card --footer
/card --link
```

`/guild` opens the pane. `/guild equip` and `/guild discard` resolve the waiting
charm. `/guild pet` changes the cosmetic pet look. `/card --footer` copies the
one-line footer in the Desktop GUI and shows it in a TUI toast. `/card --link`
copies the static share card URL when the Pages site is public.

## Charm styles

| Style | Reel rule |
|---|---|
| Heavy | A triple pays double |
| Precise | Reroll one blank |
| Wild | The first reel is wild |

A mythic charm is a **0.007%** rarity chance from a normal boss and **0.05%** from
an elite. The card shows the rarity chance and a one-in-N drops line.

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
