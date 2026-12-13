# Vibe Guild

A tiny class-and-loot game for the work you already do in Claude Code.

Every earning turn sends your class into one automatic battle, unless a class
choice or a waiting charm is due. Wins and losses grant XP. A full bar becomes a
class choice. Each fight spins three omen reels: every class sigil adds +1 power,
and the class rule decides how the reels resolve. Battles can drop a procedurally
named charm, and every fifth level is an elite with a guaranteed rare or better
drop.

One class, one charm, one bar, three reels. No pets, no collection, no retirement,
no second currency. No model calls, no network, no tokens spent on play.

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

A band appears above the prompt with your class and XP. Type `/guild` for the pane.

## Commands

```text
/guild                         open the guild pane
/guild choose Warrior          spend a full XP bar on a class
/guild choose Rogue
/guild choose Mage
/guild equip                   equip the waiting charm
/guild discard                 discard the waiting charm
/card                          print the guild card
/card --footer                 one line for a pull request
/card --link                   print a static share link (public Pages build)
```

## The loop

- **Commits** train the Warrior.
- **Passing tests** train the Rogue.
- **Edits** train the Mage.
- A turn with at least one earning action fights one rival.
- A question-only or read-only turn rests.
- Win: 2 XP plus any charm bonus. Loss: 1 XP. Losing never blocks progress.
- A full bar pauses the battle until you choose a class.
- A waiting charm pauses the battle until you equip or discard it.
- Every fifth level is an elite: more power, guaranteed rare or better loot.
- **Omen reels:** each class sigil adds +1 power. Each class resolves the reels differently.
- A matching charm with **luck** raises the hit chance. The rival keeps a fixed guard.

## Classes

| Class | Stat | Move | Trains from | Reel rule |
| --- | --- | --- | --- | --- |
| Warrior | STR | Cleave | commits, big deletions | a triple pays double |
| Rogue | AGI | Backstab | passing tests | reroll one blank · wins ties |
| Mage | INT | Arcane | edits | the first reel is wild |

The work lean adds +1 power when your class matches what the turn trained. The
class choice decides which charm works, whether the lean pays and which reel rule
you play. The charm is the variable reward.

## Charms

One charm slot. Charms are generated from a seed: a name, a rarity, a class and a
one-line effect. A charm only works while your class matches its class. A better
charm can tempt a class switch at the next level.

Rarities are **common, rare, epic and mythic**. Mythic sits at a **0.007%** rarity
chance (higher from an elite). That number is conditional on a charm dropping — it
is not the chance per battle. Every charm remembers the rarity chance it dropped
at, so the pane and the guild card can show the flex line:

```text
Gleaming Ember Blade of Grit     common  Warrior  +1 power          rarity 65%
Stormy Copper Staff of the Tide  rare    Mage     +2 power          rarity 25%
Vicious Glass Dagger of Haste    epic    Rogue    wins ties         rarity 10%
Gilded Iron Gauntlet of the Tide mythic  Warrior  +2 power, +2 XP   rarity 0.007%
```

A luck charm adds reel odds while your class matches: `+5%` common, `+10%` rare,
`+15%` epic and `+20%` mythic. The odds cap at 75% per reel. Rogue charms never
roll `wins ties`; a Rogue already wins ties, so that affix becomes reel luck.

The guild pane and `/card` print the charm's rarity chance and a one-in-N drops
line, so a mythic has something to flex.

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

For a generated, interactive overview of the project — the loop, the classes, the
loot, the card and the changelog — open [`docs/index.html`](docs/index.html).
Rebuild it with `node tools/build_docs.mjs --check`.

## Support

Vibe Guild is free and always will be. If you enjoy it, you can buy me a coffee:

- 💖 **[Ko-fi](https://ko-fi.com/48070)** — tips via PayPal, 0% platform fee (Free plan)

You can also link GitHub Sponsors on the repo page:

- [GitHub Sponsors](https://github.com/sponsors/tolgasumer) — optional, no fees for personal accounts

## License

MIT.
