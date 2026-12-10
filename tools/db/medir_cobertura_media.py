#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Probe de medición de cobertura de MEDIOS publicados (fotos de jugadores y
escudos de clubes) frente al techo de la fuente (Wikimedia Commons).

Para cada SeasonPack pedido (o muestra representativa por defecto) cruza:
  · qids de plantillas/clubes del pack          (public/data/seasons/*.json)
  · qids con photo_url / logo_commons_url       (OpenFootballBase, duckdb)
  · qids publicados en el juego                 (public/media/*/indice.json)

Salida por pack y global:
  jugadores con qid | con foto en la fuente (techo) | publicados | % del
  total | % del techo aprovechado — y lo mismo para escudos de clubes.

Uso: python tools/db/medir_cobertura_media.py [PACK …]
     sin argumentos: muestra representativa + GLOBAL de los 1358 packs.
"""
import json
import sys
from pathlib import Path

import duckdb

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
DATA = ROOT / "artifacts" / "openfootballbase"
if not DATA.exists():
    DATA = HERE / "artifacts" / "openfootballbase"
SEASONS = ROOT / "public" / "data" / "seasons"

MUESTRA = [
    "ESP-LL-2000-01", "ESP-LL-2010-11", "ESP-LL-2024-25", "ESP-LL-2026-27",
    "ENG-PL-2000-01", "ENG-PL-2026-27",
]


def carga_fuente():
    """qids con imagen en la fuente: el TECHO de lo publicable."""
    con = duckdb.connect()
    pat_j = (DATA / "player_profile" / "*.parquet").as_posix()
    fotos = {r[0] for r in con.execute(f"""
        SELECT DISTINCT player_qid FROM read_parquet('{pat_j}', union_by_name=true)
        WHERE photo_url IS NOT NULL AND player_qid IS NOT NULL
    """).fetchall()}
    pat_c = (DATA / "club" / "*.parquet").as_posix()
    logos = {r[0] for r in con.execute(f"""
        SELECT DISTINCT wikidata_qid FROM read_parquet('{pat_c}', union_by_name=true)
        WHERE logo_commons_url IS NOT NULL AND wikidata_qid IS NOT NULL
    """).fetchall()}
    con.close()
    return fotos, logos


def mide_pack(path: Path, fotos_fuente, logos_fuente, pub_j, pub_e):
    pack = json.loads(path.read_text(encoding="utf-8"))
    jqids, eqids = set(), set()
    for c in pack.get("clubs", []):
        if c.get("club_qid"):
            eqids.add(c["club_qid"])
        for pl in c.get("squad") or []:
            if pl.get("qid"):
                jqids.add(pl["qid"])
    seg = pack.get("segunda") or {}
    for c in seg.get("clubs", []) if isinstance(seg, dict) else []:
        if isinstance(c, dict) and c.get("club_qid"):
            eqids.add(c["club_qid"])
    j_techo = jqids & fotos_fuente
    e_techo = eqids & logos_fuente
    j_pub = jqids & pub_j
    e_pub = eqids & pub_e
    return {
        "pack": path.stem,
        "j_total": len(jqids), "j_techo": len(j_techo), "j_pub": len(j_pub),
        "e_total": len(eqids), "e_techo": len(e_techo), "e_pub": len(e_pub),
    }


def fmt(r):
    pj = 100 * r["j_pub"] / r["j_total"] if r["j_total"] else 0
    pt = 100 * r["j_pub"] / r["j_techo"] if r["j_techo"] else 0
    pe = 100 * r["e_pub"] / r["e_total"] if r["e_total"] else 0
    pet = 100 * r["e_pub"] / r["e_techo"] if r["e_techo"] else 0
    return (f"{r['pack']:<22} jug {r['j_pub']:>4}/{r['j_total']:<4} ({pj:4.1f}%) "
            f"techo {r['j_techo']:>4} aprovechado {pt:5.1f}% | "
            f"esc {r['e_pub']:>3}/{r['e_total']:<3} ({pe:4.1f}%) "
            f"techo {r['e_techo']:>3} aprovechado {pet:5.1f}%")


def main():
    pub_j = set(json.loads((ROOT / "public/media/jugadores/indice.json").read_text(encoding="utf-8"))["qids"])
    pub_e = set(json.loads((ROOT / "public/media/escudos/indice.json").read_text(encoding="utf-8"))["qids"])
    print(f"publicados: {len(pub_j)} fotos de jugador, {len(pub_e)} escudos")
    fotos_fuente, logos_fuente = carga_fuente()
    print(f"fuente (techo Commons): {len(fotos_fuente)} jugadores con photo_url, {len(logos_fuente)} clubes con logo\n")

    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if args:
        packs = [SEASONS / (a if a.endswith(".json") else a + ".json") for a in args]
    else:
        packs = [SEASONS / (n + ".json") for n in MUESTRA if (SEASONS / (n + ".json")).exists()]
    for p in packs:
        if p.exists():
            print(fmt(mide_pack(p, fotos_fuente, logos_fuente, pub_j, pub_e)))

    if not args:
        # GLOBAL: unión de todos los packs (un jugador cuenta una vez aunque
        # salga en varias temporadas).
        gj, ge, gj_techo, ge_techo, gj_pub, ge_pub = set(), set(), set(), set(), set(), set()
        files = sorted(SEASONS.glob("*.json"))
        for p in files:
            pack = json.loads(p.read_text(encoding="utf-8"))
            for c in pack.get("clubs", []):
                if c.get("club_qid"):
                    ge.add(c["club_qid"])
                for pl in c.get("squad") or []:
                    if pl.get("qid"):
                        gj.add(pl["qid"])
        gj_techo = gj & fotos_fuente
        ge_techo = ge & logos_fuente
        gj_pub = gj & pub_j
        ge_pub = ge & pub_e
        print()
        print(fmt({"pack": f"GLOBAL ({len(files)} packs)", "j_total": len(gj), "j_techo": len(gj_techo),
                   "j_pub": len(gj_pub), "e_total": len(ge), "e_techo": len(ge_techo), "e_pub": len(ge_pub)}))


if __name__ == "__main__":
    main()
