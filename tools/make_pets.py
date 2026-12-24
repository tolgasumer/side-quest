#!/usr/bin/env python3
"""Build the pixel pet and boss sprites and write the generated sprite module.

Every sprite is drawn on a 24x24 pixel grid. The PNG files go to docs/pets/
for the card and duel pages. The SVG data URLs go to
plugins/vibe-pets/hooks/pets/sprites.ts for the OpenCode Desktop GUI.
Terminal surfaces keep their emoji glyphs.

Usage:
  python tools/make_pets.py
  python tools/make_pets.py --preview preview.png
"""

from __future__ import annotations

import argparse
import base64
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SPRITES_TS = ROOT / 'plugins' / 'vibe-pets' / 'hooks' / 'pets' / 'sprites.ts'
DOCS_PETS = ROOT / 'docs' / 'pets'
SIZE = 24
CX = 11.5
SPECIES = ('cat', 'fox', 'owl')
STAGES = ('baby', 'young', 'adult', 'elder')

OUT = '#2a182f'
DEEP = '#2b1730'
WHITE = '#fff8e7'

TINT = {
    'cat': {
        'fur': '#cfc4dc', 'light': '#ece4f5', 'dark': '#9d8cb0', 'belly': '#f7eef8',
        'nose': '#ff9db5', 'accent': '#ffd66b',
    },
    'fox': {
        'fur': '#f28c4e', 'light': '#ffb36b', 'dark': '#c45f33', 'belly': '#ffe6c8',
        'nose': '#ff9db5', 'accent': '#ffe6c8',
    },
    'owl': {
        'fur': '#b98252', 'light': '#d5a974', 'dark': '#8a5a3a', 'belly': '#f5deb8',
        'nose': '#ff9db5', 'accent': '#ffb347',
    },
}

LEAF = ('#8ee6a8', '#4fa97a', '#c9ffd9')
SCARF = ('#8fc7ff', '#6aa6e8', '#4f7fbf')
GOLD = '#ffd66b'

CROWN_ROWS = (
    'G...GGG...G',
    'GG.GGGGG.GG',
    'GGGGGGGGGGG',
    'YGYGGPGGYGY',
)
CROWN_COLORS = {'G': '#ffd66b', 'Y': '#fff0b8', 'P': '#ff8b9a'}

LEAF_ROWS = (
    '..l..',
    '.lGl.',
    'lGGGl',
    '.lGl.',
    '..d..',
)
LEAF_COLORS = {'l': '#4fa97a', 'G': '#8ee6a8', 'd': '#2f7245'}

DROP_ROWS = (
    '.b.',
    'bLb',
    'bLb',
    '.b.',
)
DROP_COLORS = {'b': '#8fc7ff', 'L': '#d9f0ff'}


class Canvas:
    def __init__(self, size: int = SIZE) -> None:
        self.size = size
        self.g: list[list[str | None]] = [[None] * size for _ in range(size)]

    def px(self, x: float, y: float, color: str | None) -> None:
        xi, yi = int(round(x)), int(round(y))

        if 0 <= xi < self.size and 0 <= yi < self.size:
            self.g[yi][xi] = color

    def rect(self, x0: int, y0: int, x1: int, y1: int, color: str | None) -> None:
        for y in range(max(0, int(round(y0))), min(self.size - 1, int(round(y1))) + 1):
            for x in range(max(0, int(round(x0))), min(self.size - 1, int(round(x1))) + 1):
                self.g[y][x] = color

    def ellipse(self, cx: float, cy: float, rx: float, ry: float, color: str | None) -> None:
        for y in range(self.size):
            for x in range(self.size):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
                    self.g[y][x] = color

    def clear_ellipse(self, cx: float, cy: float, rx: float, ry: float) -> None:
        self.ellipse(cx, cy, rx, ry, None)

    def orn_ellipse(self, cx: float, cy: float, rx: float, ry: float, fill: str) -> None:
        self.ellipse(cx, cy, rx + 0.8, ry + 0.8, OUT)
        self.ellipse(cx, cy, rx, ry, fill)

    @staticmethod
    def _in_tri(x: float, y: float, a, b, c) -> bool:
        def sign(p1, p2, p3):
            return (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1])

        d1 = sign((x, y), a, b)
        d2 = sign((x, y), b, c)
        d3 = sign((x, y), c, a)
        has_neg = d1 < 0 or d2 < 0 or d3 < 0
        has_pos = d1 > 0 or d2 > 0 or d3 > 0

        return not (has_neg and has_pos)

    def tri(self, a, b, c, color: str | None) -> None:
        for y in range(self.size):
            for x in range(self.size):
                if self._in_tri(x, y, a, b, c):
                    self.g[y][x] = color

    def line(self, x0: int, y0: int, x1: int, y1: int, color: str) -> None:
        dx = abs(x1 - x0)
        dy = -abs(y1 - y0)
        sx = 1 if x0 < x1 else -1
        sy = 1 if y0 < y1 else -1
        err = dx + dy
        x, y = int(x0), int(y0)

        while True:
            self.px(x, y, color)
            if x == int(x1) and y == int(y1):
                break
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x += sx
            if e2 <= dx:
                err += dx
                y += sy

    def drop_outline(self) -> None:
        """Give any unpainted neighbor of the sprite the dark outline color."""
        add = []

        for y in range(self.size):
            for x in range(self.size):
                if self.g[y][x] is not None:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < self.size and 0 <= ny < self.size and self.g[ny][nx] is not None and self.g[ny][nx] != OUT:
                        add.append((x, y))
                        break

        for x, y in add:
            self.g[y][x] = OUT


def stamp(c: Canvas, x0: int, y0: int, rows, colors: dict[str, str]) -> None:
    for dy, row in enumerate(rows):
        for dx, ch in enumerate(row):
            if ch == '.':
                continue
            color = colors.get(ch)

            if color is not None:
                c.px(x0 + dx, y0 + dy, color)


def shaded_oval(c, cx, cy, rx, ry, base, light, dark, outline=True):
    if outline:
        c.ellipse(cx, cy, rx + 0.8, ry + 0.8, OUT)
    c.ellipse(cx + 0.3, cy + 0.55, rx, ry, dark)
    c.ellipse(cx - 0.15, cy - 0.25, rx, ry, base)

    if light is not None and rx > 2.2 and ry > 2.2:
        c.ellipse(cx - 0.95, cy - 1.35, rx - 2.0, ry - 2.0, light)


def eyes(c: Canvas, cy: float, gap: float = 2.5, rx: float = 1.35, ry: float = 1.5, dark: str = DEEP) -> None:
    for side in (-1, 1):
        ex = CX + side * gap
        c.ellipse(ex, cy, rx + 0.8, ry + 0.8, OUT)
        c.ellipse(ex, cy, rx, ry, dark)
        c.px(ex - 0.9, cy - 0.8, WHITE)
        c.px(ex - 0.9, cy + 0.7, '#6a4a7a')


def owl_eyes(c: Canvas, cy: float, gap: float = 2.85, r: float = 2.0) -> None:
    for side in (-1, 1):
        ex = CX + side * gap
        c.ellipse(ex, cy, r + 0.8, r + 0.8, OUT)
        c.ellipse(ex, cy, r, r, '#ffd66b')
        c.ellipse(ex + 0.1, cy + 0.55, r - 0.55, r - 0.6, '#e8a53a')
        c.ellipse(ex, cy, r - 0.75, r - 0.75, DEEP)
        c.px(ex - 0.9, cy - 0.9, WHITE)


def critter_mouth(c: Canvas, nose_y: int, nose_color: str = '#ff9db5') -> None:
    c.rect(11, nose_y, 12, nose_y, nose_color)
    c.px(9, nose_y + 1, OUT)
    c.px(13, nose_y + 1, OUT)
    c.px(10, nose_y + 2, OUT)
    c.px(11, nose_y + 2, OUT)
    c.px(12, nose_y + 2, OUT)


def crown(c: Canvas, x0: int = 6, y0: int = 1) -> None:
    stamp(c, x0, y0, CROWN_ROWS, CROWN_COLORS)


def leaf(c: Canvas, cx: float = CX, y0: int = 0) -> None:
    stamp(c, int(round(cx - 2.5)), y0, LEAF_ROWS, LEAF_COLORS)


