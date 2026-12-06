#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Harvester de fotos de ENTRENADORES (misma mecánica que harvest_stadiums):
descarga la foto libre de cada entrenador que aparece en los SeasonPacks
(clave `ch` inyectada por export_coaches.py) y la guarda como patrimonio del
proyecto. NO se usa en el juego mientras siga el modo anonimizado (regla del
usuario, decisión pendiente en .devin/estado.md).

Salida:
  public/media/entrenadores/<qid>.webp     (~330-400px, q82; qid como nombre:
                                            sin colisiones ni problemas unicode)
  public/media/entrenadores/licencias.jsonl (atribución por fichero)
  artifacts/media/coaches_miss.json         (caché negativa: sin foto válida)

Fuentes — SOLO vías exactas por qid (sin ambigüedad posible):
  1. Tabla coach_profile de OpenFootballBase (artifacts/openfootballbase/
     coach_profile/*.parquet): trae photo_url/photo_page/photo_license/
     photo_author ya resueltos desde Wikidata. Cubre ~1555 de los ~2320
     entrenadores únicos de los packs. Es la vía principal: descarga directa
     de la miniatura, sin llamadas a la API.
  2. Fallback Wikidata P18 para el resto: wbgetentities por lotes de 50
     (props=claims) -> nombre de fichero Commons -> imageinfo por lotes de 50
     (url|size|mime|extmetadata) -> miniatura. En la práctica la tabla ya está
     sincronizada con P18 (muestra de 50 sin foto: solo 1 con P18), así que
     el rendimiento extra es pequeño pero la vía es exacta y barata.

NO se usa búsqueda en Commons (a diferencia de estadios): medido con
evidencia 2026-12-06 — los personas comparten nombre ("Víctor Muñoz" el
entrenador n.1957 vs el jugador de la selección 2026; "Paco Flores" el
entrenador vs el expresidente de El Salvador) y la regla de tokens en el
título NO los distingue. Una cara equivocada es mucho peor que un estadio
equivocado. Mejor hueco que foto equivocada.

Mismas normas que harvest_media/harvest_stadiums:
  - Ritmo máximo ~1 petición/1.2s (token bucket), reintentos con backoff
    exponencial ante 429/5xx respetando Retry-After.
  - Reanudable: omite entrenadores ya descargados y los de la caché negativa.
  - User-Agent identificado.

Uso: python tools/db/harvest_coaches.py [--limite N] [--reintentar] [--solo texto]
"""

import io
import json
import sys
import threading
import time
import unicodedata
from pathlib import Path

try:
    import requests
except ImportError:
    sys.exit("falta requests: pip install requests")
try:
    from PIL import Image
except ImportError:
    sys.exit("falta Pillow: pip install Pillow")
try:
    import duckdb
except ImportError:
    sys.exit("falta duckdb: pip install duckdb")

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
SEASONS_DIR = ROOT / "public" / "data" / "seasons"
OUT = ROOT / "public" / "media" / "entrenadores"
MISS = ROOT / "artifacts" / "media" / "coaches_miss.json"
PARQUET = ROOT / "artifacts" / "openfootballbase" / "coach_profile" / "*.parquet"
UA = {"User-Agent": "PCF7-Reimagined/1.0 (proyecto personal educativo; contacto: usuario local)"}
WD_API = "https://www.wikidata.org/w/api.php"
COMMONS_API = "https://commons.wikimedia.org/w/api.php"

MIN_INTERVAL = 1.2   # segundos entre inicios de petición
SIDE = 330           # ancho objetivo de la miniatura (256-400 pedido)
MAX_SIDE = 400       # techo del lado largo de la webp final

_lock = threading.Lock()
_last_start = [0.0]


def throttle():
    with _lock:
        now = time.monotonic()
        wait = _last_start[0] + MIN_INTERVAL - now
        if wait > 0:
            time.sleep(wait)
        _last_start[0] = time.monotonic()


def load_coaches() -> list[dict]:
    """Entrenadores únicos de todos los packs, ordenados por visibilidad
    (nº de clubes-temporada en que aparecen: primero los más vistos)."""
    refs: dict[str, int] = {}
    names: dict[str, str] = {}
    for path in sorted(SEASONS_DIR.glob("*.json")):
        try:
            pack = json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            continue
        for club in pack.get("clubs", []):
            ch = club.get("ch")
            if not ch or not ch.get("q"):
                continue
            q = ch["q"]
            refs[q] = refs.get(q, 0) + 1
            names[q] = ch.get("n") or ""
    out = [{"qid": q, "name": names[q], "refs": n} for q, n in refs.items()]
    return sorted(out, key=lambda x: -x["refs"])


def load_table_photos() -> dict[str, dict]:
    """qid -> foto ya resuelta en la tabla coach_profile de OpenFootballBase."""
    import duckdb as dd
    rows = dd.connect().execute(
        f"SELECT coach_qid, photo_url, photo_page, photo_license, photo_author "
        f"FROM read_parquet('{PARQUET.as_posix()}') WHERE photo_url IS NOT NULL"
    ).fetchall()
    out = {}
    for qid, url, page, lic, author in rows:
        if not qid or not url:
            continue
        out[qid] = {
            "url": url.split("?")[0],
            "source": page or "",
            "license": lic or "",
            "author": author or "",
            "title": None,
        }
    return out


def api_get(base: str, params: dict):
    """GET educado con reintentos/backoff (vale para wikidata y commons)."""
    for attempt in range(4):
        throttle()
        try:
            r = requests.get(base, params=params, headers=UA, timeout=40)
        except Exception:
            r = None
        if r is not None and r.status_code == 200:
            try:
                return r.json()
            except ValueError:
                return None
        if r is not None and r.status_code in (429, 500, 502, 503) or r is None:
            ra = 0
            if r is not None:
                try:
                    ra = int(r.headers.get("Retry-After", "0"))
                except (ValueError, AttributeError):
                    ra = 0
            time.sleep(max(ra, 4 * (2 ** attempt)))
        else:
            break
    return None


def chunks(seq: list, n: int):
    for i in range(0, len(seq), n):
        yield seq[i:i + n]


P18_CACHE = ROOT / "artifacts" / "media" / "coaches_p18.json"


def resolve_p18(qids: list[str]) -> dict[str, str]:
    """qid -> nombre de fichero Commons de su P18 (lotes de 50, exacto).
    Cacheado en disco: las tandas del driver arrancan python de cero cada
    ~7 min y sin caché repetían la resolución entera (~100 s de los 420 s
    de presupuesto de la tanda). false = sin P18 (estable a efectos de la
    cosecha; el reintento completo es borrar el fichero)."""
    cache: dict = {}
    if P18_CACHE.exists():
        try:
            cache = json.loads(P18_CACHE.read_text(encoding="utf-8"))
        except Exception:
            cache = {}
    out: dict[str, str] = {}
    por_resolver = []
    for q in qids:
        if q in cache:
            if cache[q]:
                out[q] = cache[q]
        else:
            por_resolver.append(q)
    if not por_resolver:
        return out
    sucio = False
    for batch in chunks(por_resolver, 50):
        data = api_get(WD_API, {
            "action": "wbgetentities", "format": "json",
            "ids": "|".join(batch), "props": "claims",
        })
        if data is None:
            continue  # red caída: no cachear, se reintenta en la próxima tanda
        vistos = set()
        for qid, ent in (data.get("entities") or {}).items():
            vistos.add(qid)
            p18 = (ent.get("claims") or {}).get("P18") or []
            snak = p18[0].get("mainsnak") if p18 else {}
            fn = snak.get("datavalue", {}).get("value") if "datavalue" in snak else None
            if isinstance(fn, str) and not fn.lower().endswith(".svg"):
                cache[qid] = fn
                out[qid] = fn
            else:
                cache[qid] = False
            sucio = True
        if sucio:
            P18_CACHE.parent.mkdir(parents=True, exist_ok=True)
            P18_CACHE.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
    return out


def resolve_imageinfo(filenames: list[str]) -> dict[str, dict]:
    """nombre de fichero -> imageinfo normalizado (lotes de 50 en Commons)."""
    out: dict[str, dict] = {}
    for batch in chunks(filenames, 50):
        titles = "|".join("File:" + fn for fn in batch)
        data = api_get(COMMONS_API, {
            "action": "query", "format": "json", "titles": titles,
            "prop": "imageinfo", "iiprop": "url|size|mime|extmetadata",
            "iiurlwidth": SIDE,
        })
        for page in ((data or {}).get("query") or {}).get("pages", {}).values():
            title = (page.get("title") or "")
            if not title.startswith("File:"):
                continue
            ii = (page.get("imageinfo") or [None])[0]
            if not ii:
                continue
            key = title[5:].replace("_", " ").strip().lower()
            out[key] = {"ii": ii, "title": title}
    return out


def thumb_url(ii: dict) -> str | None:
    """URL de miniatura (misma lógica que estadios: los originales de
    upload.wm.o están penalizados por tasa; las miniaturas pasan por CDN)."""
    tu = (ii.get("thumburl") or "").split("?")[0]
    if tu and "/thumb/" in tu:
        return tu
    base = (ii.get("url") or "").split("?")[0]
    if "/wikipedia/commons/" not in base:
        return None
    name = base.rsplit("/", 1)[-1]
    if not name.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
        return None
    w = int(ii.get("width") or 0)
    tw = next((s for s in (960, 500, 330, 250, 120) if s < w), None)
    if not tw:
        return None
    head = base.replace("/wikipedia/commons/", "/wikipedia/commons/thumb/", 1)
    return f"{head}/{tw}px-{name}"


def cdn_url(url: str) -> str | None:
    """Normaliza cualquier URL de imagen a una MINIATURA en el host
    thumb.wikimedia.org. Hallazgo 2026-12-07: upload.wikimedia.org penaliza
    por tasa TODO lo que servimos (originales siempre, miniaturas a ráfagas)
    con 429 y Retry-After: 600 — un solo original en cabecera de cola quemaba
    la tanda entera (hasta 4×10 min de sleep). El host thumb.wikimedia.org
    sirve las mismas rutas de miniatura sin esa penalización.
      - miniatura (cualquier host)  -> mismo path en thumb.wm.o
      - original upload.wm.o        -> path de miniatura 330px derivado
    Devuelve None si la URL no es reconocible."""
    u = (url or "").split("?")[0]
    if "/wikipedia/commons/thumb/" in u:
        path = u.split("://", 1)[-1].split("/", 1)[-1]  # path sin host ni '/'
        return "https://thumb.wikimedia.org/" + path
    if "/wikipedia/commons/" in u:
        resto = u.split("/wikipedia/commons/", 1)[-1]
        name = resto.rsplit("/", 1)[-1]
        if not name.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
            return None
        return f"https://thumb.wikimedia.org/wikipedia/commons/thumb/{resto}/330px-{name}"
    return None


def download(url: str) -> bytes | None:
    for attempt in range(4):
        throttle()
        try:
            r = requests.get(url, headers=UA, timeout=40)
        except Exception:
            r = None
        if r is not None and r.status_code == 200 and len(r.content) > 200:
            return r.content
        if r is not None and r.status_code in (429, 500, 502, 503) or r is None:
            ra = 0
            if r is not None:
                try:
                    ra = int(r.headers.get("Retry-After", "0"))
                except (ValueError, AttributeError):
                    ra = 0
            # Retry-After de 10 minutos (castigo de upload.wm.o) quema la
            # tanda entera: por encima de 120s se da el ítem por perdido en
            # esta pasada — las tandas siguientes lo reintentan.
            if ra > 120:
                return None
            time.sleep(max(ra, 4 * (2 ** attempt)))
        else:
            break
    return None


def clean_html(s: str) -> str:
    import re
    return re.sub(r"<[^>]+>", "", s or "").strip()


def save_webp(blob: bytes, dest: Path) -> bool:
    try:
        img = Image.open(io.BytesIO(blob))
        img.load()
    except Exception:
        return False
    if max(img.size) > MAX_SIDE:
        img.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
    dest.parent.mkdir(parents=True, exist_ok=True)
    # Escritura atómica: el driver mata el python cada ~7 min y un corte a
    # mitad del save dejaría una webp truncada que la reanudación daría por
    # buena (existe y pesa >100). Se salva a tmp y se renombra.
    tmp = dest.with_suffix(".tmp")
    img.convert("RGB").save(tmp, "WEBP", quality=82)
    import os
    os.replace(tmp, dest)
    return True


def enrich_metadata(fn: str) -> dict:
    """Completa autor/licencia con una consulta imageinfo puntual a Commons.
    La tabla coach_profile a veces trae el autor vacío (~2%): la atribución
    CC exige autor+licencia+fuente, y la página del fichero en Commons los
    tiene siempre. Solo se llama cuando falta alguno (raro)."""
    hits = resolve_imageinfo([fn])
    hit = next(iter(hits.values()), None)
    if not hit:
        return {}
    meta = hit["ii"].get("extmetadata") or {}
    return {
        "license": clean_html((meta.get("LicenseShortName") or {}).get("value", "")),
        "author": clean_html((meta.get("Artist") or {}).get("value", "")),
        "title": hit.get("title"),
    }


def write_license(lic_file, task: dict, extra: dict) -> None:
    # Atribución incompleta en la fuente (autor o licencia vacíos): se
    # intenta enriquecer desde Commons con el nombre del fichero de la URL.
    if (not extra.get("author") or not extra.get("license")) and extra.get("source"):
        import urllib.parse
        fn = urllib.parse.unquote(extra["source"].rsplit("File:", 1)[-1])
        if fn and "/" not in fn:
            enr = enrich_metadata(fn)
            if enr.get("author"):
                extra["author"] = extra.get("author") or enr["author"]
            if enr.get("license"):
                extra["license"] = extra.get("license") or enr["license"]
            if enr.get("title") and not extra.get("title"):
                extra["title"] = enr["title"]
    with _lock:
        lic_file.write(json.dumps({
            "file": f"entrenadores/{task['qid']}.webp",
            "source": extra.get("source", ""),
            "license": extra.get("license", ""),
            "author": extra.get("author", ""),
            "coach": task["name"],
            "qid": task["qid"],
            "commons_title": extra.get("title"),
        }, ensure_ascii=False) + "\n")
        lic_file.flush()


def harvest_one(task: dict, lic_file) -> str:
    """Descarga una foto ya resuelta (task lleva url+licencia o hit imageinfo)."""
    dest = OUT / f"{task['qid']}.webp"
    if dest.exists() and dest.stat().st_size > 100:
        return "skip"
    info = task.get("photo")
    if not info:
        return "miss"
    url = info.get("url")
    if not url:
        # ruta P18: deriva miniatura del imageinfo
        url = thumb_url(info["ii"]) if info.get("ii") else None
    if not url:
        return "miss"
    # Siempre miniatura y por el host no penalizado (ver cdn_url): los
    # originales de upload.wm.o devuelven 429 con Retry-After: 600.
    url = cdn_url(url) or url
    blob = download(url)
    if not blob:
        return "err"
    if not save_webp(blob, dest):
        return "err"
    extra = dict(info)
    if info.get("ii"):
        meta = info["ii"].get("extmetadata") or {}
        extra = {
            "source": info["ii"].get("descriptionurl") or info["ii"].get("url") or "",
            "license": clean_html((meta.get("LicenseShortName") or {}).get("value", "")),
            "author": clean_html((meta.get("Artist") or {}).get("value", "")),
            "title": info.get("title"),
        }
    write_license(lic_file, task, extra)
    print(f"  ok {task['qid']} {task['name']} [{extra.get('license','?')}]", flush=True)
    return "ok"


def main() -> None:
    args = sys.argv[1:]
    limite = next((int(a.split("=", 1)[1]) for a in args if a.startswith("--limite")), 0)
    reintentar = "--reintentar" in args
    solo = next((a.split("=", 1)[1].lower() for a in args if a.startswith("--solo")), None)
    if solo:  # filtro insensible a acentos (cuper matchea Cúper); admite
        # varias subcadenas separadas por coma para verificaciones dirigidas
        solo = ["".join(c for c in unicodedata.normalize("NFD", parte)
                        if unicodedata.category(c) != "Mn").strip()
                for parte in solo.split(",") if parte.strip()]

    coaches = load_coaches()
    print(f"[entrenadores] {len(coaches)} entrenadores únicos en los packs", flush=True)
    table = load_table_photos()
    print(f"[entrenadores] con foto directa en coach_profile: "
          f"{sum(1 for c in coaches if c['qid'] in table)}", flush=True)

    miss = {}
    if MISS.exists() and not reintentar:
        try:
            miss = json.loads(MISS.read_text(encoding="utf-8"))
        except Exception:
            miss = {}

    pending = []
    for c in coaches:
        if solo:
            nm = "".join(x for x in unicodedata.normalize("NFD", (c["name"] or "").lower())
                         if unicodedata.category(x) != "Mn")
            if not any(parte in nm for parte in solo):
                continue
        if c["qid"] in miss:
            continue
        dest = OUT / f"{c['qid']}.webp"
        if dest.exists() and dest.stat().st_size > 100:
            continue
        pending.append(c)
    print(f"[entrenadores] pendientes: {len(pending)} (caché negativa: {len(miss)})", flush=True)

    if limite:
        pending = pending[:limite]

    # Resolución previa en lotes: los que no cubre la tabla van a Wikidata P18.
    sin_tabla = [c for c in pending if c["qid"] not in table]
    p18info: dict[str, dict] = {}
    if sin_tabla:
        t0 = time.time()
        p18 = resolve_p18([c["qid"] for c in sin_tabla])
        print(f"[entrenadores] P18 resueltos: {len(p18)}/{len(sin_tabla)} sin tabla", flush=True)
        if p18:
            infos = resolve_imageinfo(sorted(set(p18.values())))
            for qid, fn in p18.items():
                hit = infos.get(fn.replace("_", " ").strip().lower())
                if hit:
                    p18info[qid] = hit
        print(f"[entrenadores] resolución P18 en {time.time()-t0:.0f}s: "
              f"{len(p18info)} con imageinfo válido", flush=True)

    # Lista final de tareas con la foto ya resuelta (o marcador de miss).
    tasks = []
    for c in pending:
        photo = table.get(c["qid"]) or p18info.get(c["qid"])
        tasks.append({**c, "photo": photo})
    print(f"[entrenadores] a procesar: {len(tasks)}", flush=True)

    OUT.mkdir(parents=True, exist_ok=True)
    MISS.parent.mkdir(parents=True, exist_ok=True)
    stats = {"ok": 0, "skip": 0, "err": 0, "miss": 0}
    t0 = time.time()
    with open(OUT / "licencias.jsonl", "a", encoding="utf-8") as lic_file:
        for i, task in enumerate(tasks):
            t_item = time.time()
            res = harvest_one(task, lic_file)
            if res != "ok":  # los ok ya se imprimen con su licencia; el resto
                # interesa verlo ítem a ítem para diagnosticar atascos
                print(f"  {res} {task['qid']} {task['name']} ({time.time()-t_item:.1f}s)", flush=True)
            if res == "miss":
                miss[task["qid"]] = int(time.time())
                if len(miss) % 10 == 0:
                    MISS.write_text(json.dumps(miss, ensure_ascii=False), encoding="utf-8")
            stats[res] = stats.get(res, 0) + 1
            if (i + 1) % 25 == 0:
                rate = (i + 1) / max(1, time.time() - t0)
                print(f"[entrenadores] {i+1}/{len(tasks)} ({rate:.2f}/s) "
                      f"ok={stats.get('ok',0)} miss={stats.get('miss',0)} err={stats.get('err',0)}", flush=True)
    MISS.write_text(json.dumps(miss, ensure_ascii=False), encoding="utf-8")
    print(f"[entrenadores] FIN: {stats} de {len(tasks)}", flush=True)


if __name__ == "__main__":
    main()
