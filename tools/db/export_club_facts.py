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
  rc   libro de récords del club filtrado al pasado (factory F2-6):
         g   [nombre, goles, qid]   máximo goleador histórico de liga
         a   [nombre, pj, qid]      más partidos de liga
         bs  [nombre, goles, año]   mejor temporada goleadora individual
         r   [n, año]               mayor racha sin perder registrada
         leg [[nombre, pj, goles, qid], ...]  panteón (top por partidos)
       Mismo criterio híbrido que los hechos de jugador (export_facts):
       filas exactas de stat_club 'League' vs. etapas del infobox
       prorrateadas a los años cerrados, máximo de las dos.

Fuente: tablas club / winner / competition / career / stat_club / match
de OpenFootballBase. El palmarés une por club_qid directo (winner_qid =
wikidata del club); los récords añaden fallback a raíz de nombre (misma
regla same_club que export_facts). La racha sale de la tabla match por
nombre canónico → qid no ambiguo; donde no hay cobertura la clave queda
ausente (hueco honesto, nunca inventado). La ciudad de la tabla
club NO se usa: la fuente la mezcla en francés/inglés y a veces trae la
sede social en vez de la ciudad (p. ej. 'Ibaigane Palace' para el
Athletic) — límite documentado en el ROADMAP.

Uso: python tools/db/export_club_facts.py [un-solo-pack.json]
Se invoca también desde export_game.py / export_all.py (cadena de
regeneración), después de export_facts.py.
"""

import datetime
import json
import re
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path

import duckdb

from youth_intake import club_root, is_reserve_name

HERE = Path(__file__).resolve().parent
DATA = HERE.parent.parent / "artifacts" / "openfootballbase"
SEASONS_DIR = HERE.parent.parent / "public" / "data" / "seasons"

GOLDEN_WINDOW = 10    # años de la ventana deslizante de la época dorada
GOLDEN_MIN = 3        # mínimo de títulos en la ventana para hablar de época dorada
LEGEND_N = 6          # tamaño del panteón exportado (top por partidos)


def norm_label_year(label: str) -> int:
    """'2000-01' -> 2000; '2015' -> 2015."""
    m = re.match(r"(\d{4})", label or "")
    return int(m.group(1)) if m else 0


def norm_name(s: str) -> str:
    """Nombre de club comparable: minúsculas, sin acentos ni signos."""
    t = unicodedata.normalize("NFKD", s or "")
    t = "".join(c for c in t if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]", " ", t.lower())).strip()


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
    """Una pasada duckdb: fundación/apodo por club, palmarés, competiciones
    y los insumos del libro de récords (etapas del infobox, stats de liga
    por temporada y resultados de partidos)."""
    con = duckdb.connect()
    g = lambda t: (DATA / t / "*.parquet").as_posix()

    club_rows = con.execute(f"""
        SELECT wikidata_qid, founded, nickname, name_en, name_local, wikipedia_title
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
    career_rows = con.execute(f"""
        SELECT player_qid, player, club_name, club_qid, start_year, end_year, apps, goals
        FROM read_parquet('{g('career')}', union_by_name=true)
        WHERE player_qid IS NOT NULL AND start_year IS NOT NULL
    """).fetchall()
    stat_rows = con.execute(f"""
        SELECT player_qid, player, club, club_qid, season, apps, goals
        FROM read_parquet('{g('stat_club')}', union_by_name=true)
        WHERE player_qid IS NOT NULL AND competition_group = 'League'
    """).fetchall()
    match_rows = con.execute(f"""
        SELECT season, match_date, home_club, away_club, ft_home, ft_away
        FROM read_parquet('{g('match')}', union_by_name=true)
        WHERE ft_home IS NOT NULL AND ft_away IS NOT NULL
        ORDER BY match_date
    """).fetchall()

    clubs = {}
    name2qid = defaultdict(set)
    for qid, founded, nick, name_en, name_local, wtitle in club_rows:
        fy = norm_label_year(str(founded or ""))
        clubs[qid] = {"fy": fy or None, "nick": (nick or "").strip() or None}
        for nm in (name_en, name_local, wtitle):
            nn = norm_name(nm)
            if nn:
                name2qid[nn].add(qid)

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

    # Récords: etapas y stats por club. Cada fila se indexa por su qid Y
    # por la raíz de su nombre (la misma regla same_club de export_facts:
    # casa por cualquiera de las dos) con su rid — el gather deduplica.
    car_by_club = defaultdict(lambda: defaultdict(list))
    stat_by_club = defaultdict(lambda: defaultdict(list))
    names_of = {}
    for rid, (pqid, pname, cname, cqid, sy, ey, apps, goals) in enumerate(career_rows):
        keys = [cqid] if cqid else []
        root = club_root(cname)
        if root:
            keys.append("r:" + root)
        if not keys:
            continue
        row = (rid, int(sy), int(ey or sy), int(apps or 0), int(goals or 0))
        for key in keys:
            car_by_club[key][pqid].append(row)
        if pname:
            names_of[pqid] = pname
    for rid, (pqid, pname, cname, cqid, season, apps, goals) in enumerate(stat_rows):
        keys = [cqid] if cqid else []
        root = club_root(cname)
        if root:
            keys.append("r:" + root)
        if not keys:
            continue
        yr = norm_label_year(season)
        if yr:
            row = (rid, yr, int(apps or 0), int(goals or 0))
            for key in keys:
                stat_by_club[key][pqid].append(row)
        if pname:
            names_of.setdefault(pqid, pname)

    # Rachas: por NOMBRE canónico del partido. La resolución a qid es por
    # auto-reclamo en records_for — el club del pack reclama cualquier
    # nombre cuyo conjunto de candidatos lo contenga (los nombres
    # ambiguos, p. ej. 'FC Barcelona' compartido con su sección de beach
    # soccer, no se descartan: el club jugable se queda sus partidos).
    qid2names = defaultdict(set)
    for nm, qs in name2qid.items():
        for q in qs:
            qid2names[q].add(nm)
    match_by_name = defaultdict(list)  # norm_name -> [(año, fecha, 0|1)]
    for season, mdate, home, away, fh, fa in match_rows:
        nh, na = norm_name(home), norm_name(away)
        if nh not in name2qid and na not in name2qid:
            continue
        yr = norm_label_year(season)
        if not yr and mdate:
            # Temporada desconocida: el partido de primavera es del curso
            # que arrancó el año anterior (junio incluido).
            yr = mdate.year - (1 if mdate.month <= 6 else 0)
        if not yr:
            continue
        hwon, drawn = int(fh) > int(fa), int(fh) == int(fa)
        dsort = mdate or datetime.date(yr, 1, 1)
        if nh in name2qid:
            match_by_name[nh].append((yr, dsort, 1 if hwon or drawn else 0))
        if na in name2qid:
            match_by_name[na].append((yr, dsort, 1 if (not hwon) or drawn else 0))

    rec_idx = {"car": car_by_club, "stat": stat_by_club,
               "match": match_by_name, "qid2names": qid2names, "names": names_of}
    return clubs, titles, comps, rec_idx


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


