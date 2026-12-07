#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Harvester de imágenes (spec ROADMAP): fotos de jugadores y escudos de clubes
desde Wikimedia Commons, con URL + licencia + autor en la propia fuente
(OpenFootballBase). NO se usan en el juego mientras siga el modo anonimizado:
se almacenan como patrimonio del proyecto.

Salida:
  artifacts/media/jugadores/<qid>.webp   (~256px, q82)
  artifacts/media/escudos/<qid>.webp     (~128px, q82, alfa preservado)
  artifacts/media/licencias.jsonl        (atribución por fichero)

Diseño:
  - Reanudable: omite ficheros ya descargados (se puede relanzar tras cortes).
  - Educado con Wikimedia: 4 hilos como mucho, User-Agent identificado.
  - Filtra a los qids que el juego puede mostrar (plantillas de
    squads_enriched.json) salvo --todo: así el lote inicial es mucho menor
    y cubre exactamente lo que hay en pantalla.
  - Uso: python tools/db/harvest_media.py [--todo] [--limite N] [--solo escudos|jugadores]
"""

import duckdb
import io
import json
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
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

SIZE = {"jugadores": 256, "escudos": 128}
_lock = threading.Lock()
_stats = {"ok": 0, "skip": 0, "err": 0}

# Ritmo maximo global: Wikimedia estrangula (429) en cuanto se superan
# ~1-2 req/s sostenidas. Token bucket compartido entre hilos.
MIN_INTERVAL = 0.85  # segundos entre inicios de peticion (total, no por hilo)
_last_start = [0.0]

def throttle():
    with _lock:
        now = time.monotonic()
        wait = _last_start[0] + MIN_INTERVAL - now
        if wait > 0:
            time.sleep(wait)
        _last_start[0] = time.monotonic()


def load_tasks(kind: str, only_qids: set | None) -> list[dict]:
    con = duckdb.connect()
    if kind == "jugadores":
        pat = (DATA / "player_profile" / "*.parquet").as_posix()
        rows = con.execute(f"""
            SELECT player_qid, photo_url, photo_license, photo_author
            FROM read_parquet('{pat}', union_by_name=true)
            WHERE photo_url IS NOT NULL AND player_qid IS NOT NULL
        """).fetchall()
    else:
        pat = (DATA / "club" / "*.parquet").as_posix()
        rows = con.execute(f"""
            SELECT wikidata_qid, logo_commons_url, logo_license, NULL
            FROM read_parquet('{pat}', union_by_name=true)
            WHERE logo_commons_url IS NOT NULL AND wikidata_qid IS NOT NULL
        """).fetchall()
    tasks = []
    for qid, url, lic, author in rows:
        if only_qids is not None and qid not in only_qids:
            continue
        tasks.append({"qid": qid, "url": url, "license": lic or "", "author": author or ""})
    return tasks


def game_qids() -> set:
    """Qids de jugadores presentes en las plantillas del juego."""
    squads = HERE / "squads_enriched.json"
    if not squads.exists():
        return set()
    data = json.loads(squads.read_text(encoding="utf-8"))
    out = set()
    for season in data.get("seasons", {}).values():
        for club in season.get("clubs", []):
            for p in club.get("squad", []):
                if p.get("qid"):
                    out.add(p["qid"])
    return out


def fetch_one(task: dict, kind: str, lic_file) -> str:
    dest = OUT / kind / f"{task['qid']}.webp"
    if dest.exists() and dest.stat().st_size > 100:
        return "skip"
    try:
        r = None
        for attempt in range(4):
            try:
                r = requests.get(task["url"], headers=UA, timeout=30)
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
        side = SIZE[kind]
        if max(img.size) > side:
            img.thumbnail((side, side), Image.LANCZOS)
        dest.parent.mkdir(parents=True, exist_ok=True)
        if kind == "escudos":
            img.save(dest, "WEBP", quality=90)  # alfa preservado si lo trae
        else:
            img.convert("RGB").save(dest, "WEBP", quality=82)
        with _lock:
            lic_file.write(json.dumps({
                "file": f"{kind}/{task['qid']}.webp", "source": task["url"],
                "license": task["license"], "author": task["author"],
            }, ensure_ascii=False) + "\n")
            lic_file.flush()
        return "ok"
    except Exception:
        return "err"


def run(kind: str, tasks: list[dict], shard_tag: str = "") -> None:
    lic_path = OUT / "licencias.jsonl" if not shard_tag else OUT / f"licencias{shard_tag}.jsonl"
    lic_path.parent.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    with open(lic_path, "a", encoding="utf-8") as lic_file:
        # Secuencial a conciencia: el pool de hilos se congelaba de forma
        # reproducible incluso con 20 tareas; la red responde 200 perfectos
        # en secuencial. Paralelismo = procesos independientes por shard.
        done = 0
        for task in tasks:
            res = fetch_one(task, kind, lic_file)
            _stats[res] += 1
            done += 1
            if res == "ok":
                time.sleep(1.2)
            if done % 100 == 0:
                rate = done / max(1, time.time() - t0)
                print(f"[{kind}] {done}/{len(tasks)} ({rate:.1f}/s) ok={_stats['ok']} skip={_stats['skip']} err={_stats['err']}", flush=True)
    print(f"[{kind}] FIN: ok={_stats['ok']} skip={_stats['skip']} err={_stats['err']} de {len(tasks)}", flush=True)


def main() -> None:
    args = set(sys.argv[1:])
    todo = "--todo" in args
    limite = 0
    for a in args:
        if a.startswith("--limite"):
            limite = int(a.split("=")[-1]) if "=" in a else 0
    solo = next((a.split("=")[-1] for a in args if a.startswith("--solo") and "=" in a), None)
    if not solo and "--solo" in sys.argv:
        i = sys.argv.index("--solo")
        if i + 1 < len(sys.argv) and not sys.argv[i + 1].startswith("--"):
            solo = sys.argv[i + 1]
    if solo and solo not in ("jugadores", "escudos"):
        sys.exit(f"[harvest] --solo desconocido: {solo!r} (usa jugadores|escudos)")

    qids = None if todo else game_qids()
    if qids is not None:
        print(f"[harvest] filtro de plantillas del juego: {len(qids)} qids", flush=True)

    for kind in (["jugadores", "escudos"] if not solo else [solo]):
        tasks = load_tasks(kind, qids if kind == "jugadores" else None)
        shard = next((a for a in sys.argv[1:] if a.startswith("--shard")), None)
        shard_tag = ""
        if shard and "/" in shard:
            ks, ns = shard.split("=", 1)[-1].split("/")
            k, n = int(ks), int(ns)
            tasks = [t for idx, t in enumerate(tasks) if idx % n == k]
            shard_tag = f"_s{k}"
            print(f"[{kind}] shard {k}/{n}: {len(tasks)} tareas", flush=True)
        if limite:
            tasks = tasks[:limite]
        print(f"[harvest] {kind}: {len(tasks)} candidatas", flush=True)
        run(kind, tasks, shard_tag)


if __name__ == "__main__":
    main()
