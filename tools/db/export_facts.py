#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Inyecta HECHOS de carrera en los SeasonPacks (spec perfiles del ROADMAP).

Los perfiles de jugador se redactan en el motor por plantillas i18n; aquí
solo viajan hechos estructurados e idioma-neutros, filtrados al PASADO de
la temporada de cada pack (nada de spoilers: un pack 2000/01 no sabe lo
que pasó en 2001/02). El motor compone la prosa con PCF.i18n.

Hechos por jugador (clave "f", solo los que aplican — ausente = sin datos):
  j   año de llegada al club actual (primera etapa senior continua en él)
  ha/hg  partidos/goles de liga con ESTE club en temporadas anteriores
  ca/cg  partidos/goles de liga en TODA la carrera antes de esta temporada
         (nivel senior; si no hay filas stat_club se aproxima con las
         etapas de la trayectoria cerradas antes de la temporada)
  pa/pg  partidos/goles de liga la temporada inmediatamente anterior
         (nivel senior, cualquier club; suma si hubo traspaso de invierno)
  pcl  club del que procede (nombre real), solo si llegó al club en los
       últimos 2 años veniendo de otro club senior de otra familia
  hg0  1 si es canterano: primera etapa senior de la carrera en este club

Criterios:
  - Solo competición de liga (competition_group = 'League').
  - Filiales excluidos del relato senior (misma lógica que youth_intake:
    patrones de nombre + Castilla) y raíces de familia compartidas.
  - Join club por qid con fallback a raíz de nombre normalizada.

