# Contributing to Vibe Pets

Thanks for taking a look. Small, focused changes are best.

## Plain language

All player-facing copy follows [`AGENTS.md`](AGENTS.md): plain, friendly English
that a reader of any background can follow. When copy changes, update the tests,
templates and docs that mention it.

## Ground rules

- One pet, one charm slot, one boss, three rolls per work turn.
- No pet death, classes, collection, retirement, breeding or second currency.
- No model calls and no network requests during play.
- Keep old `save-v2` saves working. Leave the old `vibe-pets:save` key alone.
- Keep the game free and MIT.

## Development checks

### Claude Code plugin

```sh
cd plugins/vibe-pets
npx -y -p typescript@5.9.3 tsc -p tsconfig.json --noEmit
npx -y @anthropic-ai/claude-code@2.1.337 plugin test .
npx -y @anthropic-ai/claude-code@2.1.337 plugin validate .
```

### OpenCode adapter

```sh
cd opencode
npm ci
npx tsc -p tsconfig.json --noEmit
npm test
```

### Docs and static pages

```sh
node tools/build_docs.mjs
node tools/build_docs.mjs --check
```

Run `node tools/build_docs.mjs --check` before opening a pull request that
changes game rules, cards, duel pages or docs. The build bundles the browser
clients from `opencode/node_modules`, so run `npm ci` in `opencode` first.

### Balance check

```sh
./opencode/node_modules/.bin/esbuild tools/sim_slots.ts --bundle --platform=node --format=esm --outfile=tools/.sim_slots.mjs
node tools/.sim_slots.mjs 300 1000
```

A healthy run keeps one fight per work turn, wins around 60 to 70 percent at a
mixed work pace, escapes often enough that rematches matter, and a steady
Evolve pace (first Evolve in roughly 20 to 70 turns depending on work volume)
over thousands of turns. Remove the temporary bundle when you are done.

## Pull requests

- Keep each pull request to one topic.
- Say what changed for the player and how you checked it.
- Update tests when you change a rule, a number or a piece of copy.
- Screenshots or short clips help for UI changes.
