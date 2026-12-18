# Launch copy

Ready to paste posts for each place. Replace `[clip]` with the demo clip or a
link to it, and keep the tone plain. Read each community's rules before posting;
if a subreddit or Discord does not allow self-promotion, ask the mods first or
skip it.

Always check that the public links work before posting:

- https://github.com/tolgasumer/vibe-pets
- https://tolgasumer.github.io/vibe-pets/
- https://tolgasumer.github.io/vibe-pets/card.html
- https://tolgasumer.github.io/vibe-pets/duel.html

---

## Hacker News — Show HN

**Title (68 chars):**

```text
Show HN: Vibe Pets – a work-fed pet game for Claude Code and OpenCode
```

**URL:** https://github.com/tolgasumer/vibe-pets

**First comment:**

```text
Hi HN, I built Vibe Pets, a small local game for Claude Code and OpenCode.

The idea: edits, tests, commits and big deletes earn XP and land one boss hit
per work turn. Each turn rolls three times. Defeated bosses drop a random
charm. You have one slot, so every drop is a choice: equip it for its ability,
fuse it into permanent power, or discard it.

Two things I cared about:

- It costs zero tokens. No model calls and no network during play. It is a
  small TypeScript plugin with a save file.
- It should not end. Bosses run in 20 boss cycles with a champion every 20th,
  charms go up in tier each cycle, and Evolve at Lv.15 can be repeated forever
  for +10% damage per star.

It is free, MIT, and version 0.1.0. You can also duel a friend's pet on the same
boss with the same rolls, or share a card as a link or PNG.

[clip]

Source and install steps: https://github.com/tolgasumer/vibe-pets

I would love feedback on how the first few minutes feel, and whether the boss
cycles still feel good much later. Thanks for looking.
```

---

## Reddit

Do not post the same text in every sub. Pick the angle that fits, and wait at
least a day or two between posts. Always include the clip and the install steps.

### r/ClaudeAI

**Title:** I made a tiny local pet game for Claude Code that costs zero tokens

```text
I spend all day in Claude Code and wanted something small and warm in the loop
that did not call another model or burn tokens.

Vibe Pets turns edits, tests, commits and big deletes into XP and one boss hit.
Bosses drop random charms. You have one slot: equip, fuse into permanent power,
or discard. Bosses run in endless 20-boss cycles, and you can Evolve at Lv.15
for +10% damage forever. There are no accounts and no network calls during play.

[clip]

Install:
/plugin marketplace add tolgasumer/vibe-pets
/plugin install vibe-pets@vibe-pets-market

Restart the session and type /pets.

Free, MIT, source here: https://github.com/tolgasumer/vibe-pets
Docs and live samples: https://tolgasumer.github.io/vibe-pets/

Curious what you think of the pacing: is the first charm drop fast enough, and
does the boss loop feel good after a full day of work?
```

### r/ClaudeCode

**Title:** A small work-fed pet game for Claude Code (local, no tokens spent on play)

```text
I built a Claude Code plugin that turns real work turns into a small RPG loop.

One pet, one charm slot, one boss, three rolls. Work gives XP and one attack;
bosses drop procedural charms with abilities like Wild, Jingle and Mark. Every
fifth boss is an elite, every 20th is a cycle champion, and the cycles never
end. Evolve at Lv.15 adds +10% damage forever.

No model calls and no network while playing. A save file and a band above the
prompt, plus /pets, /card and friendly duels.

[clip]

Install:
/plugin marketplace add tolgasumer/vibe-pets
/plugin install vibe-pets@vibe-pets-market

Source: https://github.com/tolgasumer/vibe-pets
Docs: https://tolgasumer.github.io/vibe-pets/

I would love bug reports or balance notes from real sessions, especially from
people working in long repos.
```

### r/ChatGPTCoding

**Title:** I built a tiny idle pet game for coding agents — one pet, one charm, zero token cost

