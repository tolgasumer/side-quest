# Side Quest marketing plan

Last updated: 2026-12-25. The name is **Side Quest**; the rename is applied
across the package, plugin ids, folder, docs links, social cards and demo. The
name research history is in [naming.md](naming.md).

## What we are launching

- **One line:** Your coding work feeds a slot-machine pet. Bosses drop charms; one slot to equip, fuse or redraw.
- **Who it is for:** people who use Claude Code or OpenCode, plus developers who like small games, pixel art and playful terminal tools.
- **Why it is different:** it is a real game (three-reel boss fights, 16 charms, 8 abilities, mythic boons, endless 20-boss cycles, repeatable Evolve, shareable field cards and duels), not only a pet that reacts. It is local only, makes no model calls, makes no network request during play and spends no tokens on the game. MIT licensed.
- **Name:** Side Quest. A side quest is a small game you play alongside the real thing — it fits a work companion. Lead with the slot-machine boss fight and the "work-fed" hook; the copy drafts in [copy.md](copy.md) use the name.
- **Links:** [GitHub](https://github.com/tolgasumer/side-quest) · [living docs](https://tolgasumer.github.io/side-quest/) · [sample card](https://tolgasumer.github.io/side-quest/card.html) · [sample duel](https://tolgasumer.github.io/side-quest/duel.html)

## Status

Done in the repo:

- README, plugin README, OpenCode README and living docs updated with the current game.
- README hero loop: `docs/demo.gif` (13 s, 720 px, 12 fps) and `docs/demo.mp4` (960×600), plus `docs/demo-poster.png`.
- Living docs have a **Watch a work turn** section that plays `docs/demo.mp4` (muted, looping) with the MP4 link.
- Social images: `docs/og.png` (1200×630) and `docs/social-preview.png` (1280×640). Landing, card and duel pages use `og.png`, `summary_large_image`, image width/height/alt, canonical URL, favicon and theme colour.
- Source files for the media are in `tools/marketing/` (`og.html`, `demo.html`, `render.py`). Re-run `python tools/marketing/render.py` after copy or brand changes.
- GitHub description fixed to "one pet, one charm, one boss, three reels".
- OpenCode install points at `opencode plugin add github:tolgasumer/side-quest` until npm is published.

Manual gates (need the account owner):

1. **Publish to npm** — `npm login`, then `npm publish` from the repo root; check `opencode plugin add side-quest` on a clean machine. Consider waiting for the final name so the package is not published twice.
2. **Anthropic plugin directory** — claude.ai/directory/manage → Submit new → Plugin bundle; repository `tolgasumer/side-quest`, plugin path `plugins/side-quest`, branch `main`. Requires a paid Claude plan. Validate locally first.
3. **GitHub social preview** — repo Settings → Social preview → upload `docs/social-preview.png`.
4. **Anthropic directory + community listings** — submit after the name decision and the launch assets are final.
5. **Fresh install checks** — Claude Code marketplace install and OpenCode GitHub install from a clean environment.

## Asset kit

| Asset | Status | File | Specs / where it goes |
|---|---|---|---|
| README loop | Done | `docs/demo.gif` | 13 s, 720×450, 12 fps, ~870 kB; top of README, links to `demo.mp4` |
| Demo MP4 | Done | `docs/demo.mp4` | 960×600, 13 s, 12 fps, ~300 kB; docs section, release attachment, posts |
| Demo poster | Done | `docs/demo-poster.png` | 960×600; video poster, fallback image |
| Social / OG image | Done | `docs/og.png` | 1200×630; `og:image` and `twitter:image` on landing, card and duel pages |
| GitHub social preview | Image done, upload manual | `docs/social-preview.png` | 1280×640, under 1 MB; repo Settings → Social preview |
| Screenshot gallery | To build | — | 1270×760 × 5–6 for Product Hunt: slot stage, jackpot + compare, field card, duel, Evolve/champion, terminal pane |
| Vertical clip | To build | — | 15–30 s 9:16 with burned captions for Shorts/Reels/X; cut from `demo` or screen capture |
| Real Claude Code clip | Optional | — | A 15–30 s capture of the band/pane in a real session is good social proof for r/ClaudeCode and HN |
| Copy bank | Drafted | [copy.md](copy.md) | Taglines, Show HN, X, Reddit, Product Hunt, directories, newsletters |
| Name shortlist | Drafted | [naming.md](naming.md) | Availability checked 2026-12-25; decision pending |

Media notes:

- The earlier 38 s Claude Code demo and launch drafts were removed in `58270da`. The old clip predates the slot stage, redraw, win chance and equip refund, so do not restore it as-is. Cached search pages still show the old "rolls / discard" copy; refresh directory listings after launch.
- `tools/marketing/render.py` needs Chrome or Edge and `ffmpeg`. It starts a local server, screenshots deterministic `?t=<seconds>` frames and builds the MP4 and GIF. Pass `--only og` or `--only demo` to rebuild one group.
- If the name changes, update brand text in `tools/marketing/og.html` and `tools/marketing/demo.html`, re-run `render.py`, then update the links and meta tags in the docs templates.

## Channels, ranked by fit

| Channel | Effort | Rules beat to respect |
|---|---|---|
| **Anthropic plugin directory** | Medium, manual | Paid Claude plan; public GitHub repo; submit plugin bundle path `plugins/side-quest`; scan/review by Anthropic. Listing reaches claude.ai, Cowork and Claude Code through account sync. |
| **Community directories** | Low | [claude-plugins.dev](https://github.com/Kamalnrf/claude-plugins) auto-indexes standard plugin repos. [awesome-claude-code](https://github.com/hesreallyhim/awesome-claude-code) takes one resource per issue-form entry; needs ≥14 days of commits or 100 stars (repo is old enough now). [awesome-opencode](https://github.com/awesome-opencode/awesome-opencode) takes a PR adding `data/plugins/<name>.yaml` (tagline ≤120 chars, say OpenCode V2). [opencode.im](http://opencode.im/submit) discovers npm packages with the `opencode-plugin` keyword after publish. [claudemarketplaces.com](https://claudemarketplaces.com/submit) is a $9 optional paid listing. `ccplugins/awesome-claude-code-plugins` and ComposioHQ/awesome-claude-skills accept PRs. |
| **Show HN** | High, one day | Link the repo or a playable page (not the landing page). Title starts `Show HN:`; plain words, no hype. Put the maker comment up at once; stay in the thread for hours. Never ask for votes. Write every word yourself — HN bans generated or AI-edited posts and comments. Aim for a US-morning Pacific weekday (about 6–11 a.m. PT / 14:00–18:00 UTC). |
| **X / Bluesky** | Medium, ongoing | Native short clip (15–30 s) with captions; threads on how it works; build-in-public devlogs (RNG fix, exact win-chance math, local-only plugin design); pin the launch post. |
| **Reddit** | Medium | r/ClaudeAI: own-project posts allowed under Rule 7 when built with Claude, free to try, detailed, minimal promo, no referral links; feed posts need OP karma ≥100; weekly showcase megathread also exists. r/ClaudeCode: simple shares go in the weekly showcase thread; standalone "Built with Claude Code" posts must explain what you built, how Claude was used and what you learned; no bare links. r/opencode and r/opencodecli welcome on-topic OpenCode posts. Optional: r/incremental_games, r/IdleGames (follow their promo threads). Disclose you made it; space posts over days. |
| **Technical posts** | Medium | Publish on your own page and cross-post to dev.to with a canonical link. Strong topics: exact win-chance DP for a three-reel boss fight; the hash-seed bug that made reels correlated (and how the fix was measured); building a no-token, local-only game for two agent plugins. Share on daily.dev; pitch free-submission newsletters (e.g. Changelog News, Console, AI coding newsletters). |
| **Product Hunt** | High | Personal account. Name ≤40 chars, tagline ≤60, description ≤500, logo 240×240, ≥3 gallery images at 1270×760, YouTube video 30–60 s (public or unlisted, embeddable), maker first comment. Goes live 12:01 a.m. PT, runs all day; reply to every comment; never ask for upvotes. Schedule 2–4 days after Show HN. |
| **YouTube** | Medium | 60–90 s demo (the MP4 re-cut with captions) plus Shorts from the vertical clip; link from README and landing. |
| **Discussions / releases** | Low | Fresh GitHub release with the demo GIF and "what's new"; open a "Share your pet" discussion and invite cards and duel links. |

Skip for now: paid ads, paid directory "priority" upgrades, mass DMs, repeated Show HN posts, and posting the same link across many subreddits at once.

## Launch sequence (about 10 days)

**Days -5 to -2 — prepare**

- Decide the name; publish npm under the final name; test clean installs for Claude Code and OpenCode.
- Finalise and verify `docs/demo.gif`, `docs/demo.mp4`, `docs/og.png`, `docs/social-preview.png`; upload the GitHub social preview.
- Build the Product Hunt screenshot gallery and one vertical clip.
- Cut a fresh release with the demo and release notes.
- Submit slow listings: Anthropic directory, awesome-claude-code issue, awesome-opencode PR, claude-plugins.dev check, opencode.im (after npm).
- Seed a "Share your pet" GitHub Discussion; ask a couple of friends for a real card or duel link.

**Day 0 — Show HN + X**

- Show HN around 6–8 a.m. PT with the repo link and a written first comment; stay and answer.
- Post the 15 s clip on X and Bluesky with a short thread; pin it.

**Days 1–2 — Reddit + technical post**

- Post to r/ClaudeAI (or the showcase megathread if the account is under 100 karma), r/opencode, r/opencodecli; follow the r/ClaudeCode weekly showcase rules.
- Publish a technical post ("Exact win-chance math" or "the RNG bug") and share it on dev.to/daily.dev.

**Days 3–5 — Product Hunt + newsletters**

- Launch on Product Hunt with gallery, video and maker comment; respond all day.
- Pitch 5–8 free-submission newsletters with the one-liner, clip and repo link.

**Weeks 2–4 — follow-up**

- Post "what launch taught me / what I fixed" and ship one visible improvement from feedback.
- Reshare user cards and duels with permission; refresh stale directory copy.

## Measurement

- GitHub Insights → Traffic → referring sites (which channel sent visitors) and clones; stars, forks, issues, Discussions.
- npm weekly downloads after publish.
- Optional privacy-friendly page counter (GoatCounter or Umami) for the living docs; track video plays and copy-install clicks if available.
- Qualitative: installs, first work turns, bug reports and questions. A good first launch is 25–100 real users and a few useful reports, not a front-page hit. Track which questions repeat and fix the README or onboarding for them.
- Use UTM tags on posted landing-page links; do not use shortened links on Show HN or Product Hunt, and never use referral links.