def records_for(club_qid: str, club_title: str, y0: int, idx: dict) -> dict:
    """Libro de récords del club filtrado al pasado (F2-6).

    Mismo criterio híbrido que los hechos de jugador (export_facts):
    suma exacta de filas de liga de stat_club vs. etapas del infobox
    prorrateadas a los años cerrados antes de T — se queda el MÁXIMO de
    las dos estimaciones (las fuentes tienen huecos complementarios).

    Devuelve (solo las claves con datos — ausente = sin evidencia):
      g   [nombre, goles, qid]  máximo goleador histórico de liga
      a   [nombre, pj, qid]     más partidos de liga
      bs  [nombre, goles, año]  mejor temporada goleadora individual
      r   [n, año]              mayor racha sin perder registrada
      leg [[nombre, pj, goles, qid], ...]  panteón: top por partidos
    """
    root = club_root(club_title)
    players = defaultdict(lambda: {"name": "", "sa": 0, "sg": 0, "ca": 0, "cg": 0, "bs": (0, 0)})
    seen = defaultdict(set)
    for key in ({club_qid, "r:" + root} - {None, "r:"}):
        for pqid, rows in (idx["car"].get(key) or {}).items():
            e = players[pqid]
            e["name"] = e["name"] or (idx["names"].get(pqid) or pqid)
            for rid, sy, ey, apps, goals in rows:
                if rid in seen["car" + pqid]:
                    continue
                seen["car" + pqid].add(rid)
                span = max(1, ey - sy)
                before = min(max(y0 - sy, 0), span)
                if before:
                    e["ca"] += apps * before / span
                    e["cg"] += goals * before / span
        for pqid, rows in (idx["stat"].get(key) or {}).items():
            e = players[pqid]
            e["name"] = e["name"] or (idx["names"].get(pqid) or pqid)
            for rid, yr, apps, goals in rows:
                if rid in seen["st" + pqid] or yr >= y0:
                    continue
                seen["st" + pqid].add(rid)
                e["sa"] += apps
                e["sg"] += goals
                if goals > e["bs"][0]:
                    e["bs"] = (goals, yr)

    if not players:
        return {}
    rc = {}
    best_g = max(players.items(), key=lambda kv: max(kv[1]["sg"], round(kv[1]["cg"])))
    g_n = max(best_g[1]["sg"], round(best_g[1]["cg"]))
    if g_n > 0:
        rc["g"] = [best_g[1]["name"], g_n, best_g[0]]
    best_a = max(players.items(), key=lambda kv: max(kv[1]["sa"], round(kv[1]["ca"])))
    a_n = max(best_a[1]["sa"], round(best_a[1]["ca"]))
    if a_n > 0:
        rc["a"] = [best_a[1]["name"], a_n, best_a[0]]
    best_bs = max(players.items(), key=lambda kv: kv[1]["bs"][0])
    if best_bs[1]["bs"][0] > 0:
        rc["bs"] = [best_bs[1]["name"], best_bs[1]["bs"][0], best_bs[1]["bs"][1]]
    leg = sorted(players.items(),
                 key=lambda kv: (-max(kv[1]["sa"], round(kv[1]["ca"])), -max(kv[1]["sg"], round(kv[1]["cg"]))))[:LEGEND_N]
    leg = [e for e in leg if max(e[1]["sa"], round(e[1]["ca"])) > 0]
    if leg:
        rc["leg"] = [[e[1]["name"], max(e[1]["sa"], round(e[1]["ca"])),
                      max(e[1]["sg"], round(e[1]["cg"])), e[0]] for e in leg]

    # Mayor racha sin perder registrada (todas las competiciones; la
    # cobertura de match arranca ~2000 en la mayoría de ligas — el hueco
    # honesto deja la clave ausente). Auto-reclamo por nombre: el club se
    # queda los partidos de cualquier nombre cuyo conjunto de candidatos
    # lo incluye, más el de su propio título del pack.
    claimed = set(idx["qid2names"].get(club_qid) or ())
    claimed.add(norm_name(club_title))
    games = []
    for nm in claimed:
        games.extend(idx["match"].get(nm) or [])
    games.sort(key=lambda x: x[1])
    run = cur = 0
    end_y = None
    for yr, _d, ok in games:
        if yr >= y0:
            continue
        cur = cur + 1 if ok else 0
        if cur > run:
            run, end_y = cur, yr
    if run >= 5:
        rc["r"] = [run, end_y]
    return rc


