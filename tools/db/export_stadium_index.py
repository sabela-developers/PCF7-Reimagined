#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Genera public/media/estadios/indice.json — el puente entre lo que el
juego sabe en runtime (club_qid, nombre del estadio en crudo) y los ficheros
cosechados por harvest_stadiums.py (<slug>.webp).

Reutiliza las funciones de harvest_stadiums (misma normalización y misma
ordenación de dedupe) para que los slugs coincidan POR CONSTRUCCIÓN.

Estructura del índice:
  {
    "v": 1,
    "por_club":   { "<club_qid>": "<slug>", ... },   # estadio más frecuente del club
    "exacto":     { "<nombre crudo>": "<slug>", ... },  # solo nombres no ambiguos
    "por_nombre": { "<nombre normalizado>": "<slug>", ... }  # idem, clave norm()
  }
Solo entran pares cuyo fichero .webp existe de verdad en disco. La ambigüedad
se resuelve a favor del hueco (mejor sin foto que foto equivocada): si un
nombre apunta a dos slugs distintos ("Municipal" en dos ciudades) no entra en
exacto/por_nombre — pero sí puede entrar en por_club, que es la vía exacta.

Uso: python tools/db/export_stadium_index.py
"""

import json
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
SEASONS_DIR = ROOT / "public" / "data" / "seasons"
OUT_DIR = ROOT / "public" / "media" / "estadios"
DEST = OUT_DIR / "indice.json"

sys.path.insert(0, str(HERE))
import importlib.util
spec = importlib.util.spec_from_file_location("hs", HERE / "harvest_stadiums.py")
hs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hs)


def main() -> None:
    # Pares (nombre|ciudad) -> slug exactamente como los produce el harvester.
    stadiums = hs.load_stadiums()
    pair_slug = {}
    for key, info in stadiums.items():
        name, city = key.split("|", 1)
        pair_slug[(name, city)] = info["slug"]

    # Recorrido de packs: club -> estadios que usa (frecuencia).
    por_club_counter: dict[str, Counter] = {}
    for path in sorted(SEASONS_DIR.glob("*.json")):
        try:
            pack = json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            continue
        for club in pack.get("clubs", []):
            cid = club.get("club_qid") or club.get("club_wikipedia_title")
            st = (club.get("stadium") or "").strip()
            if not cid or len(st) < 4:
                continue
            city = (club.get("city") or "").strip()
            if (st, city) not in pair_slug:
                continue
            por_club_counter.setdefault(cid, Counter())[(st, city)] += 1

    existe = lambda slug: (OUT_DIR / f"{slug}.webp").exists() and (OUT_DIR / f"{slug}.webp").stat().st_size > 100

    por_club: dict[str, str] = {}
    name_slugs: dict[str, set] = {}
    for cid, counter in por_club_counter.items():
        (name, city), _n = counter.most_common(1)[0]
        slug = pair_slug[(name, city)]
        if existe(slug):
            por_club[cid] = slug
    # Inverso para detectar ambigüedad de nombres.
    for (name, city), slug in pair_slug.items():
        if existe(slug):
            name_slugs.setdefault(name, set()).add(slug)

    exacto: dict[str, str] = {}
    vetadas: set[str] = set()  # claves norm tocadas por algún nombre ambiguo
    for name, slugs in name_slugs.items():
        if len(slugs) == 1:
            exacto[name] = next(iter(slugs))
        else:
            vetadas.add(hs.norm(name))
    # La clave normalizada puede colisionar entre nombres crudos distintos
    # que apuntan a slugs distintos — o con la versión en otra capitalización
    # de un nombre ambiguo: solo entran claves unívocas y no vetadas.
    colisiones: dict[str, set] = {}
    for name, slug in exacto.items():
        colisiones.setdefault(hs.norm(name), set()).add(slug)
    por_nombre = {nrm: next(iter(s)) for nrm, s in colisiones.items()
                  if len(s) == 1 and nrm not in vetadas}

    indice = {"v": 1, "por_club": por_club, "exacto": exacto, "por_nombre": por_nombre}
    DEST.parent.mkdir(parents=True, exist_ok=True)
    DEST.write_text(json.dumps(indice, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[indice] por_club={len(por_club)} exacto={len(exacto)} por_nombre={len(por_nombre)} "
          f"({DEST.stat().st_size // 1024} KB)", flush=True)


if __name__ == "__main__":
    main()
