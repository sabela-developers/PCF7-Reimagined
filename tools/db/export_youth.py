#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Inyecta la cantera (debutantes reales pre-debut) en los SeasonPacks.

Lee tools/db/youth_intake.json (generado por youth_intake.py) y vuelca en
cada public/data/seasons/*.json, por club, el slice de juveniles de esa
temporada: nombre, qid, posición, fecha de nacimiento, edad que tiene en
la temporada, año de debut real y potencial oculto. Si un club no tiene
cantera, lista vacía. Idempotente: reescribe el campo `youth` de cada club.

Uso: python tools/db/export_youth.py [un-solo-pack.json]
Se invoca también desde export_game.py y export_all.py.
"""

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
INTAKE = HERE / "youth_intake.json"
SEASONS_DIR = HERE.parent.parent / "public" / "data" / "seasons"

MAX_YOUTH = 12  # techo de juveniles por club y temporada


def age_in_season(birth: str | None, season_year: int) -> int | None:
    """Misma regla que generate_attributes.py: edad al 1 de julio del año
    de inicio de la temporada."""
    if not birth:
        return None
    try:
        y, m, d = int(birth[0:4]), int(birth[5:7]), int(birth[8:10])
    except (ValueError, IndexError):
        return None
    age = season_year - y
    if (m, d) > (7, 1):
        age -= 1
    return age


def inject_pack(path: Path, intake: dict) -> tuple[int, int]:
    """Inyecta la cantera en un pack. Devuelve (clubes con cantera, juveniles)."""
    pack = json.loads(path.read_text(encoding="utf-8"))
    label = pack.get("season_label") or ""
    youth_by_club = intake.get(label) or {}
    try:
        season_year = int(label[:4])
    except (ValueError, IndexError):
        season_year = 0

    # Un juvenil no puede estar ya en ninguna plantilla de primera de la liga:
    # los datos de squad mandan sobre el career (ruido de solapes).
    squad_qids = {
        p.get("qid")
        for club in pack.get("clubs", [])
        for p in (club.get("squad") or [])
        if p.get("qid")
    }

    hit_clubs = 0
    total = 0
    for club in pack.get("clubs", []):
        title = club.get("club_wikipedia_title") or ""
        candidates = []
        for y in youth_by_club.get(title) or []:
            if y.get("qid") in squad_qids:
                continue
            age = age_in_season(y.get("birth_date"), season_year)
            if age is None or age < 14 or age > 23:
                continue
            candidates.append({
                "name": y.get("name"),
                "qid": y.get("qid"),
                "position": y.get("position"),
                "birth_date": y.get("birth_date"),
                "age_in_season": age,
                "debut_year": y.get("debut_year"),
                "potential": y.get("potential"),
                "potential_source": y.get("potential_source") or "heuristica",
            })
        candidates.sort(key=lambda p: -(p.get("potential") or 0))
        club["youth"] = candidates[:MAX_YOUTH]
        if club["youth"]:
            hit_clubs += 1
            total += len(club["youth"])

    path.write_text(json.dumps(pack, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return hit_clubs, total


def inject_all(only: Path | None = None) -> tuple[int, int, int]:
    if not INTAKE.exists():
        print(f"[youth] AVISO: no existe {INTAKE} (ejecuta youth_intake.py); packs sin cantera")
        return 0, 0, 0
    intake = json.loads(INTAKE.read_text(encoding="utf-8"))
    paths = [only] if only else sorted(SEASONS_DIR.glob("*.json"))
    packs = clubs = players = 0
    for path in paths:
        if not path.exists():
            continue
        hc, n = inject_pack(path, intake)
        packs += 1
        clubs += hc
        players += n
    return packs, clubs, players


def main() -> None:
    only = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    packs, clubs, players = inject_all(only)
    print(f"[youth] cantera inyectada en {packs} packs: {players} juveniles en {clubs} clubes")


if __name__ == "__main__":
    main()
