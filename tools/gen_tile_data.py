#!/usr/bin/env python3
"""Regenerate hooks/pets/tile_sprites.ts from the CC0 Tiny Creatures tiles.

The source PNGs are not committed. Download "Tiny Creatures" by Clint Bellanger
from https://opengameart.org/content/tiny-creatures and point this script at its
`Tiles` folder, either with `--tiles` or the TINY_CREATURES_TILES environment
variable. See tools/README.md and the plugin NOTICE for provenance.
"""

import argparse
import json
import os
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent
DEFAULT_TILES = Path(os.environ.get("TINY_CREATURES_TILES", ROOT / "art" / "tiny-creatures" / "Tiles"))
DEFAULT_OUT = ROOT.parent / "plugins" / "vibe-pets" / "hooks" / "pets" / "tile_sprites.ts"

# Species id -> Tiny Creatures tile number. See NOTICE for provenance.
# The cast is all animals with faces: slime, frog, sea-dragon, bee, hen, pup,
# owl, moth, gecko, hamster, pegasus, crowned spirit, cat, sea creature, wolf,
# fox, bear and dragon.
MAPPING = {
    "nib": 47,
    "mossbit": 1,
    "prismite": 27,
    "static": 141,
    "lint-lark": 151,
    "patch-pup": 178,
    "cache-crow": 118,
    "merge-moth": 135,
    "null-newt": 147,
    "stackling": 120,
    "kernel-kite": 31,
    "gilded-wisp": 36,
    "cinder": 46,
    "ripple": 77,
    "frost": 165,
    "ember": 157,
    "bramble": 102,
    "rune": 34,
}

# The tiles are drawn on a pure-black backdrop with a 2px plum sticker outline.
# Flood both away from the edges so the creature floats instead of wearing a
# dark box; plum that is enclosed by the body (eyes, limb separations) stays.
BACKDROP = (0, 0, 0)
STICKER = (63, 38, 49)

INDEX_CHARS = "123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"


def transparent_pixels(img: Image.Image) -> set[tuple[int, int]]:
    transparent: set[tuple[int, int]] = set()
    stack: list[tuple[int, int]] = []
    for x in range(16):
        stack.extend([(x, 0), (x, 15)])
    for y in range(16):
        stack.extend([(0, y), (15, y)])
    while stack:
        x, y = stack.pop()
        if (x, y) in transparent or not (0 <= x < 16 and 0 <= y < 16):
            continue
        if img.getpixel((x, y))[:3] not in (BACKDROP, STICKER):
            continue
        transparent.add((x, y))
        stack.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])
    return transparent


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tiles", type=Path, default=DEFAULT_TILES, help="folder holding tile_0001.png ...")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help="where to write tile_sprites.ts")
    args = parser.parse_args()

    if not args.tiles.is_dir():
        raise SystemExit(
            f"Tiles not found at {args.tiles}. Download Tiny Creatures and pass --tiles, "
            "or set TINY_CREATURES_TILES."
        )

    entries = []
    for species_id, tile_no in MAPPING.items():
        path = args.tiles / f"tile_{tile_no:04d}.png"
        if not path.is_file():
            raise SystemExit(f"Missing tile {path}")
        img = Image.open(path).convert("RGBA")
        assert img.size == (16, 16), (tile_no, img.size)

        transparent = transparent_pixels(img)
        palette: list[str] = []
        palette_index: dict[tuple[int, int, int], int] = {}
        rows = []
        for y in range(16):
            chars = []
            for x in range(16):
                r, g, b, a = img.getpixel((x, y))
                if a < 128 or (x, y) in transparent:
                    chars.append(".")
                    continue
                key = (r, g, b)
                if key not in palette_index:
                    palette_index[key] = len(palette)
                    palette.append("#%02x%02x%02x" % key)
                chars.append(INDEX_CHARS[palette_index[key]])
            rows.append("".join(chars))
        assert len(palette) < len(INDEX_CHARS), (tile_no, len(palette))
        entries.append((species_id, tile_no, palette, rows))
        print(species_id, "tile", tile_no, "colors", len(palette), palette)

    lines = [
        "/**",
        " * Familiar-tab sprite data, converted from Tiny Creatures tiles by Clint Bellanger (CC0).",
        " * Each sprite is a 16x16 palette-index grid: '.' is transparent and a digit or letter is a",
        " * 1-based palette index (see INDEX_CHARS in sprite.ts). The original PNGs are not shipped;",
        " * see the NOTICE file in the plugin root for provenance.",
        " */",
        "export type TileSprite = { tile: number; palette: readonly string[]; rows: readonly string[] }",
        "",
        "export const TILE_SPRITES: Record<string, TileSprite> = {",
    ]
    for species_id, tile_no, palette, rows in entries:
        palette_literal = ", ".join(f"'{c}'" for c in palette)
        lines.append(f"  '{species_id}': {{")
        lines.append(f"    tile: {tile_no},")
        lines.append(f"    palette: [{palette_literal}],")
        lines.append("    rows: [")
        for row in rows:
            lines.append(f"      '{row}',")
        lines.append("    ],")
        lines.append("  },")
    lines.append("}")
    lines.append("")

    args.out.write_text("\n".join(lines), encoding="utf-8")
    print("saved", args.out, args.out.stat().st_size, "bytes")
    print(json.dumps({sid: tile for sid, tile, _, _ in entries}))


if __name__ == "__main__":
    main()
