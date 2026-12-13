# Vibe Guild for OpenCode

The OpenCode V2 adapter. It shares the same class, loot, battle and save engine as
the Claude Code plugin.

## What it does

- Tracks OpenCode `bash`, `edit`, `write`, `patch` and `multiedit` calls.
- Fights one automatic battle per ready turn: edits train Mage, passing tests
  Rogue, commits and big deletions Warrior.
- Spins three omen reels per battle. Every sigil adds +1 power: Warrior doubles a
  triple, Rogue rerolls a blank, Mage starts with a wild first reel.
- Grants XP on the turn boundary (`session.idle`): win 2 plus charm bonus, loss 1.
- Pauses battles on a full bar or a waiting charm until you choose, equip or discard.
- Drops one procedurally named, class-specific charm; equip or discard it.
- Makes every fifth level an elite with a guaranteed rare or better drop.
- Gives charms a luck affix that raises reel odds, and shows each charm's drop
  chance and one-in-N line.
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
/guild choose Warrior
/guild choose Rogue
/guild choose Mage
/guild equip
/guild discard
/card
/card --footer
/card --link
```

`/guild` opens the pane. `/guild choose` spends a full XP bar; `/guild equip` and
`/guild discard` resolve the waiting charm. `/card --footer` copies the one-line
footer in the Desktop GUI and shows it in a TUI toast. `/card --link` copies the
static share card URL when the Pages site is public.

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
fake-context test for edits, the idle battle, XP, class choice and the card. It
then builds the GUI bundle and smoke-tests its registrations against stub host
APIs.
