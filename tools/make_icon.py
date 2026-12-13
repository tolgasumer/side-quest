#!/usr/bin/env python3
"""Build the square plugin icon from the Bloop tile in the CC0 Tiny Creatures set.

The generated PNG is committed; this script documents how it was made.
"""

import argparse
import os
from pathlib import Path

from PIL import Image, ImageDraw

from gen_tile_data import MAPPING, STICKER, transparent_pixels

ROOT = Path(__file__).resolve().parent
DEFAULT_TILES = Path(os.environ.get("TINY_CREATURES_TILES", ROOT / "art" / "tiny-creatures" / "Tiles"))
DEFAULT_OUT = ROOT.parent / "plugins" / "vibe-pets" / ".claude-plugin" / "icon.png"

SIZE = 512
SPRITE = 384
PLUM = (63, 38, 49, 255)
PLUM_DARK = (47, 30, 39, 255)
GOLD = (255, 214, 107, 255)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tiles", type=Path, default=DEFAULT_TILES)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args()

    tile = args.tiles / f"tile_{MAPPING['nib']:04d}.png"
    if not tile.is_file():
        raise SystemExit(f"Missing tile {tile}. Download Tiny Creatures first; see tools/README.md.")

    img = Image.open(tile).convert("RGBA")
    transparent = transparent_pixels(img)
    clean = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    for y in range(16):
        for x in range(16):
            r, g, b, a = img.getpixel((x, y))
            if a >= 128 and (x, y) not in transparent:
                clean.putpixel((x, y), (r, g, b, 255))

    icon = Image.new("RGBA", (SIZE, SIZE), PLUM_DARK)
    draw = ImageDraw.Draw(icon)
    draw.rounded_rectangle([16, 16, SIZE - 16, SIZE - 16], radius=104, fill=PLUM)
    draw.ellipse([80, 408, 432, 472], fill=(255, 255, 255, 24))

    sprite = clean.resize((SPRITE, SPRITE), Image.Resampling.NEAREST)
    icon.alpha_composite(sprite, ((SIZE - SPRITE) // 2, 44))

    # A small gold sparkle so the mark reads at tiny sizes.
    draw.polygon([(420, 104), (432, 132), (460, 144), (432, 156), (420, 184), (408, 156), (380, 144), (408, 132)], fill=GOLD)

    args.out.parent.mkdir(parents=True, exist_ok=True)
    icon.save(args.out, "PNG", optimize=True)
    print("saved", args.out, args.out.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
