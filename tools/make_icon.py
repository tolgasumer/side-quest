#!/usr/bin/env python3
"""Build the Side Quest crest.

A dark rounded tile with a gold VP monogram and a small paw. The PNG is
committed; this script documents how it was made.
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
OUT = ROOT.parent / "plugins" / "side-quest" / ".claude-plugin" / "icon.png"

SIZE = 512
BG = (23, 19, 31, 255)
TILE = (33, 26, 44, 255)
GOLD = (255, 214, 107, 255)
MUTED = (117, 106, 132, 255)


def font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for name in ("segoeuib.ttf", "arialbd.ttf", "DejaVuSans-Bold.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue

    return ImageFont.load_default()


def main() -> None:
    icon = Image.new("RGBA", (SIZE, SIZE), BG)
    draw = ImageDraw.Draw(icon)

    draw.rounded_rectangle([14, 14, SIZE - 14, SIZE - 14], radius=116, fill=TILE)
    draw.rounded_rectangle([32, 32, SIZE - 32, SIZE - 32], radius=98, outline=GOLD, width=6)

    label = "VP"
    face = font(188)
    box = draw.textbbox((0, 0), label, font=face)
    width = box[2] - box[0]
    height = box[3] - box[1]
    draw.text(((SIZE - width) / 2 - box[0], 154 - box[1]), label, font=face, fill=GOLD)

    # A small paw at the foot of the crest.
    for cx, cy, radius in ((208, 356, 17), (240, 336, 19), (272, 336, 19), (304, 356, 17)):
        draw.ellipse([cx - radius, cy - radius, cx + radius, cy + radius], fill=MUTED)

    draw.ellipse([208, 372, 304, 436], fill=MUTED)

    # A small sparkle so the mark reads at tiny sizes.
    draw.polygon(
        [(430, 84), (440, 108), (464, 118), (440, 128), (430, 152), (420, 128), (396, 118), (420, 108)],
        fill=GOLD,
    )

    OUT.parent.mkdir(parents=True, exist_ok=True)
    icon.save(OUT, "PNG", optimize=True)

    docs = ROOT.parent / "docs" / "icon.png"
    docs.parent.mkdir(parents=True, exist_ok=True)
    icon.save(docs, "PNG", optimize=True)

    print("saved", OUT, OUT.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
