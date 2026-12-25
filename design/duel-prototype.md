# Side Quest — Duel Prototype (paper, no code)

**Premise.** One companion. Work fills its bond; it evolves. The mix of work shapes its
build. `/card` prints a challenge card; a friend imports it with `/pets battle <code>`
and the duel resolves locally, with no network.

This document tests the duel math and the stance read. It does not commit to the
roster, the bond loop or the UI yet.

---

## The card

Each card shows the pet, its type and stage, four small stats, a stance **tell**, and
the owner's local record.

```
🐝 Buzz the Gale        AIR · RADIANT
PWR 8   GRD 7   TMP 9   GRT 7
tell: tricky            W 4 / L 2
```

The tell is a hint. The actual stance is hidden in the challenge code.

## The four stats

| Stat | Raised by | Role |
| --- | --- | --- |
| **PWR** Power | commits | contests the opponent's PWR |
| **GRD** Guard | edits | contests the opponent's GRD |
| **TMP** Tempo | passing tests | contests the opponent's TMP |
| **GRT** Grit | 100+ line deletions | breaks tied rounds |

A pet is built from four layers:

1. **Rarity base** — common 8, uncommon 10, rare 12, mythic 14 points spread across
   the four stats by species.
2. **Type** — +1 to its stat: Fire PWR, Earth GRD, Water TMP, Air GRT. No type chart.
3. **Stage** — grown +1 to all stats, radiant +2.
4. **Work mix** — the bond bar records which actions filled it. At each evolution,
   the dominant action adds +1 to its stat; the runner-up adds +1 to its stat. The
   pet becomes a record of how you actually work.

For the paper test, use the pre-built pets below; skip the grind.

## The stances

| Stance | Shift | Beats |
| --- | --- | --- |
| **Aggressive** | +2 PWR, −1 GRD | Tricky |
| **Guarded** | +2 GRD, −1 TMP | Aggressive |
| **Tricky** | +2 TMP, −1 PWR | Guarded |

Beating the opponent's stance adds **+1 to every round total**. The stance is a
read, not a stat check.

## The duel

Three rounds, first to two:

1. **PWR vs PWR**
2. **GRD vs GRD**
3. **TMP vs TMP**

Higher total wins the round. On a tie, higher **GRT** wins the round. If GRT also
ties, the round is a draw and scores nothing. If the match ends 1–1 with a draw, the
higher total stats wins; if still tied, the card owner (defender) wins.

No dice. The uncertainty is the hidden stance, not luck. Same-stat rounds keep the
card readable: you compare like with like, and the stance is the upset lever rather
than the whole game.

## Starting pets for the test

| Pet | Type / stage | PWR | GRD | TMP | GRT | Tell |
| --- | --- | --- | --- | --- | --- | --- |
| Cinder | Fire, grown | 8 | 5 | 4 | 4 | aggressive |
| Bloop | Water, grown | 5 | 7 | 7 | 5 | tricky |
| Fern | Earth, grown | 5 | 8 | 5 | 6 | guarded |
| Buzz | Air, radiant | 8 | 7 | 9 | 7 | tricky |

These numbers are hand-set for the duel test; the four build layers above are the
intended generation, not yet simulated. The point is to test the read, not the grind.

---

## Duel 1 — the read flips the match

**Cinder (8/5/4/4) vs Bloop (5/7/7/5).**

Cinder picks **Aggressive**; Bloop picks **Guarded**. Guarded beats Aggressive, so
Bloop gets +1.

| Round | Cinder | Bloop | Winner |
| --- | --- | --- | --- |
| PWR vs PWR | 10 | 5 + 1 = 6 | Cinder |
| GRD vs GRD | 4 | 9 + 1 = 10 | Bloop |
| TMP vs TMP | 4 | 6 + 1 = 7 | Bloop |

Bloop wins 2–1. The obvious counter to Bloop’s tricky tell was Aggressive — and
Bloop’s Guarded punished it.

Cinder instead picks **Tricky**; Bloop stays **Guarded**. Tricky beats Guarded, so
Cinder gets +1.

| Round | Cinder | Bloop | Winner |
| --- | --- | --- | --- |
| PWR vs PWR | 7 + 1 = 8 | 5 | Cinder |
| GRD vs GRD | 5 + 1 = 6 | 9 | Bloop |
| TMP vs TMP | 6 + 1 = 7 | 6 | Cinder |

Cinder wins 2–1. Same pets, same stats; the read decides.

If Bloop anticipates the Tricky and picks **Aggressive**, Bloop beats Tricky and
wins 3–0. The tell is a bluff, not a promise.

