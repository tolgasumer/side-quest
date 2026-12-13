# Vibe Pets

Hatch original little pets from the work you already do in Claude Code.

Vibe Pets was formerly Claude Quest. This is a breaking rename: the plugin id, marketplace, install command and field-guide command are new. The save key, schema and pet IDs are unchanged, so an existing save still loads after you install Vibe Pets.

Every edit, passing test and commit fills one egg. Every ten points hatches a pet: a small creature that joins your field guide, drawn in the pane as colored block sprites converted from CC0 pixel-art tiles. There is no combat, no inventory and no second currency. One bar, one egg.

No model calls, no network, no tokens spent on play. The game runs inside Claude Code's plugin API and keeps one save in Claude Code's plugin store.

## Requirements

- Claude Code 2.1.299 or later.
- A terminal wide enough to draw the band. The field guide opens on demand.

## Install

```text
/plugin marketplace add tolgasumer/vibe-pets
/plugin install vibe-pets@vibe-pets-market
```

Then restart the session.

## Try it from a checkout

```bash
claude --plugin-dir ./plugins/vibe-pets
```

A band appears above the prompt with your current pet. Type `/pets` for the field guide.

## OpenCode

The OpenCode V2 adapter lives in [`opencode/`](opencode/). It ships the server,
the terminal TUI and the Desktop GUI: a composer pill, a session panel,
`/pets`, `/card` and hatch toasts. Add the local package to
`opencode.json(c)`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["./opencode"]
}
```

The Desktop GUI part is experimental and loads from the prebuilt
`opencode/dist/gui-experimental.cjs`. See
[`opencode/README.md`](opencode/README.md) for the current scope and
development checks.

For a generated, interactive overview of the project — status, economy, the whole cast, a live card maker and the changelog — open [`docs/index.html`](docs/index.html). Rebuild it with `node tools/build_docs.mjs --check`.

## What fills the egg

| What you did | Points |
| --- | ---: |
| Edit, write or notebook edit | 1 |
| Edit or write that removes 100 lines or more | 4 |
| Test run that passes | 3 |
| `git commit` | 5 |
| Test run that fails | 0 |
| Reading, searching and other Bash | 0 |

Ten points hatch one pet. Progress carries over, so a busy commit can leave most of the next egg already full.

The band paints the active pet in its element color, with its own glyph and gold stars. It hints when the egg is close — `warm`, `wobbling`, `one to go` — cracks the egg bar as the last points land, keeps the leading edge gold, flashes the earned points (`+1`, `+3`, `+4`, `+5`) after each action, and holds a hatch on its own line with a short sparkle until your next move.

Reading files, searching and listing earn nothing, so the egg cannot be farmed by re-reading the same file. A failing test costs nothing and breaks no streak. There is no streak.

## Keeper rank

Your keeper has a level that starts at 1 and grows with your lifetime hatches, capped at 100, and a named rank at the milestones:

| Hatches | Rank |
| ---: | --- |
| 0 | New Keeper |
| 10 | Field Keeper |
| 25 | Collector |
| 50 | Zookeeper |
| 100 | Vibe Legend |

The panel shows the rank and a bar to the next one, the card has a `RANK` line, and the footer ends with the level. When a hatch crosses a threshold, the promotion gets its own toast rather than crowding the band. That rank-up also leaves a **keepsake egg**: three hinted eggs, each a different pet. Pick one in the Pet tab, and the next hatch is guaranteed to be that pet. The choice can be changed until the egg hatches.

## The hatch

Rarity is rolled when the egg hatches:

| Rarity | Chance |
| --- | ---: |
| Common | 70% |
| Uncommon | 22% |
| Rare | 7% |
| Mythic | 1% |

The guide holds eighteen pets across four types, each with a grown and radiant stage.

A duplicate pet adds a star, up to three. Two stars grows the pet up; three stars makes it radiant. Each stage has its own palette and flavor line, and the stage is part of the card title. This is cosmetic: no stat changes and no extra currency.

Each pet also has a type: Fire, Water, Earth or Air. Find every pet of a type to complete it. The guide names the type of a pet you have not met, puts a check beside a completed type, and the Next line points at a type that is one pet away. A completed type adds a one-time line to the log.

Your first pet is a common seeded from the project you first open, so a new guide starts with a pet that belongs to that project. Later projects join the same guide.

Every pet answers to its name. A duplicate at two stars earns an element title such as `Bloop the Tidal`, and three stars makes it radiant with `✦`. A pet already at three stars steps aside for an unseen one of the same rarity, so a finished favourite never blocks the guide.

## Commands

| Command | What it does |
| --- | --- |
| `/pets [pet\|guide\|log]` | Opens the field guide on that tab |
| `/pets name <name>` | Names the active pet; no name clears it |
| `/pets keep` | Picks one of the keepsake eggs after a rank-up |
| `/pets visit <code>` | Shows a friend's pet as a visitor; no code clears it |
| `/card` | Prints a shareable card |
| `/card --link` | Prints a link to a static card page |
| `/card --footer` | Prints one line to paste under a pull request |

In the OpenCode Desktop GUI, `/card` opens the panel's Card tab and **Copy card** copies it; `/card --footer` copies the footer. In the terminal TUI, `/card --footer` shows the footer in a toast, and `/pets focus` picks the active pet.

`/card` frames your pet's ASCII silhouette with your name, the project, stars and completion. A nickname replaces the species name, and a grown or radiant pet carries its element title, so `Mochi` becomes `Mochi the Deep` at three stars. The card is plain ASCII, so it survives a paste into any chat or PR. `/card --footer` is the one-line version; it follows your `glyphs` setting, so `ascii` makes it plain ASCII too.

## Share

`/card --link` prints a link to a static field card page. The link carries the pet, title, stars, rank and work stats in the URL, so there is no account and no database. The page unfurls with the Vibe Pets icon when pasted into a chat. The live page is [tolgasumer.github.io/vibe-pets/card.html](https://tolgasumer.github.io/vibe-pets/card.html).

The page has a **Copy visit code** button. A friend with the plugin pastes `/pets visit <code>` to see the pet as a visitor in their Pet tab. The visitor is cosmetic: it is not part of their guide, cannot be set active, and clears when the session ends or with `/pets visit`.

The plugin itself still makes no network request. The share page is a static file; the link only contains what you chose to share.

Only `/card` prints text. Every other command returns nothing to the model, so the loop stays token-free.

## Options

Set these in `/plugin configure vibe-pets` or in your settings.

| Option | Default | What it does |
| --- | --- | --- |
| `keeperName` | `You` | Your name on the field guide and the card |
| `panel` | `command` | `auto` opens the pane in a fullscreen terminal of 144 columns or more. `command` opens it only when you ask. `off` never opens it |
| `glyphs` | `emoji` | `ascii` draws letters and ASCII line sprites, for terminals where emoji or block colors misalign |
| `testPattern` | empty | A regular expression; a Bash command that matches counts as a test run |
| `bashSignals` | `true` | Turn off to earn from file edits alone |

## Where the save lives

One JSON value under the key `save` in Claude Code's plugin store, which sits under `~/.claude/plugins/store/`. Writes are versioned and happen when a turn ends and when a session ends. If another session wrote first, the two guides and their counters are merged, so two sessions cannot overwrite each other's work silently. A save written by a newer build is left untouched rather than downgraded.

The store is shared by every session on the machine, not by cloud sessions. A save from one machine does not follow you to another.

## What it never does

- No model call, no network request, no MCP tool.
- No text sent to the model from any hook.
- No file written outside Claude Code's plugin store.
- No edit to your project, your git history, or a pull request.

## Develop

```bash
cd plugins/vibe-pets
claude plugin validate .
npx tsc -p tsconfig.json
claude plugin test
```

`claude plugin validate` reads the hooks module the way the engine does. `claude plugin test` runs the unit and hook tests in `tests/` with no session and no network.

The docs page is generated from the catalog, sprite tiles, manifest, tests and git log. The same build writes the static share page and its icon:

```bash
node tools/build_docs.mjs --check
```

`--check` runs the typecheck, the tests and the validator first and records the result in `docs/checks.json`. Without it, the page reuses the last recorded checks. The outputs are `docs/index.html`, `docs/card.html` and `docs/icon.png`.

The share page is served from `docs/` by GitHub Pages. Set **Pages → Build and deployment → Source** to **GitHub Actions** once; `.github/workflows/pages.yml` deploys `docs/` on every push.

The engine writes `plugins/vibe-pets/.claude-plugin/types/claude-code/index.d.ts` when it loads the plugin. That file is ignored by git; without it, `tsc` cannot resolve `claude-code`.

## Credits

The pane sprites are converted from 16×16 tiles in [Tiny Creatures](https://opengameart.org/content/tiny-creatures) by Clint Bellanger, released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The original PNGs are not shipped; `hooks/pets/tile_sprites.ts` holds palette-index grids drawn as half-block text, and the plugin's `NOTICE` file lists the tiles used. `tools/gen_tile_data.py` regenerates that file from a local copy of the PNGs. In `ascii` mode the pane falls back to original procedural line art; the share card draws a solid ASCII silhouette of the same tile.

## Layout

```text
vibe-pets/
├── .claude-plugin/marketplace.json   the marketplace this plugin is installed from
├── plugins/vibe-pets/
│   ├── .claude-plugin/plugin.json    manifest and options
│   ├── .claude-plugin/icon.png       listing icon
│   ├── hooks/hooks.json              names the hooks module
│   ├── hooks/register.ts             hook wiring
│   ├── hooks/pets/                   save, egg engine, catalog, sprites, drawing, card
│   └── tests/                        unit and hook tests
├── tools/                            sprite and icon generators, docs builder
├── opencode/                         OpenCode V2 server, TUI and Desktop GUI adapter
├── docs/index.html                   generated living documentation
├── docs/card.html                    generated static share page
├── .github/workflows/pages.yml       deploys docs/ to GitHub Pages
├── LICENSE
└── README.md
```