def scarf(c: Canvas, y: int, x0: int, x1: int, tail_side: int = 1) -> None:
    light, mid, dark = SCARF
    c.rect(x0 - 1, y - 1, x1 + 1, y + 3, OUT)
    c.rect(x0, y, x1, y, light)
    c.rect(x0, y + 1, x1, y + 1, mid)
    c.rect(x0, y + 2, x1, y + 2, dark)
    tx = x1 - 2 if tail_side > 0 else x0
    c.rect(tx - 1, y + 3, tx + 2, y + 5, OUT)
    c.rect(tx, y + 3, tx + 1, y + 4, light)
    c.rect(tx, y + 5, tx + 1, y + 5, dark)


def bell(c: Canvas, y: int) -> None:
    c.rect(9, y, 14, y + 3, OUT)
    c.rect(10, y, 13, y + 2, '#ffd66b')
    c.px(11, y, '#fff0b8')
    c.px(11, y + 2, '#b68a2b')
    c.px(12, y + 2, '#b68a2b')
    c.px(11, y + 3, '#ffd66b')
    c.px(12, y + 3, '#ffd66b')


def sparkle(c: Canvas, x: int, y: int, color: str = '#ffd66b', center: str = '#fff8e7') -> None:
    c.px(x, y, center)
    c.px(x, y - 1, color)
    c.px(x, y + 1, color)
    c.px(x - 1, y, color)
    c.px(x + 1, y, color)


# ------------------------------------------------------------------- pets

def draw_cat(stage: str) -> Canvas:
    p = TINT['cat']
    fur, light, dark, belly, pink = p['fur'], p['light'], p['dark'], p['belly'], p['nose']
    c = Canvas()

    if stage == 'baby':
        shaded_oval(c, 18.4, 17.8, 1.5, 2.5, fur, light, dark)
        c.px(17, 16, dark)
        c.px(17, 18, dark)
        for sx in (-3.3, 3.3):
            shaded_oval(c, CX + sx, 21.0, 1.7, 1.0, fur, light, dark)
        shaded_oval(c, CX, 18.2, 4.6, 3.4, fur, light, dark)
        c.ellipse(CX, 19.3, 2.7, 2.0, belly)
        for s in (-1, 1):
            c.tri((CX + s * 6.0, 3.4), (CX + s * 7.0, 8.8), (CX + s * 2.6, 8.2), fur)
            c.tri((CX + s * 5.9, 5.0), (CX + s * 6.4, 8.2), (CX + s * 3.8, 7.7), pink)
        shaded_oval(c, CX, 12.3, 6.3, 5.2, fur, light, dark)
        c.ellipse(CX, 14.5, 3.0, 2.1, belly)
        c.px(11, 8, dark)
        c.px(12, 8, dark)
        eyes(c, 12.1, 2.55, 1.4, 1.6)
        critter_mouth(c, 14.2, pink)
        c.px(6, 8, dark)
        c.px(17, 8, dark)

    elif stage == 'young':
        shaded_oval(c, 19.0, 15.0, 1.8, 4.2, fur, light, dark)
        shaded_oval(c, 19.2, 10.3, 1.6, 2.5, fur, light, dark)
        c.ellipse(19.3, 8.4, 1.1, 1.0, light)
        c.px(18, 12, dark)
        c.px(18, 15, dark)
        for sx in (-3.3, 3.3):
            shaded_oval(c, CX + sx, 21.1, 1.7, 1.0, fur, light, dark)
        shaded_oval(c, CX, 17.6, 4.8, 4.7, fur, light, dark)
        c.ellipse(CX, 18.9, 2.8, 2.7, belly)
        for s in (-1, 1):
            c.tri((CX + s * 6.0, 2.0), (CX + s * 7.2, 8.0), (CX + s * 2.5, 7.3), fur)
            c.tri((CX + s * 6.0, 3.8), (CX + s * 6.6, 7.4), (CX + s * 3.8, 6.8), pink)
        shaded_oval(c, CX, 11.0, 6.1, 5.1, fur, light, dark)
        c.ellipse(CX, 13.2, 2.9, 2.0, belly)
        eyes(c, 10.9, 2.5, 1.4, 1.55)
        critter_mouth(c, 12.8, pink)
        c.px(6, 6, dark)
        c.px(17, 6, dark)
        leaf(c, CX, 0)

    elif stage == 'adult':
        shaded_oval(c, 19.2, 15.7, 2.0, 4.3, fur, light, dark)
        shaded_oval(c, 19.6, 11.0, 1.8, 2.7, fur, light, dark)
        c.ellipse(19.7, 8.8, 1.2, 1.1, light)
        c.px(18, 12, dark)
        c.px(18, 15, dark)
        for sx in (-3.4, 3.4):
            shaded_oval(c, CX + sx, 21.2, 1.8, 1.0, fur, light, dark)
        shaded_oval(c, CX, 16.9, 5.0, 5.2, fur, light, dark)
        c.ellipse(CX, 18.4, 3.0, 3.0, belly)
        for s in (-1, 1):
            c.tri((CX + s * 6.0, 0.9), (CX + s * 7.2, 7.4), (CX + s * 2.5, 6.5), fur)
            c.tri((CX + s * 6.0, 2.8), (CX + s * 6.6, 6.8), (CX + s * 3.8, 6.0), pink)
            c.line(int(CX + s * 5.4), 12, int(CX + s * 8.2), 11, dark)
            c.line(int(CX + s * 5.4), 13, int(CX + s * 8.4), 13, dark)
        shaded_oval(c, CX, 9.9, 6.2, 5.0, fur, light, dark)
        c.ellipse(CX, 12.1, 3.0, 2.1, belly)
        c.px(11, 5, dark)
        c.px(12, 5, dark)
        c.px(9, 5, dark)
        c.px(14, 5, dark)
        eyes(c, 9.8, 2.55, 1.4, 1.55)
        critter_mouth(c, 11.8, pink)
        scarf(c, 14, 5, 18)
        bell(c, 16)

    else:  # elder
        shaded_oval(c, 19.3, 15.8, 2.2, 4.4, fur, light, dark)
        shaded_oval(c, 19.8, 11.0, 1.9, 2.8, fur, light, dark)
        c.ellipse(19.9, 8.7, 1.3, 1.2, light)
        c.px(18, 12, dark)
        c.px(18, 15, dark)
        for sx in (-3.4, 3.4):
            shaded_oval(c, CX + sx, 21.2, 1.8, 1.0, fur, light, dark)
        shaded_oval(c, CX, 16.9, 5.2, 5.3, fur, light, dark)
        c.ellipse(CX, 18.5, 3.2, 3.1, belly)
        for s in (-1, 1):
            c.tri((CX + s * 6.0, 2.0), (CX + s * 7.2, 7.5), (CX + s * 2.5, 6.5), fur)
            c.tri((CX + s * 6.0, 3.6), (CX + s * 6.6, 6.9), (CX + s * 3.8, 6.1), pink)
            c.tri((CX + s * 6.0, 13.4), (CX + s * 8.0, 15.2), (CX + s * 4.8, 15.6), fur)
            c.line(int(CX + s * 5.4), 12, int(CX + s * 8.2), 11, dark)
            c.line(int(CX + s * 5.4), 13, int(CX + s * 8.4), 13, dark)
        shaded_oval(c, CX, 9.9, 6.2, 4.9, fur, light, dark)
        c.ellipse(CX, 12.0, 3.0, 2.1, belly)
        c.px(11, 5, dark)
        c.px(12, 5, dark)
        eyes(c, 9.8, 2.55, 1.4, 1.55)
        critter_mouth(c, 11.7, pink)
        scarf(c, 14, 5, 18)
        bell(c, 16)
        crown(c, 6, 0)
        sparkle(c, 2, 5)
        sparkle(c, 21, 4, '#ffe6a1')
        sparkle(c, 2, 19, '#ffe6a1')
        c.px(4, 3, WHITE)
        c.px(20, 2, WHITE)

    c.drop_outline()
    return c


