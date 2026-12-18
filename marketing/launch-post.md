# I built a tiny work-fed pet game for Claude Code and OpenCode

I spend a lot of my day inside Claude Code and OpenCode. Most of what I get back
is a diff, a test result and a terminal full of logs. I wanted something small
and warm in that loop, something that gave the work a little shape without
costing tokens or calling another model.

So I built Vibe Pets.

## How it works

Your work is the clock. When a turn does something real (an edit, a failing
test, a passing test, a commit or a big delete), your pet earns XP and takes one
swing at the current boss. Each swing rolls three times. A hit deals your full
power, a miss does nothing and three hits deal 3x damage.

Defeated bosses drop a random charm. You have one charm slot. You can equip the
drop, fuse it into permanent power, or discard it. That is the whole item
system: no inventory, no second currency, no pet collection.

The rest grows from there:

- The pet levels on its own and changes form at levels 5, 10 and 15.
- At Elder Lv.15 you can Evolve. Your level resets, your level power is saved for
  good, and you gain a star that gives +10% damage forever. You can do it as
  many times as you like.
- Bosses run in endless 20 boss cycles. Every fifth boss is an elite. Every
  twentieth is a champion, including The Last Treat, with extra HP and a special
  drop. Every new cycle raises boss HP and charm tiers. There is no final boss.
- Charms come from 16 accessories and 8 abilities, with rarity stats, a second
  ability on epic and mythic drops, and mythic boons. Names match the stats, so
  a Strong Copper Bell really does add power.
- A boss escapes after 5 counted rolls and you try it again. Your pet never dies.
- You can duel a friend's pet on the same boss with the same rolls. It is
  friendly, unranked and works from a code you send however you like.

## What it costs and what it does not do

Vibe Pets is free, open source and MIT.

It makes no model calls and no network requests while you play. The game logic
is a small local plugin with a save file. There are no accounts, no leaderboard
servers, no play tokens and no analytics inside the game.

The only network touch points are the ones you choose: opening a shared card or
duel link on GitHub Pages, or saving a card as a PNG in your browser.

## Why the loop is built this way

I tried a few versions before this one. Some had classes, collections,
retirement and a second currency. They were fun to design and bad to play during
real work: too many menus, too much to manage, and the game started to feel like
another task.

The version I kept is much smaller:

- One pet.
- One charm slot.
- One boss.
- Three rolls per work turn.

That was enough to make every work turn feel a little different. A charm with
Wild changes your first roll every time. Mark makes a single hit count twice.
Jingle turns a triple into four hits. A Bounty mythic is worth more when fused.
When a drop appears and the pane says UPGRADE or MIXED, you have a real choice:
equip it for the ability, or fuse it for the long game.

The endless part was important too. A game tied to finishing a boss list has an
end date. With 20 boss cycles, champions, charm tiers and uncapped Evolve, there
is always a next goal visible in the band and the card.

## A real turn

```text
Mochi the Fox · Lv.3 · power 9
HIT 9 · The Red Dot 43/52 · +1 XP
MISS · The Red Dot 43/52 · +1 XP
TRIPLE! HIT 36 · CHARM: triple x4 · The Red Dot 7/52 · +1 XP
```

And a few turns later:

```text
Boss down: The Red Dot! Next: The Paper Bag
New MYTHIC charm: Mighty Iron Bell of the Star
Jingle: triples deal 4x damage
Wild: the first roll is always a hit
Giant: triples deal +1x damage
```

## Where it runs

- **Claude Code 2.1.299+**: a plugin with a band above the prompt, a pet pane,
  `/pets` commands, `/card` and duels.
- **OpenCode V2 2.5.1+**: the same save and engine with a server, terminal TUI
  and a Desktop GUI.

Install for Claude Code:

```text
/plugin marketplace add tolgasumer/vibe-pets
/plugin install vibe-pets@vibe-pets-market
```

Install for OpenCode:

```sh
opencode plugin add vibe-pets
```

## Try it and tell me what you think

It is version 0.1.0, and I would love feedback from people who actually work in
these tools all day.

- What makes the first 10 minutes fun, and what slows them down?
- Does boss 20 feel like a milestone? What about boss 100?
- Which charm abilities feel great, and which feel like filler?
- Would you use duels with a coworker, or is the card the better share?

The code, docs, a sample card and a sample duel are here:

- Source: https://github.com/tolgasumer/vibe-pets
- Docs and samples: https://tolgasumer.github.io/vibe-pets/
- Issues and ideas: https://github.com/tolgasumer/vibe-pets/issues

If it makes your workday a little nicer, a star helps other developers find it.
And if you get a mythic drop, post the card.
