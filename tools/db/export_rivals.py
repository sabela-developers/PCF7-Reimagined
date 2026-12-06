#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Inyecta los rivales reales de copa (segunda división) en los SeasonPacks.

El motor sortea las primeras rondas de copa contra equipos de la categoría
inferior. Hasta ahora usaba una lista genérica inventada; aquí se vuelcan en
cada pack los clubes que REALMENTE jugaban en segunda esa temporada, según
la tabla club_season de OpenFootballBase (cobertura completa 2000/01-2026/27
en las cinco ligas grandes: ESP-SD, ENG-CH, ITA-SB, FRA-L2, DEU-B2).

Solo hacen falta nombre, qid, colores y una fuerza orientativa: los rivales
de copa no tienen plantilla propia en el simulador. La fuerza se estima por
la trayectoria del club en la ventana ±3 temporadas (un recién descendido es
el coco de segunda; un club que nunca sube es el minnow), anclada al fondo de
la primera división del propio pack — así la escala se adapta sola a la
compresión heurística de las épocas pre-FIFA.

El pack lleva la clave `segunda` en la raíz (lista de hasta 16 equipos):
  { id, name, short, strength, colors, pattern, league }
`league` es la marca de la competición ('Segunda División', 'Serie B'…), que
se muestra en las fichas de eliminatoria. Los nombres viajan reales; el
aliasing ficticio se aplica online en packboot.derive() como con la liga.

