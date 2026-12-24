#!/usr/bin/env python3
"""Build the pixel pet and boss sprites and write the generated sprite module.

The PNG files go to docs/pets/ for the card and duel pages. The SVG data URLs
go to plugins/vibe-pets/hooks/pets/sprites.ts for the OpenCode Desktop GUI.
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
SIZE = 16
SPECIES = ('cat', 'fox', 'owl')
STAGES = ('baby', 'young', 'adult', 'elder')

OUT = '#2a182f'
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

STAGE_ACCENT = {
    'young': ('#8ee6a8', '#4fa97a'),
    'adult': ('#8fc7ff', '#4f7fbf'),
    'elder': ('#ffd66b', '#fff0b8'),
}


class Canvas:
    def __init__(self) -> None:
        self.g = [[None] * SIZE for _ in range(SIZE)]

    def px(self, x: float, y: float, color: str | None) -> None:
        xi, yi = int(round(x)), int(round(y))

        if 0 <= xi < SIZE and 0 <= yi < SIZE:
            self.g[yi][xi] = color

    def rect(self, x0: int, y0: int, x1: int, y1: int, color: str | None) -> None:
        for y in range(max(0, y0), min(SIZE - 1, y1) + 1):
            for x in range(max(0, x0), min(SIZE - 1, x1) + 1):
                self.g[y][x] = color

    def ellipse(self, cx: float, cy: float, rx: float, ry: float, color: str) -> None:
        for y in range(SIZE):
            for x in range(SIZE):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
                    self.g[y][x] = color

    def orn_ellipse(self, cx: float, cy: float, rx: float, ry: float, fill: str) -> None:
        self.ellipse(cx, cy, rx + 0.7, ry + 0.7, OUT)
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

    def tri(self, a, b, c, color: str) -> None:
        for y in range(SIZE):
            for x in range(SIZE):
                if self._in_tri(x, y, a, b, c):
                    self.g[y][x] = color

    def line(self, x0: int, y0: int, x1: int, y1: int, color: str) -> None:
        dx = abs(x1 - x0)
        dy = -abs(y1 - y0)
        sx = 1 if x0 < x1 else -1
        sy = 1 if y0 < y1 else -1
        err = dx + dy
        x, y = x0, y0

        while True:
            self.px(x, y, color)
            if x == x1 and y == y1:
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

        for y in range(SIZE):
            for x in range(SIZE):
                if self.g[y][x] is not None:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < SIZE and 0 <= ny < SIZE and self.g[ny][nx] is not None and self.g[ny][nx] != OUT:
                        add.append((x, y))
                        break

        for x, y in add:
            self.g[y][x] = OUT


def mirror(canvas: Canvas, draw) -> None:
    draw(canvas, 1)
    draw(canvas, -1)


def mx(x: float, side: int) -> float:
    return x if side > 0 else 15 - x


def eyes(canvas: Canvas, cy: float, gap: float = 2.1, rx: float = 0.95) -> None:
    for side in (-1, 1):
        ex = 7.5 + side * gap
        canvas.ellipse(ex, cy, rx + 0.15, rx + 0.3, OUT)
        canvas.ellipse(ex, cy, rx, rx + 0.1, '#2b1730')
        canvas.px(ex - 0.45, cy - 0.55, WHITE)


def sparkles(canvas: Canvas, points) -> None:
    for x, y, color in points:
        canvas.px(x, y, color)


def leaf(canvas: Canvas, top_y: int, light: str, dark: str) -> None:
    canvas.px(7, top_y, dark)
    canvas.px(8, top_y, dark)
    canvas.px(6, top_y - 1, dark)
    canvas.px(7, top_y - 1, light)
    canvas.px(8, top_y - 1, dark)
    canvas.px(9, top_y - 1, light)
    canvas.px(7, top_y - 2, light)
    canvas.px(8, top_y - 2, dark)


def crown(canvas: Canvas, base_y: int) -> None:
    # A tiny three-point crown: bright peaks, pink gem, gold band.
    peaks = 'y..YY..y'

    for i, ch in enumerate(peaks):
        if ch != '.':
            canvas.px(4 + i, base_y - 2, '#ffd66b' if ch == 'y' else '#fff0b8')

    for i in range(8):
        canvas.px(4 + i, base_y - 1, '#ffd66b' if i not in (3, 4) else '#ff8b9a')
        canvas.px(4 + i, base_y, '#ffe6a1')


def scarf(canvas: Canvas, y: int, x0: int, x1: int, light: str, dark: str) -> None:
    canvas.rect(x0, y, x1, y + 1, light)
    canvas.rect(x0, y + 1, x1, y + 1, dark)
    canvas.px(max(x0, x1 - 2), y + 2, light)
    canvas.px(max(x0, x1 - 2), y + 3, dark)


# --------------------------------------------------------------------- cat


def draw_cat(stage: str) -> Canvas:
    p = TINT['cat']
    can = Canvas()
    big = stage != 'baby'
    cy = {'baby': 7.3, 'young': 7.0, 'adult': 6.6, 'elder': 6.5}[stage]
    rx = {'baby': 4.5, 'young': 4.6, 'adult': 4.4, 'elder': 4.4}[stage]
    ry = {'baby': 3.8, 'young': 3.9, 'adult': 3.7, 'elder': 3.7}[stage]
    by = {'baby': 11.9, 'young': 11.6, 'adult': 11.3, 'elder': 11.3}[stage]
    brx = {'baby': 3.3, 'young': 3.4, 'adult': 3.2, 'elder': 3.2}[stage]
    bry = {'baby': 3.0, 'young': 3.4, 'adult': 3.7, 'elder': 3.7}[stage]

    # Tail curls up on the right behind the body.
    tx = 11.8 if not big else 12.2
    can.orn_ellipse(tx, 10.9, 1.6, 3.1, p['fur'])
    can.ellipse(tx + 0.4, 9.4, 0.9, 1.1, p['light'])
    for ty in (10, 12):
        can.line(11, ty, 13, ty - 1, p['dark'])

    # Feet and body.
    for side in (-1, 1):
        can.orn_ellipse(7.5 + side * 2.0, 14.2, 1.2, 0.8, p['light'])
    can.orn_ellipse(7.5, by, brx, bry, p['fur'])
    can.ellipse(7.5, by + 0.7, brx - 1.3, bry - 0.9, p['belly'])

    # Ears.
    ear_y = cy - ry - 2.6
    for side in (-1, 1):
        base_a = (mx(2.7, side), cy - ry + 0.6)
        base_b = (mx(6.2, side), cy - ry + 0.2)
        apex = (mx(3.8, side), ear_y)
        can.tri(base_a, base_b, apex, OUT)
        can.tri((mx(3.1, side), cy - ry + 0.5), (mx(5.7, side), cy - ry + 0.2), (mx(3.9, side), ear_y + 0.7), p['fur'])
        can.tri((mx(3.7, side), cy - ry + 0.6), (mx(5.0, side), cy - ry + 0.5), (mx(4.1, side), ear_y + 1.5), p['nose'])

    # Head.
    can.orn_ellipse(7.5, cy, rx, ry, p['fur'])
    can.ellipse(7.5, cy + 0.2, rx - 1.5, ry - 1.9, p['light'])
    can.ellipse(7.5, cy + 1.8, 2.3, 1.5, p['belly'])

    # Eyes, nose and mouth.
    eyes(can, cy, 2.0, 0.95)
    can.px(7, cy + 1.4, p['nose'])
    can.px(8, cy + 1.4, p['nose'])
    can.px(7, cy + 2.2, OUT)
    can.px(8, cy + 2.2, OUT)
    can.px(6, cy + 2.4, OUT)
    can.px(9, cy + 2.4, OUT)

    if stage == 'young':
        leaf(can, int(round(cy - ry - 3)), *STAGE_ACCENT['young'])
    elif stage == 'adult':
        scarf(can, int(round(cy + ry - 0.4)), 4, 11, *STAGE_ACCENT['adult'])
        can.px(7, int(round(cy + ry + 0.6)), '#ffd66b')
        can.px(8, int(round(cy + ry + 0.6)), '#ffd66b')
    elif stage == 'elder':
        scarf(can, int(round(cy + ry - 0.4)), 4, 11, *STAGE_ACCENT['adult'])
        crown(can, int(round(cy - ry - 1)))
        sparkles(can, [(1, 5, '#fff0b8'), (14, 4, '#ffd66b'), (2, 11, '#ffd66b')])

    can.drop_outline()
    return can


# --------------------------------------------------------------------- fox


def draw_fox(stage: str) -> Canvas:
    p = TINT['fox']
    can = Canvas()
    cy = {'baby': 7.2, 'young': 6.9, 'adult': 6.5, 'elder': 6.5}[stage]
    rx = {'baby': 4.6, 'young': 4.7, 'adult': 4.4, 'elder': 4.4}[stage]
    ry = {'baby': 3.8, 'young': 3.9, 'adult': 3.6, 'elder': 3.6}[stage]
    by = {'baby': 12.0, 'young': 11.7, 'adult': 11.4, 'elder': 11.4}[stage]
    brx = {'baby': 3.2, 'young': 3.3, 'adult': 3.1, 'elder': 3.1}[stage]
    bry = {'baby': 3.0, 'young': 3.4, 'adult': 3.7, 'elder': 3.7}[stage]

    # Bushy tail on the right with a cream tip.
    tx = 12.2 if stage != 'baby' else 11.8
    ty = 10.8
    can.orn_ellipse(tx, ty, 2.2, 3.2, p['fur'])
    can.ellipse(tx - 0.2, ty + 0.6, 1.3, 2.2, p['light'])
    can.ellipse(tx + 0.6, ty - 2.2, 1.2, 1.5, p['belly'])

    for side in (-1, 1):
        can.orn_ellipse(7.5 + side * 2.0, 14.2, 1.2, 0.8, p['light'])
    can.orn_ellipse(7.5, by, brx, bry, p['fur'])
    can.ellipse(7.5, by + 0.8, brx - 1.3, bry - 0.8, p['belly'])

    # Tall pointed ears.
    ear_tip = cy - ry - 3.1
    for side in (-1, 1):
        can.tri((mx(2.2, side), cy - ry + 0.8), (mx(6.0, side), cy - ry + 0.2), (mx(3.1, side), ear_tip), OUT)
        can.tri((mx(2.9, side), cy - ry + 0.7), (mx(5.6, side), cy - ry + 0.2), (mx(3.4, side), ear_tip + 0.9), p['fur'])
        can.tri((mx(3.2, side), cy - ry + 1.4), (mx(4.9, side), cy - ry + 1.1), (mx(3.6, side), ear_tip + 1.9), p['dark'])
        can.px(mx(3.2, side), ear_tip + 0.4, p['light'])

    can.orn_ellipse(7.5, cy, rx, ry, p['fur'])
    # Cream muzzle.
    can.ellipse(7.5, cy + 1.7, 2.4, 1.8, p['belly'])
    can.ellipse(7.5, cy - 0.2, rx - 1.8, ry - 2.0, p['light'])

    eyes(can, cy - 0.1, 2.0, 0.95)
    for side in (-1, 1):
        # Warm brow dots.
        can.px(mx(5.1, side), cy - 1.7, p['light'])
    can.px(7, cy + 1.3, OUT)
    can.px(8, cy + 1.3, OUT)
    can.px(7, cy + 2.1, OUT)
    can.px(8, cy + 2.1, OUT)
    can.px(6, cy + 2.4, OUT)
    can.px(9, cy + 2.4, OUT)

    if stage == 'young':
        leaf(can, int(round(cy - ry - 3)), *STAGE_ACCENT['young'])
    elif stage == 'adult':
        scarf(can, int(round(cy + ry - 0.4)), 4, 11, *STAGE_ACCENT['adult'])
        can.px(7, int(round(cy + ry + 0.6)), '#ffd66b')
    elif stage == 'elder':
        scarf(can, int(round(cy + ry - 0.4)), 4, 11, *STAGE_ACCENT['adult'])
        crown(can, int(round(cy - ry - 1)))
        sparkles(can, [(1, 4, '#ffd66b'), (14, 6, '#fff0b8'), (3, 12, '#fff0b8')])

    can.drop_outline()
    return can


# --------------------------------------------------------------------- owl


def draw_owl(stage: str) -> Canvas:
    p = TINT['owl']
    can = Canvas()
    cy = {'baby': 9.0, 'young': 8.6, 'adult': 8.2, 'elder': 8.1}[stage]
    rx = {'baby': 4.2, 'young': 4.4, 'adult': 4.6, 'elder': 4.6}[stage]
    ry = {'baby': 4.6, 'young': 5.1, 'adult': 5.7, 'elder': 5.7}[stage]
    ey = cy - 1.0
    gap = {'baby': 2.1, 'young': 2.25, 'adult': 2.4, 'elder': 2.4}[stage]

    # Wing tips on the sides.
    for side in (-1, 1):
        can.orn_ellipse(7.5 + side * (rx - 0.1), cy + 1.6, 1.4, 2.8, p['fur'])
        can.ellipse(7.5 + side * (rx - 0.1), cy + 2.1, 0.8, 1.8, p['dark'])

    # Ear tufts.
    for side in (-1, 1):
        can.tri((mx(2.6, side), cy - ry + 1.4), (mx(5.3, side), cy - ry + 0.5), (mx(3.1, side), cy - ry - 1.7), OUT)
        can.tri((mx(3.2, side), cy - ry + 1.0), (mx(4.8, side), cy - ry + 0.3), (mx(3.4, side), cy - ry - 0.7), p['fur'])

    can.orn_ellipse(7.5, cy, rx, ry, p['fur'])

    # Big cream face mask with two round gold eyes.
    can.ellipse(7.5, cy - 0.8, rx - 0.7, ry - 1.7, p['belly'])
    eye_rows = (
        '.ooo.',
        'oGYYo',
        'oYeYo',
        'oYeYo',
        '.ooo.',
    )

    for x0 in (2, 9):
        for dy, row in enumerate(eye_rows):
            for dx, ch in enumerate(row):
                if ch == '.':
                    continue
                color = {'o': OUT, 'Y': '#ffd66b', 'G': WHITE, 'e': '#2b1730'}[ch]
                can.px(x0 + dx, ey - 2 + dy, color)

    # Beak.
    can.px(7, ey + 2.0, p['accent'])
    can.px(8, ey + 2.0, p['accent'])
    can.px(7, ey + 2.8, p['accent'])
    can.px(8, ey + 2.8, p['accent'])
    can.px(7, ey + 3.6, OUT)
    can.px(8, ey + 3.6, OUT)

    # Chest feathers.
    can.ellipse(7.5, cy + 3.0, rx - 1.9, ry - 2.8, p['belly'])
    for fy in (cy + 2.8, cy + 4.0):
        can.px(7, fy, p['light'])
        can.px(8, fy, p['light'])
        can.px(6, fy + 0.8, p['dark'])
        can.px(9, fy + 0.8, p['dark'])

    # Little feet.
    for side in (-1, 1):
        fx = 7.5 + side * 2.0
        can.orn_ellipse(fx, 14.2, 0.9, 0.7, p['accent'])

    if stage == 'young':
        leaf(can, int(round(cy - ry - 1.3)), *STAGE_ACCENT['young'])
    elif stage == 'adult':
        scarf(can, int(round(cy + ry - 1.2)), 4, 11, *STAGE_ACCENT['adult'])
        can.px(7, int(round(cy + ry + 0.2)), '#ffd66b')
    elif stage == 'elder':
        scarf(can, int(round(cy + ry - 1.2)), 4, 11, *STAGE_ACCENT['adult'])
        crown(can, int(round(cy - ry - 1)))
        sparkles(can, [(1, 5, '#fff0b8'), (14, 4, '#ffd66b'), (2, 11, '#ffd66b')])

    can.drop_outline()
    return can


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
    fur, light, pink = '#d9d2e8', '#f7eef8', '#ff9db5'
    c.orn_ellipse(5.1, 4.2, 1.2, 3.1, fur)
    c.orn_ellipse(9.9, 4.2, 1.2, 3.1, fur)
    c.ellipse(5.1, 4.2, 0.45, 2.0, pink)
    c.ellipse(9.9, 4.2, 0.45, 2.0, pink)
    c.orn_ellipse(7.5, 9.6, 4.5, 4.1, fur)
    c.ellipse(7.5, 10.6, 2.8, 2.3, light)
    eyes(c, 8.8, 2.0, 0.9)
    c.rect(7, 10, 8, 10, pink)
    c.px(7, 11, OUT)
    c.px(8, 11, OUT)
    c.orn_ellipse(5.6, 13.7, 1.2, 0.7, light)
    c.orn_ellipse(9.4, 13.7, 1.2, 0.7, light)
    c.drop_outline()
    return c


def boss_sock_goblin() -> Canvas:
    c = Canvas()
    blue, stripe, light = '#7fb6d9', '#f4eef8', '#c8e7f7'
    c.orn_ellipse(7.5, 6.5, 3.8, 4.8, blue)
    c.rect(4, 2, 11, 4, stripe)
    c.rect(5, 3, 10, 3, '#ff9db5')
    c.orn_ellipse(9.8, 10.8, 2.8, 2.2, blue)
    c.ellipse(7.5, 8.3, 2.5, 1.9, light)
    eyes(c, 8.1, 1.9, 0.85)
    c.px(7, 9, '#ff9db5')
    c.px(8, 9, '#ff9db5')
    c.px(6, 11, OUT)
    c.px(9, 11, OUT)
    c.px(7, 11, stripe)
    c.px(8, 11, stripe)
    c.drop_outline()
    return c


def boss_vacuum_beast() -> Canvas:
    c = Canvas()
    body, dark, light, glow = '#8f7ad9', '#5d4aa3', '#c6a8ff', '#ffd66b'
    c.orn_ellipse(7.5, 9.5, 4.2, 4.6, body)
    c.ellipse(7.5, 10.3, 2.6, 2.8, dark)
    c.ellipse(7.5, 10.3, 1.5, 1.6, glow)
    eyes(c, 7.5, 1.8, 0.8)
    c.ellipse(12.2, 7.2, 1.4, 1.4, OUT)
    c.ellipse(12.2, 7.2, 0.7, 0.7, light)
    c.line(3, 4, 5, 2, dark)
    c.orn_ellipse(4.5, 13.7, 1.2, 0.7, dark)
    c.orn_ellipse(10.5, 13.7, 1.2, 0.7, dark)
    c.drop_outline()
    return c


def boss_red_dot() -> Canvas:
    c = Canvas()
    red, light, dark = '#ff5d6c', '#ffb3ba', '#b33245'
    c.ellipse(7.5, 8, 5.2, 5.2, OUT)
    c.ellipse(7.5, 8, 4.5, 4.5, red)
    c.ellipse(5.8, 6.2, 1.2, 0.9, light)
    c.ellipse(6.2, 8.4, 1.1, 1.2, OUT)
    c.ellipse(9.2, 8.4, 1.1, 1.2, OUT)
    c.px(6.1, 8.1, WHITE)
    c.px(9.1, 8.1, WHITE)
    c.line(6, 11, 9, 11, dark)
    c.drop_outline()
    return c


def boss_paper_bag() -> Canvas:
    c = Canvas()
    paper, fold, dark = '#d9b382', '#f0d2a1', '#9a7047'
    c.orn_ellipse(7.5, 9, 4.6, 4.9, paper)
    c.rect(3, 2, 12, 4, paper)
    for x in (4, 6, 8, 10):
        c.px(x, 1, paper)
        c.px(x + 1, 2, fold)
    c.ellipse(7.5, 9.7, 2.7, 2.3, fold)
    eyes(c, 8.7, 1.9, 0.85)
    c.px(7, 10, dark)
    c.px(8, 10, dark)
    c.line(6, 12, 9, 12, dark)
    c.drop_outline()
    return c


def boss_thunder_cat() -> Canvas:
    c = Canvas()
    fur, gold, dark = '#f7c948', '#fff0a8', '#b78221'
    c.orn_ellipse(7.5, 9.1, 4.4, 4.2, fur)
    for side in (-1, 1):
        c.tri((7.5 + side * 4.0, 6.0), (7.5 + side * 1.6, 3.8), (7.5 + side * 3.0, 1.5), OUT)
        c.tri((7.5 + side * 3.4, 5.5), (7.5 + side * 1.9, 4.0), (7.5 + side * 2.7, 2.4), gold)
    c.ellipse(7.5, 10.0, 2.5, 2.0, '#fff0c8')
    eyes(c, 8.6, 2.0, 0.9)
    c.px(7, 10, '#ff9db5')
    c.px(8, 10, '#ff9db5')
    c.line(6, 11, 5, 12, OUT)
    c.line(9, 11, 10, 12, OUT)
    c.line(11, 5, 13, 3, dark)
    c.line(13, 3, 13, 1, gold)
    c.drop_outline()
    return c


def boss_squeaky_toy() -> Canvas:
    c = Canvas()
    body, belly, pink = '#ff9db5', '#ffe6ec', '#7fb6d9'
    c.orn_ellipse(7.5, 9.2, 4.4, 4.2, body)
    c.orn_ellipse(4.0, 5.2, 1.5, 1.8, pink)
    c.orn_ellipse(11.0, 5.2, 1.5, 1.8, pink)
    c.ellipse(7.5, 10.2, 2.9, 2.4, belly)
    eyes(c, 8.7, 2.0, 0.9)
    c.rect(7, 10, 8, 10, '#7a4254')
    c.ellipse(7.5, 12.2, 1.1, 0.6, '#7fb6d9')
    c.px(7, 12, '#2a182f')
    c.px(8, 12, '#2a182f')
    c.drop_outline()
    return c


def boss_shiny_coin() -> Canvas:
    c = Canvas()
    gold, bright, dark = '#ffd66b', '#fff0b8', '#b68a2b'
    c.ellipse(7.5, 8, 5.2, 5.2, OUT)
    c.ellipse(7.5, 8, 4.5, 4.5, gold)
    c.ellipse(7.5, 8, 3.4, 3.4, bright)
    c.ellipse(7.5, 8, 2.6, 2.6, gold)
    eyes(c, 7.6, 1.6, 0.8)
    c.line(7, 10, 8, 10, dark)
    c.px(1, 3, bright)
    c.px(2, 2, gold)
    c.px(14, 11, bright)
    c.px(13, 12, gold)
    c.drop_outline()
    return c


def boss_bath_monster() -> Canvas:
    c = Canvas()
    tub, foam, bubble = '#8ee6d0', '#f4eef8', '#8fc7ff'
    c.orn_ellipse(7.5, 10.4, 5.0, 3.4, tub)
    c.ellipse(7.5, 10.2, 3.7, 2.3, '#c9fff4')
    for x, y in ((4, 5), (7, 3), (10, 4), (12, 6), (5, 7)):
        c.orn_ellipse(x, y, 1.4, 1.2, foam)
    eyes(c, 9.2, 1.9, 0.85)
    c.px(7, 11, OUT)
    c.px(8, 11, OUT)
    c.orn_ellipse(7.5, 13.6, 4.2, 0.8, bubble)
    c.drop_outline()
    return c


def boss_nail_clipper() -> Canvas:
    c = Canvas()
    steel, light, dark = '#b9c6d9', '#eef3ff', '#6d7891'
    c.orn_ellipse(7.5, 10.5, 4.6, 3.0, steel)
    c.tri((3.5, 8.0), (7.5, 2.0), (8.5, 8.4), OUT)
    c.tri((4.6, 7.6), (7.4, 3.3), (7.9, 7.9), light)
    c.tri((12.0, 8.0), (8.0, 2.0), (7.0, 8.4), OUT)
    c.tri((10.9, 7.6), (8.1, 3.3), (7.6, 7.9), dark)
    eyes(c, 10.0, 2.1, 0.8)
    c.line(6, 12, 9, 12, dark)
    c.drop_outline()
    return c


def boss_empty_bowl() -> Canvas:
    c = Canvas()
    bowl, rim, dark = '#8fc7ff', '#f4eef8', '#4f7fbf'
    c.ellipse(7.5, 7.2, 4.4, 2.5, OUT)
    c.ellipse(7.5, 7.2, 3.6, 1.7, '#f4eef8')
    c.ellipse(7.5, 10.4, 4.6, 3.3, bowl)
    c.ellipse(7.5, 10.4, 3.2, 2.0, dark)
    eyes(c, 9.7, 1.7, 0.75)
    c.px(7, 11, OUT)
    c.px(8, 11, OUT)
    c.px(5, 13, '#ffd66b')
    c.px(10, 13, '#ffd66b')
    c.drop_outline()
    return c


def boss_cardboard_box() -> Canvas:
    c = Canvas()
    box, tape, dark = '#c9945f', '#e8c896', '#8a5f36'
    c.rect(2, 4, 13, 13, OUT)
    c.rect(3, 5, 12, 12, box)
    c.rect(3, 5, 12, 6, tape)
    c.rect(7, 5, 8, 12, '#d9ac78')
    c.line(3, 5, 6, 8, dark)
    c.line(12, 5, 9, 8, dark)
    eyes(c, 9.6, 1.9, 0.85)
    c.line(6, 11, 9, 11, dark)
    c.drop_outline()
    return c


def boss_hairball() -> Canvas:
    c = Canvas()
    fur, dark, light = '#9b8aa8', '#5f516d', '#d9cfe3'
    c.ellipse(7.5, 8.6, 4.9, 4.6, OUT)
    c.ellipse(7.5, 8.6, 4.2, 4.0, fur)
    for x0, y0, x1, y1 in ((4, 5, 2, 2), (8, 4, 10, 1), (11, 7, 14, 5), (4, 11, 1, 12), (10, 12, 13, 14), (8, 11, 7, 14)):
        c.line(x0, y0, x1, y1, dark)
    c.line(5, 7, 7, 10, light)
    eyes(c, 8.8, 1.8, 0.8)
    c.px(7, 11, dark)
    c.px(8, 11, dark)
    c.drop_outline()
    return c


def boss_doorbell() -> Canvas:
    c = Canvas()
    plate, gold, dark = '#d9c9a8', '#ffd66b', '#8a7551'
    c.orn_ellipse(7.5, 7.8, 4.1, 5.6, plate)
    c.ellipse(7.5, 7.8, 2.7, 2.7, OUT)
    c.ellipse(7.5, 7.8, 2.1, 2.1, gold)
    c.ellipse(7.5, 7.8, 1.0, 1.0, '#fff0b8')
    c.px(7, 12, dark)
    c.px(8, 12, dark)
    c.line(13, 3, 14, 1, gold)
    c.line(14, 3, 15, 2, gold)
    c.drop_outline()
    return c


def boss_cucumber() -> Canvas:
    c = Canvas()
    green, light, dark = '#4fa56b', '#9be0a8', '#2f7245'
    c.orn_ellipse(7.4, 7.7, 2.5, 5.2, green)
    for y in (4, 7, 10, 12):
        c.px(2, y, dark)
        c.px(13, y - 1, dark)
    c.ellipse(6.8, 6.2, 0.8, 1.4, light)
    eyes(c, 7.5, 1.3, 0.75)
    c.px(7, 10, dark)
    c.px(8, 10, dark)
    c.line(5, 12, 8, 13, dark)
    c.drop_outline()
    return c


def boss_laser_pointer() -> Canvas:
    c = Canvas()
    body, dark, red, light = '#6f7d9c', '#3d4660', '#ff5d6c', '#ffb3ba'
    c.rect(2, 8, 10, 11, OUT)
    c.rect(3, 9, 10, 10, body)
    c.rect(10, 8, 12, 11, dark)
    c.rect(12, 9, 13, 10, light)
    c.line(13, 9, 15, 3, red)
    c.px(15, 2, light)
    c.px(14, 4, red)
    eyes(c, 9.4, 1.7, 0.7)
    c.drop_outline()
    return c


def boss_rain_cloud() -> Canvas:
    c = Canvas()
    cloud, light, drop = '#8fa8d9', '#d9e6ff', '#8fc7ff'
    for x, y, rx, ry in ((4, 6, 2.4, 2.2), (7.5, 4.8, 2.9, 2.7), (11, 6, 2.2, 2.1), (7.5, 7.2, 4.6, 2.4)):
        c.orn_ellipse(x, y, rx, ry, cloud)
    c.ellipse(6.5, 5.8, 1.6, 1.0, light)
    eyes(c, 7.0, 2.0, 0.8)
    c.px(7, 8, OUT)
    c.px(8, 8, OUT)
    for x, y in ((4, 11), (7, 12), (10, 11), (6, 14), (10, 14)):
        c.px(x, y, drop)
    c.drop_outline()
    return c


def boss_suitcase() -> Canvas:
    c = Canvas()
    case, strap, gold = '#b97945', '#8a4f2a', '#ffd66b'
    c.rect(2, 5, 13, 13, OUT)
    c.rect(3, 6, 12, 12, case)
    c.rect(3, 6, 12, 7, strap)
    c.rect(5, 2, 10, 4, OUT)
    c.rect(6, 3, 9, 3, case)
    c.rect(4, 8, 5, 12, strap)
    c.rect(10, 8, 11, 12, strap)
    c.rect(7, 9, 8, 10, gold)
    eyes(c, 10.6, 1.8, 0.75)
    c.drop_outline()
    return c


def boss_feather_duster() -> Canvas:
    c = Canvas()
    teal, light, gold = '#5bc7c9', '#b8f4f4', '#ffd66b'
    c.rect(7, 9, 8, 15, OUT)
    c.rect(7, 10, 8, 14, gold)
    for x0, y0, x1, y1 in ((7, 8, 3, 2), (8, 8, 12, 2), (7, 7, 7, 1), (8, 8, 14, 6), (7, 8, 1, 6)):
        c.line(x0, y0, x1, y1, teal)
    c.ellipse(7.5, 6.0, 3.2, 3.2, OUT)
    c.ellipse(7.5, 6.0, 2.4, 2.4, light)
    eyes(c, 6.2, 1.4, 0.7)
    c.px(7, 8, OUT)
    c.drop_outline()
    return c


def boss_last_treat() -> Canvas:
    c = Canvas()
    meat, bone, gold = '#b8673f', '#f4eef8', '#ffd66b'
    c.orn_ellipse(7.5, 8.4, 4.3, 3.8, meat)
    c.ellipse(6.3, 7.0, 1.3, 1.0, '#e39a6b')
    c.orn_ellipse(3.0, 5.8, 1.7, 1.4, bone)
    c.orn_ellipse(12.0, 11.0, 1.7, 1.4, bone)
    c.ellipse(7.5, 9.0, 2.6, 2.0, '#d88d64')
    eyes(c, 8.5, 1.8, 0.8)
    c.px(7, 10, OUT)
    c.px(8, 10, OUT)
    c.px(7, 13, gold)
    c.px(8, 13, gold)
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
    rects = []
    n = SIZE * scale

    for y in range(SIZE):
        x = 0

        while x < SIZE:
            color = canvas.g[y][x]

            if color is None:
                x += 1
                continue

            run = 1

            while x + run < SIZE and canvas.g[y][x + run] == color:
                run += 1

            rects.append(f'<rect x="{x * scale}" y="{y * scale}" width="{run * scale}" height="{scale}" fill="{color}"/>')
            x += run

    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n} {n}" shape-rendering="crispEdges">{"".join(rects)}</svg>'


def png_image(canvas: Canvas, scale: int = 12) -> Image.Image:
    img = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))

    for y in range(SIZE):
        for x in range(SIZE):
            color = canvas.g[y][x]

            if color is not None:
                rgb = tuple(int(color[i:i + 2], 16) for i in (1, 3, 5))
                img.putpixel((x, y), (*rgb, 255))

    return img.resize((SIZE * scale, SIZE * scale), Image.Resampling.NEAREST)


def preview(path: str) -> None:
    cell = 192
    pad = 12
    sheet = Image.new('RGB', (cell * 4 + pad * 5, cell * 3 + pad * 4), (23, 19, 31))

    for row, species in enumerate(SPECIES):
        for col, stage in enumerate(STAGES):
            sprite = png_image(render(species, stage), 12)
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
        'export const PET_SPRITE_STAGES: readonly PetStage[] = [\'baby\', \'young\', \'adult\', \'elder\']',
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
