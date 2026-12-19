#!/usr/bin/env python3
"""Render the Vibe Pets demo clip from a real engine trace.

The trace comes from tools/demo_capture.ts, which plays a real game session
through the shared pet engine. This script draws those real turns as a terminal
and pet pane, then writes assets/demo.mp4 and assets/demo.gif with ffmpeg when
it is on PATH.

Usage:
  python tools/render_demo.py [--trace tools/demo-trace.json] [--out assets]
                              [--at 12.5 --png preview.png] [--no-video]
"""

from __future__ import annotations

import argparse
import json
import math
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
W, H = 1280, 720
FPS = 30
GIF_FPS = 15
GIF_W, GIF_H = 960, 540

# Palette matches the living docs and the OpenCode panel.
BG = (15, 12, 20)
WIN = (23, 19, 31)
TERM_BG = (17, 13, 24)
PANEL = (33, 26, 44)
INK = (244, 238, 248)
MUTED = (168, 155, 184)
FAINT = (117, 106, 132)
GOLD = (255, 214, 107)
BLUE = (143, 199, 255)
GREEN = (142, 230, 168)
RED = (255, 139, 154)
PURPLE = (198, 168, 255)
ORANGE = (255, 176, 114)

RARITY = {'common': (168, 155, 184), 'rare': BLUE, 'epic': PURPLE, 'mythic': GOLD}
BOSS_EMOJI = {
    'The Dust Bunny': '\U0001F407',
    'The Sock Goblin': '\U0001F9E6',
    'The Vacuum Beast': '\U0001F300',
    'The Red Dot': '\U0001F534',
    'The Paper Bag': '\U0001F6CD',
    'The Thunder Cat': '\u26A1',
    'The Squeaky Toy': '\U0001F9F8',
    'The Shiny Coin': '\U0001FA99',
    'The Last Treat': '\U0001F356',
}
PET_EMOJI = {'fox': '\U0001F98A', 'cat': '\U0001F431', 'owl': '\U0001F989'}
REEL_MARK = {'heavy': '\u2694', 'precise': '\U0001F5E1', 'wild': '\u2728'}
STYLE_LABEL = {'heavy': 'sword', 'precise': 'dagger', 'wild': 'spark'}

FONT_DIR = Path('C:/Windows/Fonts')
FONT_FILES = {
    'mono': 'consola.ttf',
    'monob': 'consolab.ttf',
    'ui': 'segoeui.ttf',
    'uib': 'segoeuib.ttf',
    'sym': 'seguisym.ttf',
    'emoji': 'seguiemj.ttf',
}
FONT_CACHE: dict[tuple[str, int], ImageFont.FreeTypeFont] = {}

SYMBOL_CHARS = set('\u2726\u2605\u25cf\u2588\u2591\u2500\u2713\u25c6\u2192\u2502\u2727')
EMOJI_EXTRA = set('\u2728\U0001F5E1')


