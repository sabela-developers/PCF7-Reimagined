#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""export_coaches.py — inyecta el ENTRENADOR REAL de cada club en los packs.

Fuente: tablas coach/coach_profile de OpenFootballBase (etapas con fechas
exactas desde la propiedad "head coach" de Wikidata). Por club y temporada
se elige la etapa que mas cubre la ventana de la temporada (1 julio — 30
junio); en empate, la de inicio mas reciente. Si ninguna solapa, nada: el
campo simplemente no aparece (la interfaz muestra lo que haya).

Inyecta en el club la clave `ch`:
  {"q": qid, "n": nombre, "bd": "YYYY-MM-DD", "bp": lugar, "fl": bandera}

Idioma-neutro, aditivo e idempotente. Se invoca al final de export_game.py
(como export_facts/export_club_facts) y puede correr solo:
  python tools/db/export_coaches.py [pack.json]
"""
import json
import sys
import unicodedata
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
SEASONS_DIR = HERE.parent.parent / "public" / "data" / "seasons"
DATA = HERE / "artifacts" / "openfootballbase"
if not DATA.exists():
    DATA = HERE.parent.parent / "artifacts" / "openfootballbase"


def norm(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", (s or "").lower())
                   if unicodedata.category(c) != "Mn").strip()


def season_label_year(label: str) -> int:
    digits = "".join(c if c.isdigit() else " " for c in label).split()
    return int(digits[0]) if digits else 0


def load_tenures():
    """Etapas indexadas por nombre de club normalizado + perfiles por qid."""
    import duckdb
    con = duckdb.connect()
    pat = (DATA / "coach" / "*.parquet").as_posix()
    rows = con.execute(f"""
        SELECT club, coach_qid, coach_name, start_date, end_date, flag
        FROM read_parquet('{pat}', union_by_name=true)
    """).fetchall()
    by_club = {}
    flags = {}
    for club, qid, name, sd, ed, flag in rows:
        if not sd:
            continue
        by_club.setdefault(norm(club), []).append((qid, name, sd, ed))
        if flag:
            flags[qid] = flag
    profiles = {}
    ppat = (DATA / "coach_profile" / "*.parquet").as_posix()
    try:
        prows = con.execute(f"""
            SELECT coach_qid, birth_date, birth_place
            FROM read_parquet('{ppat}', union_by_name=true)
        """).fetchall()
        for qid, bd, bp in prows:
            profiles[qid] = (bd.isoformat() if bd else None, bp or None)
    except Exception:
        pass
    return by_club, profiles, flags


def pick_coach(cands: list, y0: int):
    """La etapa que mas cubre la ventana de la temporada; empate: inicio mas
    reciente. Devuelve (qid, nombre) o None."""
    s0, s1 = date(y0, 7, 1), date(y0 + 1, 6, 30)
    best = None
    for qid, name, sd, ed in cands:
        e = ed or date(y0 + 1, 6, 30)  # en curso: cubre hasta el final
        lo, hi = max(sd, s0), min(e, s1)
        cover = (hi - lo).days
        if cover <= 0:
            continue
        key = (cover, sd.toordinal())
        if best is None or key > best[0]:
            best = (key, qid, name)
    return (best[1], best[2]) if best else None


def inject_pack(path: Path, by_club: dict, profiles: dict, flags: dict) -> tuple[int, int]:
    pack = json.loads(path.read_text(encoding="utf-8"))
    y0 = season_label_year(pack.get("season_label") or "")
    if not y0:
        return 0, 0
    hit = 0
    for club in pack.get("clubs", []):
        title = club.get("club_wikipedia_title") or club.get("club_name") or ""
        cands = by_club.get(norm(title), [])
        # segunda oportunidad: el nombre corto a veces difiere del titulo wiki
        if not cands and club.get("club_name"):
            cands = by_club.get(norm(club["club_name"]), [])
        pick = pick_coach(cands, y0)
        if not pick:
            club.pop("ch", None)
            continue
        qid, name = pick
        bd, bp = profiles.get(qid, (None, None))
        ch = {"q": qid, "n": name}
        if bd:
            ch["bd"] = bd
        if bp:
            ch["bp"] = bp
        if flags.get(qid):
            ch["fl"] = flags[qid]
        club["ch"] = ch
        hit += 1
    path.write_text(json.dumps(pack, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return hit, len(pack.get("clubs", []))


def inject_all(only: Path | None = None) -> tuple[int, int, int]:
    if not (DATA / "coach").exists():
        print(f"[coaches] AVISO: no existe {DATA}; packs sin entrenadores")
        return 0, 0, 0
    by_club, profiles, flags = load_tenures()
    print(f"[coaches] {sum(len(v) for v in by_club.values())} etapas de {len(by_club)} clubes, {len(profiles)} perfiles")
    paths = [only] if only else sorted(SEASONS_DIR.glob("*.json"))
    packs = hits = clubs = 0
    for path in paths:
        if not path.exists():
            continue
        h, n = inject_pack(path, by_club, profiles, flags)
        packs += 1
        hits += h
        clubs += n
    return packs, hits, clubs


def main() -> None:
    only = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    packs, hits, clubs = inject_all(only)
    print(f"[coaches] entrenador inyectado en {hits} de {clubs} clubes ({packs} packs)")


if __name__ == "__main__":
    main()
