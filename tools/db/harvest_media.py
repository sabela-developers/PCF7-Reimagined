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


# Ritmo: el paralelismo real son PROCESOS independientes por shard (el pool
# de hilos se abandonó), así que este token bucket es por proceso. Desde la
# sesión 2026-12-10 las peticiones van casi todas a thumb.wikimedia.org (CDN
# de borde, ver url_cdn) en vez de a la capa de aplicación del wiki, así que
# basta una cadencia moderada: 5 procesos × 1/2.5s ≈ 2 req/s de pago sobre un
# CDN global — y con multipasada + err sin dormir, un 429 puntual ya no
# congela nada. Evidencia 2026-12-10: el diseño anterior (3 saltos por ítem
# al wiki + upload.wm.o, sin throttle real — era código muerto) recibía 429
# con Retry-After de 600s y la cosecha entera entraba en purgatorio (0.0/s).
MIN_INTERVAL = 2.5  # segundos entre inicios de peticion (por proceso)
_last_start = [0.0]

def throttle():
    with _lock:
        now = time.monotonic()
        wait = _last_start[0] + MIN_INTERVAL - now
        if wait > 0:
            time.sleep(wait)
        _last_start[0] = time.monotonic()


import hashlib
import urllib.parse


def url_cdn(url: str, kind: str) -> str | None:
    """Deriva la miniatura directa en thumb.wikimedia.org desde la URL
    Special:FilePath que trae el parquet, SIN pedir los saltos de redirección
    del wiki. Hallazgo 2026-12-10: la cadena Special:FilePath -> Special:
    Redirect/file -> CDN cuesta 2 peticiones extra al wiki por ítem (y el wiki
    estrangula también); la ruta final es siempre /wikipedia/commons/thumb/
    <md5[0]>/<md5[:2]>/<nombre>/<ancho>px-<nombre> con md5 del nombre canónico
    (espacios como '_'), verificada en vivo. thumb.wikimedia.org es el host
    no penalizado (canon harvest_coaches/stadiums 2026-12-07). thumbor solo
    genera anchos estándar: se redondea al estándar igual o superior (el
    reescalado final a 256/128 ya lo hace el propio harvester).
    Devuelve None si la URL no es un FilePath reconocible."""
    if not url or "Special:FilePath/" not in url:
        return None
    base, _, query = url.partition("?")
    nombre = urllib.parse.unquote(base.split("Special:FilePath/", 1)[-1]).replace(" ", "_")
    if not nombre or "/" in nombre:
        return None
    w = 0
    for parte in query.split("&"):
        if parte.startswith("width="):
            try:
                w = int(parte[6:])
            except ValueError:
                w = 0
    if not w:
        w = 330 if kind == "jugadores" else 250
    estandar = next((s for s in (120, 250, 330, 500, 960) if s >= w), 960)
    m = hashlib.md5(nombre.encode("utf-8")).hexdigest()
    q = urllib.parse.quote(nombre)
    suf = ".png" if nombre.lower().endswith(".svg") else ""
    return f"https://thumb.wikimedia.org/wikipedia/commons/thumb/{m[0]}/{m[:2]}/{q}/{estandar}px-{q}{suf}"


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
        # UN solo intento por pasada, sin dormir backoff ni Retry-After:
        # las penalizaciones de Wikimedia llegan con Retry-After de 600s y
        # dormirlas aquí congelaba la cosecha entera (evidencia 2026-12-10:
        # procesos a 0.0/s durante días en la zona de err). El reintento lo
        # hace la siguiente pasada del multipasada de run(), con la sanción
        # ya decaída. "perma" = 404/403: nunca servirá, no se reintenta más.
        # Primero la miniatura directa en thumb.wm.o derivada localmente
        # (1 petición al CDN no penalizado, cero saltos de wiki). 404 de la
        # derivación — o corte puntual de red — cae al FilePath clásico con
        # redirects (el fichero puede ser local de otro proyecto wiki).
        # 429/5xx de la directa NO cae al wiki: sería machacar otro host
        # justo cuando nos estrangulan; se anota err y se reintenta en la
        # siguiente pasada.
        directa = url_cdn(task["url"], kind)
        r = None
        if directa:
            throttle()
            try:
                r = requests.get(directa, headers=UA, timeout=30)
            except Exception:
                r = None
            if r is not None and r.status_code in (429, 500, 502, 503):
                return "err"
            if r is not None and r.status_code == 404:
                r = None
        if r is None:
            throttle()
            try:
                r = requests.get(task["url"], headers=UA, timeout=30)
            except Exception:
                return "err"
        if r.status_code in (403, 404):
            return "perma"
        if r.status_code != 200:
            return "err"
        if len(r.content) < 200:
            # 200 completo pero diminuto: no es una imagen real (página de
            # error del CDN o fichero vacío). Si el corte hubiera sido de
            # red, requests habría lanzado al leer el cuerpo y caería en el
            # except de err — así que esto jamás mejorará reintentando.
            return "perma"
        try:
            img = Image.open(io.BytesIO(r.content))
            img.load()
        except Exception:
            # 200 completo que PIL no decodifica (original corrupto o formato
            # no soportado): reintentarlo no cambia nada. Evidencia 2026-12-10:
            # shard0 estuvo 118 pasadas reintentando el mismo err=1 y escudos
            # llegó a la pasada 1666 — bucle estéril sin terminación natural.
            return "perma"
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


