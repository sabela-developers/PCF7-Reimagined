#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Barrido POSTERIOR de escudos SVG (spec artifacts/media/calidad_q95.md seccion 6).

Motivo: el 45.8% del universo de escudos (981/2144) y el 60.5% de los clubes
que el juego puede mostrar (286/473) tienen logo_commons_url en SVG. PIL no
rasteriza SVG, asi que harvest_media.py los marca err de forma permanente.
Wikimedia Commons SI rasteriza en servidor: basta pedir la misma URL de
Special:FilePath con ?width=N y devuelve un PNG de N px de ancho.

Este script NO sustituye a harvest_media.py: es un barrido independiente y
reanudable que recorre SOLO los SVG y escribe en el mismo destino
(artifacts/media/escudos/<qid>.webp, 128px, q90, alfa preservado) con el
mismo convenio de atribucion jsonl. Como harvest_media nunca llega a escribir
nada para los SVG (PIL falla antes), no hay solape posible: los ficheros que
aqui se crean son exactamente los que el harvester principal no pudo hacer.

Diseno (copiado del harvester principal, que esta probado):
  - Secuencial a conciencia, 1.2s de pausa tras cada exito.
  - Reintentos con backoff exponencial respetando Retry-After en 429/5xx;
    404/403 no se reintentan.
  - Reanudable: omite ficheros ya presentes (>100 bytes).
  - User-Agent identificado.

Uso:
  python tools/db/harvest_escudos_svg.py [--limite N]
"""

import duckdb
import io
import json
import sys
import threading
import time
from pathlib import Path

try:
    import requests
except ImportError:
    sys.exit("falta requests: pip install requests")
try:
    from PIL import Image
except ImportError:
    sys.exit("falta Pillow: pip install Pillow")

HERE = Path(__file__).resolve().parent
DATA = HERE / "artifacts" / "openfootballbase"
if not DATA.exists():
    DATA = HERE.parent.parent / "artifacts" / "openfootballbase"
OUT = HERE.parent.parent / "artifacts" / "media"
UA = {"User-Agent": "PCF7-Reimagined/1.0 (proyecto personal educativo; contacto: usuario local)"}

SIDE = 128          # mismo tamano final que harvest_media para escudos
WIDTH_PARAM = 256   # rasterizado en servidor verificado: ?width=256
_lock = threading.Lock()
_stats = {"ok": 0, "skip": 0, "err": 0}


def load_svg_tasks() -> list[dict]:
    con = duckdb.connect()
    pat = (DATA / "club" / "*.parquet").as_posix()
    rows = con.execute(f"""
        SELECT wikidata_qid, logo_commons_url, logo_license
        FROM read_parquet('{pat}', union_by_name=true)
        WHERE logo_commons_url IS NOT NULL AND wikidata_qid IS NOT NULL
    """).fetchall()
    tasks = []
    for qid, url, lic in rows:
        # filtra .svg aunque venga en mayusculas o con query previa
        base = url.split("?", 1)[0].lower()
        if not base.endswith(".svg"):
            continue
        tasks.append({"qid": qid, "url": url, "license": lic or "", "author": ""})
    return tasks


def raster_url(url: str) -> str:
    """Special:FilePath con rasterizado en servidor a WIDTH_PARAM px de ancho."""
    sep = "&" if "?" in url else "?"
    return f"{url}{sep}width={WIDTH_PARAM}"


def fetch_one(task: dict, lic_file) -> str:
    dest = OUT / "escudos" / f"{task['qid']}.webp"
    if dest.exists() and dest.stat().st_size > 100:
        return "skip"
    url = raster_url(task["url"])
    try:
        r = None
        for attempt in range(4):
            try:
                r = requests.get(url, headers=UA, timeout=30)
            except Exception:
                r = None
            if r is not None and r.status_code == 200 and len(r.content) >= 200:
                break
            # 429/5xx o cuerpo corto: backoff exponencial respetando Retry-After
            if r is not None and r.status_code in (429, 500, 502, 503) or r is None:
                ra = 0
                if r is not None:
                    try:
                        ra = int(r.headers.get("Retry-After", "0"))
                    except ValueError:
                        ra = 0
                time.sleep(max(ra, 4 * (2 ** attempt)))
            else:
                # 404/403 permanentes: no reintentar
                break
        if r is None or r.status_code != 200 or len(r.content) < 200:
            return "err"
        img = Image.open(io.BytesIO(r.content))
        img.load()
        if max(img.size) > SIDE:
            img.thumbnail((SIDE, SIDE), Image.LANCZOS)
        dest.parent.mkdir(parents=True, exist_ok=True)
        img.save(dest, "WEBP", quality=90)  # alfa preservado si lo trae
        with _lock:
            lic_file.write(json.dumps({
                "file": f"escudos/{task['qid']}.webp", "source": task["url"],
                "license": task["license"], "author": task["author"],
            }, ensure_ascii=False) + "\n")
            lic_file.flush()
        return "ok"
    except Exception:
        return "err"


def main() -> None:
    limite = 0
    argv = sys.argv[1:]
    for i, a in enumerate(argv):
        if a.startswith("--limite"):
            if "=" in a:
                limite = int(a.split("=")[-1])
            elif i + 1 < len(argv) and argv[i + 1].isdigit():
                limite = int(argv[i + 1])

    tasks = load_svg_tasks()
    print(f"[escudos-svg] candidatos SVG en la fuente: {len(tasks)}", flush=True)
    pendientes = [t for t in tasks
                  if not (OUT / "escudos" / f"{t['qid']}.webp").exists()
                  or (OUT / "escudos" / f"{t['qid']}.webp").stat().st_size <= 100]
    print(f"[escudos-svg] pendientes (no cosechados aun): {len(pendientes)}", flush=True)
    if limite:
        pendientes = pendientes[:limite]
    print(f"[escudos-svg] a procesar en esta pasada: {len(pendientes)}", flush=True)

    lic_path = OUT / "licencias_svg.jsonl"
    lic_path.parent.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    with open(lic_path, "a", encoding="utf-8") as lic_file:
        done = 0
        for task in pendientes:
            res = fetch_one(task, lic_file)
            _stats[res] += 1
            done += 1
            if res == "ok":
                time.sleep(1.2)
            if done % 100 == 0:
                rate = done / max(1, time.time() - t0)
                print(f"[escudos-svg] {done}/{len(pendientes)} ({rate:.1f}/s) "
                      f"ok={_stats['ok']} skip={_stats['skip']} err={_stats['err']}", flush=True)
    print(f"[escudos-svg] FIN: ok={_stats['ok']} skip={_stats['skip']} err={_stats['err']} "
          f"de {len(pendientes)}", flush=True)


if __name__ == "__main__":
    main()