```text
I wanted a tiny game that ran alongside my coding agent without spending tokens.
Vibe Pets watches meaningful work turns (edits, tests, commits, big deletes) and
turns them into XP and boss hits. Bosses drop charms with Diablo-style stats and
abilities. You have one slot and can equip, fuse or discard.

It runs in Claude Code and OpenCode, stays local, and has endless boss cycles so
there is always a next goal.

[clip]

Claude Code:
/plugin marketplace add tolgasumer/vibe-pets
/plugin install vibe-pets@vibe-pets-market

More: https://github.com/tolgasumer/vibe-pets

If you try it, tell me what slows you down in the first session.
```

### Reddit — OpenCode or terminal subs

Use only where self-promotion is allowed.

**Title:** Vibe Pets: a tiny work-fed pet game plugin for OpenCode (TUI + Desktop band)

```text
I made a small local game plugin for OpenCode. It shares the same save and
engine with a Claude Code plugin, but this version ships a server, a terminal
TUI and a Desktop band.

Work turns give XP and one boss hit. Bosses drop random charms with stats and
abilities; one slot, so you equip, fuse or discard. Endless 20-boss cycles,
champions, charm tiers, repeatable Evolve and friendly duels. No model calls, no
network during play, no tokens.

[clip]

Install:
opencode plugin add vibe-pets

Source: https://github.com/tolgasumer/vibe-pets
Docs: https://tolgasumer.github.io/vibe-pets/
```

### r/incremental_games

**Title:** Vibe Pets – a work-fed idle RPG where your commits fight bosses (free, open source)

```text
I built a small incremental game that runs inside Claude Code and OpenCode. Real
work turns (edits, tests, commits) are the clock: they earn XP and attack the
current boss with three rolls.

The part I think this community might like:

- Procedural charms: 16 bases, 8 abilities, rarity stats, mythic boons.
- One slot, so every drop is equip vs fuse.
- Endless 20-boss cycles with a champion each cycle and no final boss.
- Charm tiers rise every cycle, and Evolve at Lv.15 gives +10% damage forever.
- Bosses escape after 5 counted rolls and you rematch. The pet never dies.

No ads, no second currency, no tokens, no network while playing. Free and MIT.

[clip]

Source and install: https://github.com/tolgasumer/vibe-pets
Docs and samples: https://tolgasumer.github.io/vibe-pets/

I would love balance feedback, especially on how the loop feels from boss 20 to
boss 100.
```

---

## X / Twitter

Post the clip first, then this text, or use as a reply.

```text
Your commits feed a pet. The pet fights a boss. Bosses drop charms.

Vibe Pets is a tiny local game for Claude Code and OpenCode.
One pet, one charm, one boss, three rolls.
No tokens, no network during play.

Free and open source ↓
https://github.com/tolgasumer/vibe-pets
```

**Short thread (optional):**

```text
1/ I built a small work-fed pet game for Claude Code and OpenCode. Real work turns give XP and one boss hit. Three rolls per turn.

2/ Bosses drop random charms: 16 bases, 8 abilities, mythic boons. One slot. Equip it, fuse it into permanent power, or discard.

3/ Bosses run in endless 20-boss cycles. Every 20th is a champion. Evolve at Lv.15 gives +10% damage forever.

4/ No model calls and no network while playing. Zero tokens. Free and MIT.

[clip]

Source: https://github.com/tolgasumer/vibe-pets
```

Suggested alt text for the clip: "A developer edits code in a terminal while a small pet band shows XP, a boss hit and a charm drop, then a browser duel replay plays."

---

## Bluesky

```text
I made a tiny work-fed pet game for Claude Code and OpenCode.

Edits, tests and commits give XP and hit a boss. Bosses drop charms. One slot: equip or fuse. Endless 20-boss cycles and repeatable Evolve.

No tokens, no network during play. Free, MIT.

https://github.com/tolgasumer/vibe-pets
```

Attach the vertical clip.

---

## Product Hunt

