# Vibe Pets for OpenCode

The OpenCode V2 adapter. It shares the same engine, save shape, catalog and
card renderer as the Claude Code plugin.

## What it does

- Tracks OpenCode `bash`, `edit`, `write`, `patch` and `multiedit` calls.
- Fills the same egg: edit 1, delete 100+ lines 4, green test 3, commit 5.
- Persists one save in OpenCode's plugin storage, in the same `{ revision, save }`
  envelope the Claude adapter uses for versioned writes.
- Shows a one-line band above the composer.
- Adds a session panel with Familiar, Field guide, Log and Card tabs.
- Shows a toast when a pet hatches.
- Serves `/pets [familiar|guide|log|card]` and `/card [--footer]`.
- Uses no model calls, no network and no tokens.

## Install

From a checkout of this repository, add the local package to the project's
`opencode.json(c)`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["./opencode"]
}
```

The package exports the server at `.` and the TUI at `./tui`. OpenCode V2
2.5.1 or later is the tested target.

Then use:

```text
/pets
/pets guide
/card
/card --footer
```

## Scope

This is the server + TUI adapter. The OpenCode Desktop GUI part is the next
step. `patch` is currently counted as an edit for deletion credit (the prior
files are not read for a multi-file patch).

## Develop

```sh
cd opencode
npm install
npm run typecheck
npm test
```

`npm test` bundles the server against small `@opencode/plugin` stubs and runs a
fake-context test for writes, commits, hatches, cards, focus and red tests.