Uso: python tools/db/export_facts.py [un-solo-pack.json]
Se invoca también desde export_game.py (cadena de regeneración).
"""

import json
import re
import sys
from collections import defaultdict
from pathlib import Path

import duckdb

from youth_intake import club_root, is_reserve_name

HERE = Path(__file__).resolve().parent
DATA = HERE.parent.parent / "artifacts" / "openfootballbase"
SEASONS_DIR = HERE.parent.parent / "public" / "data" / "seasons"

RECENT_ARRIVAL = 2     # llegada en los últimos N años -> relato de fichaje
# Castilla y los equipos "C" españoles (Real Madrid C, Barcelona C) son filiales
# que el patrón general de youth_intake no cubre (B/II/III, Jong, U23...).
EXTRA_RESERVE = re.compile(r"\bcastilla\b|\sC\.?$", re.I)


def is_reserve(title: str) -> bool:
    return is_reserve_name(title) or bool(EXTRA_RESERVE.search(title or ""))


def norm_label_year(label: str) -> int:
    """'2000-01' -> 2000; '2015' -> 2015."""
    m = re.match(r"(\d{4})", label or "")
    return int(m.group(1)) if m else 0


def load_indexes():
    """Una pasada duckdb: trayectorias y stats de liga por jugador."""
    con = duckdb.connect()
    g = lambda t: (DATA / t / "*.parquet").as_posix()

    career_rows = con.execute(f"""
        SELECT player_qid, club_name, club_qid, start_year, end_year, apps, goals
        FROM read_parquet('{g('career')}', union_by_name=true)
        WHERE player_qid IS NOT NULL AND start_year IS NOT NULL
    """).fetchall()
    stat_rows = con.execute(f"""
        SELECT player_qid, club, club_qid, season, apps, goals
        FROM read_parquet('{g('stat_club')}', union_by_name=true)
        WHERE player_qid IS NOT NULL AND season IS NOT NULL
          AND competition_group = 'League'
    """).fetchall()

    career = defaultdict(list)
    for qid, club, cqid, sy, ey, apps, goals in career_rows:
        career[qid].append((int(sy), int(ey) if ey else int(sy), club or "", cqid or "",
                            int(apps or 0), int(goals or 0)))
    for entries in career.values():
        entries.sort()

    stats = defaultdict(list)
    for qid, club, cqid, season, apps, goals in stat_rows:
        yr = norm_label_year(str(season))
        if not yr:
            continue
        stats[qid].append((yr, club or "", cqid or "", int(apps or 0), int(goals or 0)))
    return career, stats


def same_club(cname: str, cqid: str, club_qid: str, root: str) -> bool:
    if cqid and club_qid and cqid == club_qid:
        return True
    r = club_root(cname)
    return bool(root) and bool(r) and r == root


def family(cname: str, root: str) -> bool:
    """El club comparte familia con la raíz dada (matriz/filial)."""
    r = club_root(cname)
    if not r or not root:
        return False
    return r.startswith(root) or root.startswith(r)


def facts_for(qid: str, club_qid: str, club_title: str, y0: int,
              career: dict, stats: dict) -> dict:
    stints = career.get(qid) or []
    srows = stats.get(qid) or []
    if not stints and not srows:
        return {}
    root = club_root(club_title)

    # Stats de liga de temporadas ANTERIORES, nivel senior.
    past = [r for r in srows if r[0] < y0]
    senior_past = [r for r in past if not is_reserve(r[1])]

    # ha/hg: con ESTA camiseta (qid o raíz exacta; los filiales no cuentan).
    mine = [r for r in past if same_club(r[1], r[2], club_qid, root) and not is_reserve(r[1])]
    ha = sum(r[3] for r in mine)
    hg = sum(r[4] for r in mine)

    # ca/cg: toda la carrera senior antes de esta temporada. La fuente de
    # stats por temporada tiene huecos enormes en los 90 (Roberto Carlos no
    # tiene filas en toda su etapa europea), así que el total es el MÁXIMO
    # de la suma de filas y la aproximación por etapas: cada etapa senior
    # aporta sus apps/goals prorrateados a los años cerrados antes de T.
    ca = sum(r[3] for r in senior_past)
    cg = sum(r[4] for r in senior_past)
    ca_st = cg_st = 0
    for sy, ey, cname, cqid, apps, goals in stints:
        if is_reserve(cname):
            continue
        span = max(1, ey - sy)          # temporadas cerradas de la etapa
        before = min(max(y0 - sy, 0), span)
        if before:
            ca_st += round(apps * before / span)
            cg_st += round(goals * before / span)
    ca = max(ca, ca_st)
    cg = max(cg, cg_st)
    # ha/hg con el mismo criterio híbrido para la etapa en el club actual.
    ha_st = hg_st = 0
    for sy, ey, cname, cqid, apps, goals in stints:
        if is_reserve(cname) or not same_club(cname, cqid, club_qid, root):
            continue
        span = max(1, ey - sy)
        before = min(max(y0 - sy, 0), span)
        if before:
            ha_st += round(apps * before / span)
            hg_st += round(goals * before / span)
    ha = max(ha, ha_st)
    hg = max(hg, hg_st)

    # pa/pg: temporada inmediatamente anterior (suma si hubo traspaso).
    prev = [r for r in senior_past if r[0] == y0 - 1]
    pa = sum(r[3] for r in prev) if prev else None
    pg = sum(r[4] for r in prev) if prev else None

    # j: inicio de la etapa senior continua en el club actual que cubre T.
    j = None
    for sy, ey, cname, cqid, apps, goals in stints:
        if is_reserve(cname):
            continue
        if same_club(cname, cqid, club_qid, root) and sy <= y0 and ey >= y0 - 1:
            j = sy if j is None else min(j, sy)

    # pcl: club senior de otra familia del que procede (llegada reciente).
    pcl = None
    if j is not None and 0 <= y0 - j <= RECENT_ARRIVAL:
        best = None
        for sy, ey, cname, cqid, apps, goals in stints:
            if same_club(cname, cqid, club_qid, root) or is_reserve(cname):
                continue
            if family(cname, root):
                continue
            if sy < j and ey >= j - 1:  # etapa activa justo antes de la llegada
                if best is None or ey > best[1]:
                    best = (cname, ey)
        if best is None:
            # Sin solape exacto: la etapa senior más reciente cerrada antes de j.
            for sy, ey, cname, cqid, apps, goals in stints:
                if same_club(cname, cqid, club_qid, root) or is_reserve(cname):
                    continue
                if family(cname, root):
                    continue
                if ey < j and (best is None or ey > best[1]):
                    best = (cname, ey)
        if best:
            pcl = best[0]

    # canterano: primera etapa senior de la carrera ES este club.
    homegrown = False
    first = None
    for sy, ey, cname, cqid, apps, goals in stints:
        if is_reserve(cname):
            continue
        if family(cname, root) and not same_club(cname, cqid, club_qid, root):
            continue  # filial de la propia familia con otro nombre
        first = (sy, cname, cqid)
        break
    if first and same_club(first[1], first[2], club_qid, root):
        homegrown = True

    out = {}
    if j is not None:
        out["j"] = j
    if homegrown:
        out["hg0"] = 1
    if ha:
        out["ha"] = ha
    if hg:
        out["hg"] = hg
    if ca:
        out["ca"] = ca
    if cg:
        out["cg"] = cg
    if pa:
        out["pa"] = pa
        if pg:
            out["pg"] = pg
    if pcl:
        out["pcl"] = pcl
    return out


def inject_pack(path: Path, career: dict, stats: dict) -> tuple[int, int]:
    pack = json.loads(path.read_text(encoding="utf-8"))
    y0 = norm_label_year(pack.get("season_label") or "")
    hit = total = 0
    for club in pack.get("clubs", []):
        cqid = club.get("club_qid") or ""
        title = club.get("club_name") or club.get("club_wikipedia_title") or ""
        club_hit = 0
        for p in club.get("squad") or []:
            qid = p.get("qid")
            if not qid:
                p.pop("f", None)
                continue
            f = facts_for(qid, cqid, title, y0, career, stats)
            if f:
                p["f"] = f
                club_hit += 1
            else:
                p.pop("f", None)
        if club_hit:
            hit += 1
            total += club_hit
    path.write_text(json.dumps(pack, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return hit, total


def inject_all(only: Path | None = None) -> tuple[int, int, int]:
    if not (DATA / "career").exists():
        print(f"[facts] AVISO: no existe {DATA}; packs sin hechos de carrera")
        return 0, 0, 0
    print("[facts] cargando trayectorias y stats de liga...")
    career, stats = load_indexes()
    print(f"[facts] {len(career)} trayectorias, {len(stats)} jugadores con stats de liga")
    paths = [only] if only else sorted(SEASONS_DIR.glob("*.json"))
    packs = clubs = players = 0
    for path in paths:
        if not path.exists():
            continue
        hc, n = inject_pack(path, career, stats)
        packs += 1
        clubs += hc
        players += n
    return packs, clubs, players


def main() -> None:
    only = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    packs, clubs, players = inject_all(only)
    print(f"[facts] hechos inyectados en {packs} packs: {players} jugadores de {clubs} clubes")


if __name__ == "__main__":
    main()
