#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Genera los atributos PC Fútbol (VE/RE/AG/CA/FE/PA/EN/PO + TI/CB/TA/SL/CO,
resistencia a lesiones, media, potencial, fase de carrera y cláusula) para las
plantillas importadas de OpenFootballBase.

Reutiliza EXACTAMENTE la heurística del builder v6 (`compute_pcf_attributes`)
para no duplicar criterios de valoración. Es determinista (sin azar).

Calibración de medias (dos pasadas):
1. En bruto: base v6 (plana) + bonus por titularidad real (partidos/año) y
   goles. La escalera es amplia: un titularísimo (>=25 partidos/año) suma +12.
2. Ponderación por nivel del club: la profundidad de plantilla es la señal
   que separa al Madrid del Getafe — el suplente 14 de un grande también es
   titularísimo (rotaciones, internacionales), el de un modesto no. La media
   en bruto del top-14 de cada club se compara con la media de su liga y el
   delta (x0.6) empuja a todos sus jugadores. Así ser titular en un grande
   acaba ~85-90 y en un modesto ~72-78.

Entrada : tools/db/squads_enriched.json
Salida  : tools/db/players_attributes.json  (SeasonPack con atributos)
"""

import importlib.util
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
SQUADS = HERE / "squads_enriched.json"
OUT = HERE / "players_attributes.json"

# Cargar el builder v6 como módulo para reutilizar su heurística.
MODULE_PATH = HERE / "pcfutbol_retro_db_builder_v6.py"
spec = importlib.util.spec_from_file_location("pcf_v6", MODULE_PATH)
v6 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(v6)

DEFAULT_SPECIFIC = {
    "POR": [{"code": "POR", "label_es": "portero", "label_it": "portiere", "label_en": "goalkeeper"}],
    "DEF": [{"code": "DFC", "label_es": "defensa central", "label_it": "difensore centrale", "label_en": "centre-back"}],
    "MED": [{"code": "MCD", "label_es": "pivote defensivo", "label_it": "mediano", "label_en": "defensive midfielder"}],
    "DEL": [{"code": "DC", "label_es": "delantero centro", "label_it": "attaccante centrale", "label_en": "centre-forward"}],
}

MEDIA_FLOOR = 56
MEDIA_CAP = 94
CLUB_WEIGHT = 0.6


def age_in_season(birth: str | None, season_year: int) -> int | None:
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


def stats_bonus(stats: dict, position: str) -> int | None:
    """Bonus en bruto por rendimiento real. None si no hay datos."""
    apy = stats.get("apps_per_year")
    if apy is None:
        return None
    if apy >= 25:
        bonus = 12
    elif apy >= 18:
        bonus = 9
    elif apy >= 10:
        bonus = 4
    elif apy >= 4:
        bonus = 1
    else:
        bonus = -4
    gpy = stats.get("goals_per_year") or 0
    if position in ("MED", "DEL"):
        if gpy >= 15:
            bonus += 6
        elif gpy >= 8:
            bonus += 3
        elif gpy >= 3:
            bonus += 1
    return bonus


def compute_row(player: dict, idx: int, season_year: int) -> dict:
    """Primera pasada: atributos v6 + media en bruto calibrada con stats."""
    position = player.get("position") or "MED"
    if position not in DEFAULT_SPECIFIC:
        position = "MED"
    age = age_in_season(player.get("birth_date"), season_year)
    pcf = v6.compute_pcf_attributes(
        {},
        {
            "name": player.get("name", ""),
            "position_pcf": position,
            "positions_list": DEFAULT_SPECIFIC[position],
            "age_in_season": age,
        },
        idx,
    )
    stats = player.get("career_stats") or {}
    bonus = stats_bonus(stats, position)
    raw = pcf["media_pcf"] + bonus if bonus is not None else pcf["media_pcf"]
    return {
        "player": player,
        "position": position,
        "age": age,
        "pcf": pcf,
        "raw_media": raw,
    }


def main() -> None:
    squads = json.loads(SQUADS.read_text(encoding="utf-8"))
    seasons = squads["seasons"]

    out_seasons = {}
    total_players = 0
    for key, season in seasons.items():
        season_year = int(season["season_label"][:4])

        # --- Pasada 1: filas en bruto y fuerza de plantilla por club ---
        clubs_rows = []
        strength_by_club = {}
        for club in season["clubs"]:
            rows = [compute_row(p, idx, season_year) for idx, p in enumerate(club["squad"])]
            clubs_rows.append((club, rows))
            top14 = sorted((r["raw_media"] for r in rows), reverse=True)[:14]
            if top14:
                strength_by_club[club["club_wikipedia_title"]] = sum(top14) / len(top14)

        league_mean = (
            sum(strength_by_club.values()) / len(strength_by_club) if strength_by_club else 70.0
        )

        # --- Pasada 2: ponderación por nivel del club y salida final ---
        out_clubs = []
        for club, rows in clubs_rows:
            club_strength = strength_by_club.get(club["club_wikipedia_title"], league_mean)
            delta = (club_strength - league_mean) * CLUB_WEIGHT
            squad = []
            for r in rows:
                pcf = r["pcf"]
                media = max(MEDIA_FLOOR, min(MEDIA_CAP, round(r["raw_media"] + delta)))
                potencial = max(pcf["potencial_max"], media)
                player = r["player"]
                squad.append({
                    "name": player["name"],
                    "qid": player.get("qid"),
                    "shirt": player.get("shirt"),
                    "position": r["position"],
                    "nationality": player.get("nationality"),
                    "birth_date": player.get("birth_date"),
                    "age_in_season": r["age"],
                    "pcf": {
                        "media": media,
                        "potencial_max": potencial,
                        "career_phase": pcf["career_phase"],
                        "age_is_known": pcf["age_is_known"],
                        "attributes_are_estimates": True,
                        "injury_resistance_1_10": pcf["injury_resistance_1_10"],
                        "clausula_millones": pcf["clausula_millones"],
                        "moral": 90,
                        "estado_forma": 96,
                        "params": pcf["params"],
                    },
                })
                total_players += 1
            out_clubs.append({
                "club_wikipedia_title": club["club_wikipedia_title"],
                "club_qid": club.get("club_qid"),
                "club_name": club.get("club_name"),
                "stadium": club.get("stadium"),
                "stadium_capacity": club.get("stadium_capacity"),
                "colors_hex": club.get("colors_hex"),
                "city": club.get("city"),
                "reconstructed": bool(club.get("reconstructed")),
                "squad": squad,
            })
        out_seasons[key] = {
            "country": season["country"],
            "league_name": season["league_name"],
            "season_label": season["season_label"],
            "competition": season["competition"],
            "clubs": out_clubs,
        }

    payload = {"schema_version": 1, "source": "openfootballbase+attributes", "seasons": out_seasons}
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[atributos] {len(out_seasons)} temporadas, {total_players} jugadores con atributos")
    print(f"[atributos] OK -> {OUT}")


if __name__ == "__main__":
    main()
