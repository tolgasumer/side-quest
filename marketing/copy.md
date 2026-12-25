# Copy bank

Drafts for launch posts, directory blurbs and profiles. Replace the name if the
project is renamed (see [naming.md](naming.md)). Keep the plain, friendly tone
of the game.

## One-liners

- **Short:** Your coding work feeds a slot-machine pet.
- **With proof:** Work turns feed one pet, play a three-reel boss fight, and drop charms. Free, local, zero tokens spent on play.
- **With the differentiator:** A real tiny game for Claude Code and OpenCode: 20-boss cycles, 16 charms, shareable field cards and duels.

## Taglines (60 characters max)

- `A work-fed slot-machine pet for Claude Code` (43)
- `Work-fed pet game with slot-machine boss fights` (47)
- `Your coding work feeds a slot-machine pet` (41)
- `One pet, one boss, three reels, zero tokens` (43)

## GitHub description

`A tiny work-fed pet game for Claude Code and OpenCode. One pet, one charm, one boss, three reels; local only, no tokens spent on play.`

## X / Bluesky launch post

> I built Vibe Pets: a tiny game for Claude Code and OpenCode.
>
> Your edits, tests and commits level up one pet. Each work turn plays a slot-machine boss fight with trigger chips, FINAL SPIN and jackpot triples. Bosses drop charms. One slot: equip, fuse, or redraw.
>
> Local, MIT, zero tokens spent on play.
>
> [15–30 s clip] [link]

Follow-up thread ideas:

- "The part I like most: every drop shows the average spin and the real win chance against the boss. It took a small DP over hits needed, counted spins and spins left."
- "I found a bug where the three reels were not independent: hashing `seed:reel:0/1/2` made all-hit and all-miss rolls far too common. One suffix fixed it."
- "The whole game is a static HTML duel page and a few local hooks. No server, no accounts, no network while you play."
- "Share your pet: `/card` prints a field card, `/pets duel` sends a replayable duel link."

## Show HN

**Titles (under 80 chars, plain words, no hype):**

- `Show HN: Vibe Pets – a work-fed slot-machine pet for Claude Code and OpenCode` (77)
- `Show HN: Vibe Pets, a tiny work-fed game for Claude Code` (56)

**Rules check:** link the repo or a playable sample, not the landing page. Use
a plain title with no exclamation marks or hype. Post when you can stay for
hours (aim for a weekday morning US Pacific). Never ask for votes or comments.
Write the first comment and all replies yourself; HN bans generated or
AI-edited text.

**First comment outline (write it in your own words):**

1. Who you are and what you built, in one or two lines.
2. Why: long coding sessions, wanting a small game that only rewards real work,
   and why existing desk-pet plugins were not the kind of game you wanted.
3. How it works: hooks turn edits/tests/commits into work XP; the engine is
   deterministic and local; each work turn plays one full slot-machine boss
   fight; one charm slot with equip/fuse/redraw; exact win-chance and average
   spin previews; shareable card and duel pages.
4. Privacy and cost: no model calls, no network during play, no tokens spent on
   the game, one local save, MIT.
5. Honest rough edges: the OpenCode Desktop GUI API is experimental; work is
   read from hook events after a turn; it is a small game, not a productivity
   tool.
6. What you want feedback on: first-run clarity, charm choices, the slot stage,
   and any bugs on Windows/macOS/Linux.

## Reddit

Read the subreddit rules the day you post. Disclose that you made it. Use a text
post with the clip or gallery image, not a bare link. Answer questions.

### r/ClaudeAI (Rule 7 project showcase)

Allowed when it was built with Claude/for Claude, is free to try, is described
in detail, uses minimal promo language and has no referral links. Feed posts
need OP karma above 100; otherwise use the weekly showcase megathread.

Draft outline:

- Title: "I built a tiny slot-machine pet game that grows while you work in Claude Code"
- What it is: one pet, one boss, three reels; each work turn plays a full boss
  fight and can drop a charm; equip/fuse/redraw; Evolve at Lv.15.
- How I built it with Claude Code: hooks, the shared engine, the Desktop GUI
  and the static card/duel pages.
- What is free: everything; MIT; no tokens spent on play; local save.
- Link: repo or living docs. Ask for feedback, not votes.

### r/ClaudeCode

Use the weekly showcase thread for a simple share. A standalone "Built with
Claude Code" post must explain what you built, how Claude Code was used, what
you learned and what is rough. No bare links.

### r/opencode and r/opencodecli

On-topic OpenCode posts are welcome. Lead with the OpenCode side: server, TUI
and Desktop GUI from one shared engine and one save, `/pets` command and
`mod+alt+p`, and the same card/duel pages.

### Other communities (optional)

r/incremental_games and r/IdleGames: lead with the game design (three-reel boss
fights, luck and charm rules, exact odds), follow their self-promotion threads,
and post at most once.

## Product Hunt

- **Name:** Vibe Pets (up to 40 chars)
- **Tagline:** `A work-fed slot-machine pet for Claude Code` (43/60)
- **Description (under 500 chars):**

  > Vibe Pets turns your edits, tests and commits into XP for one tiny pet. Every work turn plays a full three-reel boss fight with charm triggers, FINAL SPIN and jackpots. Bosses drop charms; equip it, fuse it, or redraw once. Compare real average spin and win chance first. Endless 20-boss cycles, Evolve forever, shareable field cards and friendly duels. Free and MIT, local only, with no model calls and no tokens spent on play.

- **Gallery (1270×760):** slot stage with triggers; jackpot + drop compare;
  field card; duel replay; champion/Evolve moment; terminal band/pane.
- **Video:** 30–60 s YouTube link (public or unlisted, embeddable), uploaded at
  least 12 hours before launch.
- **First maker comment (outline):** what it is, why you built it, the no-token
  local design, what is experimental, and one clear question for feedback.

## Directory blurbs

- **Short (≤120 chars, for awesome-opencode YAML):** `Work-fed slot-machine pet for OpenCode and Claude Code: boss fights, charm loot, cards and duels. Zero tokens on play.` (118)
- **Awesome-list one-liner:** `A tiny work-fed pet game for Claude Code and OpenCode: three-reel boss fights, one charm slot, endless cycles, cards and duels. Local, no model calls, no tokens spent on play.`
- **Anthropic directory short description:** `One work-fed pet, one visible boss and three reels. Real work turns play a boss fight and drop charms for one slot; share cards and duels. Local and token-free play.`

## Newsletter pitch

Subject: `Local, no-token slot-machine pet for Claude Code and OpenCode`

Body: one-paragraph intro, the 13 s demo GIF/MP4 link, why it is different
(a real game, exact win-chance math, no tokens/network during play, MIT), the
repo link, and a note that the static demo card and duel need no install.
Mention the Claude Code and OpenCode install commands.

## Follow-up posts

- "What I learned launching a tiny game inside Claude Code" — traffic sources,
  what users asked for, what changed.
- "How I made a 13 second demo with Chrome headless and ffmpeg" — `tools/marketing/render.py`.
- "Mapping the real odds of a three-reel boss fight" — win-chance DP and the
  RNG independence fix.
