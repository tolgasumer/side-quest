# Tiny Creatures sprites

The cat, owl and boss sprites come from **Tiny Creatures** by Clint Bellanger.

- Source: https://opengameart.org/content/tiny-creatures and https://clintbellanger.itch.io/tiny-creatures
- License: CC0 1.0 Universal (public domain). The original `License.txt` is kept here.
- Tile size: 16 × 16 pixels, thick dark outline.
- The pack is an expansion of Kenney's Tiny Dungeon and was made with Kenney's permission.

Only the 28 tiles used by Side Quest are stored in `Tiles/`. File names keep the
original pack tile numbers so they can be checked against the full pack.

- Cat: baby 24, young 94, adult 158, elder 157
- Owl: baby 138, young 132, adult 131, elder 118
- Bosses 1–20: 1, 14, 7, 6, 5, 2, 4, 9, 10, 39, 41, 15, 44, 43, 46, 48, 47, 76, 111, 97

The fox line lives in [`../hdst-fox/`](../hdst-fox/) because the Tiny Creatures
pack has no clear four-form fox family. Run `python tools/make_pets.py` after
changing any tile list.
