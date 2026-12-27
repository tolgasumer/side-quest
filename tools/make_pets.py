#!/usr/bin/env python3
"""Build the pet and boss sprite files for the docs and GUI.

Sources:
- Cat, owl and boss tiles: Tiny Creatures by Clint Bellanger (CC0), stored in
  tools/tiny-creatures/Tiles.
- Fox tiles: adapted from HDST's Fox (CC0) and stored in tools/hdst-fox/tiles.

Outputs:
- docs/pets/*.png at 12x nearest-neighbour size for the docs, card and duel pages
- opencode/gui/sprites/*.svg for the OpenCode Desktop GUI
- plugins/side-quest/hooks/pets/sprites.ts with compact SVG data URLs for the plugin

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
SOURCE_DIR = ROOT / 'tools' / 'tiny-creatures' / 'Tiles'
FOX_DIR = ROOT / 'tools' / 'hdst-fox' / 'tiles'
SPRITES_TS = ROOT / 'plugins' / 'side-quest' / 'hooks' / 'pets' / 'sprites.ts'
DOCS_PETS = ROOT / 'docs' / 'pets'
GUI_SPRITES = ROOT / 'opencode' / 'gui' / 'sprites'
SPECIES = ('cat', 'fox', 'owl')
STAGES = ('baby', 'young', 'adult', 'elder')
TILE_SIZE = 16
PNG_SCALE = 12

# Original Tiny Creatures tile numbers (tile_XXXX.png in the pack).
PET_TILES = {
    'cat': {'baby': 24, 'young': 94, 'adult': 158, 'elder': 157},
    'owl': {'baby': 138, 'young': 132, 'adult': 131, 'elder': 118},
}

# Bosses 1-20 in cycle order.
BOSS_TILES = (
    1, 14, 7, 6, 5, 2, 4, 9, 10, 39,
    41, 15, 44, 43, 46, 48, 47, 76, 111, 97,
)


def load_tile(tile_no: int) -> Image.Image:
    path = SOURCE_DIR / f'tile_{tile_no:04d}.png'

    if not path.exists():
        raise SystemExit(f'Missing sprite tile: {path}')

    image = Image.open(path).convert('RGBA')

    if image.size != (TILE_SIZE, TILE_SIZE):
        raise SystemExit(f'Unexpected tile size for {path}: {image.size}')

    return image


def load_pet(species: str, stage: str) -> Image.Image:
    if species == 'fox':
        path = FOX_DIR / f'fox-{stage}.png'

        if not path.exists():
            raise SystemExit(f'Missing fox tile: {path}')

        image = Image.open(path).convert('RGBA')

        if image.size != (TILE_SIZE, TILE_SIZE):
            raise SystemExit(f'Unexpected tile size for {path}: {image.size}')

        return image

    return load_tile(PET_TILES[species][stage])


def png_image(tile: Image.Image, scale: int = PNG_SCALE) -> Image.Image:
    return tile.resize((TILE_SIZE * scale, TILE_SIZE * scale), Image.Resampling.NEAREST)


def svg_of(tile: Image.Image, scale: int = 1) -> str:
    """Write compact run-length path data, one path per colour."""
    runs_by_color: dict[str, list[str]] = {}
    pixels = tile.load()

    for y in range(tile.height):
        x = 0

        while x < tile.width:
            r, g, b, a = pixels[x, y]

            if a < 128:
                x += 1
                continue

            run = 1

            while x + run < tile.width:
                r2, g2, b2, a2 = pixels[x + run, y]

                if a2 < 128 or (r2, g2, b2) != (r, g, b):
                    break

                run += 1

            color = f'#{r:02x}{g:02x}{b:02x}'
            runs_by_color.setdefault(color, []).append(
                f'M{x * scale} {y * scale}h{run * scale}v{scale}h{-run * scale}z'
            )
            x += run

    width = tile.width * scale
    height = tile.height * scale
    paths = ''.join(f'<path fill="{color}" d="{"".join(runs)}"/>' for color, runs in runs_by_color.items())

    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" shape-rendering="crispEdges">{paths}</svg>'


def data_url_of(tile: Image.Image) -> str:
    svg = svg_of(tile, 1)
    return 'data:image/svg+xml;base64,' + base64.b64encode(svg.encode('utf-8')).decode('ascii')


def preview(path: str) -> None:
    cell = 144
    pad = 12
    rows = len(SPECIES) + (len(BOSS_TILES) + 4) // 5
    sheet = Image.new('RGB', (cell * 5 + pad * 6, cell * rows + pad * (rows + 1)), (23, 19, 31))

    def paste(tile: Image.Image, col: int, row: int) -> None:
        image = png_image(tile, 9).resize((cell, cell), Image.Resampling.NEAREST)
        x = pad + col * (cell + pad)
        y = pad + row * (cell + pad)
        sheet.paste(image, (x, y), image)

    for row, species in enumerate(SPECIES):
        for col, stage in enumerate(STAGES):
            paste(load_pet(species, stage), col, row)

    for index, tile_no in enumerate(BOSS_TILES):
        row, col = divmod(index, 5)
        paste(load_tile(tile_no), col, len(SPECIES) + row)

    sheet.save(path)
    print('wrote', path)


def build() -> None:
    DOCS_PETS.mkdir(parents=True, exist_ok=True)
    GUI_SPRITES.mkdir(parents=True, exist_ok=True)
    pet_entries: list[tuple[str, str, str]] = []

    for species in SPECIES:
        for stage in STAGES:
            tile = load_pet(species, stage)
            png_image(tile).save(DOCS_PETS / f'{species}-{stage}.png')
            (GUI_SPRITES / f'{species}-{stage}.svg').write_text(svg_of(tile), encoding='utf-8')
            pet_entries.append((species, stage, data_url_of(tile)))

    boss_entries: list[str] = []

    for index, tile_no in enumerate(BOSS_TILES, 1):
        tile = load_tile(tile_no)
        png_image(tile).save(DOCS_PETS / f'boss-{index:02d}.png')
        (GUI_SPRITES / f'boss-{index:02d}.svg').write_text(svg_of(tile), encoding='utf-8')
        boss_entries.append(data_url_of(tile))

    lines = [
        '// Generated by tools/make_pets.py. Do not edit by hand.',
        '// Tiny Creatures sprites by Clint Bellanger (CC0) for the GUI and card pages.',
        "import type { PetSpecies } from './types'",
        "import type { PetStage } from './pet'",
        '',
        "export const PET_SPRITE_STAGES: readonly PetStage[] = ['baby', 'young', 'adult', 'elder']",
        '',
        'const SPRITES: Record<PetSpecies, Record<PetStage, string>> = {',
    ]

    for species in SPECIES:
        lines.append(f'  {species}: {{')
        for entry_species, stage, data in pet_entries:
            if entry_species == species:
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
    print(
        f'wrote {SPRITES_TS.relative_to(ROOT)}, {len(pet_entries)} pet + '
        f'{len(boss_entries)} boss sprites to {DOCS_PETS.relative_to(ROOT)} and '
        f'{GUI_SPRITES.relative_to(ROOT)}'
    )


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--preview', default='')
    args = parser.parse_args()

    if args.preview:
        preview(args.preview)
    else:
        build()
