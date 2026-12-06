#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Genera los atributos PC Fútbol (VE/RE/AG/CA/FE/PA/EN/PO + TI/CB/TA/SL/CO,
resistencia a lesiones, media, potencial, fase de carrera y cláusula) para las
plantillas importadas de OpenFootballBase.

Reutiliza EXACTAMENTE la heurística del builder v6 (`compute_pcf_attributes`)
para no duplicar criterios de valoración. Es determinista (sin azar).

Entrada : tools/db/squads_openfootballbase.json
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


def main() -> None:
    squads = json.loads(SQUADS.read_text(encoding="utf-8"))
    seasons = squads["seasons"]

    out_seasons = {}
    total_players = 0
    for key, season in seasons.items():
        season_year = int(season["season_label"][:4])
        out_clubs = []
        for club in season["clubs"]:
            squad = []
            for idx, player in enumerate(club["squad"]):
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
                media = pcf["media_pcf"]
                apy = stats.get("apps_per_year")
                if apy is not None:
                    bonus = 0
                    if apy >= 25:
                        bonus = 8
                    elif apy >= 18:
                        bonus = 6
                    elif apy >= 10:
                        bonus = 3
                    elif apy >= 4:
                        bonus = 1
                    else:
                        bonus = -2
                    gpy = stats.get("goals_per_year") or 0
                    if position in ("MED", "DEL"):
                        if gpy >= 15:
                            bonus += 4
                        elif gpy >= 8:
                            bonus += 2
                        elif gpy >= 3:
                            bonus += 1
                    media = max(58, min(92, media + bonus))
                squad.append({
                    "name": player["name"],
                    "qid": player.get("qid"),
                    "shirt": player.get("shirt"),
                    "position": position,
                    "nationality": player.get("nationality"),
                    "birth_date": player.get("birth_date"),
                    "age_in_season": age,
                    "pcf": {
                        "media": media,
                        "potencial_max": pcf["potencial_max"],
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