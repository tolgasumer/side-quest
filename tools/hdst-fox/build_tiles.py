#!/usr/bin/env python3
"""Build the four Side Quest fox tiles from the CC0 HDST Fox idle frame.

Source: Fox by HDST (https://opengameart.org/content/fox-animated), CC0.
The 17x16 idle frame is cropped, recoloured to the Tiny Creatures palette and
placed on a 16x16 tile. The four stages are:
- baby: the fox scaled to 12x13
- young: full size with a small green sprout
- adult: full size with a blue scarf
- elder: full size with a blue scarf and a gold crown

Run: python tools/hdst-fox/build_tiles.py
"""

from __future__ import annotations

from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
SRC = HERE / 'foxidle1.png'
OUT = HERE / 'tiles'

BG = (0x3f, 0x26, 0x31, 255)
COLORS = {
    'y': (0xfe, 0xe7, 0x61, 255),
    'o': (0xfe, 0xae, 0x34, 255),
    'r': (0xbd, 0x6c, 0x4a, 255),
    'w': (0xff, 0xff, 0xff, 255),
    'e': (0x26, 0x2b, 0x44, 255),
    'g': (0x43, 0xe1, 0xb3, 255),
    'G': (0x25, 0x95, 0x6a, 255),
    's': (0x29, 0xad, 0xff, 255),
    'S': (0x1d, 0x2b, 0x53, 255),
    'k': (0x00, 0x00, 0x00, 255),
}
RECOLOR = {
    (0xff, 0xcc, 0x80): COLORS['y'],
    (0xff, 0xa0, 0x00): COLORS['o'],
    (0xef, 0x6c, 0x00): COLORS['r'],
    (0xff, 0xe0, 0xb2): COLORS['w'],
    (0x42, 0x42, 0x42): COLORS['e'],
}


def recoloured_fox() -> Image.Image:
    source = Image.open(SRC).convert('RGBA')
    crop = source.crop(source.getbbox())  # 14x15
    fox = Image.new('RGBA', crop.size, (0, 0, 0, 0))
    src_pixels = crop.load()
    fox_pixels = fox.load()

    for y in range(crop.height):
        for x in range(crop.width):
            r, g, b, a = src_pixels[x, y]

            if a:
                fox_pixels[x, y] = RECOLOR.get((r, g, b), (r, g, b, 255))

    return fox


def base_tile(fox: Image.Image, x: int, y: int) -> Image.Image:
    tile = Image.new('RGBA', (16, 16), BG)
    tile.alpha_composite(fox, (x, y))
    pixels = tile.load()

    for cx, cy in ((0, 0), (15, 0), (0, 15), (15, 15)):
        pixels[cx, cy] = COLORS['k']

    return tile


def put(tile: Image.Image, x: int, y: int, color: str) -> None:
    if 0 <= x < 16 and 0 <= y < 16:
        tile.putpixel((x, y), COLORS[color])


def add_scarf(tile: Image.Image) -> None:
    for y, color in ((7, 's'), (8, 'S')):
        for x in range(8, 14):
            put(tile, x, y, color)

    for x, y, color in ((12, 9, 's'), (13, 9, 's'), (12, 10, 'S'), (13, 10, 'S')):
        put(tile, x, y, color)


def build() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    fox = recoloured_fox()

    baby = base_tile(fox.resize((12, 13), Image.Resampling.NEAREST), 2, 2)

    young = base_tile(fox, 1, 0)
    for x, y, color in ((9, 0, 'g'), (10, 0, 'G'), (8, 1, 'G'), (9, 1, 'g'), (10, 1, 'g')):
        put(young, x, y, color)

    adult = base_tile(fox, 1, 0)
    add_scarf(adult)

    elder = base_tile(fox, 1, 0)
    add_scarf(elder)
    for y in (1, 2):
        for x in range(9, 15):
            put(elder, x, y, 'y')
    for x in (9, 11, 14):
        put(elder, x, 0, 'y')
    for x, color in ((11, 'r'), (12, 'g'), (13, 'r')):
        put(elder, x, 2, color)

    for stage, tile in (('baby', baby), ('young', young), ('adult', adult), ('elder', elder)):
        tile.save(OUT / f'fox-{stage}.png')

    print(f'wrote 4 fox tiles to {OUT.relative_to(HERE.parent.parent)}')


if __name__ == '__main__':
    build()
