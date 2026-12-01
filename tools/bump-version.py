#!/usr/bin/env python3
"""まちたんけんのキャッシュバージョンを一括で上げる。"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONFIG = ROOT / "js" / "config.js"

def current_version() -> int:
    text = CONFIG.read_text(encoding="utf-8")
    m = re.search(r"export const VERSION = (\d+);", text)
    if not m:
        raise SystemExit("VERSION が js/config.js に見つかりません")
    return int(m.group(1))

def replace_in_file(path: Path, old: int, new: int) -> bool:
    text = path.read_text(encoding="utf-8")
    updated = text
    updated = updated.replace(f"?v={old}", f"?v={new}")
    updated = updated.replace(f"explore-v{old}", f"explore-v{new}")
    updated = updated.replace(f'id="app-version">v{old}<', f'id="app-version">v{new}<')
    updated = re.sub(
        r"export const VERSION = %d;" % old,
        f"export const VERSION = {new};",
        updated,
    )
    if updated != text:
        path.write_text(updated, encoding="utf-8")
        return True
    return False

def main() -> None:
    old = current_version()
    new = int(sys.argv[1]) if len(sys.argv) > 1 else old + 1
    files = [
        ROOT / "index.html",
        ROOT / "sw.js",
        ROOT / "js" / "config.js",
        ROOT / "js" / "map.js",
        ROOT / "js" / "player.js",
        ROOT / "js" / "input.js",
        ROOT / "js" / "camera.js",
        ROOT / "js" / "hud.js",
        ROOT / "js" / "main.js",
    ]
    changed = [p.name for p in files if replace_in_file(p, old, new)]
    print(f"v{old} -> v{new}: {', '.join(changed) or '変更なし'}")

if __name__ == "__main__":
    main()
