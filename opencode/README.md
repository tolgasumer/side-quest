# Vibe Pets for OpenCode

The OpenCode V2 adapter. It shares the same engine, save shape, catalog and
card renderer as the Claude Code plugin.

## What it does

- Tracks OpenCode `bash`, `edit`, `write`, `patch` and `multiedit` calls.
- Fills the same egg: edit 1, delete 100+ lines 4, passing test 3, commit 5.
- Persists one save in OpenCode's plugin storage, in the same `{ revision, save }`
  envelope the Claude adapter uses for versioned writes.
- Shows a one-line band above the composer with the pet's glyph, element color
  and egg bar.
- Adds a session panel with Pet, Field guide, Log and Card tabs.
- Shows a toast when a pet hatches.
- Serves `/pets [pet|guide|log|card]` and `/card [--footer]`.
- Ships the Desktop GUI: a composer pill, the same side panel, `/pets`,
  `/card` and hatch toasts.
- Names the open session's project on the card and redraws a shown card when the
  save changes; **Copy card** copies the current card text.
- Folds each action into the stored save, so two live sessions add to the same
  egg instead of overwriting each other's progress.
- Reveals each hatch in the panel, colors the guide by rarity and names the
  closest next goal.
- Grows a duplicate into a new stage at two stars, then a radiant form at
  three stars, with a new palette and flavor line.
- Holds eighteen pets across four types, each with its own stages and flavor.
- Shows the four types in the guide, marks a type complete when every pet of it
  is found, and points the Next line at a type that is one pet away.
- Cracks the egg bar as the last points land.
- Lets `/pets name Mochi` name the active pet; its element title stays earned.
- Flashes the earned points in the composer pill and shows the pet glyph, stars
  and a mini egg bar there.
- Shows the keeper's rank and level in the panel, card and footer, with a
  promotion toast at each milestone.
- Offers three keepsake eggs at each rank-up; the chosen one guides the next
  hatch.
- Prints a static share link with `/card --link`; a friend can paste its visit
  code with `/pets visit <code>` to see the pet as a session visitor.
- Uses no model calls and no tokens. The plugin itself makes no network request;
  the optional share page is a static file.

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
/pets guide
/pets focus
/pets name Mochi
/pets keep
/pets visit <code>
/card
/card --link
/card --footer
```

`/pets focus` is the terminal way to pick the active pet. `/pets name Mochi`
names the active pet; `/pets name` clears the nickname. `/pets keep` picks one
of the keepsake eggs after a rank-up. `/pets visit <code>` shows a friend's pet
as a session visitor; no code clears it. `/card --link` prints the static share
link, and `/card --footer` prints the one-line footer in Claude Code, copies it
in the Desktop GUI and shows it in a TUI toast.

## Scope

This is the server, TUI and Desktop GUI adapter. The GUI bundle is one
prebuilt CommonJS file at `dist/gui-experimental.cjs`; rebuild it after GUI
changes. `patch` is currently counted as an edit for deletion credit (the
prior files are not read for a multi-file patch).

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
fake-context test for writes, commits, hatches, cards, focus, failing tests and a
store shared by two live sessions. It then builds the GUI bundle and smoke-tests
its registrations against stub host APIs.
