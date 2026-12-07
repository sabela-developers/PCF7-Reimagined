#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Inventario de auditoría visual pendiente de la recosecha de estadios
(ladrillo 2026-12-07, recosecha masiva con --reintentar).

La auditoría a ojo es OBLIGATORIA para cada foto que aterriza: una foto de
tifo/jugadores/concierto/ceremonia/render/ruinas NO es foto de estadio aunque
el título afirme ser del sitio (patrón foto-evento: los filtros titulares no
pueden cazarla, solo la visión). Las fotos llegan en goteo durante horas
mientras el harvester corre, así que la auditoría es incremental y este
script es la lista de trabajo: qué webp nuevos hay, de qué título Commons
vienen, y cuáles NO tienen todavía veredicto en el cuaderno de auditoría.

Referencia temporal por defecto: la fecha de creación de
artifacts/media/estadios_recosecha.log (= el lanzamiento de la recosecha).
Cuaderno de veredictos: artifacts/media/recosecha_auditoria.md (los slugs
aparecen en la tabla con KEEP o FP).

Solo lectura: no toca nada. Uso:
  python tools/db/audit_recosecha.py            # pendientes de auditar
  python tools/db/audit_recosecha.py --todos    # incluye los ya auditados
"""

import json
import sys
from pathlib import Path

# La consola Windows suele ser cp1252 y los títulos Commons traen de todo
# (Łódź reventó la lista con UnicodeEncodeError en plena recosecha): utf-8
# si se puede y replace de rescate — nunca tumbar la auditoría por un print.
try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = ROOT / "public" / "media" / "estadios"
LIC = OUT / "licencias.jsonl"
LOG = ROOT / "artifacts" / "media" / "estadios_recosecha.log"
CUADERNO = ROOT / "artifacts" / "media" / "recosecha_auditoria.md"


def main() -> None:
    todos = "--todos" in sys.argv
    if not LOG.exists():
        sys.exit("no hay estadios_recosecha.log: ¿recosecha lanzada?")
    if not LIC.exists():
        sys.exit("no hay licencias.jsonl")
    t0 = LOG.stat().st_ctime

    auditados = set()
    if CUADERNO.exists():
        for ln in CUADERNO.read_text(encoding="utf-8").splitlines():
            for celda in ln.split("|"):
                c = celda.strip()
                if c.endswith("__") or ("__" in c and " " not in c and "/" not in c):
                    auditados.add(c)

    nuevos, pendientes, con_veredicto = [], [], []
    for ln in LIC.read_text(encoding="utf-8").splitlines():
        ln = ln.strip()
        if not ln:
            continue
        d = json.loads(ln)
        webp = ROOT / "public" / "media" / d["file"]
        if not webp.exists() or webp.stat().st_ctime < t0:
            continue
        slug = Path(d["file"]).stem
        fila = (slug, d.get("commons_title") or "?", d.get("license") or "?")
        nuevos.append(fila)
        (con_veredicto if slug in auditados else pendientes).append(fila)

    print(f"recosecha desde {LOG.name}: {len(nuevos)} webp nuevos, "
          f"{len(con_veredicto)} auditados, {len(pendientes)} PENDIENTES")
    lista = nuevos if todos else pendientes
    for slug, titulo, lic in sorted(lista):
        marca = "auditado" if slug in auditados else "PENDIENTE"
        print(f"  [{marca}] {slug}\n      <- {titulo} [{lic}]")
    if not pendientes and not todos:
        print("  nada pendiente: auditoría al día")


if __name__ == "__main__":
    main()