def blend(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def get_font(kind: str, size: int):
    key = (kind, size)
    font = FONT_CACHE.get(key)
    if font is None:
        font = ImageFont.truetype(str(FONT_DIR / FONT_FILES[kind]), size)
        FONT_CACHE[key] = font
    return font


def is_emoji(ch: str) -> bool:
    return ord(ch) >= 0x1F000 or ch in EMOJI_EXTRA


def is_symbol(ch: str) -> bool:
    return ch in SYMBOL_CHARS


def runs_of(text: str):
    out = []
    cur_kind = None
    cur = ''
    for ch in text:
        if is_emoji(ch):
            kind = 'emoji'
        elif is_symbol(ch):
            kind = 'sym'
        else:
            kind = 'text'
        if kind != cur_kind and cur != '':
            out.append((cur_kind, cur))
            cur = ''
        cur_kind = kind
        cur += ch
    if cur != '':
        out.append((cur_kind, cur))
    return out


def font_for_run(kind: str, size: int, bold: bool, mono: bool):
    if kind == 'emoji':
        return get_font('emoji', int(round(size * 1.08)) + 2)
    if kind == 'sym':
        return get_font('sym', int(round(size)) + 1)
    if mono:
        return get_font('monob' if bold else 'mono', int(round(size)))
    return get_font('uib' if bold else 'ui', int(round(size)))


def rich_len(text: str, size: float, bold: bool = False, mono: bool = False) -> float:
    total = 0.0
    for kind, chunk in runs_of(text):
        total += font_for_run(kind, size, bold, mono).getlength(chunk)
    return total


def draw_rich(draw: ImageDraw.ImageDraw, x: float, y: float, text: str, size: float, color, bold: bool = False, mono: bool = False) -> float:
    for kind, chunk in runs_of(text):
        font = font_for_run(kind, size, bold, mono)
        if kind == 'emoji':
            draw.text((x, y - max(1, int(size * 0.08))), chunk, font=font, embedded_color=True)
        else:
            draw.text((x, y), chunk, font=font, fill=color)
        x += font.getlength(chunk)
    return x


def draw_right(draw: ImageDraw.ImageDraw, right: float, y: float, text: str, size: float, color, bold: bool = False, mono: bool = False):
    draw_rich(draw, right - rich_len(text, size, bold, mono), y, text, size, color, bold, mono)


def draw_center(draw: ImageDraw.ImageDraw, cx: float, y: float, text: str, size: float, color, bold: bool = False, mono: bool = False):
    draw_rich(draw, cx - rich_len(text, size, bold, mono) / 2, y, text, size, color, bold, mono)


def wrap_text(text: str, size: int, max_width: float, bold: bool = False, mono: bool = True) -> list[str]:
    words = text.split(' ')
    lines: list[str] = []
    cur = ''
    for word in words:
        trial = word if cur == '' else f'{cur} {word}'
        if cur == '' or rich_len(trial, size, bold, mono) <= max_width:
            cur = trial
        else:
            lines.append(cur)
            cur = word
    if cur != '':
        lines.append(cur)
    return lines


def ease(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return 1 - (1 - t) ** 3


def clamp(t: float) -> float:
    return max(0.0, min(1.0, t))


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


class Demo:
    def __init__(self, trace: dict, icon: Image.Image):
        self.trace = trace
        self.steps = trace['steps']
        self.icon = icon
        self.base = self._make_base()
        self.events: list[dict] = []
        self.items: list[dict] = []
        self._build_timeline()

    # ------------------------------------------------------------ static chrome

    def _make_base(self) -> Image.Image:
        img = Image.new('RGB', (W, H), BG)
        glow = Image.new('RGB', (W, H), BG)
        gd = ImageDraw.Draw(glow)
        gd.ellipse((-320, -360, 700, 460), fill=(56, 28, 50))
        gd.ellipse((760, 420, 1640, 1120), fill=(48, 36, 24))
        gd.ellipse((360, -420, 980, 180), fill=(30, 26, 56))
        glow = glow.filter(ImageFilter.GaussianBlur(150))
        img = Image.blend(img, glow, 0.9)
        draw = ImageDraw.Draw(img)

        # App window.
        draw.rounded_rectangle((32, 24, W - 32, H - 24), radius=22, fill=WIN, outline=blend(WIN, (255, 255, 255), 0.09), width=1)
        draw.line((32, 66, W - 32, 66), fill=blend(WIN, (255, 255, 255), 0.07), width=1)
        for i, color in enumerate([(255, 107, 107), (255, 214, 107), (142, 230, 168)]):
            draw.ellipse((56 + i * 22 - 5, 45 - 5, 56 + i * 22 + 5, 45 + 5), fill=color)
        x = 140
        x = draw_rich(draw, x, 37, 'Claude Code', 13, INK, True)
        x = draw_rich(draw, x, 37, '  \u00b7  ', 13, FAINT, True)
        x = draw_rich(draw, x, 37, 'vibe-pets', 13, GOLD, True)
        draw_rich(draw, x, 37, '  demo', 13, MUTED)
        draw_right(draw, W - 56, 38, 'free \u00b7 local only \u00b7 no tokens', 11, FAINT, False, True)

        # Terminal area and pane shell.
        draw.rounded_rectangle((60, 96, 784, 664), radius=14, fill=TERM_BG, outline=blend(TERM_BG, (255, 255, 255), 0.07), width=1)
        draw.rounded_rectangle((804, 96, 1220, 664), radius=18, fill=PANEL, outline=blend(PANEL, (255, 255, 255), 0.09), width=1)
        return img

    # ------------------------------------------------------------ timeline

    def _build_timeline(self):
        turn_durations = [1.8, 1.3, 1.3, 1.9, 4.2, 1.8, 3.2, 1.8, 2.0]
        t = 0.9
        self.events.append({'kind': 'intro', 'start': 0.0, 'end': 0.9})
        turn_index = 0
        for index, step in enumerate(self.steps):
            if step['type'] == 'turn':
                dur = turn_durations[turn_index] if turn_index < len(turn_durations) else 2.0
                turn_index += 1
                result_at = 0.34
                moment_at = 0.52
                drop_at = 0.74
            else:
                dur = 1.8
                result_at = 0.38
                moment_at = None
                drop_at = None
            ev = {
                'kind': step['type'],
                'index': index,
                'step': step,
                'start': t,
                'end': t + dur,
                'result_at': t + result_at,
                'moment_at': t + moment_at if moment_at is not None else None,
                'drop_at': t + drop_at if drop_at is not None else None,
            }
            self.events.append(ev)
            t += dur
        self.card_start = t
        t += 2.8
        self.end_start = t
        t += 3.6
        self.total = t
        self.events.append({'kind': 'card', 'start': self.card_start, 'end': self.card_start + 2.8})
        self.events.append({'kind': 'end', 'start': self.end_start, 'end': self.total})
        self._build_items()

    def _add_item(self, appear: float, kind: str, height: float, **data):
        self.items.append({'appear': appear, 'kind': kind, 'h': height, **data})

    def _build_items(self):
        self._add_item(0.10, 'intro1', 26)
        self._add_item(0.28, 'intro2', 34)
        turn_ev = self.events[1]
        result_off = turn_ev['result_at'] - turn_ev['start']
        moment_off = turn_ev['moment_at'] - turn_ev['start']
        drop_off = turn_ev['drop_at'] - turn_ev['start']
        for ev in self.events:
            if ev['kind'] not in ('turn', 'equip', 'fuse'):
                continue
            step = ev['step']
            start = ev['start']
            if ev['kind'] == 'turn':
                strike = step['strike']
                self._add_item(start + 0.04, 'tool', 30, label=step['label'])
                self._add_item(start + result_off, 'result', 32, step=step, strike=strike)
                if strike['momentText'] is not None:
                    lines = wrap_text(strike['momentText'], 13, 654, bold=True, mono=True)
                    self._add_item(start + moment_off, 'moment', len(lines) * 23 + 10, strike=strike, lines=lines)
                if strike['drop'] is not None:
                    layout = self._drop_layout(strike['drop'])
                    self._add_item(start + drop_off, 'drop', layout['height'] + 10, drop=strike['drop'], verdict=step['after']['pendingVerdict'], layout=layout)
            elif ev['kind'] == 'equip':
                self._add_item(start + 0.04, 'command', 32, label='/pets equip')
                self._add_item(start + 0.38, 'cmd_result', 30, text=f"\u2713 Charm equipped \u00b7 power {step['before']['totalPower']} \u2192 {step['after']['totalPower']}")
            elif ev['kind'] == 'fuse':
                gained = step['gained']
                self._add_item(start + 0.04, 'command', 32, label='/pets fuse')
                self._add_item(start + 0.38, 'cmd_result', 30, text=f"\u2713 Charm fused \u00b7 +{gained} power \u00b7 keepsakes {step['after']['pet']['keepsakes']}")
        card_lines = self.trace['card'].splitlines()
        self._add_item(self.card_start + 0.04, 'command', 32, label='/card')
        self.card_layout = {'lines': card_lines, 'line_h': 19, 'height': len(card_lines) * 19 + 26}
        self._add_item(self.card_start + 0.38, 'card', self.card_layout['height'] + 6)

    # ------------------------------------------------------------ drop block layout

    def _drop_layout(self, drop: dict) -> dict:
        lines: list[tuple[str, tuple[int, int, int], int]] = []
        width = 648
        for ability in drop['abilities']:
            text = f"{ability['name']}: {ability['rule']}"
            for part in wrap_text(text, 12, width, mono=True):
                lines.append((part, BLUE, 12))
        if drop['boon'] is not None:
            boon = drop['boon']
            text = f"{boon['name']}: {boon['rule']}"
            for part in wrap_text(text, 12, width, mono=True):
                lines.append((part, GOLD, 12))
        effect = f"{STYLE_LABEL.get(drop['style'], drop['style'])} symbol \u00b7 {drop['effect']}"
        for part in wrap_text(effect, 11, width, mono=True):
            lines.append((part, MUTED, 11))
        height = 14 + 18 + 24 + len(lines) * 18 + 22 + 12
        return {'lines': lines, 'height': height}

    # ------------------------------------------------------------ frame render

    def frame(self, t: float) -> Image.Image:
        img = self.base.copy()
        draw = ImageDraw.Draw(img)
        if t >= self.end_start:
            self._draw_end(img, draw, t - self.end_start)
            return img
        self._draw_panel(img, draw, t)
        self._draw_terminal(img, t)
        return img

    # ------------------------------------------------------------ panel

    def _event_at(self, t: float) -> dict:
        current = self.events[0]
        for ev in self.events:
            if ev['start'] <= t < ev['end']:
                current = ev
                break
        return current

    def _panel_state(self, t: float):
        ev = self._event_at(t)
        if ev['kind'] == 'intro':
            return self.steps[0]['before'], None
        if ev['kind'] in ('card', 'end'):
            return self.steps[-1]['after'], None
        step = ev['step']
        before, after = step['before'], step['after']
        result_at = ev['result_at']
        trans_end = result_at + 0.42
        if t < result_at:
            return before, None
        if t < trans_end:
            return after, (before, after, ease((t - result_at) / 0.42))
        return after, None

    def _draw_panel(self, img: Image.Image, draw: ImageDraw.ImageDraw, t: float):
        snap, trans = self._panel_state(t)
        before, after, p = trans if trans is not None else (snap, snap, 1.0)
        pet = snap['pet']
        x0, x1 = 830, 1194

        draw_rich(draw, x0, 114, 'VIBE PETS', 10, GOLD, True)
        draw_right(draw, x1, 114, 'PET PANE', 10, FAINT, False, True)

        # Pet block.
        draw.rounded_rectangle((x0, 138, x0 + 64, 138 + 64), radius=16, fill=blend(PANEL, (255, 255, 255), 0.045), outline=blend(PANEL, (255, 255, 255), 0.1), width=1)
        emoji = PET_EMOJI.get(pet['species'], '\U0001F43E')
        ef = get_font('emoji', 36)
        draw.text((x0 + 32 - ef.getlength(emoji) / 2, 149), emoji, font=ef, embedded_color=True)
        name = f"{pet['name'] or 'Pet'} the {pet['species'].capitalize()}"
        draw_rich(draw, x0 + 80, 136, name, 20, INK, True)
        draw_rich(draw, x0 + 80, 166, f"{pet['stageLabel']} \u00b7 Lv.{pet['level']}", 13, MUTED)
        stage_hint = {'baby': 'next form at Lv.5', 'young': 'next form at Lv.10', 'adult': 'next form at Lv.15'}.get(pet['stage'], 'Evolve ready')
        draw_rich(draw, x0 + 80, 188, f"{stage_hint} \u00b7 Evolve at Lv.15", 10.5, FAINT)

        # Power.
        power = int(round(lerp(before['totalPower'], after['totalPower'], p))) if trans is not None else snap['totalPower']
        px = draw_rich(draw, x0, 220, str(power), 40, GOLD, True)
        draw_rich(draw, px + 12, 242, 'POWER', 10, MUTED, True)
        draw_right(draw, x1, 240, f"Evolve +{pet['evolutions'] * 10}% damage", 10.5, FAINT)

        # XP bar.
        xp_before = before['pet']['xp'] / before['pet']['threshold']
        xp_after = after['pet']['xp'] / after['pet']['threshold']
        if trans is not None and before['pet']['level'] == after['pet']['level']:
            xp_frac = lerp(xp_before, xp_after, p)
        else:
            xp_frac = xp_after if trans is not None else snap['pet']['xp'] / snap['pet']['threshold']
        draw_rich(draw, x0, 274, 'XP', 10, FAINT, True)
        draw_right(draw, x1, 273, f"{pet['xp']} / {pet['threshold']} XP", 11, MUTED)
        by = 290
        draw.rounded_rectangle((x0, by, x1, by + 9), radius=5, fill=blend(PANEL, (255, 255, 255), 0.09))
        fill_w = max(0.0, (x1 - x0) * clamp(xp_frac))
        if fill_w >= 4:
            draw.rounded_rectangle((x0, by, x0 + fill_w, by + 9), radius=5, fill=BLUE)

        draw.line((x0, 320, x1, 320), fill=blend(PANEL, (255, 255, 255), 0.07))

        # Boss block.
        boss_before, boss_after = before['boss'], after['boss']
        boss_changed = boss_before['name'] != boss_after['name'] or boss_before['depth'] != boss_after['depth']
        if trans is not None and boss_changed:
            boss = dict(boss_before)
            hp_frac = lerp(boss_before['hp'] / boss_before['maxHp'], 0.0, p)
            boss['hp'] = int(round(boss_before['maxHp'] * hp_frac))
            hits_used = boss_before['hits']
            power_for_hits = before['totalPower']
            boss_color = GOLD if boss_before['elite'] or boss_before['champion'] else INK
        else:
            boss = dict(boss_after)
            if trans is not None:
                hp_frac = lerp(boss_before['hp'] / boss_before['maxHp'], boss_after['hp'] / boss_after['maxHp'], p)
                boss['hp'] = int(round(boss_after['maxHp'] * hp_frac))
            else:
                hp_frac = boss['hp'] / boss['maxHp'] if boss['maxHp'] > 0 else 0.0
            hits_used = boss['hits']
            power_for_hits = snap['totalPower']
            boss_color = GOLD if boss['elite'] or boss['champion'] else INK

        boss_y = 334
        bemoji = BOSS_EMOJI.get(boss['name'], '\u25c6')
        bf = get_font('emoji', 26)
        draw_emoji(draw, x0, boss_y - 2, bemoji, 26)
        name_x = x0 + 38
        rank = ' \u00b7 CHAMPION' if boss['champion'] else (' \u00b7 ELITE' if boss['elite'] else '')
        draw_rich(draw, name_x, boss_y, boss['name'] + rank, 15.5, boss_color, True)
        draw_right(draw, x1, boss_y + 3, f"boss {boss['depth']}", 10.5, FAINT, False, True)

        # Boss HP bar.
        bar_y = 370
        draw.rounded_rectangle((x0, bar_y, x1, bar_y + 12), radius=6, fill=blend(PANEL, (255, 255, 255), 0.09))
        fw = (x1 - x0) * clamp(hp_frac)
        if fw >= 4:
            hp_color = GOLD if boss['champion'] else ORANGE if boss['elite'] else RED
            draw.rounded_rectangle((x0, bar_y, x0 + fw, bar_y + 12), radius=6, fill=hp_color)
        hp_now = boss['hp']
        draw_rich(draw, x0, 390, f"{hp_now} / {boss['maxHp']} HP", 11, MUTED)
        if hp_now <= 0:
            draw_right(draw, x1, 390, 'BOSS DOWN', 11.5, GOLD, True)
        else:
            hits_left = max(1, math.ceil(hp_now / max(1, power_for_hits)))
            if hits_left == 1:
                draw_right(draw, x1, 390, '1 hit left \u00b7 FINISH IT', 11.5, GOLD, True)
            else:
                draw_right(draw, x1, 390, f'{hits_left} hits left', 11.5, MUTED)

        # Roll pips.
        pip_y = 425
        draw_rich(draw, x0, 416, 'rolls', 10, FAINT, True)
        for i in range(5):
            cx = x0 + 62 + i * 15
            if i < min(5, hits_used):
                draw.ellipse((cx - 4, pip_y - 4, cx + 4, pip_y + 4), fill=GOLD)
            else:
                draw.ellipse((cx - 4, pip_y - 4, cx + 4, pip_y + 4), outline=blend(PANEL, (255, 255, 255), 0.24), width=1)
        draw_right(draw, x1, 416, f"{max(0, 5 - min(5, hits_used))} rolls left", 10.5, FAINT)

        draw.line((x0, 446, x1, 446), fill=blend(PANEL, (255, 255, 255), 0.07))

        # Charm block.
        charm = snap['charm']
        pending = snap['pending']
        cy = 458
        if charm is None:
            draw_dashed_rect(draw, (x0, cy, x1, cy + 76), radius=12, color=blend(PANEL, (255, 255, 255), 0.2))
            draw_center(draw, (x0 + x1) / 2, cy + 18, 'Empty charm slot', 13, MUTED, True)
            draw_center(draw, (x0 + x1) / 2, cy + 42, 'Defeat a boss to find one.', 11, FAINT)
            if pending is not None:
                wy = cy + 90
                draw_rich(draw, x0, wy, 'Waiting charm', 10, FAINT, True)
                for line in wrap_text(pending['name'], 12, x1 - x0, bold=True, mono=False):
                    draw_rich(draw, x0, wy + 16, line, 12, GOLD, True)
                    wy += 16
                verdict = snap['pendingVerdict'] or ''
                for line in wrap_text(f"{verdict} \u00b7 fuse +{pending['fuse']}", 10.5, x1 - x0, mono=False):
                    draw_rich(draw, x0, wy + 18, line, 10.5, MUTED)
                    wy += 15
        else:
            tone = RARITY.get(charm['rarity'], MUTED)
            body: list[tuple[str, tuple[int, int, int], float, bool]] = []
            for ability in charm['abilities']:
                for part in wrap_text(f"{ability['name']}: {ability['rule']}", 11, x1 - x0 - 24, mono=False):
                    body.append((part, BLUE, 11, False))
            if charm['boon'] is not None:
                boon = charm['boon']
                for part in wrap_text(f"{boon['name']}: {boon['rule']}", 11, x1 - x0 - 24, mono=False):
                    body.append((part, GOLD, 11, False))
            for part in wrap_text(f"{STYLE_LABEL.get(charm['style'], charm['style'])} symbol \u00b7 {charm['effect']}", 10.5, x1 - x0 - 24, mono=False):
                body.append((part, MUTED, 10.5, False))
            box_h = 12 + 22 + len(body) * 17 + 18 + 8
            draw.rounded_rectangle((x0, cy, x1, cy + box_h), radius=12, fill=blend(PANEL, tone, 0.07), outline=blend(PANEL, tone, 0.6), width=2)
            draw_rich(draw, x0 + 12, cy + 10, charm['name'], 14, tone, True)
            badge = charm['rarity'].upper() + (f" \u00b7 TIER {charm['tier']}" if charm['tier'] > 1 else '')
            draw_right(draw, x1 - 12, cy + 12, badge, 9, tone, True, True)
            ty = cy + 34
            for text_line, color, size, bold in body:
                draw_rich(draw, x0 + 12, ty, text_line, size, color, bold)
                ty += 17
            draw_rich(draw, x0 + 12, ty + 2, f"rarity {charm['chanceText']} \u00b7 {charm['oneIn']} drops", 10, FAINT)

        # Footer.
        if pet['keepsakes'] > 0:
            ky = 616
            draw_rich(draw, x0, ky, 'KEEPSAKES', 10, FAINT, True)
            draw_right(draw, x1, ky - 1, f"+{pet['keepsakes']} power", 11.5, GOLD, True)
        draw_center(draw, (x0 + x1) / 2, 640, 'one pet \u00b7 one charm \u00b7 three rolls', 10, FAINT)

    # ------------------------------------------------------------ terminal

    def _terminal_layout(self, t: float):
        items = sorted(self.items, key=lambda it: it['appear'])
        viewport_h = 534
        marks = []
        cum = 0
        for it in items:
            before_s = max(0.0, cum - viewport_h)
            cum += it['h']
            after_s = max(0.0, cum - viewport_h)
            marks.append((it, before_s, after_s))
        scroll = 0.0
        for it, before_s, after_s in marks:
            if t >= it['appear']:
                p = ease((t - it['appear']) / 0.26)
                scroll = lerp(before_s, after_s, p)
            else:
                break
        return marks, scroll

    def _draw_terminal(self, img: Image.Image, t: float):
        region_x0, region_y0 = 60, 96
        region_w, region_h = 724, 568
        layer = Image.new('RGBA', (region_w, region_h), (0, 0, 0, 0))
        draw = ImageDraw.Draw(layer)
        marks, scroll = self._terminal_layout(t)
        cum = 0.0
        text_x = 22
        width = 680
        top = 18
        for it, _before_s, _after_s in marks:
            y = top + cum - scroll
            h = it['h']
            cum += h
            if t < it['appear']:
                continue
            if y + h < 0 or y > region_h:
                continue
            self._draw_item(draw, it, text_x, y, width)
        img.paste(layer, (region_x0, region_y0), layer)

    def _draw_item(self, draw: ImageDraw.ImageDraw, it: dict, x: float, y: float, width: float):
        kind = it['kind']
        if kind == 'intro1':
            draw_rich(draw, x, y, '$ claude', 13, MUTED, False, True)
        elif kind == 'intro2':
            draw_rich(draw, x, y + 4, '\u2727 Vibe Pets ready \u2014 your work feeds Mochi.', 13, GOLD, False, True)
        elif kind == 'tool':
            draw_rich(draw, x, y + 2, '\u25cf ', 13, GOLD, False, True)
            draw_rich(draw, x + 20, y + 2, it['label'], 13, INK, False, True)
        elif kind == 'result':
            self._draw_result(draw, it, x, y + 2, width)
        elif kind == 'moment':
            strike = it['strike']
            moment = strike['moment'] or {}
            mkind = moment.get('kind')
            if mkind == 'triple':
                color = GOLD
            elif mkind == 'finish' or mkind == 'rematch':
                color = BLUE
            elif mkind == 'boss-down':
                color = GOLD if moment.get('mythic') else GREEN
            else:
                color = GOLD
            prefix = '' if mkind == 'triple' else '\u25c6 '
            for i, line in enumerate(it['lines']):
                draw_rich(draw, x, y + 5 + i * 23, prefix + line if i == 0 else line, 13, color, True, True)
        elif kind == 'drop':
            self._draw_drop(draw, it, x, y + 4, width)
        elif kind == 'command':
            draw_rich(draw, x, y + 3, '\u203a ', 14, GOLD, True, True)
            draw_rich(draw, x + 18, y + 3, it['label'], 13.5, INK, True, True)
        elif kind == 'cmd_result':
            draw_rich(draw, x, y + 3, it['text'], 12.5, GREEN, True, True)
        elif kind == 'card':
            self._draw_card(draw, x, y + 4, width)

    def _draw_result(self, draw: ImageDraw.ImageDraw, it: dict, x: float, y: float, width: float):
        step, strike = it['step'], it['strike']
        before = step['before']
        after = step['after']
        size = 12.5
        reels = strike['reels']
        if any(reels):
            x = draw_rich(draw, x, y, f"HIT {strike['damage']}", size, INK, True, True)
        else:
            x = draw_rich(draw, x, y, 'MISS', size, FAINT, True, True)
        x = draw_rich(draw, x, y, '  [', size, MUTED, False, True)
        mark = REEL_MARK.get(strike['style'] or 'heavy', '\u2694')
        for i, hit in enumerate(reels):
            if i > 0:
                x = draw_rich(draw, x, y, '\u2502', size, MUTED, False, True)
            if hit:
                x = draw_emoji(draw, x, y - 1, mark, size)
            else:
                x = draw_rich(draw, x, y, '\u00b7', size, FAINT, False, True)
        x = draw_rich(draw, x, y, ']', size, MUTED, False, True)
        boss_before = before['boss']
        hp_left = max(0, boss_before['hp'] - strike['damage'])
        x = draw_rich(draw, x, y, f"  {strike['bossName']} {hp_left}/{boss_before['maxHp']}", size, MUTED, False, True)
        xp_color = BLUE if strike['leveled'] else FAINT
        x = draw_rich(draw, x, y, f"  +{strike['xp']} XP", size, xp_color, False, True)
        if strike['leveled']:
            x = draw_rich(draw, x, y, f"  \u00b7 LEVEL UP \u00b7 Lv.{after['pet']['level']}", size, GREEN, True, True)
        note = strike['note']
        if note:
            x = draw_rich(draw, x, y, f"  \u00b7 {note}", size, BLUE, False, True)

    def _draw_drop(self, draw: ImageDraw.ImageDraw, it: dict, x: float, y: float, width: float):
        drop = it['drop']
        layout = it['layout']
        verdict = it['verdict'] or ''
        tone = RARITY.get(drop['rarity'], MUTED)
        h = layout['height']
        draw.rounded_rectangle((x, y, x + width, y + h), radius=12, fill=blend(TERM_BG, tone, 0.11), outline=tone, width=2)
        pad = 14
        left = x + pad
        right = x + width - pad
        tier_text = f" TIER {drop['tier']}" if drop['tier'] > 1 else ''
        title = f"NEW {drop['rarity'].upper()}{tier_text} CHARM"
        draw_rich(draw, left, y + pad, title, 12, tone, True, True)
        draw_right(draw, right, y + pad, f"FUSE +{drop['fuse']}", 12, GOLD, True, True)
        draw_rich(draw, left, y + pad + 20, drop['name'], 16, INK, True)
        ly = y + pad + 22 + 24
        for text_line, color, size in layout['lines']:
            draw_rich(draw, left, ly, text_line, size, color, False, True)
            ly += 18
        bottom = y + h - 12 - 11
        vx = draw_rich(draw, left, bottom, verdict, 11, GREEN if verdict.startswith(('UPGRADE', 'FIRST')) else (BLUE if verdict.startswith('MIXED') else MUTED), True, True)
        rarity_text = f"rarity {drop['chanceText']} \u00b7 {drop['oneIn']} drops"
        if vx + 18 + rich_len(rarity_text, 10, False, True) <= right:
            draw_right(draw, right, bottom + 1, rarity_text, 10, FAINT, False, True)
        else:
            draw_rich(draw, left, bottom + 14, rarity_text, 10, FAINT, False, True)

    def _draw_card(self, draw: ImageDraw.ImageDraw, x: float, y: float, width: float):
        layout = self.card_layout
        h = layout['height']
        draw.rounded_rectangle((x, y, x + width, y + h), radius=12, fill=TERM_BG, outline=blend(TERM_BG, (255, 255, 255), 0.1), width=1)
        ly = y + 12
        for line in layout['lines']:
            is_frame = line.startswith(('+', '|  VIBE', '|   one pet'))
            color = GOLD if 'VIBE PETS' in line else (FAINT if is_frame else (212, 203, 226))
            if line.startswith('| CHARM'):
                color = GOLD
            draw_rich(draw, x + 14, ly, line, 12.5, color, False, True)
            ly += layout['line_h']

    # ------------------------------------------------------------ end screen

    def _draw_end(self, img: Image.Image, draw: ImageDraw.ImageDraw, local_t: float):
        draw.rounded_rectangle((36, 70, W - 36, H - 28), radius=24, fill=WIN)

        def fade(target, delay: float, dur: float = 0.4):
            return blend(WIN, target, ease(clamp((local_t - delay) / dur)))

        p_icon = ease(clamp(local_t / 0.45))
        size = int(176 * (0.9 + 0.1 * p_icon))
        ic = self.icon.resize((size, size), Image.LANCZOS)
        img.paste(ic, (W // 2 - size // 2, int(104 + 14 * (1 - p_icon))), ic)

        draw_center(draw, W / 2, 322 + int(10 * (1 - ease(clamp((local_t - 0.12) / 0.4)))), 'Vibe Pets', 56, fade(INK, 0.12), True)
        draw_center(draw, W / 2, 406, 'One pet. One boss. Three rolls.', 22, fade(MUTED, 0.24))
        draw_center(draw, W / 2, 450, 'Free & open source \u00b7 Claude Code + OpenCode', 16, fade(MUTED, 0.32))
        draw_center(draw, W / 2, 502, 'github.com/tolgasumer/vibe-pets', 19, fade(GOLD, 0.4), True, True)
        draw_center(draw, W / 2, 612, 'Demo built from real game turns \u00b7 no tokens spent on play', 11.5, fade(FAINT, 0.55, 0.5), False, True)


def draw_emoji(draw: ImageDraw.ImageDraw, x: float, y: float, emoji: str, size: float) -> float:
    font = get_font('emoji', int(round(size * 1.08)) + 2)
    draw.text((x, y - max(1, int(size * 0.08))), emoji, font=font, embedded_color=True)
    return x + font.getlength(emoji)


def draw_dashed_rect(draw: ImageDraw.ImageDraw, box, radius: int, color):
    x0, y0, x1, y1 = box
    dash = 8
    gap = 6
    # Top and bottom edges with small corner insets.
    x = x0 + radius
    while x < x1 - radius:
        draw.line((x, y0, min(x + dash, x1 - radius), y0), fill=color, width=1)
        draw.line((x, y1, min(x + dash, x1 - radius), y1), fill=color, width=1)
        x += dash + gap
    y = y0 + radius
    while y < y1 - radius:
        draw.line((x0, y, x0, min(y + dash, y1 - radius)), fill=color, width=1)
        draw.line((x1, y, x1, min(y + dash, y1 - radius)), fill=color, width=1)
        y += dash + gap
    for cx, cy, start in ((x0, y0, 180), (x1 - 2 * radius, y0, 270), (x1 - 2 * radius, y1 - 2 * radius, 0), (x0, y1 - 2 * radius, 90)):
        draw.arc((cx, cy, cx + 2 * radius, cy + 2 * radius), start=start, end=start + 90, fill=color, width=1)


def write_video(demo: Demo, out_dir: Path, make_video: bool):
    out_dir.mkdir(parents=True, exist_ok=True)
    total_frames = int(round(demo.total * FPS))
    print(f'frames: {total_frames} at {FPS} fps, {demo.total:.1f}s')
    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)
        for i in range(total_frames):
            t = i / FPS
            frame = demo.frame(t)
            frame.save(tmp_path / f'f{i:05d}.png', compress_level=1)
            if i % 60 == 0:
                print(f'  rendered {i}/{total_frames}', flush=True)
        if make_video:
            mp4 = out_dir / 'demo.mp4'
            cmd = [
                'ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS),
                '-i', str(tmp_path / 'f%05d.png'),
                '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'slow',
                '-movflags', '+faststart', str(mp4),
            ]
            subprocess.run(cmd, check=True)
            print(f'wrote {mp4} ({mp4.stat().st_size // 1024} kB)')

            gif = out_dir / 'demo.gif'
            palette = tmp_path / 'palette.png'
            step = FPS // GIF_FPS
            # Build the GIF at half frame rate and 960x540.
            gif_frames = tmp_path / 'gif'
            gif_frames.mkdir()
            for j, i in enumerate(range(0, total_frames, step)):
                frame = Image.open(tmp_path / f'f{i:05d}.png').convert('RGB').resize((GIF_W, GIF_H), Image.LANCZOS)
                frame.save(gif_frames / f'g{j:05d}.png', compress_level=1)
            subprocess.run([
                'ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(GIF_FPS),
                '-i', str(gif_frames / 'g%05d.png'),
                '-vf', f'palettegen=max_colors=128:stats_mode=diff',
                str(palette),
            ], check=True)
            subprocess.run([
                'ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(GIF_FPS),
                '-i', str(gif_frames / 'g%05d.png'), '-i', str(palette),
                '-lavfi', 'paletteuse=dither=none:diff_mode=rectangle',
                '-loop', '0', str(gif),
            ], check=True)
            print(f'wrote {gif} ({gif.stat().st_size // 1024} kB)')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--trace', default=str(ROOT / 'tools' / 'demo-trace.json'))
    parser.add_argument('--out', default=str(ROOT / 'assets'))
    parser.add_argument('--at', type=float, default=None)
    parser.add_argument('--png', default=None)
    parser.add_argument('--no-video', action='store_true')
    args = parser.parse_args()

    trace = json.loads(Path(args.trace).read_text(encoding='utf-8'))
    icon = Image.open(ROOT / 'plugins' / 'vibe-pets' / '.claude-plugin' / 'icon.png').convert('RGBA')
    demo = Demo(trace, icon)

    if args.at is not None:
        out = args.png or str(ROOT / 'tools' / '.demo_preview.png')
        demo.frame(args.at).save(out)
        print(f'wrote {out} at t={args.at}')
        return

    write_video(demo, Path(args.out), not args.no_video)


if __name__ == '__main__':
    main()
