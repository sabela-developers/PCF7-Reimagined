#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Purga acotada de fotos de estadios probadas como falsos positivos
(ladrillo 2026-12-07, piso 1 de la auditoría).

Por cada slug pasado como argumento:
  1. borra public/media/estadios/<slug>.webp;
  2. elimina su línea de atribución de licencias.jsonl (la entrada quedaría
     huérfana y la auditoría seguiría contándola);
  3. anota 'nombre|ciudad' en artifacts/media/estadios_miss.json para que
     el harvester NO vuelva a cosechar la misma evidencia en pasadas
     futuras. La recosecha deliberada con el harvester endurecido exige
     quitar la entrada del miss a mano — es una decisión aparte.
  4. LISTA NEGRA (ladrillo 2026-12-07, piso 2 de recosecha): apunta el par
     (nombre|ciudad, commons_title) en artifacts/media/estadios_fp_titles.json.
     Sin ella la recosecha deliberada volvía a traer LA MISMA foto equivocada
     cuando el título no delataba ciudad ajena (Mandala krida/Yogyakarta se
     purgó en el piso 2 y el harvester endurecido la recosechó intacta horas
     después: el título no menciona ninguna ciudad). La lista es por par
     porque el mismo título puede ser CORRECTO para otro estadio homónimo
     ('Trud stadium Serpukhov' sería buena para un Trud de Serpukhov).

ES destructivo pero acotado: solo toca los slugs pedidos, imprime cada
acción y no continúa si un slug no tiene webp ni línea de licencia (eso
olería a error de tipeo en el slug).

Uso: python tools/db/purge_estadios.py <slug1> [slug2 ...]
"""

import json
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = ROOT / "public" / "media" / "estadios"
LIC = OUT / "licencias.jsonl"
MISS = ROOT / "artifacts" / "media" / "estadios_miss.json"
FP_TITLES = ROOT / "artifacts" / "media" / "estadios_fp_titles.json"


def main() -> None:
    slugs = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not slugs:
        sys.exit("uso: python tools/db/purge_estadios.py <slug1> [slug2 ...]")

    lineas = LIC.read_text(encoding="utf-8").splitlines() if LIC.exists() else []
    entries = {}
    for ln in lineas:
        ln = ln.strip()
        if ln:
            d = json.loads(ln)
            entries[d["file"]] = (ln, d)

    miss = {}
    if MISS.exists():
        try:
            miss = json.loads(MISS.read_text(encoding="utf-8"))
        except Exception:
            miss = {}

    borradas_lic = set()
    acciones = []
    for slug in slugs:
        rel = f"estadios/{slug}.webp"
        webp = ROOT / "public" / "media" / rel
        if not webp.exists() and rel not in entries:
            print(f"!! {slug}: sin webp ni licencia — ¿slug bien escrito? se salta", flush=True)
            continue
        if webp.exists():
            size = webp.stat().st_size
            webp.unlink()
            acciones.append(f"borrado {rel} ({size} bytes)")
        else:
            acciones.append(f"{rel} ya no existía en disco")
        if rel in entries:
            _ln, d = entries[rel]
            borradas_lic.add(rel)
            clave = f"{d.get('stadium') or ''}|{d.get('city') or ''}"
            if clave.strip("|"):
                miss[clave] = int(time.time())
                acciones.append(f"miss += '{clave}'  (commons: {d.get('commons_title')})")
                titulo = (d.get("commons_title") or "").strip()
                if titulo:
                    fp = {}
                    if FP_TITLES.exists():
                        try:
                            fp = json.loads(FP_TITLES.read_text(encoding="utf-8"))
                        except Exception:
                            fp = {}
                    titulos = fp.setdefault(clave, [])
                    if titulo not in titulos:
                        titulos.append(titulo)
                        FP_TITLES.write_text(json.dumps(fp, ensure_ascii=False, indent=1),
                                             encoding="utf-8")
                        acciones.append(f"lista negra += {titulo!r} para '{clave}'")
        else:
            acciones.append(f"{rel} no tenía línea en licencias.jsonl")

    if borradas_lic:
        resto = [ln for ln in lineas if ln.strip() and json.loads(ln)["file"] not in borradas_lic]
        LIC.write_text("\n".join(resto) + "\n", encoding="utf-8")
        acciones.append(f"licencias.jsonl: {len(lineas)} -> {len(resto)} líneas")
    MISS.parent.mkdir(parents=True, exist_ok=True)
    MISS.write_text(json.dumps(miss, ensure_ascii=False), encoding="utf-8")

    print("PURGA DE ESTADIOS — acciones:", flush=True)
    for a in acciones:
        print(f"  - {a}", flush=True)


if __name__ == "__main__":
    main()