def facts_for(club_qid: str, club_title: str, y0: int, clubs: dict, titles: dict, comps: dict, rec_idx: dict) -> dict:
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
    rc = records_for(club_qid, club_title, y0, rec_idx)
    if rc:
        out["rc"] = rc
    return out


def inject_pack(path: Path, clubs: dict, titles: dict, comps: dict, rec_idx: dict) -> tuple[int, int]:
    pack = json.loads(path.read_text(encoding="utf-8"))
    y0 = norm_label_year(pack.get("season_label") or "")
    hit = 0
    for club in pack.get("clubs", []):
        cqid = club.get("club_qid") or ""
        cf = facts_for(cqid, club.get("club_name") or "", y0, clubs, titles, comps, rec_idx) if cqid else {}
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
    print("[clubfacts] cargando fundaciones, apodos, palmarés y récords...")
    clubs, titles, comps, rec_idx = load_indexes()
    print(f"[clubfacts] {len(clubs)} clubes, {len(titles)} con títulos, {len(comps)} competiciones, "
          f"{len(rec_idx['car'])} clubes con récords")
    paths = [only] if only else sorted(SEASONS_DIR.glob("*.json"))
    packs = hit = 0
    for path in paths:
        if not path.exists():
            continue
        h, _total = inject_pack(path, clubs, titles, comps, rec_idx)
        packs += 1
        hit += h
    return packs, hit


def main() -> None:
    only = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    packs, hit = inject_all(only)
    print(f"[clubfacts] hechos de club inyectados en {packs} packs: {hit} clubes")


if __name__ == "__main__":
    main()
