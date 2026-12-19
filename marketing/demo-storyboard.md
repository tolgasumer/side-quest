# Demo clip storyboard

Goal: one short clip that shows the real game loop without any talking. It
should make a developer think "I want that in my terminal".

## Current clip (ready)

The repo already ships a 30 second clip in `assets/`:

- `assets/demo.gif` — README and release body.
- `assets/demo.mp4` — release asset and social posts.

It shows a real seeded game session from the shared engine: a triple, a finish
line, a mythic first drop, `/pets equip`, a Fury triple-style hit, a second boss
kill, a common drop fused for keepsakes, a third boss kill and `/card`. Each
frame is drawn by `tools/render_demo.py` from `tools/demo-trace.json`, which
`tools/demo_capture.ts` writes from real engine turns.

It is an animation of real game turns, not a screen recording of Claude Code or
the OpenCode window. The shot list below is the upgrade path if you want a
capture from a live host window. Replace the two files in `assets/` when you
do.

## Optional live capture

Record the real Claude Code band or the OpenCode Desktop panel. Do not animate a
fake UI. If the clip needs a little editing, cut dead time between work turns;
do not change what the game shows.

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
