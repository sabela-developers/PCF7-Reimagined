#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Cantera del mundo vivo: jugadores reales ANTES de su debut.

Para cada temporada T y cada club, genera los juveniles: jugadores cuyo
debut real EN PRIMERA cae en T+1..T+3 y que se formaron en ese club (su
primera etapa senior es ahí). Así un Beckham que debutó en 1995 es visible
como promesa del Manchester United desde 1992, pero Zidane NO sale como
"juvenil" del Real Madrid en 2000 por mucho que fichara en 2001.

Reglas de calidad:
  - debut senior = primera etapa de la carrera que NO es un filial.
    Los filiales (Real Madrid Castilla, Barcelona B, Jong Ajax...) son
    parte de la cantera del club matriz: Portillo (Castilla 2001 ->
    Real Madrid 2002) es perla del Madrid con debut senior en 2002.
    Un filial se reconoce por patrones de nombre (Jong, B, II, Reserves,
    Primavera, U23...) o porque su nombre arranca con la raíz de un club
    posterior de la misma carrera.
  - edad en el año del debut senior <= MAX_DEBUT_AGE (sin traspasados).
  - fecha de nacimiento conocida (sin ella no hay edad que mostrar).

El potencial se estima de la trayectoria real: apps máximos por año en sus
mejores etapas -> techo oculto determinista. El destino queda abierto.
Si el jugador tiene mediciones FIFA/FC (sofifa_import, CSV en artifacts/),
el techo se toma de ahí: potential real si se midió de joven; si la primera
medición es tardía, el pico extrapolado con la curva de carrera. Es mejor
estimador que el ratio de apps para los jugadores con cobertura.

Salida: tools/db/youth_intake.json
  { "<season_label>": { "<club_wikipedia_title>": [ {player...} ] } }
"""
import json
import re
from collections import defaultdict
from pathlib import Path

import duckdb

HERE = Path(__file__).resolve().parent
DATA = HERE.parent.parent / "artifacts" / "openfootballbase"
OUT = HERE / "youth_intake.json"
WINDOW = (1, 3)  # debut en T+1..T+3 -> aparece como juvenil en T
MAX_DEBUT_AGE = 22  # un debutante mayor no es producto de cantera

# Índice SoFIFA opcional: techos reales para los juveniles con cobertura.
try:
    import sofifa_import
    SOFIFA = sofifa_import.load_index() if sofifa_import.CSV_PATH.exists() else None
except Exception:
    SOFIFA = None


def fifa_ceiling(name: str, birth_date: str | None) -> int | None:
    """Techo FIFA del jugador: potential real si se midió joven; si la
    primera medición es tardía, pico extrapolado con la curva de carrera.
    None si no hay cobertura."""
    if SOFIFA is None:
        return None
    pm, _m = SOFIFA.match(name, birth_date)
    if pm is None or not pm.meas:
        return None
    first_v = min(pm.meas)
    first = pm.meas[first_v]
    age_m = first.get("age") or SOFIFA._age_at(pm.dob, sofifa_import.season_for_version(first_v))
    pot = first.get("pot") or 0
    if age_m is not None:
        peak_est = (first["ovr"] or 0) - SOFIFA.curve_value(age_m)
        pot = max(pot, round(peak_est))
    if pot <= 0:
        return None
    return max(62, min(95, round(pot)))

STRUCT = {"fc", "cf", "afc", "sc", "ac", "cd", "rcd", "ud", "us", "as", "ss",
          "sk", "fk", "bk", "if", "sv", "ssc", "ogc", "rc", "calcio", "club", "the"}
RESERVE_RE = re.compile(
    r"\bjong\b|\breserves?\b|\bprimavera\b|\bu-?(?:1[789]|2[013])\b|"
    r"\byouth\b|\bacademy\b|\bjuvenil\b", re.I)
RESERVE_SUFFIX = re.compile(r"\s(?:B|II|III)\.?$")


def club_root(title: str) -> str:
    """Raíz significativa del nombre: sin tokens estructurales (FC, CF...)."""
    words = [w for w in re.split(r"\s+", (title or "").lower())
             if w.strip(".") not in STRUCT and any(ch.isalpha() for ch in w)]
    return " ".join(words)


def is_reserve_name(title: str) -> bool:
    t = (title or "").strip()
    if not t:
        return False
    return bool(RESERVE_RE.search(t) or RESERVE_SUFFIX.search(t))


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

    # Trayectorias ordenadas por jugador.
    career = defaultdict(list)
    info = {}
    for qid, player, club, club_qid, sy, ey, apps, goals in rows:
        career[qid].append((sy or 9999, ey or (sy or 9999) + 1, club, apps or 0))
        info[qid] = player
    for entries in career.values():
        entries.sort()

    # Debut senior por jugador: primera etapa no-filial. Pico = mejor ratio apps/año.
    senior_debut = {}   # qid -> (club, year)
    peak = defaultdict(float)
    for qid, entries in career.items():
        for sy, ey, club, apps in entries:
            span = max(1, ey - sy + 1)
            peak[qid] = max(peak[qid], apps / span)
        for idx, (sy, ey, club, apps) in enumerate(entries):
            if is_reserve_name(club):
                continue
            rest = [club_root(other) for _s, _e, other, _a in entries[idx + 1:]]
            rest = [r for r in rest if r]
            low = club_root(club)
            if low and any(low.startswith(r) for r in rest):
                continue  # filial de un club posterior de la misma familia
            senior_debut[qid] = (club, sy)
            break

    def debut_age(qid, sy):
        b = births.get(qid)
        if not b or len(b) < 4:
            return None
        try:
            return sy - int(b[:4])
        except ValueError:
            return None

    POS_MAP = {"GK": "POR", "DF": "DEF", "MF": "MED", "FW": "DEL"}
    # índice: club -> año -> juveniles
    by_club_year = defaultdict(list)
    techos_fifa = 0
    for qid, (club, sy) in senior_debut.items():
        age = debut_age(qid, sy)
        if age is None or age > MAX_DEBUT_AGE or age < 14:
            continue  # sin fecha fiable o debut tardío: fuera de la cantera
        potencial = min(95, 62 + round(peak[qid] / 30 * 33)) if peak[qid] else 68
        psrc = "heuristica"
        ceiling = fifa_ceiling(info[qid], births.get(qid))
        if ceiling is not None:
            potencial, psrc = ceiling, "sofifa"
            techos_fifa += 1
        positions = pos.get(qid) or {}
        best_pos = POS_MAP.get(max(positions, key=positions.get), "MED") if positions else "MED"
        by_club_year[(club, sy)].append({
            "name": info[qid], "qid": qid, "position": best_pos,
            "birth_date": births.get(qid), "debut_year": sy,
            "potential": potencial, "potential_source": psrc,
        })

    # proyectar a temporadas: juvenil visible WINDOW años antes del debut
    seasons = {}
    for (club, dy), players in by_club_year.items():
        for delta in range(WINDOW[0], WINDOW[1] + 1):
            y = dy - delta
            label = f"{y}-{str(y + 1)[2:]}"
            seasons.setdefault((club, label), []).extend(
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
    print(f"[cantera] techos con potential FIFA real: {techos_fifa}")


if __name__ == "__main__":
    main()
