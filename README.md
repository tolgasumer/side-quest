# Vibe Guild

A tiny work-driven slot adventure for Claude Code and OpenCode.

Your work earns XP. The XP grows one guild pet. The pet fights a boss with three
omen reels, and a defeated boss drops a procedural charm. One pet, one charm, one
boss, three reels. No classes, no pet collection, no retirement, no second
currency. No model calls and no network.

## Requirements

- Claude Code 2.1.299 or later.
- A terminal wide enough to draw the band. The guild pane opens on demand.

## Install

```text
/plugin marketplace add tolgasumer/vibe-guild
/plugin install vibe-guild@vibe-guild-market
```

Then restart the session.

## Try it from a checkout

```bash
claude --plugin-dir ./plugins/vibe-guild
```

A band appears above the prompt with your pet, the boss and the last hit. Type
`/guild` for the pane.

## Commands

```text
/guild                         open the guild pane
/guild equip                   equip the waiting charm
/guild discard                 discard the waiting charm
/guild pet cat|fox|owl         change the pet's look
/card                          print the guild card
/card --footer                 one line for a pull request
/card --link                   print a static share link (public Pages build)
```

## The loop

One meaningful work turn earns XP and attacks the current boss.

| Work in the turn | XP |
|---|---:|
| Edit | 1 |
| Failed test | 1 |
| Passing test | 2 |
| Commit | 3 |
| 100+ line delete | 3 |

A turn earns each distinct kind once. The turn is capped at **6 XP**. Multiple
edits still count as one edit, so the loop rewards meaningful work, not edit spam.

The pet levels automatically:

- **+2 power** per level
- XP threshold starts at 10 and rises by 5 each level
- evolves at levels 5, 10 and 15

No level-up menu. No class choice.

Bosses:

- Every work turn deals one hit from the pet.
- A boss has a visible HP bar.
- Defeat it to earn a charm and move to the next boss.
- Every fifth boss is an **elite** with more HP and a guaranteed rare or better.
- There is no fail state. The boss is progress, not a punishment.

## Pets

One pet for the whole run. Choose a cat, fox or owl look with `/guild pet`. The
species is cosmetic; the charm is the build.

The pet evolves through four stages:

```text
Lv.1  kit
Lv.5  grown
Lv.10 radiant
Lv.15 mythic
```

There is no collection, retirement, lineage or second pet to raise.

## Charms

One charm slot. Charms are generic: no class lock, no dead off-class loot.

Each charm has a **style**, a rarity, a stat line and a stored rarity chance.

| Style | Reel rule |
|---|---|
| **Heavy** | A triple pays double |
| **Precise** | Reroll one blank |
| **Wild** | The first reel is wild |

Rarities are **common, rare, epic and mythic**. A normal mythic is a **0.007%**
rarity chance; an elite boosts it to **0.05%**. That number is the chance that a
drop is mythic, not the chance per battle.

Examples:

```text
Gleaming Ember Blade of Grit     common  heavy    +1 power          rarity 65%
Stormy Copper Orb of the Tide    rare    precise  +2 power          rarity 25%
Vicious Glass Fang of Haste      epic    wild     +2 power, +1 work XP  rarity 10%
Gilded Iron Blade of the Tide    mythic  heavy    +3 power, +15% reel odds  rarity 0.007%
```

The pane and `/card` print the charm's rarity chance and a one-in-N drops line.
Replacing a charm is the main build choice; a waiting charm pauses the next
battle until you equip or discard it.

## Bosses

Boss HP scales with depth. Elite bosses appear every fifth depth and guarantee a
rare or better drop. The boss name and HP are always visible in the band and pane.
Defeating a boss drops one charm and advances the depth.

## OpenCode

The OpenCode V2 adapter lives in [`opencode/`](opencode/). It ships the server,
the terminal TUI and the Desktop GUI: a composer pill, a guild panel, `/guild` and
`/card`. Add the local package to `opencode.json(c)`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["./opencode"]
}
```

The Desktop GUI part is experimental and loads from the prebuilt
`opencode/dist/gui-experimental.cjs`. See [`opencode/README.md`](opencode/README.md)
for the current scope and development checks.

For a generated, interactive overview of the project — the loop, the pet, the
boss, the charms and the changelog — open [`docs/index.html`](docs/index.html).
Rebuild it with `node tools/build_docs.mjs --check`.

## Support

Vibe Guild is free and always will be. If you enjoy it, you can buy me a coffee:

- 💖 **[Ko-fi](https://ko-fi.com/48070)** — tips via PayPal, 0% platform fee (Free plan)

You can also link GitHub Sponsors on the repo page:

- [GitHub Sponsors](https://github.com/sponsors/tolgasumer) — optional, no fees for personal accounts

## License

MIT.
