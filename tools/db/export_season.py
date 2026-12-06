#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Extrae UNA temporada de players_attributes.json a un JSON compacto listo para
servir al runtime (public/data/seasons/<competition>-<season>.json).

Uso: python export_season.py ESP-LL 2000-01
"""

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE / "players_attributes.json"
OUT_DIR = HERE.parent.parent / "public" / "data" / "seasons"


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit("Uso: python export_season.py <competition> <season>")
    competition, season = sys.argv[1], sys.argv[2]
    key = f"{competition}|{season}"

    bundle = json.loads(SRC.read_text(encoding="utf-8"))
    season_pack = bundle["seasons"].get(key)
    if not season_pack:
        raise SystemExit(f"No existe {key}. Claves disponibles (muestra): "
                         f"{list(bundle['seasons'].keys())[:5]}")

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out = OUT_DIR / f"{competition}-{season}.json"
    out.write_text(json.dumps(season_pack, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    players = sum(len(c["squad"]) for c in season_pack["clubs"])
    print(f"[export] {season_pack['league_name']} {season_pack['season_label']}: "
          f"{len(season_pack['clubs'])} clubes, {players} jugadores")
    print(f"[export] OK -> {out}")


if __name__ == "__main__":
    main()