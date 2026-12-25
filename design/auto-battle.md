# Side Quest — Auto-Battle Loop (paper v2)

**The refinement.** Every meaningful turn — a model call that actually changed code —
the active pet fights a rival automatically. The battle grants XP. At each evolution
the player chooses one of three path packages. The choice is the agency; the battle
is the expression.

A turn with no code work is a **rest**: no battle, no XP. The pet is a work companion,
not a chat toy. That keeps the premise and stops the band from becoming wallpaper on
every question.

This replaces the egg/points loop. One bar remains: XP. The 18 pets become the rival
cast and the roster, not a checklist.

> **v2 simplification (current direction).** The clickable mock
> `boss-screen-v2.html` replaces PWR/GRD/TMP/GRT with **STR / AGI / INT** and three
> classes: **Guardian** (STR), **Scout** (AGI), **Scholar** (INT). The battle is one
> class triangle plus a power comparison, not three rounds. The four-stat math below
> is the earlier paper test; the class version is the simpler current direction.

---

## The loop

```
meaningful model turn → auto-battle → XP → evolution choice → repeat
```

- A battle is three quick rounds; the player watches, not controls.
- A win grants 2 XP, a loss 1 XP. Losing never blocks progress.
- A commit or a 100+ line deletion in the turn adds +1 bonus XP.
- At the XP threshold the bar pauses and the band says **Evolution ready**.
- The player picks one of three packages in the pane or with `/pets choose 1|2|3`.
- The pet gains the stats/trait, the XP bar resets, the threshold grows by 2.
- Visual stages change at the 3rd and 6th evolution. The card records the build.

The evolution choice should be deferrable: the player can finish the current task
and choose later. The bar waits; the game never interrupts the work.

## The cadence

A **turn** is one model call, not one tool action. The trigger decides whether the
game feels alive or becomes wallpaper.

| Cadence | Trigger | Feel | Risk |
| --- | --- | --- | --- |
| Every turn | any model call | always alive | fights on chat; too fast |
| **Every meaningful turn** | a turn with code work | work-shaped rhythm | long turns count once |
| Every N work points | edits/tests/commits | proven pacing, volume reward | less alive between battles |
| Only at the XP threshold | bar full | battle is special | passive gaps |
| On demand | `/pets battle` or a card | no noise | easy to forget |

**The cadence: every meaningful turn.** A turn with at least one edit, passing test,
commit or 100+ line deletion triggers one battle at the end. A question-only or
read-only turn is a **rest**: no battle, no XP, no band noise. The pet is a work
companion.

- One battle per meaningful turn, win 2 XP or loss 1 XP.
- A commit or a 100+ line deletion adds +1 bonus XP, so a big turn matters.
- Target one evolution per 4–6 battles; the choice stays special.
- A long turn is still one battle. The work mix shapes the evolution package, so the
  volume is felt in the build, not in a second meter.
- Friend cards can appear on a rest turn or on demand, so the social layer is not
  gated by work.

## The battle

Each pet has four stats:

| Stat | Raised by | Role |
| --- | --- | --- |
| **PWR** Power | commits | round 1 |
| **GRD** Guard | edits | round 2 |
| **TMP** Tempo | passing tests | round 3 |
| **GRT** Grit | 100+ line deletions | ties |

Three rounds, same stat against the same stat:

1. **PWR vs PWR**
2. **GRD vs GRD**
3. **TMP vs TMP**

Higher value wins the round. On a tie, higher **GRT** wins the round. If GRT also
ties, the round is a draw. First to two wins. If the match ends 1–1 with a draw, the
higher total stats wins; if still tied, the rival wins (the challenger must beat the
card).

Type gives +1 to its stat: Fire PWR, Earth GRD, Water TMP, Air GRT. No type chart.

No dice. The battle is deterministic and readable. The uncertainty is the rival’s
build and traits, not a hidden coin flip.

### Traits

Traits fire automatically. The three path traits below are learned with their
packages; the others are future/wildcard options. A pet can hold three traits.

