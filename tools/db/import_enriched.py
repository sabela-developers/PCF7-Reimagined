#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Importador enriquecido v2 de OpenFootballBase.

Mejoras sobre import_openfootballbase.py:
  1. Reconstruye las plantillas de clubes SIN tabla de temporada en Wikipedia
     a partir de la tabla `career` (trayectorias jugador-club, 511K filas):
     un jugador cuya etapa cubre el ano de la temporada pertenece a esa
     plantilla. Asi ligas como Brasil/Argentina pasan de 6-11 clubes a la
     mayoria de sus participantes reales (tabla competition_club).
  2. Adjunta a cada club estadio, aforo, ciudad y colores reales (tabla club).
  3. Adjunta a cada jugador las stats de su etapa (apps/goals por ano) para
     la calibracion de medias en generate_attributes.

Salida: tools/db/squads_enriched.json
"""

import json
from collections import Counter, defaultdict
from pathlib import Path

import duckdb

HERE = Path(__file__).resolve().parent
DATA = HERE.parent.parent / "artifacts" / "openfootballbase"
OUT = HERE / "squads_enriched.json"

POS_MAP = {"GK": "POR", "DF": "DEF", "MF": "MED", "FW": "DEL"}
MIN_RECON_PLAYERS = 11   # club reconstruido minimo viable
MAX_SQUAD = 26


def norm_season(season: str) -> str:
    return season.replace("/", "-")


def season_years(label: str):
    """'2010-11' -> (2010, 2011); '2018' -> (2018, 2018)."""
    parts = label.split("-")
    y0 = int(parts[0])
    if len(parts) == 2:
        return y0, y0 + 1
    return y0, y0


def main() -> None:
    con = duckdb.connect()
    g = lambda t: (DATA / t / "*.parquet").as_posix()

    print("[enrich] cargando tablas...")
    squads = con.execute(f"""
        SELECT s.season, s.competition, s.club, s.player, s.player_qid,
               s.shirt_number, s.position, s.nationality
        FROM read_parquet('{g('squad')}', union_by_name=true) s
        JOIN read_parquet('{g('competition')}') comp ON comp.code = s.competition
        WHERE comp.level = 1
    """).fetchall()

    positions = con.execute(f"""
        SELECT player_qid, position, COUNT(*) AS n
        FROM read_parquet('{g('squad')}', union_by_name=true)
        WHERE position IS NOT NULL AND player_qid IS NOT NULL
        GROUP BY player_qid, position
    """).fetchall()

    careers = con.execute(f"""
        SELECT player_qid, player, club_name, club_qid, start_year, end_year, apps, goals, loan
        FROM read_parquet('{g('career')}', union_by_name=true)
        WHERE player_qid IS NOT NULL AND start_year IS NOT NULL
    """).fetchall()

    participants = con.execute(f"""
        SELECT season, competition, club FROM read_parquet('{g('competition_club')}', union_by_name=true)
    """).fetchall()

    clubs_meta = con.execute(f"""
        SELECT wikipedia_title, name_en, stadium, stadium_capacity, colors_hex, city, wikidata_qid
        FROM read_parquet('{g('club')}', union_by_name=true)
    """).fetchall()

    births = con.execute(f"""
        SELECT player_qid, birth_date FROM read_parquet('{g('birth')}', union_by_name=true)
    """).fetchall()

    comp_rows = con.execute(f"""
        SELECT code, name_en, country_code FROM read_parquet('{g('competition')}')
        WHERE level = 1
    """).fetchall()

    print("[enrich] indexando...")
    pos_by_qid = defaultdict(Counter)
    for qid, pos, n in positions:
        pos_by_qid[qid][pos] += n

    birth_by_qid = {q: str(b)[:10] if b else None for q, b in births}
    club_by_title = {t: {"name_en": n, "stadium": st, "capacity": cap, "colors": col, "city": ci, "qid": q}
                     for t, n, st, cap, col, ci, q in clubs_meta}
    comp_info = {c: {"name": n, "country": cc} for c, n, cc in comp_rows}

    career_by_clubqid = defaultdict(list)
    career_peak = {}
    for qid, player, club_name, club_qid, sy, ey, apps, goals, loan in careers:
        span = max(1, (ey or sy + 1) - sy + 1)
        apy = (apps or 0) / span if apps else 0
        gpy = (goals or 0) / span if goals else 0
        cur = career_peak.get(qid)
        if cur is None or apy > cur["_apy"]:
            career_peak[qid] = {"_apy": apy,
                                "apps_per_year": round(apy, 1) if apps else None,
                                "goals_per_year": round(gpy, 1) if goals else None}
        if club_qid:
            career_by_clubqid[club_qid].append(
                {"qid": qid, "player": player, "sy": sy, "ey": ey or sy + 1,
                 "apps": apps, "goals": goals, "loan": bool(loan)})

    def stints_for(club_title):
        meta = club_by_title.get(club_title) or {}
        return career_by_clubqid.get(meta.get("qid") or "", [])

    seasons = {}
    for season, comp, club, player, qid, shirt, pos, nat in squads:
        key = f"{comp}|{norm_season(season)}"
        entry = seasons.setdefault(key, {"clubs": {}})
        centry = entry["clubs"].setdefault(club, {"squad": []})
        centry["squad"].append({
            "name": player, "qid": qid or None, "shirt": shirt,
            "position": POS_MAP.get(pos or "", None),
            "nationality": nat or None,
            "birth_date": birth_by_qid.get(qid),
            "career_stats": None,
        })

    part_by_season = defaultdict(list)
    for season, comp, club in participants:
        part_by_season[f"{comp}|{norm_season(season)}"].append(club)

    def stint_stats(qid, club_title, y0, y1):
        for st in stints_for(club_title):
            if st["qid"] != qid:
                continue
            if st["sy"] <= y1 and st["ey"] >= y0:
                span = max(1, st["ey"] - st["sy"] + 1)
                return {
                    "apps_per_year": round((st["apps"] or 0) / span, 1) if st["apps"] else None,
                    "goals_per_year": round((st["goals"] or 0) / span, 1) if st["goals"] else None,
                }
        # Sin etapa que solape la temporada (p. ej. temporadas futuras al
        # corte de la fuente): el talento no desaparece; vale el pico real.
        peak = career_peak.get(qid)
        if peak:
            return {"apps_per_year": peak["apps_per_year"], "goals_per_year": peak["goals_per_year"]}
        return None

    print("[enrich] reconstruyendo clubes ausentes y anexando stats...")
    n_recon_clubs = 0
    n_stats = 0
    out_seasons = {}
    for key, entry in seasons.items():
        comp, label = key.split("|", 1)
        y0, y1 = season_years(label)
        info = comp_info.get(comp, {})
        out_clubs = {}
        real_titles = set(entry["clubs"].keys())

        for club_title, centry in entry["clubs"].items():
            for p in centry["squad"]:
                if p["qid"]:
                    st = stint_stats(p["qid"], club_title, y0, y1)
                    if st:
                        p["career_stats"] = st
                        n_stats += 1
            meta = club_by_title.get(club_title, {})
            centry["club_name"] = meta.get("name_en") or club_title
            centry["club_qid"] = meta.get("qid")
            centry["club_wikipedia_title"] = club_title
            centry["stadium"] = meta.get("stadium")
            centry["stadium_capacity"] = meta.get("capacity")
            centry["colors_hex"] = meta.get("colors")
            centry["city"] = meta.get("city")
            out_clubs[club_title] = centry

        for club_title in part_by_season.get(key, []):
            if club_title in real_titles:
                continue
            cands = []
            for st in stints_for(club_title):
                if st["sy"] <= y1 and st["ey"] >= y0:
                    span = max(1, st["ey"] - st["sy"] + 1)
                    cands.append({
                        "qid": st["qid"], "name": st["player"],
                        "apps": (st["apps"] or 0) / span,
                        "goals": (st["goals"] or 0) / span,
                        "loan": st["loan"],
                        "stats": {"apps_per_year": round((st["apps"] or 0) / span, 1) if st["apps"] else None,
                                  "goals_per_year": round((st["goals"] or 0) / span, 1) if st["goals"] else None},
                    })
            seen = {}
            for c in cands:
                if c["qid"] not in seen or c["apps"] > seen[c["qid"]]["apps"]:
                    seen[c["qid"]] = c
            if len(seen) < MIN_RECON_PLAYERS:
                continue
            cands = sorted(seen.values(), key=lambda c: (c["loan"], -c["apps"]))[:MAX_SQUAD]
            squad = []
            n = len(cands)
            order = sorted(cands, key=lambda c: -c["apps"])
            comp_plan = (["POR"] * 2 + ["DEF"] * round(n * .34)
                         + ["MED"] * round(n * .36) + ["DEL"] * round(n * .24))
            di = 0
            for i, c in enumerate(order):
                pos_hist = pos_by_qid.get(c["qid"])
                if pos_hist:
                    position = POS_MAP.get(pos_hist.most_common(1)[0][0], "MED")
                else:
                    position = comp_plan[min(di, len(comp_plan) - 1)]
                    di += 1
                squad.append({
                    "name": c["name"], "qid": c["qid"], "shirt": i + 1,
                    "position": position, "nationality": None,
                    "birth_date": birth_by_qid.get(c["qid"]),
                    "career_stats": c["stats"],
                })
            meta = club_by_title.get(club_title, {})
            out_clubs[club_title] = {
                "club_name": meta.get("name_en") or club_title,
                "club_qid": meta.get("qid"),
                "club_wikipedia_title": club_title,
                "stadium": meta.get("stadium"),
                "stadium_capacity": meta.get("capacity"),
                "colors_hex": meta.get("colors"),
                "city": meta.get("city"),
                "squad": squad,
                "reconstructed": True,
            }
            n_recon_clubs += 1

        out_seasons[key] = {
            "country": info.get("country") or comp,
            "country_code": info.get("country"),
            "league_name": info.get("name") or comp,
            "season_label": label,
            "competition": comp,
            "clubs": sorted(out_clubs.values(), key=lambda c: c["club_name"] or ""),
        }

    payload = {"schema_version": 2, "source": "openfootballbase+career+clubs", "seasons": out_seasons}
    OUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    total_clubs = sum(len(s["clubs"]) for s in out_seasons.values())
    total_players = sum(len(c["squad"]) for s in out_seasons.values() for c in s["clubs"])
    print(f"[enrich] {len(out_seasons)} temporadas, {total_clubs} clubes "
          f"({n_recon_clubs} reconstruidos), {total_players} jugadores, "
          f"{n_stats} con stats de carrera")
    print(f"[enrich] OK -> {OUT}")


if __name__ == "__main__":
    main()