Uso: python tools/db/export_rivals.py [un-solo-pack.json]
Se invoca también desde export_game.py y export_all.py (cadena de regen).
"""

import json
import sys
from pathlib import Path

import duckdb

sys.path.insert(0, str(Path(__file__).resolve().parent))
from club_colors import kit_for

HERE = Path(__file__).resolve().parent
DATA = HERE.parent.parent / "artifacts" / "openfootballbase"
SEASONS_DIR = HERE.parent.parent / "public" / "data" / "seasons"

MAX_RIVALS = 16  # techo de rivales de copa por pack

# Primera del pack -> (segunda real en club_season, marca para mostrar).
SECOND_DIV = {
    "ESP-LL": ("ESP-SD", "Segunda División"),
    "ENG-PL": ("ENG-CH", "Championship"),
    "ITA-SA": ("ITA-SB", "Serie B"),
    "FRA-L1": ("FRA-L2", "Ligue 2"),
    "DEU-BL": ("DEU-B2", "2. Bundesliga"),
}


def norm_season(label: str) -> str:
    """'2000-01' (pack) -> '2000/01' (club_season)."""
    return (label or "").replace("-", "/")


def shift_season(season: str, years: int) -> str | None:
    """'2000/01' +/- n temporadas."""
    m = season and season.split("/")
    if not m or len(m) != 2:
        return None
    try:
        y0, y1 = int(m[0]) + years, int(m[1]) + years
    except ValueError:
        return None
    return f"{y0}/{y1:02d}"


def short_name(name: str) -> str:
    """Mismo recorte que export_game.py (tres letras para el marcador)."""
    import re
    words = re.sub(r"[^A-Za-zÀ-ÿ0-9 ]", "", name or "").split()
    if len(words) >= 3:
        return "".join(w[0] for w in words if w[0].isalpha())[:3].upper() or "XXX"
    joined = "".join(words)
    return (joined[:3] if joined else "XXX").upper()


def club_strength(squad: list) -> float:
    """Misma fórmula que export_game.py: media de los 14 mejores escalada."""
    meds = sorted((p.get("pcf", {}).get("media", 0) for p in squad), reverse=True)
    if not meds:
        return 0.0
    top = meds[:14]
    return 2.0 * sum(top) / len(top) - 84.0


def load_tables() -> tuple[dict, dict]:
    """Carga club_season de las 5 ligas (L1 y L2) y la tabla de clubes.

    Devuelve:
      seasons_by_club: {wikipedia_title: {competition: set(seasons)}}
      club_info:       {wikipedia_title: (name_en, wikidata_qid)}
    """
    con = duckdb.connect()
    # Todas las competiciones implicadas: las 5 primeras y las 5 segundas.
    all_comps = set(SECOND_DIV) | {l2 for l2, _ in SECOND_DIV.values()}
    comp_list = ",".join(f"'{c}'" for c in sorted(all_comps))
    rows = con.execute(f"""
        SELECT season, competition, club
        FROM read_parquet('{(DATA / 'club_season' / '*.parquet').as_posix()}', union_by_name=true)
        WHERE competition IN ({comp_list})
    """).fetchall()
    seasons_by_club: dict = {}
    for season, comp, club in rows:
        seasons_by_club.setdefault(club, {}).setdefault(comp, set()).add(season)

    info_rows = con.execute(f"""
        SELECT wikipedia_title, name_en, wikidata_qid
        FROM read_parquet('{(DATA / 'club' / '*.parquet').as_posix()}', union_by_name=true)
    """).fetchall()
    club_info = {t: (n, q) for t, n, q in info_rows}
    return seasons_by_club, club_info


def trajectory_bonus(seasons_l1: set, season: str) -> int:
    """Puntos extra de fuerza por la trayectoria del club en primera.

    La evidencia más fuerte de nivel de un equipo de segunda es cuándo
    estuvo/estará en primera: el recién descendido conserva plantilla de
    primera (Atlético en 2000/01) y el que asciende al año siguiente era
    ya el coco de la categoría.
    """
    bonus = 0
    if shift_season(season, -1) in seasons_l1:
        bonus += 8   # recién descendido
    if shift_season(season, +1) in seasons_l1:
        bonus += 5   # asciende al año siguiente
    if shift_season(season, +2) in seasons_l1:
        bonus += 3
    if shift_season(season, -2) in seasons_l1 or shift_season(season, -3) in seasons_l1:
        bonus += 3   # lleva poco en segunda: aún huele a primera
    if not any(shift_season(season, d) in seasons_l1 for d in range(-4, 5)):
        bonus -= 2   # nunca roza primera en la ventana: el minnow estructural
    return min(bonus, 12)


def build_rivals(pack: dict, seasons_by_club: dict, club_info: dict) -> list:
    """Lista de rivales de copa reales para un pack de primera división."""
    comp = pack.get("competition") or ""
    pair = SECOND_DIV.get(comp)
    if not pair:
        return []
    l2comp, brand = pair
    season = norm_season(pack.get("season_label") or "")

    # Ancla: la media de los 4 peores de la propia liga (fuerzas del pack).
    strengths = sorted(club_strength(c.get("squad") or []) for c in pack.get("clubs", []))
    bottom = [s for s in strengths if s > 0][:4]
    if len(bottom) < 2:
        return []
    anchor = sum(bottom) / len(bottom)
    base = anchor - 7

    # Los clubes de primera de este pack no pueden ser rivales de copa
    # (defensivo: las divisiones son disjuntas por construcción).
    primera_titles = {c.get("club_wikipedia_title") for c in pack.get("clubs", [])}

    rivals = []
    for title, comps in seasons_by_club.items():
        if season not in (comps.get(l2comp) or set()):
            continue
        if title in primera_titles:
            continue
        name, qid = club_info.get(title) or (title, None)
        seasons_l1 = comps.get(comp) or set()
        # Dispersión determinista ±2 por hash del club: sin ella los equipos
        # sin evidencia de trayectoria quedan apiñados en el mismo valor.
        h = 0
        for ch in (qid or title):
            h = (h * 131 + ord(ch)) & 0x7FFFFFFF
        jitter = (h % 5) - 2
        raw = base + trajectory_bonus(seasons_l1, season) + jitter
        strength = round(max(42, min(anchor + 10, raw)))
        kit = kit_for(name or title, qid or title)
        rivals.append({
            "id": qid or title,
            "name": name or title,
            "short": short_name(name or title),
            "strength": strength,
            "colors": kit[:2],
            "pattern": kit[2],
            "league": brand,
        })

    rivals.sort(key=lambda r: (-r["strength"], r["name"]))
    return rivals[:MAX_RIVALS]


def inject_pack(path: Path, seasons_by_club: dict, club_info: dict) -> tuple[int, int]:
    """Inyecta (o limpia) la clave `segunda` de un pack.

    Devuelve (1 si el pack lleva rivales, nº de rivales). Solo reescribe el
    fichero si algo cambia."""
    pack = json.loads(path.read_text(encoding="utf-8"))
    rivals = build_rivals(pack, seasons_by_club, club_info)
    before = pack.get("segunda") or []
    if rivals == before:
        return (1, len(rivals)) if rivals else (0, 0)
    if rivals:
        pack["segunda"] = rivals
    else:
        pack.pop("segunda", None)
    path.write_text(json.dumps(pack, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return (1, len(rivals)) if rivals else (0, 0)


def inject_all(only: Path | None = None) -> tuple[int, int]:
    """Recorre los packs. Devuelve (packs con rivales, total de rivales)."""
    if not (DATA / "club_season").exists():
        print(f"[rivals] AVISO: no existe {DATA}/club_season; packs sin rivales de copa")
        return 0, 0
    seasons_by_club, club_info = load_tables()
    paths = [only] if only else sorted(SEASONS_DIR.glob("*.json"))
    packs = total = 0
    for path in paths:
        if not path.exists():
            continue
        hit, n = inject_pack(path, seasons_by_club, club_info)
        packs += hit
        total += n
    print(f"[rivals] rivales de copa inyectados: {total} equipos en {packs} packs")
    return packs, total


if __name__ == "__main__":
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    inject_all(target)
