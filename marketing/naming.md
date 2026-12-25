# Name research

Checked 2026-12-25. Availability was checked against the public npm registry
(package name lookup) and GitHub repository search (`<name> in:name`), plus a
quick DNS check for `.com`, `.dev` and `.app` domains. These are snapshots, not
legal or trademark clearance: check the USPTO/EUIPO and confirm the domain and
npm name before buying or announcing anything.

## Why consider a change

"Vibe Pets" collides in search with:

- `vibepets.dev` — an existing "VibePets" AI coding pet for VS Code, Cursor and Windsurf.
- `uppinote20/claude-pets` — a pixel pet that lives in a Claude Code pane.
- several `vibe-pet` repos (Seeed hardware pet, a macOS notch app, etc.).
- "vibe coding" phrasing that dates quickly and says nothing about the game.

The product's real hook is a **slot-machine boss fight fed by coding work**, so a
name that hints at reels/slots + a pixel pet, or at work + pet, will be easier to
remember and search for.

## Criteria

1. Available as an npm package and ideally as a GitHub repo; a free `.com` or
   `.dev` is a bonus.
2. Easy to say and spell, short, no awkward hyphen in the spoken form.
3. Plain, friendly English; fits the Cartridge + Field Card look.
4. Hints at the game (slot/reel/boss/charm/pet/work), or is distinctive enough
   to own through a tagline.
5. No obvious clash with existing games, gambling apps or coding tools.

## Shortlist

| Name | npm | GitHub repos in name | Domain notes | Fit |
|---|---|---|---|---|
| **SlotSprite** (`slotsprite` / `slot-sprite` free) | Free | 0 | `.com`, `.dev`, `.app` had no DNS records | Best. "Slot" + "sprite" (pixel pet) says slot machine + game art; short, distinctive, easy to spell. Tagline: "A work-fed slot-machine pet for Claude Code and OpenCode." |
| **ReelSprite** (`reelsprite` / `reel-sprite` free) | Free | 0 | `.com`, `.dev`, `.app` had no DNS records | Very close second. "Reels" ties to the three reels and the game's terms; slightly less direct than "slot" and might read as video/fishing first. |
| **Charmkin** (`charmkin` free) | Free | 0 | `.com` resolves (taken); `.dev`, `.app` had no DNS | Cutest brand; "charm" is a core system and "-kin" makes it a creature. Less obvious that it is a slot game or work-fed; needs the tagline to carry the meaning. |
| **ShiftPet** (`shiftpet` free) | Free | 0 | `.com` taken; `.dev`, `.app` had no DNS | Clear "pet for your work shift"; friendly and plain. Could read as the Shift key or shift work; doesn't hint at reels/slots. |
| **BossReel** (`bossreel` free) | Free | 0 | `.com` taken; `.dev`, `.app` had no DNS | Boss + reel; direct for players, but "reel" is ambiguous without context. |
| **SpinPaw** (`spinpaw` free) | Free | 1 (an unrelated casino repo) | `.com` taken; `.dev`, `.app` had no DNS | Cute and spin/paw is memorable; more casino-flavoured and has a small repo collision. |

Names rejected because of collisions: `ReelPets` (1 GitHub), `ReelPaw` (1),
`PawSlot` (2), `PawSpin` (1), `ReelKin` (6), `PetShift` (1), `Shiftling` (3),
`Deskling` (52), `Slotling` (13), `JackPaw` (9), `ReelPet` (3), `ReelBoss` (1),
`JackPets` (6), `Workling` (37 + older npm uses), `Taskling` (npm published),
`ClaudePets` (npm published as `claude-pets`).

## Recommendation

1. **SlotSprite** — best combination of relevance, distinctiveness and clean
   checks. Package `slotsprite`, repo `slotsprite` (or `slot-sprite`).
2. **ReelSprite** — safest alternative if "slot" feels too casino-like.
3. **Charmkin** — pick this if the goal is a more brandable, less literal name
   and you are happy to teach the slot-machine angle through the tagline.
4. **ShiftPet** — pick this if the work-shift angle matters more than the slots.

Suggested taglines to test with the name:

- SlotSprite: "A work-fed slot-machine pet for Claude Code and OpenCode."
- ReelSprite: "Three reels, one pet, one boss — fed by real coding work."
- Charmkin: "A tiny work-fed pet game with slot-machine boss fights."
- ShiftPet: "Your coding work feeds a slot-machine pet."

## If a new name is chosen

The game is unreleased, so rename cleanly rather than carrying aliases. Checklist:

- [ ] GitHub repo rename (`gh repo rename <new-name>`, or the repo Settings page). GitHub keeps old URL redirects, but update the homepage, description, topics and social preview.
- [ ] `package.json` `name`, `keywords`, `homepage`, `repository`, `bugs`; `plugins/vibe-pets/.claude-plugin/plugin.json` `name`/`displayName`/`description`; root `.claude-plugin/marketplace.json` `name`/`owner`/description; install commands in README, plugin README, OpenCode README, landing page and marketing copy.
- [ ] OpenCode plugin ID in `opencode/src/server.ts` (`id: 'vibe-pets'`), the TUI plugin id, and the RPC id; the `/pets` and `/card` commands stay the same. Save key can stay `save-v2`; no users to migrate.
- [ ] Pages URLs and share bases: `SHARE_BASE` / `DUEL_BASE` in `plugins/vibe-pets/hooks/pets/constants.ts`, absolute `og:url`/`og:image`/canonical URLs in `tools/docs/*.html`, GitHub links in READMEs and docs, `tools/build_docs.mjs` sample links, and the `homepage` in package manifests.
- [ ] Rename the plugin folder if desired (`plugins/vibe-pets` → `plugins/<new-name>`); update tsconfig paths, tests, CI, build-docs and marketplace `source`.
- [ ] Rebrand the wordmark/title in `tools/docs/template.html`, `card-template.html`, `duel-template.html`, `og.html`, `demo.html`, favicon/icon and the field-card CSS if needed.
- [ ] Re-run `python tools/marketing/render.py`, rebuild docs (`node tools/build_docs.mjs --check`), run all tests, push and confirm Pages deploy.
- [ ] Re-check `npm publish` under the new name (the old `vibe-pets` package has not been published).
