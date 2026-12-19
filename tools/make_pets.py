#!/usr/bin/env python3
"""Build the pixel pet sprites and write the generated sprite module.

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
    ]

    SPRITES_TS.write_text('\n'.join(lines), encoding='utf-8')
    print(f'wrote {SPRITES_TS.relative_to(ROOT)} and {len(entries)} sprites to {DOCS_PETS.relative_to(ROOT)}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--preview', default='')
    args = parser.parse_args()

    if args.preview:
        preview(args.preview)
    else:
        build()
