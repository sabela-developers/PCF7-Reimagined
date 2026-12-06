#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Cantera del mundo vivo: jugadores reales ANTES de su debut.

Para cada temporada T y cada club, genera los juveniles: jugadores cuyo
debut real (primer start_year de su career en ese club) cae en T+1..T+3.
Asi un Beckham que debuto en 1995 es visible como promesa desde 1992.

El potencial se estima de la trayectoria real: apps/goals maximos por ano
en sus mejores etapas -> techo oculto determinista. El destino queda abierto.

Salida: tools/db/youth_intake.json
  { "ESP-LL|2000-01": { "<club_wikipedia_title>": [ {player...} ] } }
"""
import json
from collections import defaultdict
from pathlib import Path

import duckdb

HERE = Path(__file__).resolve().parent
DATA = HERE.parent.parent / "artifacts" / "openfootballbase"
OUT = HERE / "youth_intake.json"
WINDOW = (1, 3)  # debut en T+1..T+3 -> aparece como juvenil en T


def main():
    con = duckdb.connect()
    g = lambda t: (DATA / t / "*.parquet").as_posix()
    rows = con.execute(f"""
        SELECT c.player_qid, c.player, cl.wikipedia_title AS club, cl.wikidata_qid AS club_qid,
               c.start_year, c.end_year, c.apps, c.goals
        FROM read_parquet('{g('career')}', union_by_name=true) c
        JOIN read_parquet('{g('club')}', union_by_name=true) cl ON cl.wikidata_qid = c.club_qid
        WHERE c.player_qid IS NOT NULL AND c.start_year IS NOT NULL
    """).fetchall()
    births = {q: str(b)[:10] for q, b in con.execute(
        f"SELECT player_qid, birth_date FROM read_parquet('{g('birth')}', union_by_name=true)").fetchall()}
    pos_rows = con.execute(f"""
        SELECT player_qid, position, COUNT(*) n FROM read_parquet('{g('squad')}', union_by_name=true)
        WHERE position IS NOT NULL GROUP BY player_qid, position
    """).fetchall()
    pos = defaultdict(dict)
    for q, p, n in pos_rows:
        pos[q][p] = n

    # primera etapa por (jugador, club) = debut en ese club; techo = mejor ratio apps/ano
    debut = {}
    peak = defaultdict(float)
    info = {}
    for qid, player, club, club_qid, sy, ey, apps, goals in rows:
        span = max(1, (ey or sy + 1) - sy + 1)
        ratio = (apps or 0) / span
        key = (qid, club)
        if key not in debut or sy < debut[key]:
            debut[key] = sy
        peak[qid] = max(peak[qid], ratio)
        info[qid] = player

    POS_MAP = {"GK": "POR", "DF": "DEF", "MF": "MED", "FW": "DEL"}
    # indice: club -> ano -> juveniles
    by_club_year = defaultdict(list)
    for (qid, club), sy in debut.items():
        potencial = min(95, 62 + round(peak[qid] / 30 * 33)) if peak[qid] else 68
        positions = pos.get(qid) or {}
        best_pos = POS_MAP.get(max(positions, key=positions.get), "MED") if positions else "MED"
        by_club_year[(club, sy)].append({
            "name": info[qid], "qid": qid, "position": best_pos,
            "birth_date": births.get(qid), "debut_year": sy,
            "potential": potencial,
        })

    # proyectar a temporadas: juvenil visible WINDOW anos antes del debut
    seasons = {}
    for (club, dy), players in by_club_year.items():
        for delta in range(WINDOW[0], WINDOW[1] + 1):
            y = dy - delta
            label = f"{y}-{str(y + 1)[2:]}"
            key = label  # la competicion se resuelve en el merge posterior por club
            seasons.setdefault((club, key), []).extend(
                {**p, "years_to_debut": delta} for p in players)

    out = {}
    n = 0
    for (club, label), players in seasons.items():
        seen = {}
        for p in players:
            k = (p["qid"], label)
            if k not in seen or p["years_to_debut"] < seen[k]["years_to_debut"]:
                seen[k] = p
        out.setdefault(label, {})[club] = sorted(seen.values(), key=lambda p: -p["potential"])
        n += len(seen)

    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[cantera] {len(out)} temporadas x club, {n} juveniles-reales proyectados -> {OUT}")


if __name__ == "__main__":
    main()