def draw_fox(stage: str) -> Canvas:
    p = TINT['fox']
    fur, light, dark, belly, pink = p['fur'], p['light'], p['dark'], p['belly'], p['nose']
    c = Canvas()

    if stage == 'baby':
        shaded_oval(c, 18.7, 17.5, 2.5, 3.3, fur, light, dark)
        c.ellipse(19.5, 15.6, 1.5, 1.5, belly)
        c.px(17, 19, dark)
        for sx in (-3.1, 3.1):
            shaded_oval(c, CX + sx, 21.1, 1.7, 1.0, fur, light, dark)
        shaded_oval(c, CX, 18.3, 4.3, 3.4, fur, light, dark)
        c.ellipse(CX, 19.4, 2.6, 2.0, belly)
        for s in (-1, 1):
            c.tri((CX + s * 6.0, 2.2), (CX + s * 6.9, 8.4), (CX + s * 2.2, 7.6), fur)
            c.tri((CX + s * 5.8, 4.2), (CX + s * 6.3, 7.9), (CX + s * 3.5, 7.2), dark)
            c.tri((CX + s * 6.2, 12.8), (CX + s * 7.8, 15.2), (CX + s * 4.8, 15.4), fur)
        shaded_oval(c, CX, 12.2, 6.2, 5.0, fur, light, dark)
        c.ellipse(CX, 14.6, 2.7, 2.1, belly)
        eyes(c, 12.1, 2.45, 1.4, 1.55)
        critter_mouth(c, 14.1, pink)
        c.px(6, 14, pink)
        c.px(17, 14, pink)
        c.px(11, 8, light)
        c.px(12, 8, light)

    elif stage == 'young':
        shaded_oval(c, 19.3, 15.1, 2.4, 4.8, fur, light, dark)
        c.ellipse(20.2, 10.9, 1.7, 1.9, belly)
        c.px(18, 13, dark)
        c.px(18, 16, dark)
        for sx in (-3.1, 3.1):
            shaded_oval(c, CX + sx, 21.2, 1.7, 1.0, fur, light, dark)
        shaded_oval(c, CX, 17.5, 4.4, 4.6, fur, light, dark)
        c.ellipse(CX, 18.9, 2.7, 2.7, belly)
        for s in (-1, 1):
            c.tri((CX + s * 6.1, 0.9), (CX + s * 7.0, 7.6), (CX + s * 2.2, 6.8), fur)
            c.tri((CX + s * 5.9, 3.2), (CX + s * 6.4, 7.1), (CX + s * 3.4, 6.3), dark)
            c.tri((CX + s * 6.0, 11.8), (CX + s * 7.9, 14.2), (CX + s * 4.7, 14.6), fur)
        shaded_oval(c, CX, 11.0, 6.1, 4.9, fur, light, dark)
        c.ellipse(CX, 13.4, 2.7, 2.0, belly)
        eyes(c, 10.9, 2.45, 1.4, 1.55)
        critter_mouth(c, 12.9, pink)
        c.px(6, 13, pink)
        c.px(17, 13, pink)
        leaf(c, CX, 0)

    elif stage == 'adult':
        shaded_oval(c, 19.5, 15.2, 2.5, 5.0, fur, light, dark)
        shaded_oval(c, 20.1, 10.6, 1.9, 2.7, fur, light, dark)
        c.ellipse(20.3, 8.5, 1.4, 1.4, belly)
        c.px(18, 13, dark)
        c.px(18, 16, dark)
        for sx in (-3.2, 3.2):
            shaded_oval(c, CX + sx, 21.2, 1.8, 1.0, fur, light, dark)
        shaded_oval(c, CX, 16.8, 4.6, 5.2, fur, light, dark)
        c.ellipse(CX, 18.4, 2.8, 3.0, belly)
        for s in (-1, 1):
            c.tri((CX + s * 6.2, 0.6), (CX + s * 7.1, 7.0), (CX + s * 2.2, 6.2), fur)
            c.tri((CX + s * 6.0, 2.8), (CX + s * 6.5, 6.5), (CX + s * 3.4, 5.7), dark)
            c.tri((CX + s * 6.0, 11.6), (CX + s * 7.9, 14.0), (CX + s * 4.7, 14.4), fur)
        shaded_oval(c, CX, 10.0, 6.1, 4.8, fur, light, dark)
        c.ellipse(CX, 12.4, 2.7, 2.0, belly)
        eyes(c, 10.0, 2.45, 1.4, 1.55)
        critter_mouth(c, 11.9, pink)
        c.px(5, 12, pink)
        c.px(18, 12, pink)
        scarf(c, 14, 5, 18)
        bell(c, 16)

    else:  # elder
        shaded_oval(c, 19.4, 15.3, 2.6, 5.2, fur, light, dark)
        shaded_oval(c, 20.0, 10.5, 2.1, 2.9, fur, light, dark)
        c.ellipse(20.2, 8.2, 1.5, 1.5, belly)
        c.px(18, 13, dark)
        c.px(18, 16, dark)
        for sx in (-3.2, 3.2):
            shaded_oval(c, CX + sx, 21.2, 1.8, 1.0, fur, light, dark)
        shaded_oval(c, CX, 16.8, 4.8, 5.4, fur, light, dark)
        c.ellipse(CX, 18.4, 3.0, 3.2, belly)
        for s in (-1, 1):
            c.tri((CX + s * 6.2, 1.6), (CX + s * 7.2, 7.0), (CX + s * 2.2, 6.2), fur)
            c.tri((CX + s * 6.0, 3.5), (CX + s * 6.6, 6.6), (CX + s * 3.4, 5.8), dark)
            c.tri((CX + s * 6.0, 11.6), (CX + s * 7.9, 14.0), (CX + s * 4.7, 14.4), fur)
        shaded_oval(c, CX, 10.0, 6.2, 4.8, fur, light, dark)
        c.ellipse(CX, 12.4, 2.8, 2.0, belly)
        eyes(c, 10.0, 2.45, 1.4, 1.55)
        critter_mouth(c, 11.9, pink)
        c.px(5, 12, pink)
        c.px(18, 12, pink)
        scarf(c, 14, 5, 18)
        bell(c, 16)
        crown(c, 6, 0)
        sparkle(c, 2, 5)
        sparkle(c, 22, 2, '#ffe6a1')
        sparkle(c, 2, 19, '#ffe6a1')
        c.px(4, 3, WHITE)
        c.px(20, 3, WHITE)

    c.drop_outline()
    return c


def draw_owl(stage: str) -> Canvas:
    p = TINT['owl']
    fur, light, dark, belly, accent = p['fur'], p['light'], p['dark'], p['belly'], p['accent']
    c = Canvas()

    if stage == 'baby':
        # ear tufts
        for s in (-1, 1):
            c.tri((CX + s * 6.0, 4.0), (CX + s * 7.4, 9.4), (CX + s * 3.2, 8.6), fur)
            c.tri((CX + s * 5.9, 5.4), (CX + s * 6.4, 8.4), (CX + s * 4.2, 8.0), dark)
        shaded_oval(c, CX, 14.6, 6.0, 6.4, fur, light, dark)
        shaded_oval(c, 4.6, 16.4, 1.4, 2.2, fur, light, dark)
        shaded_oval(c, 18.4, 16.4, 1.4, 2.2, fur, light, dark)
        c.ellipse(CX, 14.3, 5.0, 4.0, belly)
        owl_eyes(c, 13.6, 2.85, 2.05)
        c.tri((9.8, 16.0), (13.2, 16.0), (CX, 18.6), accent)
        c.px(11, 18, '#c45f33')
        c.px(12, 18, '#c45f33')
        c.ellipse(CX, 19.5, 3.4, 2.0, belly)
        for x, y in ((9, 19), (14, 19), (11, 20), (12, 20)):
            c.px(x, y, dark)
        for sx in (-2.8, 2.8):
            shaded_oval(c, CX + sx, 21.4, 1.5, 0.9, accent, '#ffd66b', dark)

    elif stage == 'young':
        for s in (-1, 1):
            c.tri((CX + s * 5.9, 2.8), (CX + s * 7.3, 8.8), (CX + s * 3.1, 7.9), fur)
            c.tri((CX + s * 5.8, 4.4), (CX + s * 6.3, 7.8), (CX + s * 4.1, 7.3), dark)
        shaded_oval(c, CX, 13.8, 5.8, 6.9, fur, light, dark)
        shaded_oval(c, 4.4, 15.9, 1.5, 2.8, fur, light, dark)
        shaded_oval(c, 18.6, 15.9, 1.5, 2.8, fur, light, dark)
        c.ellipse(CX, 13.4, 4.9, 4.2, belly)
        owl_eyes(c, 12.9, 2.85, 2.0)
        c.tri((9.9, 15.4), (13.1, 15.4), (CX, 17.9), accent)
        c.px(11, 17, '#c45f33')
        c.px(12, 17, '#c45f33')
        c.ellipse(CX, 18.7, 3.4, 2.8, belly)
        for x, y in ((9, 18), (14, 18), (10, 20), (13, 20)):
            c.px(x, y, dark)
            c.px(x + 1, y + 1, dark)
        for sx in (-2.8, 2.8):
            shaded_oval(c, CX + sx, 21.4, 1.5, 0.9, accent, '#ffd66b', dark)
        leaf(c, CX, 1)

    elif stage == 'adult':
        for s in (-1, 1):
            c.tri((CX + s * 5.9, 1.8), (CX + s * 7.4, 8.2), (CX + s * 3.1, 7.2), fur)
            c.tri((CX + s * 5.8, 3.5), (CX + s * 6.4, 7.1), (CX + s * 4.1, 6.6), dark)
        shaded_oval(c, CX, 13.2, 5.9, 7.3, fur, light, dark)
        shaded_oval(c, 3.6, 15.1, 1.8, 3.2, fur, light, dark)
        shaded_oval(c, 19.4, 15.1, 1.8, 3.2, fur, light, dark)
        c.ellipse(CX, 12.6, 5.0, 4.4, belly)
        owl_eyes(c, 12.0, 2.9, 2.05)
        c.tri((9.8, 14.6), (13.2, 14.6), (CX, 17.2), accent)
        c.px(11, 16, '#c45f33')
        c.px(12, 16, '#c45f33')
        c.ellipse(CX, 18.1, 3.5, 3.0, belly)
        for x, y in ((9, 18), (14, 18), (10, 20), (13, 20)):
            c.px(x, y, dark)
            c.px(x + 1, y + 1, dark)
        for sx in (-2.8, 2.8):
            shaded_oval(c, CX + sx, 21.4, 1.6, 0.9, accent, '#ffd66b', dark)
        scarf(c, 16, 7, 16)

    else:  # elder
        for s in (-1, 1):
            c.tri((CX + s * 5.9, 1.6), (CX + s * 7.4, 8.0), (CX + s * 3.1, 7.0), fur)
            c.tri((CX + s * 5.8, 3.3), (CX + s * 6.4, 6.9), (CX + s * 4.1, 6.4), dark)
        shaded_oval(c, CX, 12.8, 6.0, 7.5, fur, light, dark)
        shaded_oval(c, 3.4, 14.8, 1.9, 3.3, fur, light, dark)
        shaded_oval(c, 19.6, 14.8, 1.9, 3.3, fur, light, dark)
        c.ellipse(CX, 12.2, 5.0, 4.4, belly)
        owl_eyes(c, 11.6, 2.9, 2.05)
        c.tri((9.8, 14.2), (13.2, 14.2), (CX, 16.8), accent)
        c.px(11, 15.6, '#c45f33')
        c.px(12, 15.6, '#c45f33')
        c.ellipse(CX, 17.7, 3.6, 3.0, belly)
        for x, y in ((9, 17), (14, 17), (10, 19), (13, 19)):
            c.px(x, y, dark)
            c.px(x + 1, y + 1, dark)
        for sx in (-2.8, 2.8):
            shaded_oval(c, CX + sx, 21.2, 1.6, 0.9, accent, '#ffd66b', dark)
        scarf(c, 15, 7, 16)
        crown(c, 6, 0)
        sparkle(c, 2, 6)
        sparkle(c, 21, 4, '#ffe6a1')
        sparkle(c, 2, 21, '#ffe6a1')
        c.px(4, 4, WHITE)
        c.px(20, 2, WHITE)

    c.drop_outline()
    return c


