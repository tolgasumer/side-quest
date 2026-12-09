# Claude Quest

An idle RPG that runs on the work you already do in Claude Code. Clean edits, green test runs and commits raise XP, drop gear and clear encounters.

No model calls, no network, no tokens spent on play. The game runs inside Claude Code's plugin API and keeps one save in Claude Code's plugin store.

## Requirements

- Claude Code 2.1.299 or later.
- A terminal wide enough to draw the band. The character pane opens on demand.

## Install

```text
/plugin marketplace add tolgasumer/claude-quest
/plugin install quest@quest-market
```

Then restart the session.

## Try it from a checkout

```bash
claude --plugin-dir ./plugins/quest
```

A band appears above the prompt with your hero. Type `/quest` for the character sheet.

## What earns XP

| What you did | XP | Gold | Drop chance |
| --- | --- | --- | --- |
| Edit, write or notebook edit | 8 | 3 | 15% |
| Edit that removes 100 lines or more | 25 | 8 | 40% |
| Test run that passes | 45 | 10 | 45% |
| Test run that fails | 0 | 0 | none, and the green streak ends |
| `git commit` | 20 | 6 | 15% |
| Any other Bash command | 1 | 0 | 5% |
| A turn where nothing else scored | 5 | 1 | none |

Reading files, searching and listing earn nothing, so XP cannot be farmed by re-reading the same file.

A green test streak adds 5% XP per run above two, up to 25%.

## Fights and loot

Each scoring action is one round of combat. You hit for `12 + 2 × level` plus your weapon. The foe hits back for `3 + level ÷ 3`.

- A defeated foe pays `5 + level` XP and `4 + level` gold.
- At zero health you **retreat**: half your health back, the streak lost, nothing lost from the bag.

Twenty items sit in four slots and four tiers.

| Slot | Common | Rare | Epic | Legendary |
| --- | --- | --- | --- | --- |
| Main hand | Rusty Wrench | Grep Blade | Refactor Hammer | Reaper's Scythe |
| Armor | Denim Apron | CI Cuirass | Aegis of Types | Cowl of the Night Owl |
| Trinket | Coffee Charm, Sticky Note Ward | Rubber Duck | Linter's Eye, Semicolon Talisman | Compiler Sigil |
| Companion | Desk Moth, Compile Cricket | Stack Trace Ferret, Cache Falcon | Merge Owl | Rubber Duck Prime |

Two drops are earned, not rolled at random:

- An edit that removes 100 lines or more draws from a heavier table, and always rolls the main hand, so the Reaper's Scythe is in reach.
- A commit between 22:00 and 05:00 rolls the armor, so the Cowl of the Night Owl is in reach.

A duplicate item turns into gold: 10, 40, 150 or 600 by tier.

Your class follows what you do most: Type-Paladin for tests, Reaper for deletions, Night Owl for late commits, Tinker for balanced work.

## Commands

| Command | What it does |
| --- | --- |
| `/quest [hero\|inv\|log]` | Opens the character pane on that tab |
| `/inv` | Opens the pane on the inventory |
| `/equip <slot> <item>` | Equips by name, by `#n` or `none` to take it off |
| `/card` | Prints a shareable card |
| `/card --footer` | Prints one line to paste under a pull request |

Slot words: `hand`, `armor` (or `shield`), `trinket`, `pet`.

Only `/card` prints text. Every other command returns nothing to the model, so the loop stays token-free.

## Options

Set these in `/plugin configure quest` or in your settings.

| Option | Default | What it does |
| --- | --- | --- |
| `heroName` | `Wanderer` | The name on the sheet and the card |
| `panel` | `command` | `auto` opens the pane in a fullscreen terminal of 144 columns or more. `command` opens it only when you ask. `off` never opens it |
| `glyphs` | `emoji` | `ascii` draws letters, for terminals where emoji misalign |
| `testPattern` | empty | A regular expression; a Bash command that matches counts as a test run |
| `nightHours` | `22-5` | The local hours that count as late night |
| `bashSignals` | `true` | Turn off to earn XP from file edits alone |

## Where the save lives

One JSON value under the key `save` in Claude Code's plugin store, which sits under `~/.claude/plugins/store/`. Writes are versioned and happen when a turn ends and when a session ends, so two sessions cannot overwrite each other's work silently.

The store is shared by every session on the machine, not by cloud sessions. A save from one machine does not follow you to another.

## What it never does

- No model call, no network request, no MCP tool.
- No text sent to the model from any hook.
- No file written outside Claude Code's plugin store.
- No edit to your repository, your git history, or a pull request.

## Develop

```bash
cd plugins/quest
claude plugin validate .
npx tsc -p tsconfig.json
claude plugin test
```

`claude plugin validate` reads the hooks module the way the engine does. `claude plugin test` runs the unit and hook tests in `tests/` with no session and no network.

The engine writes `plugins/quest/.claude-plugin/types/claude-code/index.d.ts` when it loads the plugin. That file is ignored by git; without it, `tsc` cannot resolve `claude-code`.

## Layout

```text
claude-quest/
├── .claude-plugin/marketplace.json   the marketplace this plugin is installed from
├── plugins/quest/
│   ├── .claude-plugin/plugin.json    manifest and options
│   ├── hooks/hooks.json              names the hooks module
│   ├── hooks/register.ts             hook wiring
│   ├── hooks/quest/                  save, rules, catalog, drawing, card
│   └── tests/                        unit and hook tests
└── README.md
```
