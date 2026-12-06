#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Exporta TODAS las temporadas de players_attributes.json a
public/data/seasons/<competition>-<season>.json en una sola pasada."""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE / "players_attributes.json"
OUT_DIR = HERE.parent.parent / "public" / "data" / "seasons"

def main() -> None:
    bundle = json.loads(SRC.read_text(encoding="utf-8"))
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    n = 0
    for key, pack in bundle["seasons"].items():
        comp, season = key.split("|", 1)
        out = OUT_DIR / f"{comp}-{season}.json"
        out.write_text(json.dumps(pack, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        n += 1
    print(f"[export-all] {n} temporadas -> {OUT_DIR}")

if __name__ == "__main__":
    main()