| Trait | Effect |
| --- | --- |
| **Opening Strike** | +2 PWR in round 1 |
| **Bulwark** | +2 GRD in round 2 |
| **Flurry** | +1 TMP in every round |
| **Last Stand** | +2 GRD in round 3 |
| **Second Wind** | +1 to all stats if you lost round 1 |
| **Heavy Hands** | +1 PWR and +1 GRD, but −1 TMP |
| **Sure Foot** | win one tied round per battle without Grit |

A pet can hold three traits. The rival has zero to two, depending on its level and
rarity.

The battle log is short enough for the pane:

```
⚔ Buzz vs Fern
PWR 9 vs 7  ✓
GRD 7 vs 8  ✗
TMP 9 vs 5  ✓
Buzz wins 2–1 · +2 XP
```

## The build

Base stats are balanced by rarity: common 2/2/2/2, uncommon 3/3/2/2, rare 3/3/3/3,
mythic 4/4/3/3. Type adds +1. Each evolution adds a package below; the 3rd and 6th
evolution also add +1 to every stat. Species flavor comes from type and path, not an
extreme starting spread. A skewed base such as 5/2/1/1 makes some builds unviable.

Grit is a tie-breaker, not a path. A deletion-heavy stretch adds +1 GRT on top of
whatever package you choose, so a big cleanup still leaves a mark.

## The evolution choice

At each evolution, offer the same three **path packages**:

1. **Power** — +2 PWR, +1 GRD (commits)
2. **Guard** — +2 GRD, +1 TMP (edits)
3. **Tempo** — +2 TMP, +1 PWR (tests)

The work mix since the last evolution labels the dominant path and adds +1 to its
primary stat for this evolution (a commit-heavy stretch makes Power +3 PWR/+1 GRD).
The other two packages are still available. That is the mirror: the pet leans toward
how you worked, but the final call is yours.

The player picks one; the other two are lost. A package keeps two stats competitive.
A single `+2` to one stat is a trap: it wins one round and loses the other two.

The first time you pick a path, you learn its trait:

| Path | Trait | Effect |
| --- | --- | --- |
| Power | **Opening Strike** | +2 PWR in round 1 |
| Guard | **Bulwark** | +2 GRD in round 2 |
| Tempo | **Flurry** | +1 TMP in every round |

Later picks of the same path only add stats. Picking all three paths gives you all
three traits but spreads your stats — focus versus breadth.

The work mix is shown on the choice screen: “This evolution: 14 commits, 3 edits, 1
test.” That is the mirror: the pet becomes a record of how you worked, but the final
call is yours.

This is simple enough to read in a terminal:

```
EVOLUTION 3 — choose one (14 commits, 3 edits, 1 test)
1  Power  +2 PWR, +1 GRD   (commit streak: +3 PWR)
2  Guard  +2 GRD, +1 TMP   learn Bulwark
3  Tempo  +2 TMP, +1 PWR   learn Flurry
/pets choose 1|2|3
```

The first time you pick a path you learn its trait; the dominant path also shows its
work bonus. Everything else fits in one line per option.

If the player ignores it, the choice waits; the XP bar stays full. No penalty.

## XP and pacing

- One battle per meaningful turn. Win 2 XP, loss 1 XP; a commit or 100+ line
  deletion in the turn adds +1 bonus XP.
- First evolution at 8 XP; each next threshold +2 (8, 10, 12, 14 …). That is roughly
  one evolution per 4–6 battles.
- A 30-meaningful-turn campaign gives four to five evolutions. A six-evolution
  lineage takes roughly 30–40 meaningful turns, which is a week of real work.
- Tune the thresholds to the session length. A turn is a model call, not a tool
  action; a question-only turn is a rest.
- Visual stage changes at the 3rd and 6th evolution.
- The XP bar is the only bar. Battles are lines, not meters.

Tune these numbers in the simulation before the UI.

## Rivals

- **Wild rivals** come from the 18-pet cast, scaled to the pet’s evolution count.
  Their species/type/level give variety; they carry zero to two traits.
- **Friend rivals** are imported cards. `/pets rival <code>` adds a friend’s pet to
  the rival pool; it appears occasionally (for example, the first battle of a
  session, or one in five).
