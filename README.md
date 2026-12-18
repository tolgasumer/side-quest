# Vibe Pets

A tiny work-driven slot adventure for Claude Code and OpenCode.

Your work earns XP. The XP grows one pet. The pet fights a boss with three
rolls, and a defeated boss drops a procedural charm. This is one companion,
not a collection: one pet, one charm, one boss, three rolls. No classes, no
retirement, no lineage, no second currency. No model calls and no network.

## Requirements

- Claude Code 2.1.299 or later.
- A terminal wide enough to draw the band. The pet pane opens on demand.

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

A band appears above the prompt with your pet, the boss and the last hit. Type
`/pets` for the pane.

## Commands

```text
/pets                         open the pet pane
/pets equip                   equip the waiting charm
/pets fuse                    fuse the waiting charm into permanent power
/pets discard                 discard the waiting charm
/pets evolve                  evolve at Elder Lv.15
/pets pet cat|fox|owl         choose the pet's look before the first turn
/pets name Mochi              name the pet (rename anytime)
/card                          print the pet card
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
- **+1 extra power** and a new form at levels 5, 10 and 15 (Young, Adult, Elder)
- XP threshold starts at 10 and rises by 5 each level

No level-up menu. No class choice. At Elder Lv.15 you can **Evolve** manually
from the pane or with `/pets evolve`.

Bosses:

- Every work turn rolls three times. Each hit deals the pet's full power; a miss deals nothing and a triple deals triple.
- A boss has a visible HP bar and an escape counter.
- Defeat it to earn a charm and move to the next boss.
- Every fifth boss is an **elite** with more HP and a guaranteed rare or better.
- A boss **escapes after 8 rolls**. It leaves no charm, and the same boss is retried.
- There is no pet death. The escape is the soft fail.

## Moments

Each work turn picks **one** banner, so moments do not stack:

- **Boss down / elite down** — names the next boss.
- **Mythic!** — a mythic drop adds `MYTHIC!` to the boss-down line.
- **Escape** — names the boss and marks the rematch.
- **New form** — Young, Adult or Elder gets its own line.
- **Triple!** — three hits deal triple damage and draw a gold moment.
- **Finish it** - one hit is enough to finish the boss.
- **Rematch** - the first hit against an escaped boss.
- **Big turn** - a 6 XP turn.

A returning owner gets a nap greeting such as `Mochi napped 4h: +4 XP.` A new
charm gets a strict **UPGRADE / SIDEGRADE / DOWNGRADE / SAME STATS** verdict with
only the stat changes that matter, plus `NEW ABILITY` when the ability differs.

## Pets

One pet for the whole run. Choose a cat, fox or owl look with `/pets pet` before
the first work turn; after that the look is the pet's identity. Name it with
`/pets name Mochi` to make the card and band read **Mochi the Fox**; a rename is
always allowed. The species is cosmetic; the charm is the build.

The pet grows through four familiar forms, each with its own aura in the band,
pane and card:

```text
Lv.1  baby
Lv.5  young     ✦
Lv.10 adult     ✦✦
Lv.15 elder     ✧
```

At **Elder Lv.15**, once no charm is waiting, Evolve is unlocked:

- **Resets** level to 1, XP to 0 and form to Baby.
- **Banks** the current level power permanently: `Evolved Power += pet power`.
  The new Lv.1 Baby keeps the base power plus the banked power.
- **Keeps** boss number, keepsakes, equipped charm, name and species.
- **Adds** one permanent star (`★`) to the glyph and card.

Evolve never erases a boss you worked for. There is no collection, retirement,
lineage or second pet to raise.

## Fuse, Evolve and naps

Every drop is a real choice: **Equip** it, **Fuse** it into permanent pet power, or
discard it. Fusing clears the waiting charm and keeps your equipped charm.

| Rarity | Fused power |
|---|---:|
| Common | +1 |
| Rare | +2 |
| Epic | +3 |
| Mythic | +5 |

Keepsakes add to every hit, appear in the pane and card, and survive Evolve.
Discard gives no bonus.

While you are away, the pet naps: **1 XP per full hour away, capped at 8 XP**.
It never moves the boss. The greeting on return shows the XP earned.

## Charms

One charm slot. Charms are generic: no class lock, no dead off-class loot.
Each charm is an accessory with an **ability**, a rarity, stats and a stored
rarity chance.

| Accessory | Ability |
|---|---|
| **Collar** | **Guard** — a miss doesn't advance the escape counter |
| **Bell** | **Jingle** — triples deal 4× |
| **Toy** | **Fetch** — a miss rerolls all three reels once |
| **Treat** | **Snack** — a miss gives +2 XP |
| **Feather** | **Tease** — reroll one blank on every roll |
| **Tag** | **Mark** — a single hit deals double |
| **Medallion** | **Lucky** — a triple buys one extra roll before escape |
| **Bandana** | **Wild** — the first reel is always a hit |

Sword, Dagger and Spark are cosmetic hit symbols: they change what you see on a
hit, not the odds. Every hit deals your **full power**; a miss deals nothing and
three hits deal triple. The ability headlines the charm; power, work XP and hit
chance are the supporting stats.

Rarities are **common, rare, epic and mythic**. A normal mythic is a **0.007%**
rarity chance; an elite boosts it to **0.05%**. That number is the chance that a
drop is mythic, not the chance per battle.

Examples:

```text
Stormy Copper Bell of the Tide    rare    Jingle   dagger   +2 power          rarity 25%
Gilded Iron Collar of the Tide    mythic  Guard    sword    +3 power, +15% hit chance  rarity 0.007%
```

The pane frames the equipped charm in its rarity color, shows its ability and
prints the chance and a one-in-N drops line. A waiting charm pauses the next
battle until you equip, fuse or discard it.

## Bosses

Boss HP scales with the boss number. Every boss has a face, an HP bar and an
escape counter. Every fifth boss is **elite** and guarantees a rare or better
drop. The boss name and HP are always visible in the band and pane. Defeating a
boss drops one charm and moves you to the next one.

## OpenCode

The OpenCode V2 adapter lives in [`opencode/`](opencode/). It ships the server,
the terminal TUI and the Desktop GUI: a compact header band with the pet, boss,
last hit and moment, a composer pill, a pet panel, `/pets` and `/card`. Add the local package to `opencode.json(c)`:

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

Vibe Pets is free and always will be. If you enjoy it, you can buy me a coffee:

- 💖 **[Ko-fi](https://ko-fi.com/48070)** — tips via PayPal, 0% platform fee (Free plan)

You can also link GitHub Sponsors on the repo page:

- [GitHub Sponsors](https://github.com/sponsors/tolgasumer) — optional, no fees for personal accounts

## License

MIT.
