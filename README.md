# Side Quest

[![CI](https://github.com/tolgasumer/side-quest/actions/workflows/ci.yml/badge.svg)](https://github.com/tolgasumer/side-quest/actions/workflows/ci.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-8ee6a8.svg)](LICENSE)

A tiny work-fed pet game for Claude Code and OpenCode.

[![Side Quest demo: one work turn plays a slot-machine boss fight, drops an epic charm and prints a field card](docs/demo.gif)](docs/demo.mp4)

*13 second loop of one work turn. Higher quality clip: [docs/demo.mp4](docs/demo.mp4).*

Your commits, tests and edits earn XP. The XP grows one pet. Every work turn
plays one full boss fight in three-reel spins until the boss drops or escapes;
each defeated boss drops a random charm. Bosses run in endless 20-boss cycles
with champions. At Elder Lv.15 you can Evolve: back to Lv.1 Baby, with +10%
damage forever. Duel a friend's pet with the same spins, or share a card or
duel replay link and save it as a PNG.

One pet, one charm, one boss, three reels. No classes, no pet collection, no
retiring pets, no second currency. No model calls and no network while you play.

## Words used here

- **Work turn** — one piece of real work (edit, test, commit...). It earns XP
  and plays one whole fight.
- **Spin** — one pull of the three reels inside a fight. Each reel hits 50% of
  the time before charm bonuses.
- **Power** — damage from one normal hit. A boss's HP uses the same points. Two
  hits deal 2x power; a triple deals 3x power. Evolve stars add +10% each.
- **Charm** — the one accessory in your slot. It adds power, hit chance or XP
  and carries an ability (and a boon at mythic rarity).
- **Equip / Fuse / Redraw** — choose what to do with a waiting charm. Equip
  replaces the charm in your slot and fuses the old charm for its fuse value.
  Fuse gives permanent **fused power** and keeps your equipped charm. Redraw
  swaps the waiting charm for a new charm of the same rarity and cycle, once
  per drop.
- **Evolve** — at Elder Lv.15, once no charm is waiting: back to Lv.1 Baby, keep
  boss progress and fused power, gain a permanent star (+10% damage forever).
- **Boss down / Escape** - a fight ends in one of the two. Boss down drops a
  charm and moves to the next boss. Escape leaves no charm; the same full-health
  boss waits for a rematch with +2 spins, and the banner shows the HP it had
  left. The pet never dies.

**Try it:** [living docs](https://tolgasumer.github.io/side-quest/) ·
[sample card](https://tolgasumer.github.io/side-quest/card.html) ·
[sample duel](https://tolgasumer.github.io/side-quest/duel.html)

## Try it in 10 seconds

### Claude Code

Requires Claude Code 2.1.299 or later.

```text
/plugin marketplace add tolgasumer/side-quest
/plugin install side-quest@side-quest-market
```

Restart the session. A band appears above the prompt with your pet, the boss and
the last fight. Type `/pets` for the pane; a new pet gets a welcome card for
picking Cat, Fox or Owl and naming it, and the first work turn is a warm-up win
with a rare or better charm.

### OpenCode

Requires OpenCode V2 2.6.7 or later.

```sh
opencode plugin add github:tolgasumer/side-quest
```

The package installs from GitHub for now; the npm package is not published yet.
The package ships the server, terminal TUI and Desktop GUI. See
[OpenCode](#opencode) below.

### From a checkout

```bash
claude --plugin-dir ./plugins/side-quest
```

## See it in action

A real desktop header band after one work turn. Every work turn plays one whole
fight, so a turn ends with a win or an escape:

```text
BOSS DOWN · The Grumpy Mushroom · next: The Stone Hand
2 spins · 55 dmg · last 🎰[⚔│·│·] · ✦✦✦ TRIPLE! ✦✦✦ · +2 XP · CHARM: triple x4

BOSS ESCAPED · The Stone Hand · 35 HP left · rematch +2 spins
6 spins · 33 dmg · last 🎰[·│·│·] · +1 XP
```

- **Work is the clock.** Edits, tests, commits and big deletes each count once,
  up to 6 XP per turn. Chat and reads do nothing. Every work turn plays one full
  fight, and a win drops a charm. A new pet wins its first fight as a warm-up.
- **Bosses have personality.** Every boss has a short intro (and a second one
  for later cycles), a visible trait (Slippery, Steady or Stubborn) and an HP
  bar. Traits set its escape budget; a rematch adds +2 spins. Elites every
  fifth boss; a champion every twentieth. The pet never dies.
- **Loot is a real choice.** 16 charms, 8 abilities, rarity stats, second
  abilities and mythic boons. One slot: equip it, fuse it for permanent power,
  or redraw it once for another charm of the same rarity. The drop compare
  shows the average spin and the **win chance vs this boss** for equip and
  fuse, using your real power, the boss's HP and its spin limit. Equipping
  also fuses your old charm, so a better charm never wastes the one it
  replaces.
- **Endless by design.** 20-boss cycles with rising charm power, no final boss,
  and repeatable Evolve at Elder Lv.15 (back to Lv.1 Baby) for +10% damage
  forever. Early levels are quick, so the first Evolve arrives in a few
  sessions.
- **Moments worth sharing.** Fight medals such as `CLUTCH`, `FLAWLESS` and
  `OVERKILL`, visible win streaks, a running record on the card, and friendly
  unranked duels on the same boss and spins. Send a code or just a card link.

## Requirements

- Claude Code 2.1.299 or later, or OpenCode V2 2.6.7 or later.
- A terminal wide enough to draw the band. The pet pane opens on demand.

## Commands

```text
/pets                         open the pet pane
/pets equip                   equip the waiting charm
/pets fuse                    fuse the waiting charm into permanent power
/pets redraw                  swap the waiting charm for a new one (once)
/pets evolve                  evolve at Elder Lv.15
/pets pet cat|fox|owl         choose the pet's look before the first turn
/pets name Mochi              name the pet (rename anytime)
/pets duel                    print a duel code for your pet
/pets duel <code or link>     duel a friend's pet or card link; get a result link
/card                          print the pet card
/card --footer                 one line for a pull request
/card --link                   print a static share link (public Pages build)
```

## The loop

One meaningful work turn earns XP and plays one full boss fight. Every spin
uses three reels, and the fight keeps spinning until the boss drops or escapes.
Your first fight as a new pet is a warm-up: it cannot escape and always drops a
rare or better charm.

| Work in the turn | XP |
|---|---:|
| Edit | 1 |
| Failed test | 1 |
| Passing test | 2 |
| Commit | 3 |
| 100+ line delete | 3 |

Each different kind of work counts once. The turn is capped at **6 XP**. Multiple
edits still count as one edit, so the game rewards real work, not edit spam.

The pet levels automatically:

- **+2 power** per level
- **+1 extra power** and a new form at levels 5, 10 and 15 (Young, Adult, Elder)
- XP needed for the next level starts at 4 and rises by 1 each level, so early
  forms and the first Evolve come quickly

No level-up menu. No class choice. At Elder Lv.15, once no charm is waiting, you
can **Evolve** from the pane or with `/pets evolve`. Each Evolve star adds
**+10% damage forever**, and you can Evolve as many times as you like.

Bosses:

- Every work turn plays one full fight. Each spin uses three reels: each hit deals the pet's full power, a miss deals nothing and three hits deal 3x power. A triple draws a `✦✦✦ TRIPLE! ✦✦✦` cue.
- A boss has a visible HP bar, a hits-left counter, a short intro and a trait that sets its escape budget: **Slippery** escapes at 4 spins, **Steady** at 5 and **Stubborn** at 6. The band previews the next fight; there is no half-damaged boss between turns.
- A fight gives each boss's counted spins. If the boss is still standing at its limit, it **escapes**; Guard misses and Lucky triples do not advance the count, so they can extend a fight. A **rematch** after an escape gets +2 counted spins and the escape banner shows the HP the boss had left.
- Defeat it to earn a charm and move to the next boss. The first boss is a warm-up and always drops rare or better.
- Every fifth boss is an **elite** with more HP and a guaranteed rare or better drop.
- Every 20th boss is a **cycle champion** with extra HP and a special drop. Bosses run in endless 20-boss cycles; each new cycle has more HP, stronger charms, a theme (Frosted, Moonlit, Ember, Emerald) and a themed boss title like `The Frosted Stone Hand`. There is no final boss.
- If the boss **escapes**, it leaves no charm and waits at full health for a rematch on your next work turn.
- There is no pet death; every work turn ends in a win or an escape.

## Fight results and cues

Every fight ends with **one** banner, so results never stack:

- **Boss down / elite down / champion down** - names the next boss, or `Cycle N begins` for a cycle champion.
- **Mythic!** - a mythic drop adds `MYTHIC!` to the boss-down line.
- **Escape** - names the boss, its HP left and the rematch bonus (`rematch +2 spins`).

The fight line carries the rest of the story: `N spins · X dmg`, the final spin's reels, cosmetic medals (`CLUTCH`, `FLAWLESS`, `ONE-SPIN KO`, `TRIPLE THREAT`, `OVERKILL`), `WIN STREAK ×N` at two or more wins, `+XP`, `LEVEL UP · Lv.N`, `NEW FORM · <form>` when a level-up reaches Young, Adult or Elder, a gold `✦✦✦ TRIPLE! ✦✦✦` cue when any spin in the fight was a triple, a `✦ JACKPOT! 4x POWER ✦` or `5x POWER` cue when a triple is boosted by Jingle or Giant, and charm notes deduped across the fight. A six-XP turn still shows its full `+6 XP` line. In the Desktop GUI the header band shows the pet and boss as pixel sprites, plus the fight line and result banner, and the pet panel plays the last fight as a **slot stage**: a short `FIGHT!` intro, then one spin at a time with three spinning reel windows that settle one at a time with a pop, live spin rows that appear as each spin lands, and a near-miss pause when the first two reels hit (or a quicker last reel when both miss). The stage uses the same 16×16 pixel pet and boss sprites as the card and duel pages, with an emoji fallback. On a hit the pet hops, the boss flinches and the HP bar pulses; on a miss the pet droops and the boss settles. The stage shows the hit and damage, a short chip only when a charm rule changed the spin (such as `JINGLE ×4` or `GUARD didn't count`), a blue `FREE SPIN` cue when a spin does not count, spin pips with a pulsing current pip, `FINISH IT` when the boss has one hit left, and the boss HP bar. Trigger chips pop in one at a time. A counted spin that uses the last allowed spin gets a gold **FINAL SPIN** light, rolls slower and holds longer before its last reel. Every triple or jackpot gets a gold stage frame; a jackpot flashes the frame, shakes, and pops `JACKPOT! 4x POWER` or `JACKPOT! 5x POWER` with a bigger burst for 5x, while a kill flashes the stage before the banner. One result banner announces the win or escape; the boss-down banner lands for a beat before the charm choice slides in, with a brief gold shimmer for mythic drops. `LEVEL UP`, streak milestones and a new Evolve star bounce or rise into view. The header band pulses at the result, and the composer pill shows `FIGHT!` during playback and pulses when a charm or Evolve is ready. A **Skip** button shows the result during playback, and **Replay** plays the stage again. The panel keeps the boss card short (trait, HP, win chance, spins left; the boss intro is on hover), with a 20-boss cycle ladder showing elite marks and the champion spot. The equipped charm is a compact row you can click open for its rules, drop chance and average spin. The Evolve line stays out of the way until Lv.13 or after an Evolve. The drop choice shows the charm name, stat moves, new rules, average spin and win chance, with the Equip, Fuse and Redraw keys. A close escape gets a `SO CLOSE` badge and the next boss card carries `REMATCH +2`. In the Claude Code pane and OpenCode TUI, the last fight lists every spin with its reel strip, hit or miss, `TRIPLE`, `JACKPOT`, trigger labels and a `FINAL SPIN` cue. The composer pill shows your pet's name and level (with a cue when a charm or Evolve is ready) and opens quick Equip, Fuse, Redraw and Evolve actions without opening the panel.

Every pet keeps a running record: wins, escapes, current and best win streak, champions felled and mythics found. The card shows those brag stats.

A returning owner gets a nap greeting such as `Mochi napped 4h: +4 XP.` A new
charm gets a simple stat comparison: **BETTER STATS / MIXED STATS / WEAKER
STATS / SAME STATS** (or **FIRST CHARM**), with only the stat moves (such as
`+1 power` or `-5% hit chance`). Labels judge stats only; **NEW ABILITY** or a
boon note is listed beside them when the rules change. The same compare adds
the payout math: `Avg spin 21 → 27 dmg if equipped · 23 if fused` and
`Win chance 46% → 61% if equipped · 54% if fused`. The win
chance uses the current boss's HP and trait spin limit (plus the rematch
bonus) and every charm rule, so Guard, Lucky, Fetch, Tease, Wild, Jingle,
Giant, Mark and Fury all count. The boss card and band also show the current
`Win chance` against the boss. "If equipped" includes the old charm's fuse
value, because **Equip also fuses your old charm for its fuse value**. The pane
puts the Equip, Fuse and Redraw keys near the top so they stay visible in
smaller windows (the Desktop GUI puts long explanations in hover tips), and
shows a line when the next boss is a cycle champion.

**Redraw** is the third choice. It swaps the waiting charm for a fresh charm of
the same rarity, cycle tier and table chance, with new stats, ability and boon.
Each drop can be redrawn once; after that the button reads `Redraw used`. A
redraw leaves the new charm waiting, so held work turns still wait for Equip or
Fuse.

When Evolve is ready, the band and panel show `★ Evolve ready · resets to Lv.1
· +10% damage forever`, and the pane button explains that it goes back to Lv.1
Baby and keeps the boss, charm and fused power.

## Pets

One pet for the whole run. A new save opens `/pets` with a welcome card: pick Cat,
Fox or Owl with the buttons (or `/pets pet`), then name it with the name prompt
(or `/pets name Mochi`) to make the card and band read **Mochi the Fox**; a
rename is always allowed. After the first work turn the look stays. The species
is only for looks; the charm is what makes your pet strong. Your first work turn
is a warm-up fight that always wins and drops a rare or better charm.

The pane shows a short mood line after turns, with a little species flavor: a
cat stays dry (such as `Mochi is very proud.`), a fox is quick to show feelings
(such as `Mochi bounces in a happy circle!` after a triple win) and an owl keeps
calm (such as `Mochi gives a slow, proud nod.`). Moods are only for fun and never
change a fight.

The pet grows through four forms, each with its own mark in the band, pane and
card. The card page, duel page and OpenCode Desktop GUI draw a 16×16 pixel
sprite for each form; the Desktop GUI falls back to an emoji glyph if a sprite
is missing. Terminal surfaces and the Claude Code pane keep the emoji glyph, or
plain letters in `ascii` mode.

```text
Lv.1  baby
Lv.5  young     ✦
Lv.10 adult     ✦✦
Lv.15 elder     ✧
```

At **Elder Lv.15**, once no charm is waiting, you can Evolve:

- **Resets** level to 1, XP to 0 and form to Baby.
- **Saves** the current level power for good: `Evolved Power += pet power`.
  The new Lv.1 Baby keeps the base power plus that saved power.
- **Keeps** boss progress, fused power, equipped charm, name and species.
- **Adds** one permanent star (`★`) to the glyph and card and **+10% damage
  forever**. Every star stacks, with no cap.

Lv.15 is not a final form. Evolve as often as you like; there is no collection,
no retiring pets, no breeding and no second pet to raise.

## Fuse, Evolve and naps

Every drop is a real choice: **Equip** it, **Fuse** it into permanent pet power,
or **Redraw** it once for a new charm of the same rarity and cycle. Fusing
clears the waiting charm and keeps your equipped charm. Equipping swaps in the
new charm, fuses your old charm for its fuse value, and adds that to your
fused power. Redraw keeps the rarity, cycle tier and table chance, rolls new
stats and rules, and leaves the new charm waiting with its one redraw used.

A waiting charm pauses the next fight. Each work turn done while it waits is
saved as its own held work turn (`1 work turn waiting`, or `N work turns
waiting`; at 8 it reads `(full)`). When you equip or fuse the charm, held turns
play oldest first; if one drops a new charm, the rest wait for that choice.

| Rarity | Fused power |
|---|---:|
| Common | +1 |
| Rare | +1 |
| Epic | +2 |
| Mythic | +3 |

Charms from later cycles gain +1 fuse power every two cycles. **Fused power**
(the power from fused charms, shown as `Fused` on the card and panel) adds to
every hit, appears in the pane and card, and survives Evolve. Equipping a new
charm adds the old charm's fuse value to fused power; Redraw gives no fused
power, only another chance at a charm you want to equip or fuse.

While you are away, the pet naps: **1 XP per full hour away, capped at 8 XP**.
It never moves the boss. The greeting on return shows the XP earned. Naps start
after the first work turn, so a brand-new pet keeps its welcome card and warm-up
until it has worked once.

## Charms

One charm slot. Any charm can work for any pet: no class locks and no useless
loot. There are **16 charms** across 8 abilities. Each charm carries an
ability, extra stats and a drop chance. Higher rarities add more:

| Rarity | Abilities | Extra stats | Extra |
|---|---|---|---|
| Common | 1 | 1 | - |
| Rare | 1 | 2 | - |
| Epic | 2 | 2 | - |
| Mythic | 2 | 3 | 1 boon |

| Charm | Ability |
|---|---|
| **Collar / Harness** | **Guard** — a missed spin doesn't count toward escape |
| **Bell / Rattle** | **Jingle** — a triple deals 4x power |
| **Toy / Ball** | **Fetch** — after a miss, spin all three reels again once |
| **Treat / Biscuit** | **Snack** — every missed spin gives +2 XP |
| **Feather / Ribbon** | **Tease** — one missed reel gets a second chance every spin |
| **Tag / Badge** | **Mark** — a single hit deals 2x power |
| **Medallion / Clover** | **Lucky** — a triple gives one extra spin before escape |
| **Bandana / Sock** | **Wild** — the first reel is always a hit |

Mythic charms also carry one boon:

| Boon | Rule |
|---|---|
| **Fury** | two hits deal 3x power instead of 2x |
| **Giant** | a triple deals +1x power |
| **Bounty** | fuses for +2 extra power |

Names match the stats. A prefix or suffix tells you what the charm adds:
**Sturdy / Strong / Mighty** is power, **Keen / Sharp / Eagle** is hit chance,
**Curious / Wise** is work XP, and suffixes like **of the Fox** or **of Learning**
match the same stats. Each stat appears at most once per charm.

Each reel has a 50% base chance to hit, and the charm's hit chance adds to that
roll before any ability (up to 75% per reel). The three reels roll independently.
Sword, Dagger and Spark are only hit icons: they change what you see, not your
chance to hit. Every hit deals your **full power**; a miss deals nothing and
three hits deal 3x power. Jingle and Giant add +1x power each.

Charms found in later cycles are stronger: each cycle adds +1 power per power
stat and +1% hit chance (hit chance caps at +25%), and their names stay clean.
A normal boss drop has a **0.1%** chance to be mythic; an elite drop has
**0.2%**; a cycle champion has **10%**. This is the chance per drop, not per
battle.

Examples:

```text
Strong Copper Bell of the Fox    rare    Jingle              dagger  +2 power, +5% hit chance                 rarity 22%
Mighty Iron Bell of the Star     mythic  Jingle + Wild       sword   Giant boon · +3 power, +2 work XP, +15% hit chance   rarity 0.1%
```

The pane shows the equipped charm in its rarity color, with its abilities, boon,
drop chance (like 1 in 4) and average spin damage. A waiting charm pauses the
next fight until you equip or fuse it; you can redraw it once before choosing.

The static card page is a collectible field card with the pet sprite, medal chips for your record, a boss portrait, a rarity ribbon and the charm panel. The card rises in on load, record chips appear one after another, and a mythic card shimmers once. The card and duel pages each have a **Save PNG** button; saving waits for those animations to settle first.

## Bosses

Boss HP goes up with the boss number and the cycle. Every boss has a face, a
short intro, a visible trait, an HP bar and a counted-spin budget. **Slippery**
bosses escape at 4 spins, **Steady** bosses at 5 and **Stubborn** bosses at 6. A
rematch after an escape gets +2 counted spins. Each work turn plays that whole
fight: the boss drops and you move on, or it escapes and waits at full health
for the rematch. Every fifth boss is **elite** and gives a guaranteed rare or
better drop. Every 20th boss is a **cycle champion** with extra HP and a special
drop: 10% mythic, 65%+ epic, otherwise rare. After boss 20 the next cycle starts
with higher HP and stronger charms.

Each cycle repeats a five-cycle theme and gives bosses a matching title: cycle 1
is plain, then **Frosted** (blue), **Moonlit** (violet), **Ember** (coral) and
**Emerald** (green). The theme is display only: `The Grumpy Mushroom` becomes
`The Frosted Grumpy Mushroom` in cycle 2 and gets a second short intro; its
trait, sprite and canonical name stay the same. There is no final boss.
Defeating a boss drops one charm and moves you to the next one.

## Duel

Duel a friend's pet. Both pets fight the same boss with the same eight spins.

- First to beat the boss wins.
- If both beat it on the same spin, or neither beats it in eight spins, more total damage wins.
- Equal totals are a draw.
- Both pets use the boss at the middle of their two boss numbers.

How to play:

1. Run `/pets duel` to get your duel code.
2. Send the code to a friend, or send your `/card --link` card link.
3. They run `/pets duel <code or card link>` and get the result and a link.
4. The link plays the same fight on the static duel page, with a scrolling slot replay, **Watch replay**, **Rematch** and **Save PNG** buttons. Reels stop one at a time, triples pop `TRIPLE!` with a shake and glow, and the two pets settle in turn. When both pets triple on the same spin, a gold `CLASH!` beats across the arena. The winner banner and final score stay hidden until the last spin, which waits for a gold `FINAL SPIN` cue and a slower roll; when a damage tiebreak decides the winner, `PHOTO FINISH` appears with the reveal. **Skip to result** jumps straight to the end.

Duel is friendly and unranked. Duel codes are self-reported and easy to edit;
there are no accounts, no network call and no rewards. No pet is hurt.

## OpenCode

The OpenCode V2 adapter lives in [`opencode/`](opencode/). It ships the server,
the terminal TUI and the Desktop GUI: a compact header band with pixel pet and
boss sprites, the last fight and banner, a composer pill with a live `FIGHT!`
state and quick Equip, Fuse, Redraw and Evolve actions, a welcome card for new
pets, a pet panel with the slot stage, live per-spin history, trigger chips,
jackpot bursts, reaction motion, average-spin and win-chance compare, `/pets`
and `/card`. `/pets` has a default `mod+alt+p` keybind you can change in
Settings > Shortcuts. Local development can turn on a separate-save
**Playtest** card inside the panel with the `playtest: true` plugin option; see
the OpenCode README for the config snippet.

Install:

```sh
opencode plugin add github:tolgasumer/side-quest
```

Once the npm package is published, `opencode plugin add side-quest` is the shorter
form. From a checkout, add the local package to `opencode.json(c)`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["./opencode"]
}
```

The Desktop GUI part is a Psychoscript plugin (`opencode/gui/plugin.toml` plus
`opencode/gui/init.js`, no build step). Add the package to your **global**
`opencode.json(c)` for the Desktop GUI, then reload plugins in Settings >
Extensions > Plugins or restart OpenCode Desktop. See
[`opencode/README.md`](opencode/README.md) for the current scope and development
checks.

For a generated overview of the game — the loop, the pet, the boss, the charms
and the changelog — open [`docs/index.html`](docs/index.html). Rebuild it with
`node tools/build_docs.mjs --check`.

## Support

Side Quest is free and always will be. If you enjoy it, you can buy me a coffee:

- 💖 **[Ko-fi](https://ko-fi.com/48070)** — tips via PayPal, 0% platform fee (Free plan)

You can also link GitHub Sponsors on the repo page:

- [GitHub Sponsors](https://github.com/sponsors/tolgasumer) — optional, no fees for personal accounts

## License

MIT for the code and docs. The cat, owl and boss sprites come from Tiny Creatures by Clint Bellanger (CC0), and the fox line is adapted from Fox by HDST (CC0). Both are public domain; see [`tools/tiny-creatures/License.txt`](tools/tiny-creatures/License.txt) and [`tools/hdst-fox/readme.txt`](tools/hdst-fox/readme.txt).