- The player’s win rate should sit around 60–70%. A loss is a setback in XP, not a
  failure state.
- The rival’s build is visible in the log, so a loss is explainable.

## The card

The card becomes a rival snapshot:

```
🐝 Buzz the Gale        AIR · EVOLUTION 4
PWR 9   GRD 7   TMP 9   GRT 5
Opening Strike · Flurry
W 14 / L 6              from repo
```

`/card` prints it with a rival code. The share page shows the card and a **Copy rival
code** button. A friend runs `/pets rival <code>` and your pet starts appearing in
their battles. No network, no leaderboard.

The record is local to the owner; a friend’s win does not update your card. The card
is a ghost, not a live account.

## The lineage (endgame)

When a pet reaches its final evolution, it can lay a **legacy egg**. Hatching it
starts a new companion; the old pet joins the rival pool as a card. The new pet’s
long-term goal is to beat the builds that came before.

That gives three layers of rivals:

1. **The wild cast** — the 18 pets, scaled to your evolution count.
2. **Your past pets** — retired lineage cards with the builds you actually made.
3. **Friends’ cards** — imported rivals from the share page.

No pet is lost. The roster becomes the history of the line, and “can the new pet beat
the old one?” is the endgame question. It also makes new pets a choice, not a random
drop.

## The band and pane

Band, each turn:

```
⚔ Buzz beat Fern · +2 XP
Bond ██████░░ 7/8
```

Or, at the threshold:

```
✦ Evolution ready · /pets choose
```

The pane:

- **Pet** — pet, stage, XP, stats, traits, last battle, evolution cards.
- **Guide** — the 18 pets as rivals/roster; seen and unseen.
- **Log** — battles, evolutions, choices.
- **Card** — the rival card.

The battle line should clear after a few seconds in the GUI/TUI, and hold until the
next turn in Claude. The pane keeps the history.

## Why this could be the hook

- **Every turn has a small event.** The pet fights; the player sees a result.
- **Every few turns has a real choice.** The evolution cards are simple but shape
  the next battles.
- **The pet is a record of the work.** The choices are drawn from the work mix; the
  card tells the story.
- **Your past pets become the rivals.** The lineage makes the endgame personal: the
  next generation has to beat the builds you already made.
- **The card is multiplayer without a server.** A friend’s pet becomes a rival.

The risk is that automatic battles become wallpaper. The evolution choice has to be
the star: visible, consequential, and shaped by the work. If the player doesn’t care
which card they pick, the loop is dead.

## Simulation notes (30-turn run, 4000 runs)

- **Single-stat +2:** 0–26% win rate. A trap: it wins one round and loses the other
  two.
- **Balanced +1/+1:** 44%. Too thin.
- **Path packages:** Power 58%, Guard 68%, Tempo 66%; about four evolutions per 30
  battles. That is close to the 60–70% target.
- **Cadence:** the 30-turn run assumes every battle is a meaningful turn. A real
  session has rests; the battle math is per battle, the pacing is per meaningful
  turn. At 60% wins, 8/10/12/14 gives about 7.5 battles per evolution; lower the
  thresholds to 6/7/8/9 to hit the 4–6 target.
- **Balanced bases are not optional.** The first sim used Cinder’s skewed 5/2/1/1
  base; pure builds won 0–44%. The starter’s stat spread must not doom a path.
- **The paths are close,** so traits and type matchups have to make them feel
  different. If all three win about the same, the choice is a stat nudge, not an
  identity.
- **The rival’s per-level gain** (+2 distributed randomly) is a starting point. Tune
  it to keep the target at 60–70%.
- **Not yet in the sim:** the work-mix bonus (+1 to the dominant package), the
  3rd/6th stage bonuses, and the path traits. All will shift the win rates; treat
  58–68% as a starting point, not a verdict.

This is a spreadsheet check, not a fun check. The next test is human: can you explain
why you won, and do you want to try the other path next time?

## Lineage tuning (paper)

A representative retired Cinder — six evolutions alternating Power and Guard — ends at
`11/13/7/4` with Opening Strike and Bulwark, total 35.

