#!/usr/bin/env python3
"""Build the Vibe Guild crest.

A dark rounded tile with a gold VG monogram and the three class marks. The PNG is
committed; this script documents how it was made.
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
OUT = ROOT.parent / "plugins" / "vibe-guild" / ".claude-plugin" / "icon.png"

SIZE = 512
BG = (23, 19, 31, 255)
TILE = (33, 26, 44, 255)
GOLD = (255, 214, 107, 255)
MUTED = (117, 106, 132, 255)
WARRIOR = (255, 176, 114, 255)
ROGUE = (142, 230, 168, 255)
MAGE = (143, 199, 255, 255)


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

    label = "VG"
    face = font(188)
    box = draw.textbbox((0, 0), label, font=face)
    width = box[2] - box[0]
    height = box[3] - box[1]
    draw.text(((SIZE - width) / 2 - box[0], 154 - box[1]), label, font=face, fill=GOLD)

    # The class triangle at the foot of the crest.
    points = [(178, 390), (334, 390), (256, 332)]
    draw.line([points[0], points[1]], fill=MUTED, width=3)
    draw.line([points[1], points[2]], fill=MUTED, width=3)
    draw.line([points[2], points[0]], fill=MUTED, width=3)
    for point, color in zip(points, (WARRIOR, ROGUE, MAGE)):
        draw.ellipse([point[0] - 17, point[1] - 17, point[0] + 17, point[1] + 17], fill=color)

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
