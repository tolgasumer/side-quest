# Demo clip storyboard

Goal: one short clip that shows the real game loop without any talking. It
should make a developer think "I want that in my terminal".

## Current clip (ready)

The repo ships a 38 second clip captured from a real Claude Code session:

- `assets/demo.gif` — 960×540, 15 fps, about 1.7 MB. README and release body.
- `assets/demo.mp4` — 1280×720, 30 fps, about 1.5 MB. Release asset, social
  posts and docs landing page (`docs/demo.mp4`).
- `docs/demo-poster.png` — poster frame at the epic drop reveal.

What happens in the clip:

1. Prompt: fix the failing test, run tests and commit. A triple lands, the
   pet earns 6 XP and takes a chunk off The Dust Bunny.
2. Prompt: add a farewell helper and test, then commit. The Dust Bunny falls,
   the pet hits Level 2, and a bonus roll drops the **epic** `Strong Copper Ball
   of Wisdom`.
3. `/pets` opens the docked pane. Press `e` to equip it. The pane refreshes with
   the equipped epic charm (Fetch + Guard, +2 power, +2 work XP, 15% hit).
4. Four more prompts (README, shout helper + test, CHANGELOG, usage doc)
   fight The Sock Goblin. It falls to a 20 damage hit, the pet hits Level 3 and
   a common `Velvet Clover of Learning` drops.
5. `/pets` opens the pane again, `f` fuses the common drop, and the pane shows
   `+1 keepsakes power` (power 10 → 11).
6. `/card` prints the real card: Lv.3, power 11, the epic charm, +1 keepsake and
   boss 3.

How it was captured, plainly:

- **Real host and plugin:** Claude Code v2.1.337 fullscreen TUI on Windows in a
  120×36 ConPTY terminal with Vibe Pets loaded from the source folder, dark
  theme. The TUI, band, docked pane, keyboard pane actions, slash commands,
  hooks and game engine all ran for real.
- **Scripted model endpoint for a repeatable demo:** A local
  Anthropic-compatible HTTP endpoint returned scripted assistant messages with
  real `tool_use` calls (`Bash` for `npm test` and `git commit`, plus `Read`,
  `Edit` and `Write`). Claude Code executed those tools for real against a tiny
  Node demo repo (a failing greet test, then small helpers, docs and commits).
  No model tokens were spent and the session can be replayed without an API key.
- **Capture and render:** ConPTY output was fed to `pyte`. Screen snapshots were
  rendered with PIL in Cascadia Mono on a 1280×720 window with a thin frame,
  then encoded with ffmpeg (H.264 MP4 and palette GIF).
- **Fixes found by testing on Claude:** The band now redraws as soon as a saved
  pet loads on a fresh start, and equip/fuse/evolve/name commands and pane
  actions save immediately instead of waiting for the next work turn.

The screenshot page https://tolgasumer.github.io/vibe-pets/#demo plays the
MP4 with the drop-reveal poster.

## Optional extra recordings

The shot list below is still useful for a shorter social cut or a clip driven
by a live model session. Do not animate a fake UI; show the real Claude Code
band or the OpenCode Desktop panel. If the clip needs editing, cut dead time
between work turns; do not change what the game shows.

## Before you record

- [ ] Run a small demo repo with a real edit, a failing test, a passing test and
      a commit ready to trigger.
- [ ] Install Vibe Pets in a clean session and choose a pet with
      `/pets pet fox` and `/pets name Mochi`.
- [ ] Use a dark terminal theme and a readable font size.
- [ ] Close other windows and notifications.
- [ ] Make the window tall enough to show the band and the pane, and wide enough
      that nothing wraps.
- [ ] Do one practice run. RNG is seeded per work turn, so a drop or triple may
      differ; keep recording until you get a clean drop reveal.

## Shot list

| Time | What happens | What the viewer sees |
|---|---|---|
| 0:00 to 0:03 | A small code edit | Claude Code edits a file, then the Vibe Pets band updates above the prompt |
| 0:03 to 0:07 | A failing test, then a passing test | XP fills, the pet levels, one boss hit lands |
| 0:07 to 0:11 | A commit, then another edit that finishes the boss | `FINISH IT`, then the boss goes down and the drop block appears |
| 0:11 to 0:15 | Open `/pets` or the panel | The charm comparison is visible: rarity, ability, verdict and fuse value |
| 0:15 to 0:18 | Equip or fuse the charm | The new power appears, or the keepsakes go up |
| 0:18 to 0:21 | A quick Evolve moment (optional if you have one ready) | The star appears and the hint shows `+10% damage forever` |
| 0:21 to 0:25 | Run `/pets duel` or `/card --link` | Cut to the browser replay on the docs page, or the saved card PNG |

If a full Evolve takes too long to set up naturally, skip it in the 20 second
clip and show it in a second, shorter clip later. Do not fake the numbers.

## Capture settings

- **Format:** MP4 or GIF, 1280×720 or 1080p, 30 fps. Keep file size under 8 MB for
  the README GIF.
- **Length:** 20 to 25 seconds for the README and horizontal posts. Cut a 9:16
  vertical version for X, Bluesky and short video.
- **Text:** add a single opening caption only if the clip needs it, for example
  "Your work feeds a pet. The pet fights bosses." Avoid captions over the game
  text.
- **Audio:** none.
- **File names:** `assets/demo.gif` for the README and `assets/demo.mp4` for
  posts and the release.

## Where the clip goes

1. Top of `README.md`, right under the badges.
2. GitHub release body for `v0.1.0`.
3. First line or reply of every launch post.
4. Docs landing page if it fits nicely above the fold.

## README line after recording

Add this under the badges:

```md
![Vibe Pets demo: a work turn, a charm drop and the pet panel](assets/demo.gif)
```

## Alt text for social posts

"A terminal session shows a small pet band while code is edited. The pet hits a
boss, the boss drops a charm, and a panel compares the new charm with the one
equipped. A browser duel replay plays at the end."

## Launch checklist for the clip

- [ ] Real band or panel visible from the first second.
- [ ] At least one boss hit, one drop and one charm decision shown.
- [ ] No personal project names, tokens, or private paths in frame.
- [ ] Fits under 8 MB as a GIF.
- [ ] Vertical cut exported for social.
- [ ] Uploaded and embedded in the README and release notes.