- **Baseline:** 2 of 6 tested builds win, both at evolution 6.
- **Lowering the boss’s stats** (‑1 GRD/‑1 TMP, ‑2 GRD, ‑1 all) or **adding a legacy
  bonus** (+1 all) moves the count to 3 of 6. It does not open the fight to every
  build.
- **The limiting factor is the build matchup, not raw stats.** The boss is high
  PWR/GRD and low TMP; Guard or Tempo/Power breaks it. Pure Power and pure Tempo lose.
  That is the puzzle, not a bug.
- **Recommendation:** keep the boss’s stats. Give the successor +1 to all stats at the
  final evolution as a last push. Show the retired card’s stats and traits, plus a
  counter hint: “The old card is weakest in Tempo; Guard or Tempo/Power can break it.”
- **Do not make every build win.** The lineage boss should filter pure builds and
  reward a considered mix.

The card is doing real work here: it is the only way the player can read the boss and
plan the counter. Without the card, the lineage is a guess.

## What to simulate before code

1. **Path packages vs single stats.** Done: packages win 58–68%; single stats win
   0–26%; balanced wins 44%.
2. **XP pacing.** Done: about four evolutions per 30 battles at 8/10/12/14; lower to
   6/7/8/9 for the 4–6 battles-per-evolution target.
3. **Cadence.** Done: one battle per meaningful turn; chat and read-only turns rest.
4. **Rival scaling.** Next: tune the per-level gain so the paths sit at 60–70%
   without one path dominating.
5. **Trait impact.** Next: does Opening Strike / Bulwark / Flurry change the win
   rate by a readable amount, or is it noise?
6. **Lineage fairness.** Done: the retired boss is a build puzzle. Baseline 2/6 builds
   win at max; a +1 legacy bonus or a small stat trim gives 3/6. Keep the boss and add
   the legacy push plus a counter hint.
7. **Human clarity.** Next: can a player read the old card and pick the counter? Test
   the final evolution screen and the battle log with real choices.

If the paths converge on the same win rate, the choices don’t matter. If one
dominates, the others are traps. The target is rock-paper-scissors with builds, not
one best stat.

## Open decisions

- **Meaningful turn:** any earning action (edit, passing test, commit, big delete),
  or only a commit? Edits are frequent; a commit-only trigger is rarer and more
  special.
- **Rest turns:** should a friend card appear on a rest, or only on demand?
- **Long-turn bonus:** +1 XP for a commit/100+ line deletion, or a flat XP per battle?
- **Evolution frequency:** 8, 10, 12 XP, or a fixed number of battles?
- **Package values:** Power may need `+2 PWR, +1 TMP` instead of GRD; the sim had it
  slightly behind Guard/Tempo.
- **Trait acquisition:** first time you pick a path, or only at the 3rd/6th stage?
- **Grit:** automatic +1 from deletes, or a fourth package when deletes dominate?
- **Trait slots:** two or three? More traits, more build identity; too many, too
  much to read.
- **Rival source:** wild cast only, friend cards only, or both? Both is stronger.
- **Loss XP:** 1 XP, or 0 with a consolation trait? Losing should not feel punishing.
- **Stage visuals:** reuse base/grown/radiant at evolutions 3 and 6, or add
  build-tinted auras?
- **Brand:** “friendly rivals” / “sparring” instead of “combat.” The tone stays cozy;
  the mechanics are a duel.
- **Lineage trigger:** optional “lay a legacy egg” at max evolution, or automatic?
- **Legacy bonus:** +1 all at max (current), +1 all every evolution, or an inherited
  trait?
- **Counter hint:** show the boss’s weakness on the final evolution screen, or make
  the player read the card?
- **Legacy pet choice:** pick a species from the roster, or hatch a random candidate?
- **Active pet switching:** can the player switch back to a retired pet, and does its
  XP resume?
- **Starter:** choose one of four type starters, or let the project seed one?
- **Save migration:** the current 18/18 roster becomes the rival pool; the active pet
  starts a new bond. Keep the old save available.
