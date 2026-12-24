# HDST fox tiles

The fox pet line is adapted from **Fox (animated)** by HDST.

- Source: https://opengameart.org/content/fox-animated
- License: CC0 1.0 Universal (public domain). The original `readme.txt` is kept here.
- Original size: 17 × 16 idle frames and 19 × 16 run frames.
- We use `foxidle1.png`, cropped to 14 × 15 and recoloured from the HDST warm
  orange palette to the Tiny Creatures palette (`#feae34`, `#fee761`, `#bd6c4a`,
  `#ffffff`, `#262b44`), then placed on a 16 × 16 tile to match the other pets.
- Stage edits: baby is scaled to 12 × 13; young adds a green sprout; adult adds
  a blue scarf; elder adds a gold crown.

`tiles/fox-{baby,young,adult,elder}.png` are built by `build_tiles.py`. Run
`python tools/hdst-fox/build_tiles.py` after changing the source frame or edits.
