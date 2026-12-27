# Tools

- `build_docs.mjs` builds `docs/index.html` and the static field card. Run it with
  `--check` to typecheck, test and validate the plugin first. The docs pages
  follow the Cartridge + Field Card system in [`DESIGN.md`](../DESIGN.md); the
  bundled Jersey 15 and Atkinson Hyperlegible fonts and their OFL licenses live
  in `docs/fonts/`.
- `make_icon.py` regenerates the pet crest with Pillow.
- `make_pets.py` builds the 16×16 pet and boss sprites from the CC0 Tiny
  Creatures tiles in `tools/tiny-creatures/Tiles` and the adapted HDST fox tiles
  in `tools/hdst-fox/tiles`: PNG files under `docs/pets/`, SVG files under
  `opencode/gui/sprites/` and the generated
  `plugins/side-quest/hooks/pets/sprites.ts` data URLs. Pass `--preview sheet.png`
  to render a cast contact sheet for review.
- `sim_slots.ts` runs the balance simulation against the real engine.

## Balance simulation

The OpenCode dev dependencies include esbuild. From the repository root:

```powershell
.\opencode\node_modules\.bin\esbuild.cmd tools/sim_slots.ts --bundle --platform=node --format=esm --outfile=tools/.sim_slots.mjs
node tools/.sim_slots.mjs 2000 120
```

The output reports the average pet level, boss depth, drops and mythic count
over 2,000 sessions of 120 meaningful turns. It is a progression check, not a
win-rate check.
