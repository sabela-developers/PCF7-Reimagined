#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Genera public/data/world.json: índice compacto de ligas y equipos para la
pantalla de selección. Deriva de squads_openfootballbase.json (sin jugadores)."""

import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE / "squads_openfootballbase.json"
OUT = HERE.parent.parent / "public" / "data" / "world.json"


def short(name: str) -> str:
    import re
    words = re.sub(r"[^A-Za-zÀ-ÿ0-9 ]", "", name or "").split()
    if len(words) >= 3:
        return "".join(w[0] for w in words)[:3].upper()
    return (words[0][:3] if words else "XXX").upper()


def main() -> None:
    bundle = json.loads(SRC.read_text(encoding="utf-8"))
    seasons = {}
    for key, season in bundle["seasons"].items():
        country = (season.get("country_code") or season["competition"][:3]).upper()
        label = season["season_label"]
        # `season_label` ya normalizado a "AAAA-AA"
        entry = {
            "season": label,
            "country": country,
            "competition": season["competition"],
            "tier": 1,
            "name": season["league_name"],
            "teams": [
                {
                    "id": club.get("club_qid") or club["club_wikipedia_title"],
                    "name": club.get("club_name") or club["club_wikipedia_title"],
                    "short": short(club.get("club_name") or club["club_wikipedia_title"]),
                    "strength": 70,
                    "colors": ["#64748b", "#f8fafc"],
                    "pattern": "solid",
                }
                for club in season["clubs"]
            ],
        }
        seasons.setdefault(label, []).append(entry)

    payload = {
        "schema_version": 1,
        "source": "openfootballbase",
        "leagues": [league for group in seasons.values() for league in group],
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[world] {len(payload['leagues'])} ligas -> {OUT}")


if __name__ == "__main__":
    main()