def render(species: str, stage: str) -> Canvas:
    if species == 'cat':
        return draw_cat(stage)
    if species == 'fox':
        return draw_fox(stage)

    return draw_owl(stage)


# ------------------------------------------------------------------ bosses

BOSS_NAMES = (
    'The Dust Bunny', 'The Sock Goblin', 'The Vacuum Beast', 'The Red Dot',
    'The Paper Bag', 'The Thunder Cat', 'The Squeaky Toy', 'The Shiny Coin',
    'The Bath Monster', 'The Nail Clipper', 'The Empty Bowl', 'The Cardboard Box',
    'The Hairball', 'The Doorbell', 'The Cucumber', 'The Laser Pointer',
    'The Rain Cloud', 'The Suitcase', 'The Feather Duster', 'The Last Treat',
)


def boss_dust_bunny() -> Canvas:
    c = Canvas()
    fur, light, dark, pink = '#d9d2e8', '#f7eef8', '#a89bb8', '#ff9db5'
    for s in (-1, 1):
        ex = CX + s * 2.4
        c.ellipse(ex, 5.0, 1.7, 3.7, fur)
        c.ellipse(ex, 5.2, 0.65, 2.3, pink)
    shaded_oval(c, 18.6, 18.2, 2.0, 2.0, fur, light, dark)
    for sx in (-2.8, 2.8):
        shaded_oval(c, CX + sx, 21.0, 1.8, 1.0, fur, light, dark)
    shaded_oval(c, CX, 14.6, 5.2, 5.6, fur, light, dark)
    for s in (-1, 1):
        c.tri((CX + s * 4.6, 12.8), (CX + s * 7.0, 14.6), (CX + s * 4.2, 15.8), fur)
    c.ellipse(CX, 17.0, 3.3, 2.6, light)
    eyes(c, 13.4, 2.35, 1.35, 1.55)
    c.rect(11, 15, 12, 15, pink)
    c.px(10, 16, OUT)
    c.px(13, 16, OUT)
    c.px(11, 16, OUT)
    c.px(12, 16, OUT)
    c.px(10, 17, pink)
    c.px(13, 17, pink)
    sparkle(c, 2, 8, '#d9d2e8', light)
    sparkle(c, 21, 7, '#d9d2e8', light)
    c.drop_outline()
    return c


def boss_sock_goblin() -> Canvas:
    c = Canvas()
    blue, light, dark, cuff, pink = '#7fb6d9', '#c8e7f7', '#4f8bb3', '#f4eef8', '#ff9db5'
    green, green_dark = '#8ee6a8', '#4fa97a'
    # little goblin ears poking out under the cuff
    for s in (-1, 1):
        c.tri((CX + s * 4.8, 8.8), (CX + s * 8.2, 7.0), (CX + s * 5.8, 11.2), green)
        c.tri((CX + s * 5.6, 9.2), (CX + s * 7.2, 8.2), (CX + s * 5.8, 10.4), green_dark)
    # heel and toe of the sock
    c.ellipse(8.2, 18.2, 3.0, 3.2, blue)
    c.ellipse(15.0, 17.4, 4.9, 4.1, blue)
    c.ellipse(11.2, 11.6, 5.4, 5.6, blue)
    c.ellipse(16.4, 19.2, 3.0, 1.8, dark)
    c.ellipse(7.6, 19.2, 2.0, 1.6, dark)
    c.ellipse(8.6, 12.2, 1.2, 3.0, light)
    # ribbed cuff with a pink stripe
    c.rect(5, 2, 18, 6, cuff)
    c.rect(5, 4, 18, 4, pink)
    c.rect(5, 6, 18, 6, '#d9cfe6')
    for x in (7, 10, 13, 16):
        c.px(x, 3, '#d9cfe6')
    # face
    for s in (-1, 1):
        bl = (CX + s * 4.6, 8.4)
        br = (CX + s * 1.4, 9.4)
        c.line(int(bl[0]), int(bl[1]), int(br[0]), int(br[1]), dark)
    eyes(c, 10.4, 2.0, 1.3, 1.5)
    c.rect(9, 12, 14, 12, DEEP)
    c.px(10, 12, WHITE)
    c.px(12, 12, WHITE)
    c.px(14, 12, WHITE)
    c.px(9, 13, DEEP)
    c.px(14, 13, DEEP)
    c.px(10, 13, pink)
    c.px(13, 13, pink)
    c.drop_outline()
    return c


def boss_vacuum_beast() -> Canvas:
    c = Canvas()
    body, dark, light, glow = '#8f7ad9', '#5d4aa3', '#c6a8ff', '#ffd66b'
    steel, steel_dark = '#b9c6d9', '#6d7891'
    # wheels
    for x in (7.4, 15.6):
        c.ellipse(x, 20.4, 2.4, 1.8, steel_dark)
        c.ellipse(x, 20.4, 1.1, 0.9, DEEP)
    # top handle
    c.rect(9, 5, 14, 8, dark)
    c.rect(10, 6, 13, 6, '#3d4660')
    # hose curling up the right side
    c.line(17, 14, 20, 12, dark)
    c.line(20, 12, 21, 8, dark)
    c.ellipse(21, 6.4, 1.5, 2.0, steel)
    c.ellipse(21, 6.4, 0.8, 1.2, DEEP)
    # body
    c.ellipse(CX, 14.0, 6.9, 5.7, body)
    c.ellipse(CX + 0.4, 16.4, 6.2, 2.8, dark)
    c.ellipse(8.2, 11.4, 2.3, 1.3, light)
    # glowing ring eye / mouth
    c.ellipse(CX, 14.2, 4.4, 4.2, OUT)
    c.ellipse(CX, 14.2, 3.7, 3.5, steel)
    c.ellipse(CX, 14.2, 2.8, 2.7, glow)
    c.ellipse(CX, 14.5, 1.0, 2.0, DEEP)
    c.px(10, 12, WHITE)
    c.px(11, 11, '#fff0b8')
    # brows
    c.line(6, 8, 10, 9, dark)
    c.line(17, 8, 13, 9, dark)
    c.drop_outline()
    return c