- **Name:** Vibe Pets
- **Tagline (60 chars max):** Your coding work feeds a pet that fights bosses
- **Topics:** Developer Tools, Open Source, Games, Productivity
- **Link:** https://github.com/tolgasumer/vibe-pets
- **Description:**

```text
Vibe Pets is a tiny work-fed pet game for Claude Code and OpenCode. Edits,
tests and commits earn XP and land one boss hit per work turn. Defeated bosses
drop procedural charms; equip one in your single slot or fuse it into permanent
power. Bosses run in endless cycles with champions, and Evolve adds +10% damage
forever. No model calls, no network while playing, no tokens spent on the game.
Free and open source.
```

**First comment:**

```text
Hi Product Hunt! I built this because I wanted a small bit of joy in my coding
workflow that did not cost tokens or pull me out of the terminal.

It is one pet, one charm slot, one boss and three rolls. Your real work turns
are the clock, so the game only moves when you actually make progress on your
project. There is no death, no collection and no second currency.

The clip shows a real session: a work turn, a charm drop, the comparison pane
and a duel replay. A free install takes about ten seconds for Claude Code or
OpenCode.

I would love feedback on the first ten minutes and on how the endless boss
cycles feel. Thanks for taking a look!
```

---

## Discord and chat communities

Ask a moderator first in communities with strict rules:

```text
Hi! I made a small free pet game plugin for Claude Code and OpenCode called Vibe
Pets. It turns real work turns into XP and boss hits, with random charm drops
and friendly duels. No token cost and no network while playing. Would it be okay
to share it here? Happy to answer questions first.
```

If they say yes:

```text
Vibe Pets is a tiny work-fed pet game for Claude Code and OpenCode. One pet, one
charm, one boss, three rolls. Endless boss cycles, mythic charm drops, repeatable
Evolve, and duels with friends. Free and MIT.

[clip]
Install and source: https://github.com/tolgasumer/vibe-pets
Docs and samples: https://tolgasumer.github.io/vibe-pets/
```

---

## Awesome lists and directories

Open a normal pull request or follow the repo's submission form. Keep the entry
to one line that matches the list's style:

```text
- [Vibe Pets](https://github.com/tolgasumer/vibe-pets) - A tiny work-fed pet game for Claude Code and OpenCode: one pet, one charm, one boss and three rolls.
```

Search GitHub for current lists before submitting:

- Claude Code plugin and marketplace lists.
- OpenCode plugin lists.
- Incremental and idle game lists.
- Terminal game lists.
- Developer tool "fun" lists.

Only submit to lists that accept games or plugins. Do not open low-effort PRs.

---

## Newsletter and creator pitch

Send only to people who cover Claude Code, OpenCode, terminal tools, idle games
or fun dev tools. Personalize the first line. Keep it short.

**Subject:** A tiny zero-token pet game for Claude Code and OpenCode

```text
Hi [name],

I like how you cover [specific topic or post]. I built a free open source plugin
called Vibe Pets that might be a good fit for your readers.

It turns real work turns in Claude Code and OpenCode into XP and boss hits, with
random charm drops, endless boss cycles and friendly duels. It makes no model
calls and no network requests during play, so it costs zero tokens.

20 second clip: [clip link]
Source and install: https://github.com/tolgasumer/vibe-pets
Docs and samples: https://tolgasumer.github.io/vibe-pets/

Happy to answer questions or send more details. Thank you for reading.
```

---

## Dev.to or Hashnode post

Use `launch-post.md` as the body. Suggested tags:

```text
claude-code, opencode, gamedev, opensource
```

Suggested canonical URL if you also publish on your own site: your blog URL.

---

## Follow-up post after 2 to 4 weeks

Title idea: **What players taught me about a work-fed pet game**

Share real, permission-safe lessons only:

- What people found confusing in the first minute and what changed.
- Which charm abilities people loved and which were ignored.
- Balance changes based on feedback.
- One or two player cards or duel stories if they agreed to be featured.
- Updated install commands and next goals.

Do not invent numbers or testimonials.