## Duel 2 — Grit turns a mirror match

**Cinder A (8/5/4/4) vs Cinder B (8/5/4/7).** Same build except Grit.

Both pick **Aggressive**.

| Round | Cinder A | Cinder B | Winner |
| --- | --- | --- | --- |
| PWR vs PWR | 10 | 10 | B (GRT 7 vs 4) |
| GRD vs GRD | 4 | 4 | B (GRT 7 vs 4) |
| TMP vs TMP | 4 | 4 | B (GRT 7 vs 4) |

Cinder B wins 3–0. Grit decides every tied round. That is either a great reason to
delete a hundred lines or a sign that Grit is too strong in mirror matches; the
paper test should decide. A softer rule is “Grit breaks only the first tied round.”

## Duel 3 — the underdog with the right read

**Fern (5/8/5/6, grown) vs Buzz (8/7/9/7, radiant).** Buzz is stronger on paper.

Fern picks **Aggressive**; Buzz picks **Tricky**. Aggressive beats Tricky, so Fern
gets +1.

| Round | Fern | Buzz | Winner |
| --- | --- | --- | --- |
| PWR vs PWR | 7 + 1 = 8 | 7 | Fern |
| GRD vs GRD | 7 + 1 = 8 | 7 | Fern |
| TMP vs TMP | 5 + 1 = 6 | 11 | Buzz |

Fern wins 2–1. The radiant pet wins comfortably if it picks **Guarded** instead
(Guarded beats Aggressive, and Buzz takes all three rounds). The stronger card is
not unbeatable; the read is the game.

---

## Simulation notes (first pass)

Before writing prose, I enumerated all 3×3 stance pairs for these pets.

- **Asymmetric rounds** (PWR vs GRD, TMP vs TMP, GRD vs PWR) made the read too
  binary: the challenger won only by hard-countering the defender’s stance; equal
  stances favored the defender, and the build was almost cosmetic. That is a coin
  flip on a hidden choice, not a game.
- **Same-stat rounds** (PWR vs PWR, GRD vs GRD, TMP vs TMP) fixed most of that.
  The card is readable, the stronger pet wins when the read is even, and the read
  is a real upset lever without erasing the build.
- **Grit is too strong in mirror matches** under “higher Grit wins every tied
  round.” A 3-point Grit lead won all 9 stance pairs against an otherwise identical
  Cinder; Grit becomes a mirror auto-win. Test “Grit breaks only the first tied
  round,” “Grit breaks only the final tie,” or a smaller tie-break.
- **The stage gap is large.** A grown pet usually needs the read to beat a radiant
  pet: in the Fern vs Buzz test, Fern won only 1 of 9 stance pairs. That can be
  satisfying (an upset) or frustrating (the stronger card is unbeatable without a
  bluff). Test both.
- **The stat gap also matters.** Against Bloop, Cinder won 2 of 9 stance pairs and
  only by hard-countering. The read is the underdog’s lever; the build is the
  favorite’s. That is the intended shape, but the favorite may be too safe.

The examples above use the same-stat version.

## What this prototype should answer

1. **Is the tell a fun bluff or a solved puzzle?** If the challenger always counters
   the tell, the card owner needs a hidden stance or a second tell.
2. **Does the stance outweigh the build too much?** If a 2-point stat gap always
   loses to a +1 edge, the collection/build layer is cosmetic.
3. **Are three rounds readable at a glance?** In a terminal, the whole duel must fit
   in a few lines.
4. **Is Grit meaningful or niche?** It only matters on ties; test whether players
   build for it.
5. **Does the work mix make you care?** The card should feel like a record of your
   week, not a random stat block.
6. **Is the card worth sharing without friends?** The game needs PvE rivals so the
   duel is fun alone; cards are the bonus.

## Playtest script

- Make six index cards from the table above.
- Each player secretly picks a stance; reveal; resolve the three rounds.
- Record: who won, whether the stance edge or the raw stats decided, and whether the
  loser wanted a rematch.
- Run ten duels. If one stance wins more than 60%, the RPS needs work. If the tell
  always decides, hide the stance. If the stats always decide, the stance is too
  weak.

## Open decisions

- **Hidden stance vs known tell.** The prototype assumes hidden stance + tell. Test
  the honest version too.
- **Three rounds vs one clash.** Three is more dramatic; one is faster.
- **Grit as tie-breaker vs a fourth round.** Grit is elegant but rare.
- **Stage bonus size.** Radiant +2 may be too strong for a grown underdog.
- **New pet source.** Legacy egg, rival adoption, or milestone candidate.
- **Brand framing.** “Friendly sparring” or “contest” instead of “combat.”
