#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Importa las plantillas de OpenFootballBase (Parquet) de TODAS las ligas de
primera división (nivel 1) y las normaliza a un SeasonPack JSON.

Fuente: artifacts/openfootballbase/ (release data-1.38.1, MIT).
Requisito: `pip install duckdb`.

Salida: tools/db/squads_openfootballbase.json
"""

import json
from pathlib import Path

import duckdb

HERE = Path(__file__).resolve().parent
DATA = HERE.parent.parent / "artifacts" / "openfootballbase"
OUT = HERE / "squads_openfootballbase.json"

POS_MAP = {"GK": "POR", "DF": "DEF", "MF": "MED", "FW": "DEL"}


def norm_season(season: str) -> str:
    return season.replace("/", "-")


def main() -> None:
    con = duckdb.connect()
    squad_glob = (DATA / "squad" / "*.parquet").as_posix()
    club_glob = (DATA / "club" / "*.parquet").as_posix()
    birth_glob = (DATA / "birth" / "*.parquet").as_posix()
    comp_glob = (DATA / "competition" / "*.parquet").as_posix()
    country_glob = (DATA / "country" / "*.parquet").as_posix()

    rows = con.execute(f"""
        SELECT s.season, s.competition, s.club, s.player, s.player_qid,
               s.shirt_number, s.position, s.nationality,
               c.name_en AS club_name, c.wikidata_qid AS club_qid,
               b.birth_date,
               comp.name_en AS league_name, comp.country_code,
               co.name_en AS country_name
        FROM read_parquet('{squad_glob}', union_by_name=true) s
        JOIN read_parquet('{comp_glob}') comp ON comp.code = s.competition
        JOIN read_parquet('{club_glob}') c ON c.wikipedia_title = s.club
        LEFT JOIN read_parquet('{birth_glob}') b ON b.player_qid = s.player_qid
        LEFT JOIN read_parquet('{country_glob}') co ON co.code = comp.country_code
        WHERE comp.level = 1
        ORDER BY s.competition, s.season, s.club, s.shirt_number
    """).fetchall()

    seasons: dict = {}
    for season, comp, club, player, qid, shirt, pos, nat, club_name, club_qid, birth, league_name, country_code, country_name in rows:
        key = f"{comp}|{norm_season(season)}"
        entry = seasons.setdefault(key, {
            "country": country_name or country_code or comp,
            "country_code": country_code,
            "league_name": league_name or comp,
            "season_label": norm_season(season),
            "competition": comp,
            "clubs": {},
        })
        club_entry = entry["clubs"].setdefault(club, {
            "club_wikipedia_title": club,
            "club_qid": club_qid,
            "club_name": club_name,
            "squad": [],
        })
        club_entry["squad"].append({
            "name": player,
            "qid": qid or None,
            "shirt": shirt,
            "position": POS_MAP.get(pos or "", pos or None),
            "nationality": nat or None,
            "birth_date": birth or None,
        })

    out_seasons = {}
    for key, entry in seasons.items():
        out_seasons[key] = {
            "country": entry["country"],
            "country_code": entry["country_code"],
            "league_name": entry["league_name"],
            "season_label": entry["season_label"],
            "competition": entry["competition"],
            "clubs": sorted(
                (v for v in entry["clubs"].values()),
                key=lambda c: c["club_name"] or "",
            ),
        }

    payload = {"schema_version": 1, "source": "openfootballbase", "seasons": out_seasons}
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    total_players = sum(len(p["squad"]) for s in out_seasons.values() for p in s["clubs"])
    total_clubs = sum(len(s["clubs"]) for s in out_seasons.values())
    leagues = sorted({s["league_name"] for s in out_seasons.values()})
    print(f"[openfootballbase] {len(leagues)} ligas, {len(out_seasons)} temporadas, "
          f"{total_clubs} clubes, {total_players} jugadores")
    print(f"[openfootballbase] OK -> {OUT}")


if __name__ == "__main__":
    main()