def run(kind: str, tasks: list[dict], shard_tag: str = "", una_pasada: bool = False) -> None:
    lic_path = OUT / "licencias.jsonl" if not shard_tag else OUT / f"licencias{shard_tag}.jsonl"
    lic_path.parent.mkdir(parents=True, exist_ok=True)
    with open(lic_path, "a", encoding="utf-8") as lic_file:
        # Secuencial a conciencia: el pool de hilos se congelaba de forma
        # reproducible incluso con 20 tareas; la red responde 200 perfectos
        # en secuencial. Paralelismo = procesos independientes por shard.
        #
        # MULTIPASADA (2026-12-10): al terminar la lista se vuelve a empezar
        # en el mismo proceso. Los err transitorios (429/5xx/red) se reintentan
        # así con la sanción de Wikimedia ya decaída, en vez de dormirla por
        # dentro — y relanzar el proceso no repite ninguna zona envenenada
        # porque los skip no cuestan nada y los err no duermen. Los "perma"
        # (404/403) se anotan en memoria y no se vuelven a pedir. El proceso
        # termina solo cuando una pasada entera no baja nada nuevo ni deja
        # err: ahí ya no queda trabajo aprovechable.
        perma = set()
        errseguidos = {}
        pasada = 0
        while True:
            pasada += 1
            t0 = time.time()
            stats = {"ok": 0, "skip": 0, "err": 0, "perma": 0}
            done = 0
            for task in tasks:
                if task["qid"] in perma:
                    continue
                res = fetch_one(task, kind, lic_file)
                if res == "err":
                    errseguidos[task["qid"]] = errseguidos.get(task["qid"], 0) + 1
                    if errseguidos[task["qid"]] >= 8:
                        # Red de seguridad de terminación: un err que sobrevive
                        # 8 pasadas no es transitorio (p. ej. thumbor 500 de un
                        # original roto, que el diseño no deja caer al wiki).
                        # Solo es perma en memoria de este proceso: un relance
                        # futuro lo reintentaría, así que no se pierde nada.
                        perma.add(task["qid"])
                        res = "perma"
                elif res == "perma":
                    perma.add(task["qid"])
                stats[res] += 1
                done += 1
                if done % 100 == 0:
                    rate = done / max(1, time.time() - t0)
                    print(f"[{kind}] p{pasada} {done}/{len(tasks)} ({rate:.1f}/s) ok={stats['ok']} skip={stats['skip']} err={stats['err']} perma={stats['perma']}", flush=True)
            print(f"[{kind}] FIN pasada {pasada}: ok={stats['ok']} skip={stats['skip']} err={stats['err']} perma={stats['perma']} de {len(tasks)}", flush=True)
            if una_pasada or (stats["ok"] == 0 and stats["err"] == 0):
                break
    print(f"[{kind}] FIN: sin trabajo aprovechable tras {pasada} pasada(s)", flush=True)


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
        run(kind, tasks, shard_tag, una_pasada=bool(limite))


if __name__ == "__main__":
    main()
