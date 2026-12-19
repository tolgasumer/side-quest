# Vibe Pets launch plan

A small plan to get Vibe Pets in front of developers who use Claude Code and
OpenCode. Keep it simple: make the release easy to try, show the real game,
then share it in the places those developers already hang out.

## What we are launching

- **Name:** Vibe Pets
- **One line:** Your coding work feeds a pet that fights bosses and drops loot.
- **Who it is for:** people who use Claude Code or OpenCode, plus developers who
  like small idle games and playful terminal tools.
- **Price:** free, open source, MIT.
- **Why it is different:** one pet, one charm, one boss, three rolls. Local only,
  no model calls, no network during play, no tokens spent on the game.
- **Links:** [GitHub](https://github.com/tolgasumer/vibe-pets) ·
  [docs](https://tolgasumer.github.io/vibe-pets/) ·
  [sample card](https://tolgasumer.github.io/vibe-pets/card.html) ·
  [sample duel](https://tolgasumer.github.io/vibe-pets/duel.html)

## Launch status (2026-12-19)

Live now:

- Public repo: https://github.com/tolgasumer/vibe-pets
- Docs, card and duel pages: https://tolgasumer.github.io/vibe-pets/
- Release `v0.1.0`: https://github.com/tolgasumer/vibe-pets/releases/tag/v0.1.0
- Demo clip: a real Claude Code capture in `assets/demo.gif` (in the README and
  release) and `assets/demo.mp4` (attached to the release and played on the docs
  landing page)
- Claude Code marketplace install was tested from the public repo:
  `/plugin marketplace add tolgasumer/vibe-pets` then
  `/plugin install vibe-pets@vibe-pets-market` installs and enables version
  0.1.0
- Real Claude Code TUI session tested end to end (band, docked pane, `e`/`f`
  pane actions, `/card`). This found and fixed two bugs: the band now redraws
  once a saved pet loads on a fresh start, and command/pane actions save right
  away.
- GitHub Discussions is on, issue forms and PR template are in place, and
  `.github/FUNDING.yml` points at GitHub Sponsors and Ko-fi
- Plugin folder has its own `README.md` and passes `plugin validate --strict`

Manual gates left (need your account):

1. **Publish npm.** Run `npm login`, then `npm publish` from the repo root. This
   turns on `opencode plugin add vibe-pets`. The machine is not logged in yet.
2. **Submit to Anthropic's plugin directory.** Open
   https://claude.ai/directory/manage with a paid Claude plan and a connected
   GitHub account, pick **Plugin bundle**, enter repository
   `tolgasumer/vibe-pets`, plugin path `plugins/vibe-pets` and branch `main`.
   Then validate and submit for review. The portal accepts the directory terms
   for you, so this needs your account.
3. **Fresh install check** in OpenCode once npm is live.
4. **Optional:** record a shorter social cut from the clip, or re-record with a
   live model session instead of the scripted local endpoint. The shot list in
   `demo-storyboard.md` still applies.

## Release gates

Finish these before announcing anything.

- [x] Make the GitHub repo public.
- [x] Enable GitHub Pages with GitHub Actions as the source and deploy `docs/`.
- [ ] Publish the npm package: run `npm login`, then `npm publish` from the repo
      root. This turns on `opencode plugin add vibe-pets`. The machine is not
      logged in to npm yet.
- [ ] Submit the plugin to Anthropic's plugin directory (see the steps above).
- [x] Record the 38 second demo clip in a real Claude Code window, add it to the
      README and attach it to the GitHub release.
- [x] Test the Claude Code marketplace install from the public repo.
- [x] Test the plugin end to end in a real Claude Code TUI session.
- [ ] Test a fresh install in OpenCode once npm is live.
- [x] Create the GitHub release `v0.1.0`:
      https://github.com/tolgasumer/vibe-pets/releases/tag/v0.1.0
- [x] Check that the docs, card and duel pages open on the public Pages URL.
- [x] Add clickable previews for the docs, card and duel pages (Open Graph and
      card meta tags).
- [x] Add the plugin folder README and validate the plugin folder with strict
      checks for the directory submission.
- [ ] Check that the support links still work in a browser (GitHub Sponsors is
      live; Ko-fi blocks scripted checks, so open it once by hand).

## Message

Lead with the game, not the tech.

- **Short:** Your commits feed a pet. The pet fights a boss. Bosses drop charms.
- **Proof it costs nothing:** the game makes no model calls and no network
  requests while you play. Zero tokens.
- **Proof there is depth:** endless 20 boss cycles, a champion every cycle,
  charm tiers, mythic boons and repeatable Evolve with no cap.
- **Proof it is social:** share a card or a duel replay link, and save either as
  a PNG.
- **Tone:** warm, plain and honest. Avoid the word "addictive" in public copy.

## Channels

| When | Channel | What to post | File |
|---|---|---|---|
| Launch day | GitHub release + Claude Code and OpenCode communities | Release notes and demo clip | `release-notes-v0.1.0.md` |
| Launch week, day 1 | Hacker News | Show HN post and first comment | `launch-copy.md` |
| Launch week, day 2 | Reddit: Claude and coding subs | Tailored post with clip | `launch-copy.md` |
| Launch week, day 2 | X and Bluesky | 20 second clip and install line | `launch-copy.md` |
| Launch week, day 3 | Reddit: incremental and terminal subs | Different angle: the loot and endless cycles | `launch-copy.md` |
| Launch week, day 4 | Product Hunt | Clip, tagline and first comment | `launch-copy.md` |
| Launch week, day 5 | Discords and small communities | Short note, ask mods first | `launch-copy.md` |
| Week 2 | Awesome lists and plugin directories | Submit the repo and plugin | `launch-copy.md` |
| Week 2 | Newsletters and creators | Short personal pitch | `launch-copy.md` |
| Week 2 to 4 | Dev blog | Launch story and what players taught us | `launch-post.md` |
| Ongoing | GitHub and social | Monthly update, player cards, new milestones | — |

## Launch rules

1. Show, do not tell. Lead with the clip or a real sample card.
2. Write one post per community. Do not paste the same text everywhere.
3. Reply to every comment for the first 6 hours.
4. Ask for feedback, not stars. "What would make boss 20 more fun?" works better
   than "please star".
5. Never fake gameplay in the clip. Record the real band or panel.
6. Keep no-network promises exact: no model calls and no network while you play.
   Shared Pages links and PNG saving happen only when the player asks for them.

## Ads and budget

**Do not buy ads at launch.**

Vibe Pets is free and MIT, with no server costs and no revenue per player. Paid
ads for a niche developer plugin usually cost more than the value they bring in,
and developer audiences are hard to reach with generic ads.

Spend the launch budget on time, not clicks:

| Stage | Budget | What to do |
|---|---|---|
| Launch to week 4 | $0 | Owned posts, demo clip, community replies, newsletter pitches |
| After retention shows up | $200 to $1,000 test | One sponsored developer newsletter slot with a clear link and a good clip |
| Later, only if people ask | Small | Keep the game free; support stays optional through Ko-fi and GitHub Sponsors |

Do not put ads inside the plugin.

## How to measure

Vibe Pets has no in-game telemetry, and that is on purpose. Use public signals:

- GitHub stars, forks, watchers and repo traffic from Insights.
- npm downloads per week once published.
- Comments, issues and feature requests that show people played past the first
  boss.
- Visits to the docs, card and duel pages from referrers.
- Shared cards and duel links people post in public.

Watch these at launch and once a week after:

| Signal | Launch week target | Why it matters |
|---|---|---|
| GitHub stars | 100 to 300 | Reach |
| npm downloads | 300 to 1,000 | Real installs |
| Issues or comments with feedback | 20+ | People played it |
| Player-shared cards or duels | 5+ | The social loop works |
| Weekly npm downloads in week 3 | Flat or growing | Retention signal |

If retention looks healthy after two to four weeks, test one paid newsletter
slot. If it does not, fix the first 10 minutes of play before spending money.

## Demo clip

The current clip is in `assets/` and mirrored for the docs page:

- `assets/demo.gif` — 960×540, 15 fps, 38 seconds, about 1.7 MB. Embedded at the
  top of `README.md`.
- `assets/demo.mp4` — 1280×720, 30 fps, about 1.5 MB. Attached to the release and
  played on the docs landing page.
- `docs/demo.mp4` and `docs/demo-poster.png` — landing page video and poster.

It is a real capture of **Claude Code v2.1.337** with Vibe Pets loaded, not an
animation. The TUI, band, docked pane, `e`/`f` pane actions, `/card` output,
hooks and the real game engine all ran live in a ConPTY terminal.

To keep the clip repeatable and free of model cost, the demo repo's prompts and
tool calls came from a local scripted Anthropic-compatible endpoint. Claude Code
still executed the real tools (npm test, git commit, Read, Edit, Write) against
the demo repo. No model tokens were spent. The full flow and setup notes are in
`demo-storyboard.md`.

## Files in this folder

- `launch-post.md` — long launch story for a dev blog or GitHub discussion.
- `launch-copy.md` — ready posts for HN, Reddit, X, Bluesky, Product Hunt,
  Discords and newsletters.
- `demo-storyboard.md` — shot list and recording tips for the demo clip.
- `release-notes-v0.1.0.md` — GitHub release body.