def boss_red_dot() -> Canvas:
    c = Canvas()
    red, light, dark = '#ff5d6c', '#ffb3ba', '#b33245'
    c.ellipse(CX, 12.0, 7.6, 7.6, '#7a2a3f')
    c.ellipse(CX, 12.0, 6.5, 6.5, red)
    c.ellipse(CX + 0.4, 13.2, 5.6, 5.0, '#e54459')
    c.ellipse(CX - 0.3, 11.2, 5.3, 5.3, red)
    c.ellipse(8.7, 8.8, 2.0, 1.4, light)
    c.line(7, 9, 9, 10, dark)
    c.line(16, 9, 14, 10, dark)
    eyes(c, 12.0, 2.2, 1.3, 1.5)
    c.px(10, 14, DEEP)
    c.px(11, 15, DEEP)
    c.px(12, 15, DEEP)
    c.px(13, 14, DEEP)
    sparkle(c, 2, 4, '#ffb3ba')
    sparkle(c, 21, 5, '#ff9db5')
    sparkle(c, 21, 20, '#ffb3ba')
    sparkle(c, 2, 20, '#ff9db5')
    c.drop_outline()
    return c


def boss_paper_bag() -> Canvas:
    c = Canvas()
    paper, fold, dark, pink = '#d9b382', '#f0d2a1', '#9a7047', '#ff9db5'
    # crumpled top folds
    c.tri((5, 8), (4, 3), (8, 6), paper)
    c.tri((7, 7), (10, 1), (13, 6), fold)
    c.tri((12, 6), (16, 2), (18, 8), paper)
    c.tri((4, 4), (6, 3), (6, 6), dark)
    c.tri((16, 3), (18, 4), (17, 7), dark)
    # bag body
    c.rect(5, 6, 18, 21, paper)
    c.rect(5, 6, 18, 8, fold)
    c.rect(17, 9, 18, 21, dark)
    c.rect(5, 20, 18, 21, '#c49a69')
    c.px(5, 21, paper)
    c.px(7, 9, fold)
    c.px(11, 9, fold)
    c.px(15, 9, fold)
    c.line(6, 19, 7, 13, dark)
    c.line(17, 18, 16, 13, dark)
    # face
    c.line(7, 10, 10, 11, dark)
    c.line(16, 10, 13, 11, dark)
    eyes(c, 13.0, 2.6, 1.4, 1.6)
    c.rect(11, 15, 12, 15, dark)
    c.px(10, 16, DEEP)
    c.px(13, 16, DEEP)
    c.px(11, 16, DEEP)
    c.px(12, 16, DEEP)
    c.ellipse(7.4, 15.0, 1.1, 0.7, pink)
    c.ellipse(15.6, 15.0, 1.1, 0.7, pink)
    c.drop_outline()
    return c


def boss_thunder_cat() -> Canvas:
    c = Canvas()
    fur, gold, dark = '#f7c948', '#fff0a8', '#b78221'
    # bolt tail behind
    c.line(18, 12, 21, 15, dark)
    c.line(21, 15, 19, 15, dark)
    c.line(19, 15, 21, 20, dark)
    # cheek fluff
    for s in (-1, 1):
        c.tri((CX + s * 5.6, 12.8), (CX + s * 8.1, 14.8), (CX + s * 5.2, 17.0), fur)
    # lightning ears
    for s in (-1, 1):
        c.tri((CX + s * 3.6, 8.4), (CX + s * 7.2, 7.8), (CX + s * 6.4, 0.8), fur)
        c.tri((CX + s * 4.8, 7.4), (CX + s * 6.4, 7.2), (CX + s * 6.0, 2.8), gold)
        c.tri((CX + s * 6.2, 4.8), (CX + s * 7.0, 5.2), (CX + s * 6.6, 3.0), dark)
    c.ellipse(CX, 12.4, 6.8, 5.7, fur)
    c.ellipse(CX + 0.3, 14.2, 6.0, 3.6, '#eebc35')
    c.ellipse(CX - 0.6, 13.0, 5.8, 4.6, fur)
    c.ellipse(CX, 15.2, 3.3, 2.0, '#fff0c8')
    c.line(7, 10, 10, 11, dark)
    c.line(16, 10, 13, 11, dark)
    eyes(c, 12.2, 2.55, 1.4, 1.55)
    c.rect(11, 14, 12, 14, '#ff9db5')
    c.px(9, 16, DEEP)
    c.px(10, 17, DEEP)
    c.px(11, 17, DEEP)
    c.px(12, 17, DEEP)
    c.px(13, 17, DEEP)
    c.px(14, 16, DEEP)
    sparkle(c, 2, 7, '#fff0a8')
    sparkle(c, 21, 4, '#fff0a8')
    c.drop_outline()
    return c


def boss_squeaky_toy() -> Canvas:
    c = Canvas()
    body, belly, blue, light = '#ff9db5', '#ffe6ec', '#7fb6d9', '#c8e7f7'
    for s in (-1, 1):
        c.ellipse(CX + s * 3.9, 5.8, 2.6, 2.6, blue)
        c.ellipse(CX + s * 3.9 - 0.6, 5.2, 1.0, 0.9, light)
    c.ellipse(CX, 13.6, 6.6, 6.4, body)
    c.ellipse(CX + 0.4, 15.4, 5.8, 4.6, '#e07a95')
    c.ellipse(CX - 0.5, 13.0, 5.8, 5.4, body)
    c.ellipse(CX - 2.8, 10.0, 1.6, 1.2, '#ffc2d1')
    c.ellipse(CX, 15.8, 3.9, 3.2, belly)
    eyes(c, 12.8, 2.35, 1.35, 1.55)
    c.px(11, 14, DEEP)
    c.px(12, 14, DEEP)
    c.px(10, 15, DEEP)
    c.px(13, 15, DEEP)
    # squeaker knob
    c.ellipse(CX, 19.8, 1.5, 1.2, blue)
    c.ellipse(CX, 19.8, 0.55, 0.5, DEEP)
    # squeak lines
    for y in (8, 11, 14):
        c.px(21, y, blue)
        c.px(22, y - 1, blue)
        c.px(1, y - 1, blue)
    c.drop_outline()
    return c


def boss_shiny_coin() -> Canvas:
    c = Canvas()
    gold, light, dark = '#ffd66b', '#fff0b8', '#b68a2b'
    c.ellipse(CX, 12.2, 8.2, 8.2, dark)
    c.ellipse(CX, 12.0, 7.4, 7.4, gold)
    c.ellipse(CX, 12.0, 5.8, 5.8, dark)
    c.ellipse(CX, 12.0, 5.2, 5.2, '#ffe38f')
    c.ellipse(8.4, 8.2, 1.5, 1.0, light)
    eyes(c, 11.4, 2.2, 1.25, 1.45, '#6b4a12')
    c.px(10, 13.4, '#6b4a12')
    c.px(11, 14, '#6b4a12')
    c.px(12, 14, '#6b4a12')
    c.px(13, 13.4, '#6b4a12')
    c.px(6, 12, light)
    c.px(17, 12, light)
    sparkle(c, 2, 4, light)
    sparkle(c, 21, 19, light)
    c.px(21, 5, gold)
    c.px(2, 20, gold)
    c.drop_outline()
    return c


