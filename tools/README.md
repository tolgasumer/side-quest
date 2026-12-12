# Tools

## Regenerate the sprite data

`plugins/quest/hooks/quest/tile_sprites.ts` is generated, not hand-drawn. The
source art is **Tiny Creatures** by Clint Bellanger, released under CC0 1.0.
The PNGs are not committed here.

1. Download the set from <https://opengameart.org/content/tiny-creatures>.
2. Unzip it so the tiles live in `tools/art/tiny-creatures/Tiles/`
   (`tile_0001.png` … `tile_0180.png`). Any other folder works if you pass
   `--tiles` or set `TINY_CREATURES_TILES`.
3. Run:

   ```bash
   python tools/gen_tile_data.py
   ```

The script floods the black backdrop and the plum sticker outline away from the
edges, then writes a 16×16 palette-index grid for each species. The species to
tile mapping is at the top of the script and matches `plugins/quest/NOTICE`.

## Regenerate the plugin icon

```bash
python tools/make_icon.py
```

This draws the committed 512×512 `.claude-plugin/icon.png` from the same CC0
Bloop tile. It is a build-time convenience; the PNG is what ships.
