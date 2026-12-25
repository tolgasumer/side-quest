#!/usr/bin/env python3
"""Render the Vibe Pets marketing images and demo clip.

Needs Chrome or Edge, ffmpeg and Pillow. Run from the repo root or anywhere:

    python tools/marketing/render.py           # OG images, demo.mp4, demo.gif, poster
    python tools/marketing/render.py --only og
    python tools/marketing/render.py --only demo

Outputs go to docs/: og.png (1200x630), social-preview.png (1280x640),
demo.mp4, demo.gif and demo-poster.png. The demo page is deterministic: every
frame is rendered from demo.html?t=<seconds>, so re-running after a copy change
gives a matching clip.
"""

from __future__ import annotations

import argparse
import http.server
import os
import shutil
import socketserver
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DOCS = ROOT / "docs"
DEMO_FPS = 12
DEMO_SECONDS = 13.0
DEMO_SIZE = (960, 600)
GIF_WIDTH = 720


def find_chrome() -> str:
    env = os.environ.get("CHROME_PATH")
    if env and Path(env).exists():
        return env

    candidates = [
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
        "/usr/bin/google-chrome",
        "/usr/bin/google-chrome-stable",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
        "/usr/bin/microsoft-edge",
    ]
    for candidate in candidates:
        if Path(candidate).exists():
            return candidate

    found = shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("msedge")
    if found:
        return found

    raise SystemExit("Chrome or Edge not found. Set CHROME_PATH to the browser executable.")


def find_ffmpeg() -> str:
    found = shutil.which("ffmpeg")
    if not found:
        raise SystemExit("ffmpeg not found on PATH.")
    return found


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args: object) -> None:
        pass


def start_server() -> tuple[socketserver.TCPServer, int]:
    handler = lambda *a, **kw: QuietHandler(*a, directory=str(ROOT), **kw)  # noqa: E731
    server = socketserver.TCPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, server.server_address[1]


def screenshot(chrome: str, url: str, out: Path, size: tuple[int, int], profile: Path, budget_ms: int = 900) -> None:
    out.parent.mkdir(parents=True, exist_ok=True)
    args = [
        chrome,
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--no-first-run",
        "--disable-extensions",
        "--disable-background-networking",
        "--force-device-scale-factor=1",
        f"--user-data-dir={profile}",
        f"--window-size={size[0]},{size[1]}",
        f"--virtual-time-budget={budget_ms}",
        f"--screenshot={out}",
        url,
    ]
    result = subprocess.run(args, capture_output=True, text=True, timeout=120)
    if result.returncode != 0 or not out.exists():
        raise SystemExit(f"Chrome failed for {out.name}: {result.stderr[-500:]}")


def render_og(chrome: str, port: int, profile: Path) -> None:
    base = f"http://127.0.0.1:{port}/tools/marketing/og.html"
    screenshot(chrome, base, DOCS / "og.png", (1200, 630), profile, 1400)
    screenshot(chrome, base, DOCS / "social-preview.png", (1280, 640), profile, 1400)
    print(f"docs/og.png            {(DOCS / 'og.png').stat().st_size / 1024:.0f} kB")
    print(f"docs/social-preview.png {(DOCS / 'social-preview.png').stat().st_size / 1024:.0f} kB")


def render_demo(chrome: str, port: int, profile: Path) -> None:
    ffmpeg = find_ffmpeg()
    total = int(round(DEMO_FPS * DEMO_SECONDS))
    frame_dir = Path(tempfile.mkdtemp(prefix="vibe-demo-"))

    try:
        started = time.time()
        base = f"http://127.0.0.1:{port}/tools/marketing/demo.html"

        for index in range(total):
            seconds = index / DEMO_FPS
            out = frame_dir / f"frame-{index:04d}.png"
            screenshot(chrome, f"{base}?t={seconds:.4f}", out, DEMO_SIZE, profile, 700)

            if index % 24 == 0 or index == total - 1:
                print(f"  frame {index + 1}/{total} ({time.time() - started:.0f}s)")

        # Poster: the drop compare frame with the cursor on Equip.
        poster_frame = min(total - 1, int(round(8.9 * DEMO_FPS)))
        shutil.copyfile(frame_dir / f"frame-{poster_frame:04d}.png", DOCS / "demo-poster.png")

        mp4 = DOCS / "demo.mp4"
        subprocess.run(
            [
                ffmpeg, "-y", "-loglevel", "error",
                "-framerate", str(DEMO_FPS),
                "-i", str(frame_dir / "frame-%04d.png"),
                "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "23", "-preset", "slow",
                "-movflags", "+faststart",
                str(mp4),
            ],
            check=True,
        )

        palette = frame_dir / "palette.png"
        subprocess.run(
            [
                ffmpeg, "-y", "-loglevel", "error",
                "-framerate", str(DEMO_FPS),
                "-i", str(frame_dir / "frame-%04d.png"),
                "-vf", f"fps={DEMO_FPS},scale={GIF_WIDTH}:-1:flags=lanczos,palettegen=stats_mode=diff",
                str(palette),
            ],
            check=True,
        )
        gif = DOCS / "demo.gif"
        subprocess.run(
            [
                ffmpeg, "-y", "-loglevel", "error",
                "-framerate", str(DEMO_FPS),
                "-i", str(frame_dir / "frame-%04d.png"),
                "-i", str(palette),
                "-lavfi", f"fps={DEMO_FPS},scale={GIF_WIDTH}:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle",
                str(gif),
            ],
            check=True,
        )
    finally:
        shutil.rmtree(frame_dir, ignore_errors=True)

    for name in ("demo.mp4", "demo.gif", "demo-poster.png"):
        path = DOCS / name
        print(f"docs/{name:17} {path.stat().st_size / 1024:.0f} kB")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--only", choices=["og", "demo"], help="Render only one asset group.")
    args = parser.parse_args()

    chrome = find_chrome()
    DOCS.mkdir(exist_ok=True)
    server, port = start_server()
    profile = Path(tempfile.mkdtemp(prefix="vibe-chrome-"))

    try:
        if args.only in (None, "og"):
            render_og(chrome, port, profile)
        if args.only in (None, "demo"):
            render_demo(chrome, port, profile)
    finally:
        server.shutdown()
        shutil.rmtree(profile, ignore_errors=True)


if __name__ == "__main__":
    main()