def boss_bath_monster() -> Canvas:
    c = Canvas()
    tub, dark, light, foam, foam_dark, bubble = '#8ee6d0', '#56b8ab', '#d9fff4', '#f4eef8', '#c9d9e8', '#8fc7ff'
    # feet
    for x in (7.0, 16.0):
        c.ellipse(x, 20.8, 1.8, 1.2, dark)
    # tub
    c.rect(3, 12, 20, 17, tub)
    c.ellipse(CX, 17.4, 8.6, 3.6, tub)
    c.ellipse(CX, 18.8, 7.6, 2.0, dark)
    c.rect(3, 12, 4, 16, light)
    c.rect(5, 14, 5, 17, light)
    # rim
    c.ellipse(CX, 11.4, 9.0, 2.6, foam)
    c.ellipse(CX, 11.2, 8.0, 1.8, bubble)
    c.ellipse(CX, 11.0, 6.8, 1.1, '#4f8fc4')
    # foam cloud
    for x, y, rx, ry in ((7.4, 8.2, 2.8, 2.4), (CX, 6.4, 3.2, 2.8), (15.6, 8.2, 2.8, 2.4), (9.0, 4.8, 1.5, 1.3), (14.2, 5.0, 1.3, 1.2)):
        c.ellipse(x, y, rx, ry, foam)
    c.ellipse(CX + 1.2, 9.4, 4.6, 1.6, foam_dark)
    c.ellipse(8.0, 7.0, 1.8, 1.2, '#ffffff')
    eyes(c, 8.0, 1.9, 1.05, 1.25)
    c.px(11, 10, DEEP)
    c.px(12, 10, DEEP)
    c.px(10, 11, DEEP)
    c.px(13, 11, DEEP)
    # floating bubbles
    for x, y, r in ((2.4, 5.8, 1.3), (21.2, 4.8, 1.4), (1.8, 10.0, 0.9), (21.8, 10.4, 1.0)):
        c.ellipse(x, y, r + 0.5, r + 0.5, foam_dark)
        c.ellipse(x, y, r, r, bubble)
        c.px(x - r * 0.4, y - r * 0.4, foam)
    c.drop_outline()
    return c


def boss_nail_clipper() -> Canvas:
    c = Canvas()
    steel, light, dark, taupe, taupe_dark = '#b9c6d9', '#eef3ff', '#6d7891', '#d9c9a8', '#9a7551'
    # lower handle (with the face)
    c.ellipse(9.8, 17.4, 8.4, 2.8, steel)
    c.ellipse(10.0, 18.8, 7.4, 1.4, dark)
    c.ellipse(9.0, 16.8, 6.2, 1.2, light)
    # pivot
    c.ellipse(17.2, 13.0, 2.2, 2.2, dark)
    c.ellipse(17.2, 13.0, 1.2, 1.2, steel)
    # upper jaw (open like a pincer)
    c.tri((3.4, 4.0), (17.6, 11.2), (16.8, 13.6), light)
    c.tri((4.6, 4.8), (16.8, 11.6), (16.4, 12.8), steel)
    c.tri((6.4, 5.6), (15.6, 11.2), (15.2, 12.0), taupe)
    # lower jaw
    c.tri((4.2, 7.6), (17.0, 12.8), (16.2, 15.0), steel)
    c.tri((5.6, 8.2), (16.0, 12.9), (15.6, 14.0), dark)
    # jaw tip + highlight
    c.ellipse(4.2, 5.0, 1.0, 1.0, light)
    c.px(5.2, 4.2, WHITE)
    c.px(6.4, 5.0, taupe_dark)
    # face on the lower handle
    c.line(6, 15, 9, 16, dark)
    c.line(14, 15, 11, 16, dark)
    eyes(c, 17.2, 2.5, 1.2, 1.15, DEEP)
    c.px(11, 19, taupe_dark)
    c.px(12, 19, taupe_dark)
    sparkle(c, 2, 10, '#eef3ff')
    c.drop_outline()
    return c


def boss_empty_bowl() -> Canvas:
    c = Canvas()
    bowl, light, dark, rim, water = '#6fa8e8', '#a9d1ff', '#4f86c6', '#f4eef8', '#324f7f'
    c.ellipse(CX, 20.2, 4.4, 1.2, dark)
    c.ellipse(CX, 15.8, 8.4, 5.4, bowl)
    c.ellipse(CX + 0.5, 18.0, 7.2, 2.6, dark)
    c.ellipse(CX - 2.0, 15.0, 5.8, 4.0, bowl)
    c.ellipse(6.2, 14.2, 1.0, 2.4, light)
    c.ellipse(CX, 10.4, 9.0, 2.9, rim)
    c.ellipse(CX, 10.3, 8.1, 2.2, light)
    c.ellipse(CX, 10.4, 7.3, 1.8, water)
    c.ellipse(CX, 10.9, 5.4, 1.0, '#20355c')
    c.px(6.2, 11.0, '#ffffff')
    c.px(17.0, 10.6, '#ffffff')
    # face on the bowl front
    c.line(7, 14, 9, 15, dark)
    c.line(16, 14, 14, 15, dark)
    eyes(c, 16.0, 2.5, 1.3, 1.4)
    c.px(11, 18, DEEP)
    c.px(12, 18, DEEP)
    c.px(10, 19, DEEP)
    c.px(13, 19, DEEP)
    c.ellipse(CX, 21.0, 3.0, 0.8, rim)
    c.px(11, 20, dark)
    c.px(12, 20, dark)
    c.drop_outline()
    return c


def boss_cardboard_box() -> Canvas:
    c = Canvas()
    box, light, dark, tape = '#c9945f', '#e8c896', '#8a5f36', '#f0d9ae'
    # open flaps
    c.tri((3, 8), (1.2, 4.0), (8.8, 6.4), light)
    c.tri((20, 8), (22.8, 4.0), (14.2, 6.4), light)
    c.tri((7, 6), (16, 6), (17.2, 8.6), box)
    c.tri((1.6, 4.4), (3.4, 8.0), (6.0, 7.2), light)
    # box front
    c.rect(3, 8, 20, 21, box)
    c.rect(3, 8, 20, 9, light)
    c.rect(19, 10, 20, 21, dark)
    c.rect(3, 20, 20, 21, '#b07d4a')
    # packing tape
    c.rect(11, 10, 12, 21, tape)
    c.rect(12, 10, 12, 20, '#d9bd88')
    # shipping label
    c.rect(14, 17, 18, 19, '#f4eef8')
    c.px(15, 18, dark)
    c.px(16, 18, dark)
    c.px(17, 18, dark)
    c.px(14, 19, dark)
    c.px(18, 19, dark)
    # face
    c.line(6, 11, 9, 12, dark)
    c.line(17, 11, 14, 12, dark)
    eyes(c, 14.0, 2.6, 1.35, 1.5)
    c.px(11, 16, DEEP)
    c.px(12, 16, DEEP)
    c.px(10, 17, DEEP)
    c.px(13, 17, DEEP)
    c.px(6, 10, light)
    c.px(17, 10, light)
    c.drop_outline()
    return c


def boss_hairball() -> Canvas:
    c = Canvas()
    fur, dark, light, pink = '#9b8aa8', '#5f516d', '#d9cfe3', '#ff9db5'
    tufts = (
        ((7.0, 8.4), (4.4, 5.4)), ((11.0, 6.8), (10.6, 3.0)), ((15.8, 8.2), (18.8, 5.0)),
        ((18.0, 12.2), (21.8, 11.0)), ((17.4, 16.6), (20.6, 19.0)), ((11.6, 19.2), (11.8, 22.4)),
        ((5.8, 16.8), (2.6, 18.8)), ((4.8, 12.4), (1.4, 11.2)),
    )
    for i, (a, b) in enumerate(tufts):
        c.line(int(a[0]), int(a[1]), int(b[0]), int(b[1]), dark if i % 2 == 0 else fur)
    c.ellipse(CX, 13.0, 6.5, 6.1, fur)
    c.ellipse(CX + 0.4, 14.4, 5.8, 4.6, '#8a7898')
    c.ellipse(CX - 0.4, 12.4, 6.0, 5.4, fur)
    c.ellipse(8.6, 9.6, 2.4, 1.6, light)
    for x, y in ((5.8, 9.6), (7.2, 7.2), (11.0, 6.2), (15.2, 7.2), (17.6, 9.8), (6.6, 16.0), (16.4, 16.0), (9.6, 18.4), (14.0, 18.6)):
        c.px(x, y, dark if x % 2 else light)
    eyes(c, 12.8, 2.35, 1.35, 1.5)
    c.ellipse(7.4, 15.6, 1.1, 0.7, pink)
    c.ellipse(15.6, 15.6, 1.1, 0.7, pink)
    c.px(10, 15.6, DEEP)
    c.px(11, 16.2, DEEP)
    c.px(12, 16.2, DEEP)
    c.px(13, 15.6, DEEP)
    c.px(11, 17, pink)
    c.px(12, 17, pink)
    c.drop_outline()
    return c


