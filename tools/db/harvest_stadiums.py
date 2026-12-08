#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Harvester de fotos de ESTADIOS (petición expresa del usuario): busca en
Wikimedia Commons la mejor foto libre de cada estadio que aparece en los
SeasonPacks y la guarda como patrimonio del proyecto. NO se usa en el juego
mientras siga el modo anonimizado (regla del usuario).

Salida:
  public/media/estadios/<slug>.webp     (~800px, q82)
  public/media/estadios/licencias.jsonl (atribución por fichero)
  artifacts/media/estadios_miss.json    (caché negativa: sin foto válida)

Mismas normas que harvest_media.py:
  - Ritmo máximo ~1 petición/segundo GLOBAL (token bucket), reintentos con
    backoff exponencial ante 429/5xx respetando Retry-After.
  - Reanudable: omite estadios ya descargados y los de la caché negativa.
  - User-Agent identificado.

Anti falsos positivos (mejor hueco que foto equivocada):
  - El título del fichero candidato debe contener TODOS los tokens
    significativos del nombre del estadio (normalizados, sin acentos,
    stopwords fuera: estadio/stadium/stadion/de/el/municipal...).
  - Se descartan logos, planos, mapas, diagramas y renders.
  - San Mamés, Santiago Bernabéu y Camp Nou se verifican a mano en el log.

Endurecimiento 2026-12-07 (tras la auditoría de FP: cruce masivo de
homónimos — Leipzig/Salzbourg, Sfântu Gheorghe/Botoșani, ilustración de
Yeda en 3 'Central Stadium' ex-soviéticos):
  - RECHAZO DURO de candidatos con ciudad ajena del universo en posición
    de evidencia del título (paréntesis/coma/cola), fuera de contexto de
    partido, salvo metro-anidación <50 km — la misma regla exacta con que
    audit_estadios.py juzga lo ya cosechado (stadium_geo.py compartido).
  - Si el nombre del estadio es homónimo empírico en los packs (mismo
    conjunto de tokens significativos en varias ciudades), el título DEBE
    mencionar la ciudad (o exónimo plegado): el fallback sin ciudad solo
    vale para nombres únicos.
  - BAD_TITLE += illustration/signage/maquette (colaron la ilustración
    de Yeda y el cartel de obras de Brisbane).

