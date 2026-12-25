# Vibe Pets

A tiny work-fed pet game for Claude Code.

Your edits, tests, commits and big deletes earn XP and play one whole boss
fight per work turn. The fight spins three reels at a time until the boss drops
or escapes. Defeated bosses drop random charms. You have one charm slot: equip
the drop, fuse it into permanent power, or redraw it once for a new charm of
the same rarity. Bosses run in endless 20-boss cycles with a champion every
twentieth boss. At Elder Lv.15 you can Evolve for +10% damage forever, as many
times as you like.

One pet, one charm, one boss, three reels. No classes, no pet collection, no
retiring pets, no second currency.

## Install

```text
/plugin marketplace add tolgasumer/vibe-pets
/plugin install vibe-pets@vibe-pets-market
```

Restart the session and type `/pets` to open the pet pane. The band above the
prompt shows your pet, the current boss and the last fight. A new pet gets a
welcome card for picking Cat, Fox or Owl, and its first work turn is a warm-up
win with a rare charm.

## Commands

```text
/pets                         open the pet pane
/pets equip                   equip the waiting charm
/pets fuse                    fuse the waiting charm into permanent power
/pets redraw                  swap the waiting charm for a new one (once)
/pets evolve                  evolve at Elder Lv.15
/pets pet cat|fox|owl         choose the look before the first turn
/pets name Mochi              name the pet
/pets duel                    print a duel code to share
/pets duel <code>             duel a friend's pet
/card                         print the pet card
/card --footer                one line for a pull request
/card --link                  print a static share link
```

## What it reads and writes

Vibe Pets runs only inside Claude Code and only when you work.

- It listens to Claude Code session start, tool call, turn complete and session
  end events to count real work turns. It does not change your files or tool
  results.
- It reads the tool name and tool input that Claude Code already sends to hooks,
  plus the result of the turn. For `Write` and `NotebookEdit`, it reads the file
  before the change so it can spot a 100+ line delete. It does not read other
  files or scan your project.
- It stores one versioned save in Claude Code plugin storage under the
  `save-v2` key. It does not write anywhere else and leaves older save keys
  untouched.
- It registers the `/pets` and `/card` commands and opens the pet pane when you
  ask.

## Privacy and cost

Vibe Pets makes no model calls and no network requests, and spends no tokens on
play. It runs no external commands, no installers and no background servers.

`/card --link` and `/pets duel` only print static links to the public Vibe Pets
docs pages. Nothing is sent when they are printed. Opening a card or duel link
in your browser is your choice, and saving a PNG happens locally in the browser.

## Links

- Source, docs and full rules: https://github.com/tolgasumer/vibe-pets
- Living docs and samples: https://tolgasumer.github.io/vibe-pets/

## License

MIT.