def boss_doorbell() -> Canvas:
    c = Canvas()
    plate, light, dark, gold, gold_light, screw = '#d9c9a8', '#f4ead0', '#8a7551', '#ffd66b', '#fff0b8', '#6d5a42'
    # rounded plate
    c.rect(6, 3, 17, 20, plate)
    c.ellipse(CX, 3.2, 5.8, 2.0, plate)
    c.ellipse(CX, 19.9, 5.8, 2.0, plate)
    c.rect(17, 4, 17, 19, dark)
    c.rect(6, 3, 7, 19, light)
    c.px(8, 3, screw)
    c.px(15, 3, screw)
    # speaker grille
    for y in (5, 6):
        c.rect(9, y, 14, y, screw)
    # glowing ring button
    c.ellipse(CX, 12.6, 4.9, 4.9, OUT)
    c.ellipse(CX, 12.6, 4.2, 4.2, gold)
    c.ellipse(CX, 12.6, 3.4, 3.4, gold_light)
    c.ellipse(CX, 12.6, 2.9, 2.9, '#ffe38f')
    c.px(8.6, 10.0, WHITE)
    eyes(c, 12.2, 1.3, 0.85, 1.0)
    c.px(11, 14, DEEP)
    c.px(12, 14, DEEP)
    # ding sparkles
    sparkle(c, 21, 5, gold, light)
    sparkle(c, 2, 15, '#f4ead0', WHITE)
    c.px(20, 9, dark)
    c.px(21, 8, dark)
    c.drop_outline()
    return c


def boss_cucumber() -> Canvas:
    c = Canvas()
    green, light, dark = '#4fa56b', '#9be0a8', '#2f7245'
    c.rect(11, 2, 12, 4, dark)
    c.ellipse(CX, 13.0, 4.9, 9.0, green)
    c.ellipse(CX + 1.4, 14.2, 3.4, 7.4, '#3f915b')
    c.ellipse(CX - 0.6, 12.2, 4.3, 8.4, green)
    c.ellipse(CX - 1.7, 10.0, 1.2, 5.4, light)
    for x, y in ((6.6, 8.0), (16.6, 9.8), (6.8, 16.2), (16.4, 14.8), (8.2, 20.0), (15.2, 19.6), (4.8, 13.0)):
        c.px(x, y, dark)
        c.px(x + 1, y, '#3f915b')
    c.ellipse(5.4, 6.4, 0.8, 1.2, light)
    # startled eyes
    for s in (-1, 1):
        ex = CX + s * 2.0
        c.ellipse(ex, 12.6, 1.8, 1.9, OUT)
        c.ellipse(ex, 12.6, 1.25, 1.35, WHITE)
        c.ellipse(ex, 12.7, 0.65, 0.75, DEEP)
        c.px(ex - 0.5, 12.2, '#c9b8d9')
    c.ellipse(CX, 16.4, 0.9, 1.1, DEEP)
    c.px(11, 16, '#ff9db5')
    c.px(12, 16, '#ff9db5')
    c.ellipse(7.2, 14.8, 0.9, 0.6, '#ffb3c1')
    c.ellipse(15.8, 14.8, 0.9, 0.6, '#ffb3c1')
    c.drop_outline()
    return c


def boss_laser_pointer() -> Canvas:
    c = Canvas()
    steel, light, dark, red, pink = '#6f7d9c', '#b9c6d9', '#3d4660', '#ff5d6c', '#ffb3ba'
    # beam to the target dot
    c.line(17, 11, 21, 5, red)
    c.line(17, 12, 21, 6, red)
    c.ellipse(21, 4.4, 1.7, 1.7, red)
    c.ellipse(21, 4.4, 0.9, 0.9, pink)
    c.px(20, 3, WHITE)
    for x, y in ((21, 1), (18, 4), (21, 8), (23, 4)):
        c.px(x, y, red)
    # barrel
    c.rect(2, 10, 14, 15, steel)
    c.ellipse(2.4, 12.5, 1.4, 2.8, steel)
    c.rect(3, 10, 14, 11, light)
    c.rect(3, 15, 14, 15, dark)
    # red button
    c.rect(6, 8, 8, 9, red)
    c.px(6, 8, pink)
    # lens ring and tip
    c.rect(14, 9, 16, 16, dark)
    c.rect(16, 11, 17, 14, light)
    c.rect(17, 12, 17, 13, red)
    # face
    c.line(5, 11, 7, 12, dark)
    c.line(12, 11, 10, 12, dark)
    eyes(c, 13.0, 2.2, 1.15, 1.25)
    c.px(9, 13, dark)
    c.drop_outline()
    return c


def boss_rain_cloud() -> Canvas:
    c = Canvas()
    cloud, light, dark, drop = '#9fb4e8', '#d9e6ff', '#6f86c4', '#8fc7ff'
    c.ellipse(7.6, 8.6, 3.6, 3.2, cloud)
    c.ellipse(12.2, 6.8, 4.2, 3.9, cloud)
    c.ellipse(16.6, 8.8, 3.4, 3.0, cloud)
    c.ellipse(CX, 10.8, 7.9, 2.9, cloud)
    c.ellipse(CX, 12.6, 7.2, 1.6, dark)
    c.ellipse(7.2, 7.3, 2.0, 1.3, light)
    c.ellipse(11.8, 5.2, 2.4, 1.5, light)
    c.ellipse(15.8, 7.4, 1.6, 1.0, light)
    c.line(7, 9, 9, 10, dark)
    c.line(16, 9, 14, 10, dark)
    eyes(c, 10.6, 2.3, 1.25, 1.35)
    c.ellipse(CX, 12.8, 0.9, 0.7, DEEP)
    c.px(11, 12, '#ff9db5')
    c.px(12, 12, '#ff9db5')
    for x, y in ((4, 15), (9, 17), (14, 15), (7, 19), (12, 19), (17, 18)):
        stamp(c, x, y, DROP_ROWS, DROP_COLORS)
    c.drop_outline()
    return c


def boss_suitcase() -> Canvas:
    c = Canvas()
    case, light, dark, strap, gold = '#b97945', '#d39866', '#8a5f36', '#7a4426', '#ffd66b'
    # handle
    c.ellipse(CX, 4.9, 3.8, 2.7, strap)
    c.clear_ellipse(CX, 4.7, 1.9, 2.3)
    # body
    c.rect(2, 7, 21, 21, case)
    c.rect(2, 7, 21, 8, light)
    c.rect(20, 9, 21, 21, dark)
    c.rect(2, 20, 21, 21, dark)
    # straps
    c.rect(6, 7, 7, 21, strap)
    c.rect(16, 7, 17, 21, strap)
    c.px(6, 8, light)
    c.px(16, 8, light)
    c.px(6, 12, light)
    c.px(16, 12, light)
    # latches
    c.rect(5, 9, 8, 10, gold)
    c.rect(15, 9, 18, 10, gold)
    c.px(6, 9, '#fff0b8')
    c.px(16, 9, '#fff0b8')
    # stickers
    c.ellipse(4.6, 17.8, 1.5, 1.5, '#8fc7ff')
    c.px(4, 17.8, '#f4eef8')
    c.px(5, 17.8, '#f4eef8')
    c.ellipse(18.6, 18.0, 1.3, 1.3, '#ff9db5')
    c.px(18, 17.8, '#fff0b8')
    # face
    c.line(8, 12, 10, 13, dark)
    c.line(15, 12, 13, 13, dark)
    eyes(c, 14.0, 2.4, 1.25, 1.4)
    c.px(11, 16, DEEP)
    c.px(12, 16, DEEP)
    c.px(10, 17, DEEP)
    c.px(13, 17, DEEP)
    c.drop_outline()
    return c


def boss_feather_duster() -> Canvas:
    c = Canvas()
    teal, light, dark, gold, gold_dark = '#5bc7c9', '#b8f4f4', '#3a9ca0', '#ffd66b', '#b68a2b'
    # handle
    c.rect(10, 16, 13, 22, gold)
    c.rect(12, 16, 13, 22, gold_dark)
    c.rect(10, 21, 13, 22, '#ffe6a1')
    # feather fan
    plumes = (
        (4.6, 11.6, 2.1, 3.9, dark), (7.4, 9.0, 2.4, 4.7, teal),
        (CX, 7.6, 2.7, 5.4, light), (15.6, 9.0, 2.4, 4.7, teal),
        (18.4, 11.6, 2.1, 3.9, dark),
    )
    for x, y, rx, ry, color in plumes:
        c.ellipse(x, y, rx, ry, color)
    c.ellipse(CX, 12.8, 5.0, 4.2, teal)
    c.ellipse(CX, 12.6, 3.5, 3.3, light)
    # feather barbs
    for x, y in ((4.6, 10.0), (7.6, 7.2), (11.2, 5.2), (15.8, 7.2), (18.4, 10.0), (5.8, 13.0), (17.2, 13.0)):
        c.px(x, y, light if x not in (4, 18) else teal)
        c.px(x + 1, y + 1, dark)
    # face on the center fluff
    eyes(c, 12.6, 2.0, 1.15, 1.3)
    c.px(11, 14.2, dark)
    c.px(12, 14.2, dark)
    c.px(10, 14.8, dark)
    c.px(13, 14.8, dark)
    c.ellipse(7.6, 14.4, 0.9, 0.6, '#ffb3c1')
    c.ellipse(15.4, 14.4, 0.9, 0.6, '#ffb3c1')
    c.px(9, 15, gold)
    c.px(14, 15, gold)
    c.drop_outline()
    return c