Uso: python tools/db/harvest_stadiums.py [--limite N] [--reintentar] [--solo texto]
"""

import io
import json
import sys
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import stadium_geo
from stadium_geo import norm, sig_tokens, STOPWORDS, city_in_title  # re-exportados para audit/index

try:
    import requests
except ImportError:
    sys.exit("falta requests: pip install requests")
try:
    from PIL import Image
except ImportError:
    sys.exit("falta Pillow: pip install Pillow")

HERE = Path(__file__).resolve().parent
SEASONS_DIR = HERE.parent.parent / "public" / "data" / "seasons"
OUT = HERE.parent.parent / "public" / "media" / "estadios"
MISS = HERE.parent.parent / "artifacts" / "media" / "estadios_miss.json"
FP_TITLES = HERE.parent.parent / "artifacts" / "media" / "estadios_fp_titles.json"

# Lista negra de pares (nombre|ciudad -> títulos Commons probados como FP
# para ese estadio). La escribe purge_estadios.py en cada purga. Sin ella
# la recosecha deliberada re-traía la MISMA foto equivocada cuando el
# título no delataba nada rechazable por las reglas geo (Mandala krida:
# purgada en el piso 2 y recosechada intacta horas después — el título
# no menciona ninguna ciudad y 'mandala' casa los tokens del nombre).
# Se carga perezosa una vez por proceso; la batería la inyecta en
# sintético pisando _FP_CACHE.
_FP_CACHE: "dict | None" = None


def fp_blacklist() -> dict:
    global _FP_CACHE
    if _FP_CACHE is None:
        try:
            _FP_CACHE = json.loads(FP_TITLES.read_text(encoding="utf-8")) if FP_TITLES.exists() else {}
        except Exception:
            _FP_CACHE = {}
    return _FP_CACHE


UA = {"User-Agent": "PCF7-Reimagined/1.0 (proyecto personal educativo; contacto: usuario local)"}
API = "https://commons.wikimedia.org/w/api.php"

MIN_INTERVAL = 1.2   # segundos entre inicios de petición (global)
SIDE = 800           # lado largo de la webp
MIN_WIDTH = 500      # descartamos minis

_lock = threading.Lock()
_last_start = [0.0]


def throttle():
    with _lock:
        now = time.monotonic()
        wait = _last_start[0] + MIN_INTERVAL - now
        if wait > 0:
            time.sleep(wait)
        _last_start[0] = time.monotonic()


def slugify(name: str, city: str) -> str:
    base = "-".join(norm(name).split()) or "estadio"
    cc = "-".join(norm(city).split())
    slug = f"{base}__{cc}" if cc else base
    return slug[:110]


def load_stadiums() -> dict[str, dict]:
    """(nombre+ciudad) deduplicado de todos los packs, con cuántas veces
    aparece (para procesar primero los más visibles)."""
    acc: dict[tuple[str, str], int] = {}
    for path in sorted(SEASONS_DIR.glob("*.json")):
        try:
            pack = json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            continue
        for club in pack.get("clubs", []):
            st = (club.get("stadium") or "").strip()
            if len(st) < 4:
                continue
            key = (st, (club.get("city") or "").strip())
            acc[key] = acc.get(key, 0) + 1
    out = {}
    slugs: dict[str, int] = {}
    for (name, city), n in acc.items():
        slug = slugify(name, city)
        if slug in slugs:  # colisión improbable: sufijo determinista
            slugs[slug] += 1
            slug = f"{slug}-{slugs[slug]}"
        else:
            slugs[slug] = 1
        out[f"{name}|{city}"] = {"name": name, "city": city, "slug": slug, "refs": n}
    return dict(sorted(out.items(), key=lambda kv: -kv[1]["refs"]))


def api_get(params: dict):
    """GET educado a la API de Commons con reintentos/backoff."""
    for attempt in range(4):
        throttle()
        try:
            r = requests.get(API, params=params, headers=UA, timeout=40)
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


BAD_TITLE = ("logo", "mapa", "map ", "plano", "diagram", "seating", "svg",
             "render", "esquema", "aerial view of construction", "ticket",
             # endurecimiento 2026-12-07: colaron la ILUSTRACIÓN de Yeda en 3
             # 'Central Stadium' ex-soviéticos y el cartel de obras de
             # Brisbane en Victoria Park — no son fotos del estadio
             "illustration", "signage", "maquette",
             # endurecimiento 2026-12-07 (pieza 1 de recosecha): los DOS
             # únicos títulos con 'footpath' de toda la colección (1059)
             # eran fotos de PROXIMIDAD sin recinto (geograph.org.uk:
             # senderos que pasan CERCA del estadio) — coste retroactivo
             # demostrado 0 aciertos; la palabra nunca es sujeto de una
             # foto de estadio
             "footpath")

# Palabras-recinto: evidencia de que el fichero trata el LUGAR. Cuando el
# equipo se llama como su estadio (Red Bull Arena / club Red Bull), los
# tokens del nombre casan en títulos de PARTIDO ('FC Red Bull Salzburg
# gegen Wolfsberger AC') que son fotos de acción/tifos, no vistas del
# estadio — coló una coreografía de ultras como 'foto del estadio' de
# Salzbourg en el piloto de recosecha (2026-12-07). Regla: si el título
# lleva marcador de partido y NINGUNA palabra-recinto, es documentación
# del evento y se rechaza; las vistas pre-partido se salvan porque suelen
# mencionar el recinto ('Camp nou before ... match of 2012' tiene 'camp').
VENUE_WORDS = ("stadium", "stadion", "stadio", "stade", "estadio", "estadi",
               "estádio", "stadionul", "stadions", "arena", "camp", "campo",
               "campin", "park", "parc", "parque", "ground", "field",
               "coliseum", "pabellon", "olimpico", "olympic", "olympia",
               "municipal")


def es_titulo_de_partido(stem: str) -> bool:
    """¿el stem es documentación de un partido sin mencionar el recinto?
    ('FC X gegen Y (fecha)', 'X vs Y 2024') — foto de acción/tifo, no del
    estadio. El marcador se busca con espacios sobre el stem normalizado,
    reutilizando los MATCH_MARKERS de stadium_geo."""
    low = " " + norm(stem) + " "
    if not any(mk in low for mk in stadium_geo.MATCH_MARKERS):
        return False
    return not any(" " + w + " " in low for w in VENUE_WORDS)


# Aliases curados de recintos cuyo nombre oficial en los datos no es el
# nombre conocido en Commons (evidencia 2026-12-07: el Maracana se esconde
# tras 'Estadio Jornalista Mario Filho', El Madrigal tras 'la Ceramica').
ALIASES = {
    'jornalista mario filho': ['maracana'],
    'la ceramica': ['el madrigal', 'madrigal villarreal'],
    'abanca riazor': ['riazor'],
    'mallorca son moix': ['son moix'],
    'olimpiyskiy national sports complex': ['olimpiyskiy kiev', 'nsc olimpiyskiy'],
}



# Tokens genéricos de recinto en cualquier idioma: no discriminan nada por
# si solos. Evidencia 2026-12-08 (muestra post-validaciones): Stadiumi
# "Laci" dejo caer 'laci' en el leave-one-out y la variante ['stadiumi']
# caso con el estadio Adem Jashari de Mitrovica — un recinto DISTINTO.
GENERIC_TOKENS = set("""
stadium stadio stadion stade estadio estadi stadiumi stadyumu stadionul
stadions stadiona municipal municipio city ciudad arena park parc parque
ground field campo campin camp nou coliseum olimpico olympic olympia
""".split())


def es_variante_util(resto: list[str]) -> bool:
    """¿la variante reducida conserva al menos un token DISTINTIVO?
    Si todo lo que queda es vocabulario genérico de recinto, la consulta
    casa cualquier estadio del idioma — peor que nada."""
    return any(t not in GENERIC_TOKENS for t in resto)

def variantes_nombre(name: str, city: str = "") -> list[tuple[str, list[str]]]:
    """Cascada de (texto de consulta, tokens de validacion) de mas especifica
    a menos. El envenenamiento por patrocinador queda cubierto con
    leave-one-out: 'abanca riazor' -> ['riazor'] pasa a ser una variante
    valida, pero solo si el token superviviente es distintivo (len>=5) —
    nunca se reduce a un token generico corto."""
    toks = sig_tokens(name)
    out: list[tuple[str, list[str]]] = [(name, toks)]
    vistos = {tuple(toks)}
    city_toks = set(norm(city).split()) if city else set()
    for i in range(len(toks)):
        resto = toks[:i] + toks[i + 1:]
        if not resto or tuple(resto) in vistos:
            continue
        # una variante que se reduce al nombre de la ciudad no discrimina
        # nada (todo lo de la ciudad lo pasa): fuera
        if all(t in city_toks for t in resto):
            continue
        if any(len(t) >= 5 for t in resto) and es_variante_util(resto):
            vistos.add(tuple(resto))
            out.append((" ".join(resto), resto))
    low = norm(name)
    for pat, als in ALIASES.items():
        if pat in low:
            for a in als:
                toks_a = [t for t in norm(a).split() if len(t) > 2]
                if toks_a and tuple(toks_a) not in vistos:
                    vistos.add(tuple(toks_a))
                    out.append((a, toks_a))
    return out



def tokens_en_titulo(tokens: list[str], low: str) -> bool:
    """Todos los tokens aparecen en el titulo normalizado, con tolerancia a
    la inflexion: un token largo vale si el titulo contiene su forma sin la
    ultima letra ('poljudu' casa 'Poljud', croata; 'campin' casa 'campin')."""
    for t in tokens:
        if t in low:
            continue
        if len(t) >= 5 and t[:-1] in low:
            continue
        return False
    return True



# Vocabulario de recinto para la evidencia de CATEGORÍAS del fichero
# (especificacion de evidencia, ROADMAP: la validacion fuerte no la dan los
# tokens del titulo sino la evidencia del archivo — sus categorias en
# Commons). Un fichero de estadio de verdad esta casi siempre colgado de
# una categoria con vocabulario de recinto o de club de futbol; el
# telescopio Webb ('Webb's First Deep Field', FP demostrado en la muestra
# 2026-12-08) esta colgado de categorias de astronomia: cero evidencia.
CAT_VENUE = ("stadium", "stadion", "stadio", "stade", "estadio", "arena",
             "football venue", "soccer venue", "sports venue", "venue",
             "football club", "f.c.", "fc ", "ballpark")


def evidencia_categorias(page: dict) -> tuple[bool, bool]:
    """(hay_categorias, evidencia_recinto) del fichero: la primera dice si
    Commons tiene categorias colgadas del archivo; la segunda si alguna
    afirma vocabulario de recinto/deporte de equipo."""
    cats = page.get("categories") or []
    if not cats:
        return False, False
    hay = False
    for c in cats:
        lowc = norm(c.get("title") or "")
        if any(v in lowc for v in CAT_VENUE):
            hay = True
            break
    return True, hay

def pick_candidate(pages: list[dict], tokens: list[str], name: str, city: str,
                   uni: "stadium_geo.UniversoGeo", reducida: bool = False) -> dict | None:
    """Primer candidato (ranking de Commons) que supera la validación.

    Endurecimiento 2026-12-07 (misma regla exacta que audit_estadios.py):
      - si el título menciona la ciudad propia (token o exónimo plegado),
        el candidato es bueno aunque arrastre ruido metro/rival (Zapopan⊂
        Guadalajara, 'Bastia' como equipo visitante): la foto afirma ser
        del sitio correcto — se acepta ANTES de mirar ciudades ajenas;
      - si no, rechazo duro cuando lleva una ciudad AJENA del universo en
        posición de evidencia (paréntesis/coma/cola) fuera de contexto de
        partido, salvo metro-anidación <50 km (Leipzig para Salzbourg,
        Rousse para Lubiméts);
      - si el nombre es homónimo empírico en los packs, el título DEBE
        mencionar la ciudad propia: el fallback sin ciudad es exactamente
        como se cruzaron los homónimos;
      - endurecimiento 2026-12-07 (pieza 2 de recosecha): lo mismo cuando
        el nombre no lleva autodesambiguación por ser todo él tokens
        ex-soviéticos de serie (sin_autodesambiguacion) — n=5/28 FP
        interurbanos demostrados en la clase, con la ciudad ajena en
        cabecera del título donde la regla de evidencia no mira;
      - nombres únicos: fallback sin ciudad permitido (SIN_SEÑAL razonable).
    """
    best_fallback = None
    homonimo = uni.es_homonimo(name) if uni else False
    exige_ciudad = homonimo or stadium_geo.sin_autodesambiguacion(name)
    vetados = set((fp_blacklist().get(f"{name}|{city}") or []))
    for p in pages:
        title = p.get("title") or ""
        if title in vetados:
            continue  # par probado como FP en una purga anterior: nunca vuelve
        low = norm(title)
        if any(bad in low for bad in BAD_TITLE):
            continue
        if es_titulo_de_partido(stadium_geo.stem_of(title)):
            continue
        ii = (p.get("imageinfo") or [{}])[0]
        mime = ii.get("mime") or ""
        if not mime.startswith("image/") or mime.endswith("svg+xml"):
            continue
        if (ii.get("width") or 0) < MIN_WIDTH:
            continue
        if not tokens_en_titulo(tokens, low):
            continue
        # desajuste de deporte: el recinto del titulo es de OTRO deporte
        # (evidencia 2026-12-08: colo 'Fengtai Softball Field' como estadio
        # de futbol de Pekin — softball/baseball jamas comparten geometria
        # con un campo de futbol; rugby/cricket se dejan porque los
        # multiusos reales si los comparten)
        if any(sp in low for sp in ("softball", "baseball")):
            continue
        if reducida and not any(vw in low for vw in VENUE_WORDS):
            continue  # variante relajada: exige evidencia de recinto en el titulo
        # evidencia del ARCHIVO para variantes relajadas: si el fichero
        # tiene categorias colgadas y NINGUNA afirma recinto/deporte, la
        # cascada de tokens del titulo no basta — asi cuelan telescopios
        # ('first'+'field' en 'Webb's First Deep Field') y depositos de
        # petroleo. Sin categorias no hay evidencia negativa: se sigue el
        # criterio del titulo (no se castiga la categorizacion perezosa).
        if reducida:
            hay_cat, cat_venue = evidencia_categorias(p)
            if hay_cat and not cat_venue:
                continue
        # preferencia: el título menciona también la ciudad (o su exónimo)
        if city_in_title(title, city):
            return p
        if uni and uni.foreign_en_evidencia(title, name, city):
            continue
        if exige_ciudad:
            continue
        if best_fallback is None:
            best_fallback = p
    return best_fallback


def search_photo(name: str, city: str, uni: "stadium_geo.UniversoGeo") -> dict | None:
    """Cascada variantes x formas de consulta. Rehecho 2026-12-07 tras la
    evidencia de la recosecha (22/446): las consultas entrecomilladas de
    frase exacta devolvian CERO aun existiendo la foto ('Imagen Estadio
    Martinez Valero (2018).jpg' no es la frase exacta) y la puerta de
    tokens completos rechazaba las fotos buenas cuando el nombre lleva
    patrocinador ('abanca' no esta en 'Riazor Stadium.jpg'). Ahora:
      - consultas difusas SIN comillas (Commons rankea los exactos arriba
        de todas formas; la precision la da la validacion, no la consulta);
      - cascada de variantes del nombre (leave-one-out antipatrocinador y
        aliases curados), cada una con sus propios tokens de validacion;
      - las validaciones duras (titulo malo, partido, mime, ancho, ciudad
        ajena en evidencia, homonimos) son EXACTAMENTE las mismas.
    Una llamada a la API por forma; se para en el primer candidato valido."""
    ncity = " ".join(t for t in norm(city).split() if len(t) > 2)
    variantes = variantes_nombre(name, city)
    completa = variantes[0][1] if variantes else []
    for query_text, tokens in variantes:
        formas = [f"{query_text} stadium", query_text]
        if ncity:
            formas.append(f"{query_text} {ncity}")
        for forma in formas:
            params = {
                "action": "query", "format": "json", "generator": "search",
                "gsrsearch": forma, "gsrnamespace": 6, "gsrlimit": 12,
                "prop": "imageinfo|categories", "cllimit": "max",
                "iiprop": "url|size|mime|extmetadata",
                "iiurlwidth": SIDE,
            }
            data = api_get(params)
            pages = (data or {}).get("query", {}).get("pages") or {}
            ordered = sorted(pages.values(), key=lambda x: x.get("index", 99))
            hit = pick_candidate(ordered, tokens, name, city, uni, reducida=(tokens != completa))
            if hit:
                return hit
    return None


def thumb_url(ii: dict, side: int) -> str | None:
    """URL de miniatura a ~side px. Si la API no trajo thumburl (original
    más estrecho que side), se deriva a mano: los ORIGINALES de upload.wm.o
    están penalizados por tasa (429 persistente) pero las miniaturas pasan
    por la CDN. A ancho original-1 el thumb siempre se puede generar."""
    tu = (ii.get("thumburl") or "").split("?")[0]
    # OJO: cuando el original es más estrecho que side, la API pone en
    # thumburl la URL DEL ORIGINAL (no escala). Solo vale si es miniatura real.
    if tu and "/thumb/" in tu:
        return tu
    base = (ii.get("url") or "").split("?")[0]
    if "/wikipedia/commons/" not in base:
        return None
    name = base.rsplit("/", 1)[-1]
    if not name.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
        return None
    # Original más estrecho que side: thumbor solo genera anchos ESTÁNDAR
    # (política 2025: 20/40/60/120/250/330/500/960/1280/1920/3840) y nunca
    # por encima del original. Se toma el mayor estándar por debajo del ancho.
    w = int(ii.get("width") or 0)
    tw = next((s for s in (960, 500, 330, 250, 120) if s < w), None)
    if not tw:
        return None
    head = base.replace("/wikipedia/commons/", "/wikipedia/commons/thumb/", 1)
    return f"{head}/{tw}px-{name}"


def cdn_url(url: str) -> str | None:
    """Normaliza cualquier URL de imagen a una MINIATURA en el host
    thumb.wikimedia.org. Hallazgo 2026-12-07 (portado de harvest_coaches):
    upload.wikimedia.org penaliza por tasa TODO lo que servimos (originales
    siempre, miniaturas a ráfagas) con 429 y Retry-After: 600 — un solo
    original en cabecera de cola quemaba la tanda entera (todas las tandas
    de la noche 2026-12-06/07 murieron por timeout con 4-35 fotos cada una).
    El host thumb.wikimedia.org sirve las mismas rutas de miniatura sin esa
    penalización.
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


def harvest_one(task: dict, lic_file, uni) -> str:
    dest = OUT / f"{task['slug']}.webp"
    if dest.exists() and dest.stat().st_size > 100:
        return "skip"
    hit = search_photo(task["name"], task["city"], uni)
    if not hit:
        return "miss"
    ii = (hit.get("imageinfo") or [{}])[0]
    url = thumb_url(ii, SIDE)
    # Todo se descarga como miniatura del host thumb.wm.o (sin penalización
    # de tasa); los originales/thumb de upload.wm.o queman la tanda con
    # Retry-After: 600 (hallazgo 2026-12-07, ver cdn_url).
    url = cdn_url(url) if url else None
    if not url:
        return "miss"
    blob = download(url)
    if not blob:
        return "err"
    try:
        img = Image.open(io.BytesIO(blob))
        img.load()
    except Exception:
        return "err"
    if max(img.size) > SIDE:
        img.thumbnail((SIDE, SIDE), Image.LANCZOS)
    dest.parent.mkdir(parents=True, exist_ok=True)
    # Escritura atómica: el driver mata el python cada ~7 min y un corte a
    # mitad del save dejaría una webp truncada que la reanudación daría por
    # buena (existe y pesa >100). Se salva a tmp y se renombra.
    import os
    tmp = dest.with_suffix(".tmp")
    img.convert("RGB").save(tmp, "WEBP", quality=82)
    os.replace(tmp, dest)
    meta = ii.get("extmetadata") or {}
    lic = clean_html((meta.get("LicenseShortName") or {}).get("value", ""))
    author = clean_html((meta.get("Artist") or {}).get("value", ""))
    src = ii.get("descriptionurl") or ii.get("url") or ""
    with _lock:
        lic_file.write(json.dumps({
            "file": f"estadios/{task['slug']}.webp", "source": src,
            "license": lic, "author": author,
            "stadium": task["name"], "city": task["city"],
            "commons_title": hit.get("title"),
        }, ensure_ascii=False) + "\n")
        lic_file.flush()
    print(f"  ok {task['slug']} <- {hit.get('title')} [{lic}]", flush=True)
    return "ok"


def main() -> None:
    args = sys.argv[1:]
    limite = next((int(a.split("=", 1)[1]) for a in args if a.startswith("--limite")), 0)
    reintentar = "--reintentar" in args
    solo = next((a.split("=", 1)[1].lower() for a in args if a.startswith("--solo")), None)

    stadiums = load_stadiums()
    print(f"[estadios] {len(stadiums)} estadios únicos en los packs", flush=True)
    # Universo geo compartido con audit_estadios.py: homonimia empírica,
    # ciudades ajenas en evidencia y metro-anidación (endurecimiento 2026-12-07).
    uni = stadium_geo.UniversoGeo(HERE.parent.parent, stadiums)
    print(f"[estadios] universo geo: {len(uni.tokfreq)} tokens de ciudad, "
          f"{len(uni.homonymous_sets)} nombres homónimos", flush=True)
    miss = {}
    if MISS.exists() and not reintentar:
        try:
            miss = json.loads(MISS.read_text(encoding="utf-8"))
        except Exception:
            miss = {}

    tasks = []
    for key, info in stadiums.items():
        if solo and solo not in key.lower():
            continue
        if key in miss:
            continue
        dest = OUT / f"{info['slug']}.webp"
        if dest.exists() and dest.stat().st_size > 100:
            continue
        tasks.append(info)
    if limite:
        tasks = tasks[:limite]
    print(f"[estadios] pendientes: {len(tasks)} (cache negativa: {len(miss)})", flush=True)

    OUT.mkdir(parents=True, exist_ok=True)
    MISS.parent.mkdir(parents=True, exist_ok=True)
    stats = {"ok": 0, "skip": 0, "err": 0, "miss": 0}
    t0 = time.time()
    with open(OUT / "licencias.jsonl", "a", encoding="utf-8") as lic_file:
        for i, task in enumerate(tasks):
            res = harvest_one(task, lic_file, uni)
            if res == "miss":
                miss[f"{task['name']}|{task['city']}"] = int(time.time())
                if len(miss) % 10 == 0:
                    MISS.write_text(json.dumps(miss, ensure_ascii=False), encoding="utf-8")
            stats[res] = stats.get(res, 0) + 1
            if (i + 1) % 25 == 0:
                rate = (i + 1) / max(1, time.time() - t0)
                print(f"[estadios] {i+1}/{len(tasks)} ({rate:.2f}/s) ok={stats.get('ok',0)} miss={stats.get('miss',0)} err={stats.get('err',0)}", flush=True)
    MISS.write_text(json.dumps(miss, ensure_ascii=False), encoding="utf-8")
    print(f"[estadios] FIN: {stats} de {len(tasks)}", flush=True)


if __name__ == "__main__":
    main()
