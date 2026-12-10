#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Medición de la fuente de internacionalidades (stat_national + national).

Probe de una pasada: cruza los qids de TODOS los packs con las dos tablas
y reporta los nombres de selección realmente presentes (para el mapeo
país -> iso/token), la cobertura por tipo de fila y casos vitrina.
"""
import json
import re
from collections import Counter
from pathlib import Path

import duckdb

HERE = Path(__file__).resolve().parent
DATA = HERE.parent.parent / "artifacts" / "openfootballbase"
SEASONS = HERE.parent.parent / "public" / "data" / "seasons"

LEVEL = re.compile(r"^(.*?)\s*(?:U-?(\d{1,2})|(\d{1,2}))?$")


def parse_team(name):
    m = LEVEL.match((name or "").strip())
    if not m:
        return None, None
    base = m.group(1).strip()
    lv = m.group(2) or m.group(3)
    return base, int(lv) if lv else 0


def main():
    qids = set()
    for path in sorted(SEASONS.glob("*.json")):
        pack = json.loads(path.read_text(encoding="utf-8"))
        for c in pack.get("clubs", []):
            for p in c.get("squad") or []:
                if p.get("qid"):
                    qids.add(p["qid"])
    print(f"{len(qids)} qids únicos en packs")
    con = duckdb.connect()
    fn = (DATA / "national").glob("*.parquet")
    fn = list(fn)[0].as_posix()
    fs = list((DATA / "stat_national").glob("*.parquet"))[0].as_posix()

    rows = con.execute(
        f"SELECT player_qid, years_raw, team_name, caps, goals FROM read_parquet('{fn}')"
    ).fetchall()
    strows = con.execute(
        f"SELECT player_qid, team, year, competition_group, apps, goals FROM read_parquet('{fs}')"
    ).fetchall()

    bases = Counter()
    jugadores_stints = set()
    anos_raw_raros = Counter()
    for qid, yr, team, caps, goals in rows:
        if qid not in qids:
            continue
        jugadores_stints.add(qid)
        base, lv = parse_team(team)
        bases[(base, lv)] += 1
        if yr and not re.match(r"^\d{4}(–\d{4})?$", yr) and not re.match(r"^\d{4}–$", yr):
            anos_raw_raros[yr] += 1
    print(f"{len(jugadores_stints)} jugadores de packs con stints en national")
    print("years_raw no estándar en población de packs:", dict(list(anos_raw_raros.items())[:10]))

    bases_y = Counter()
    jugadores_year = set()
    mal_y = 0
    for qid, team, year, grp, apps, goals in strows:
        if qid not in qids or grp not in ("Total", "Friendly", "Competitive"):
            continue
        jugadores_year.add(qid)
        base, lv = parse_team(team)
        bases_y[(base, lv)] += 1
        if not re.match(r"^\d{4}$", str(year or "")):
            mal_y += 1
    print(f"{len(jugadores_year)} jugadores de packs con filas por año; {mal_y} filas con año no YYYY")

    todos = Counter()
    for (b, lv), n in bases.items():
        todos[b] += n
    for (b, lv), n in bases_y.items():
        todos[b] += n
    print(f"\n{len(todos)} países base distintos en población de packs:")
    for b, n in sorted(todos.items(), key=lambda kv: -kv[1]):
        print(f"  {n:6d}  {b!r}")


if __name__ == "__main__":
    main()
