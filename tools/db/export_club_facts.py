#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Inyecta HECHOS de club en los SeasonPacks (spec perfiles del ROADMAP:
segunda mitad, descripciones de equipos).

Mismo patrón que export_facts.py (jugadores): solo viajan hechos
estructurados e idioma-neutros, filtrados al PASADO de la temporada de
cada pack — un pack 2000/01 no sabe que el Madrid ganó la liga 2000/01.
El motor compone la prosa online con plantillas del i18n (perfil.js).

Hechos por club (clave "cf", solo los que aplican — ausente = sin datos):
  fy   año de fundación (de la tabla club de OpenFootballBase; puede ser
       fecha completa en la fuente, aquí solo el año)
  nick apodo real del club tal como lo recoge la fuente (sin traducir:
       un apodo es un nombre propio; cobertura baja, solo grandes clubes)
  t    palmarés previo a la temporada: lista [año, competición, categoría]
       ordenada por año. Categorías:
         l1 liga de primera división   l2 liga de segunda
         cp copa nacional              eu copa de Europa (UEFA)
         wc  mundial/intercontinental (WLD)
       Solo títulos con season_start < año de inicio de la temporada
       (invariante anti-spoilers por construcción).
  gd   [y1, y2] época dorada: la ventana de 10 años con más títulos
       (l1+cp+eu+wc), si reúne al menos 3; y1/y2 son el primer y último
       título DENTRO de la ventana, no sus bordes.
  cn   {código: nombre} de las competiciones presentes en t (nombre
       oficial de la fuente, p. ej. 'La Liga', 'Copa del Rey',
       'UEFA Champions League') para rotular el palmarés.

Fuente: tablas club / winner / competition de OpenFootballBase. Join por
club_qid directo (winner_qid = wikidata del club). La ciudad de la tabla
club NO se usa: la fuente la mezcla en francés/inglés y a veces trae la
sede social en vez de la ciudad (p. ej. 'Ibaigane Palace' para el
Athletic) — límite documentado en el ROADMAP.

Uso: python tools/db/export_club_facts.py [un-solo-pack.json]
Se invoca también desde export_game.py / export_all.py (cadena de
regeneración), después de export_facts.py.
"""

import json
import re
import sys
from collections import defaultdict
from pathlib import Path

import duckdb

HERE = Path(__file__).resolve().parent
DATA = HERE.parent.parent / "artifacts" / "openfootballbase"
SEASONS_DIR = HERE.parent.parent / "public" / "data" / "seasons"

GOLDEN_WINDOW = 10    # años de la ventana deslizante de la época dorada
GOLDEN_MIN = 3        # mínimo de títulos en la ventana para hablar de época dorada


def norm_label_year(label: str) -> int:
    """'2000-01' -> 2000; '2015' -> 2015."""
    m = re.match(r"(\d{4})", label or "")
    return int(m.group(1)) if m else 0


def category(country_code: str, level: int) -> str:
    if country_code == "EUR":
        return "eu"
    if country_code in ("WLD", "FIFA"):
        return "wc"
    if level == 1:
        return "l1"
    if level == 2:
        return "l2"
    return "cp"


def load_indexes():
    """Una pasada duckdb: fundación/apodo por club, palmarés y competiciones."""
    con = duckdb.connect()
    g = lambda t: (DATA / t / "*.parquet").as_posix()

    club_rows = con.execute(f"""
        SELECT wikidata_qid, founded, nickname
        FROM read_parquet('{g('club')}', union_by_name=true)
    """).fetchall()
    winner_rows = con.execute(f"""
        SELECT winner_qid, competition, season_start
        FROM read_parquet('{g('winner')}', union_by_name=true)
        WHERE winner_qid IS NOT NULL AND season_start IS NOT NULL
    """).fetchall()
    comp_rows = con.execute(f"""
        SELECT code, name_en, country_code, level
        FROM read_parquet('{g('competition')}', union_by_name=true)
    """).fetchall()

    clubs = {}
    for qid, founded, nick in club_rows:
        fy = norm_label_year(str(founded or ""))
        clubs[qid] = {"fy": fy or None, "nick": (nick or "").strip() or None}

    comps = {}
    for code, name, cc, level in comp_rows:
        comps[code] = {"name": name or code, "cat": category(cc or "", int(level or 0))}

    titles = defaultdict(list)
    for qid, comp, year in winner_rows:
        info = comps.get(comp)
        if not info:
            continue
        titles[qid].append((int(year), comp, info["cat"]))
    for entries in titles.values():
        entries.sort()
    return clubs, titles, comps


def golden_window(years: list[int]) -> list[int] | None:
    """Ventana de GOLDEN_WINDOW años con más títulos; None si no llega al mínimo.

    years: años (season_start) de los títulos que cuentan para la época
    dorada (l1+cp+eu+wc), ya filtrados al pasado. Devuelve [y1, y2] con el
    primer y último título dentro de la mejor ventana (no los bordes).
    """
    if len(years) < GOLDEN_MIN:
        return None
    best = None  # (n, y2ventana)
    uniq = sorted(set(years))
    for y2 in uniq:
        inside = [y for y in years if y2 - GOLDEN_WINDOW + 1 <= y <= y2]
        if best is None or len(inside) > best[0]:
            best = (len(inside), y2, inside)
    if not best or best[0] < GOLDEN_MIN:
        return None
    return [min(best[2]), max(best[2])]


def facts_for(club_qid: str, y0: int, clubs: dict, titles: dict, comps: dict) -> dict:
    info = clubs.get(club_qid) or {}
    wins = [(y, comp, cat) for y, comp, cat in titles.get(club_qid, []) if y < y0]
    out = {}
    if info.get("fy"):
        out["fy"] = info["fy"]
    if info.get("nick"):
        out["nick"] = info["nick"]
    if wins:
        out["t"] = [[y, comp, cat] for y, comp, cat in wins]
        gd = golden_window([y for y, comp, cat in wins if cat != "l2"])
        if gd:
            out["gd"] = gd
        out["cn"] = {comp: comps[comp]["name"] for _, comp, _ in wins if comp in comps}
    return out


def inject_pack(path: Path, clubs: dict, titles: dict, comps: dict) -> tuple[int, int]:
    pack = json.loads(path.read_text(encoding="utf-8"))
    y0 = norm_label_year(pack.get("season_label") or "")
    hit = 0
    for club in pack.get("clubs", []):
        cqid = club.get("club_qid") or ""
        cf = facts_for(cqid, y0, clubs, titles, comps) if cqid else {}
        if cf:
            club["cf"] = cf
            hit += 1
        else:
            club.pop("cf", None)
    path.write_text(json.dumps(pack, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    total = len(pack.get("clubs", []))
    return hit, total


def inject_all(only: Path | None = None) -> tuple[int, int]:
    if not (DATA / "winner").exists():
        print(f"[clubfacts] AVISO: no existe {DATA}; packs sin hechos de club")
        return 0, 0
    print("[clubfacts] cargando fundaciones, apodos y palmarés...")
    clubs, titles, comps = load_indexes()
    print(f"[clubfacts] {len(clubs)} clubes, {len(titles)} con títulos, {len(comps)} competiciones")
    paths = [only] if only else sorted(SEASONS_DIR.glob("*.json"))
    packs = hit = 0
    for path in paths:
        if not path.exists():
            continue
        h, _total = inject_pack(path, clubs, titles, comps)
        packs += 1
        hit += h
    return packs, hit


def main() -> None:
    only = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    packs, hit = inject_all(only)
    print(f"[clubfacts] hechos de club inyectados en {packs} packs: {hit} clubes")


if __name__ == "__main__":
    main()