def boss_last_treat() -> Canvas:
    c = Canvas()
    meat, light, dark, bone, bone_dark, gold = '#c9804d', '#e3a26b', '#a35f33', '#f4eef8', '#cdbdd6', '#ffd66b'
    # bone ends
    for x, y in ((5.6, 8.6), (5.6, 14.8), (17.4, 8.6), (17.4, 14.8)):
        c.ellipse(x, y, 2.7, 2.6, bone)
    c.rect(5, 9, 18, 14, bone)
    for x, y in ((4.6, 8.0), (6.6, 7.4), (16.4, 7.4), (4.6, 14.2), (16.4, 14.2)):
        c.px(x, y, '#ffffff')
    c.ellipse(5.4, 16.6, 1.4, 0.8, bone_dark)
    c.ellipse(17.6, 16.6, 1.4, 0.8, bone_dark)
    # glazed treat center
    c.ellipse(CX, 11.8, 6.4, 4.8, meat)
    c.ellipse(CX + 0.4, 13.4, 5.8, 3.2, dark)
    c.ellipse(CX - 0.4, 11.2, 6.0, 4.2, meat)
    c.ellipse(8.8, 8.8, 2.0, 1.0, light)
    # icing drips
    for x in (7, 10, 13, 16):
        c.px(x, 15, '#ffd9a8')
        c.px(x, 16, '#ffd9a8')
    # face
    eyes(c, 11.4, 2.3, 1.25, 1.4)
    c.px(11, 13.4, DEEP)
    c.px(12, 13.4, DEEP)
    c.px(10, 14.2, DEEP)
    c.px(13, 14.2, DEEP)
    c.ellipse(8.0, 13.4, 1.0, 0.6, '#ffb3c1')
    c.ellipse(15.0, 13.4, 1.0, 0.6, '#ffb3c1')
    sparkle(c, 1, 5, gold)
    sparkle(c, 22, 4, gold)
    sparkle(c, 22, 20, gold)
    c.px(3, 20, gold)
    c.drop_outline()
    return c


BOSS_DRAWERS = (
    boss_dust_bunny, boss_sock_goblin, boss_vacuum_beast, boss_red_dot,
    boss_paper_bag, boss_thunder_cat, boss_squeaky_toy, boss_shiny_coin,
    boss_bath_monster, boss_nail_clipper, boss_empty_bowl, boss_cardboard_box,
    boss_hairball, boss_doorbell, boss_cucumber, boss_laser_pointer,
    boss_rain_cloud, boss_suitcase, boss_feather_duster, boss_last_treat,
)


def svg_of(canvas: Canvas, scale: int = 1) -> str:
    """Write compact run-length path data, one path per color."""
    runs_by_color: dict[str, list[str]] = {}
    g = canvas.g

    for y in range(canvas.size):
        x = 0

        while x < canvas.size:
            color = g[y][x]

            if color is None:
                x += 1
                continue

            run = 1

            while x + run < canvas.size and g[y][x + run] == color:
                run += 1

            runs_by_color.setdefault(color, []).append(
                f'M{x * scale} {y * scale}h{run * scale}v{scale}h{-run * scale}z'
            )
            x += run

    n = canvas.size * scale
    paths = ''.join(f'<path fill="{color}" d="{"".join(runs)}"/>' for color, runs in runs_by_color.items())

    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n} {n}" shape-rendering="crispEdges">{paths}</svg>'


def png_image(canvas: Canvas, scale: int = 12) -> Image.Image:
    n = canvas.size
    img = Image.new('RGBA', (n, n), (0, 0, 0, 0))

    for y in range(n):
        for x in range(n):
            color = canvas.g[y][x]

            if color is not None:
                rgb = tuple(int(color[i:i + 2], 16) for i in (1, 3, 5))
                img.putpixel((x, y), (*rgb, 255))

    return img.resize((n * scale, n * scale), Image.Resampling.NEAREST)


def preview(path: str) -> None:
    cell = 144
    pad = 12
    sheet = Image.new('RGB', (cell * 4 + pad * 5, cell * 3 + pad * 4), (23, 19, 31))

    for row, species in enumerate(SPECIES):
        for col, stage in enumerate(STAGES):
            sprite = png_image(render(species, stage), 6).resize((cell, cell), Image.Resampling.NEAREST)
            x = pad + col * (cell + pad)
            y = pad + row * (cell + pad)
            sheet.paste(sprite, (x, y), sprite)

    sheet.save(path)
    print('wrote', path)


def build() -> None:
    DOCS_PETS.mkdir(parents=True, exist_ok=True)
    entries = []

    for species in SPECIES:
        for stage in STAGES:
            canvas = render(species, stage)
            png_image(canvas, 12).save(DOCS_PETS / f'{species}-{stage}.png')
            svg = svg_of(canvas, 1)
            data = 'data:image/svg+xml;base64,' + base64.b64encode(svg.encode('utf-8')).decode('ascii')
            entries.append((species, stage, data))

    boss_entries = []

    for index, drawer in enumerate(BOSS_DRAWERS, 1):
        canvas = drawer()
        png_image(canvas, 12).save(DOCS_PETS / f'boss-{index:02d}.png')
        svg = svg_of(canvas, 1)
        data = 'data:image/svg+xml;base64,' + base64.b64encode(svg.encode('utf-8')).decode('ascii')
        boss_entries.append(data)

    lines = [
        '// Generated by tools/make_pets.py. Do not edit by hand.',
        '// Pixel pets for the Desktop GUI and card pages; terminals keep emoji.',
        "import type { PetSpecies } from './types'",
        "import type { PetStage } from './pet'",
        '',
        "export const PET_SPRITE_STAGES: readonly PetStage[] = ['baby', 'young', 'adult', 'elder']",
        '',
        'const SPRITES: Record<PetSpecies, Record<PetStage, string>> = {',
    ]

    for species in SPECIES:
        lines.append(f'  {species}: {{')
        for sp, stage, data in entries:
            if sp == species:
                lines.append(f"    {stage}: '{data}',")
        lines.append('  },')

    lines += [
        '}',
        '',
        'const CACHE = new Map<string, string>()',
        '',
        'export function petSpriteDataUrl(species: PetSpecies, stage: PetStage): string {',
        '  const key = `${species}:${stage}`',
        '  const cached = CACHE.get(key)',
        '',
        '  if (cached !== undefined) return cached',
        '',
        '  const sprite = (SPRITES[species] ?? SPRITES.fox)[stage] ?? SPRITES.fox.baby',
        '  CACHE.set(key, sprite)',
        '',
        '  return sprite',
        '}',
        '',
        'export function petSpriteFileOf(species: PetSpecies, stage: PetStage): string {',
        '  return `pets/${species}-${stage}.png`',
        '}',
        '',
        'const BOSS_SPRITES: readonly string[] = [',
    ]

    for data in boss_entries:
        lines.append(f"  '{data}',")

    lines += [
        ']',
        '',
        '/** Pixel art for the 20-boss cycle, indexed by depth. */',
        'export function bossSpriteDataUrl(depth: number): string {',
        '  const index = bossSpriteIndex(depth) - 1',
        '',
        "  return BOSS_SPRITES[index] ?? BOSS_SPRITES[0] ?? ''",
        '}',
        '',
        'export function bossSpriteFileOf(depth: number): string {',
        "  return `pets/boss-${String(bossSpriteIndex(depth)).padStart(2, '0')}.png`",
        '}',
        '',
        'function bossSpriteIndex(depth: number): number {',
        '  const safe = Number.isFinite(depth) ? Math.max(1, Math.floor(depth)) : 1',
        '',
        '  return ((safe - 1) % 20) + 1',
        '}',
        '',
    ]

    SPRITES_TS.write_text('\n'.join(lines), encoding='utf-8')
    print(f'wrote {SPRITES_TS.relative_to(ROOT)} and {len(entries)} pet + {len(boss_entries)} boss sprites to {DOCS_PETS.relative_to(ROOT)}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--preview', default='')
    args = parser.parse_args()

    if args.preview:
        preview(args.preview)
    else:
        build()
