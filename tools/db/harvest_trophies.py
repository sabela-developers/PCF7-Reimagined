# -*- coding: utf-8 -*-
"""Cosecha de fotos REALES de trofeos desde Wikimedia Commons.

Universo pequeno y curado (a diferencia de jugadores/escudos): una foto por
competicion prestigiosa + genericos por tipo (l1/cp/l2/eu/wc). El riesgo de
falsos positivos se controla exigiendo vocabulario de trofeo en el titulo
del fichero. Salida: artifacts/media/trofeos/<comp>.webp (300px de alto).

Uso: python tools/db/harvest_trophies.py [--muestra]
"""
import io
import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent.parent / "artifacts" / "media" / "trofeos"
OUT.mkdir(parents=True, exist_ok=True)
SIDE = 300
UA = "PCF7Reimagined/1.0 (proyecto fan sin animo de lucro; contacto via GitHub)"

# (codigo de competicion en los packs, busqueda en Commons, tokens exigidos)
# genericos por tipo al final: cualquier comp sin foto cae a su tipo.
CURADO = [
    # — continentales: la cima del museo —
    ("UEFA-CL",    "UEFA Champions League trophy",        ["troph"]),
    ("UEFA-EL",    "UEFA Europa League trophy",           ["troph"]),
    ("UEFA-SC",    "UEFA Super Cup trophy",               ["troph", "cup"]),
    ("UEFA-CWC",   "UEFA Cup Winners Cup trophy",         ["troph", "cup"]),
    ("FIFA-CWC",   "FIFA Club World Cup trophy",          ["troph"]),
    ("CONMEBOL-CL", "Copa Libertadores trophy",           ["troph"]),
    ("AFC-CL",     "AFC Champions League trophy",         ["troph"]),
    # — ligas grandes —
    ("ESP-LL",     "La Liga trophy",                      ["troph", "cup"]),
    ("ENG-PL",     "Premier League trophy",               ["troph"]),
    ("ITA-SA",     "Serie A trophy scudetto",             ["troph", "coppa"]),
    ("DEU-BL",     "Bundesliga Meisterschale",            ["meisterschale", "troph"]),
    ("FRA-L1",     "Ligue 1 trophy Hexagoal",             ["troph", "hexagoal"]),
    ("POR-PL",     "Primeira Liga trophy",                ["troph", "cup"]),
    ("NED-ED",     "Eredivisie trophy",                   ["troph", "schaal"]),
    ("ARG-PD",     "Copa Campeonato trophy Argentina football", ["troph", "copa"]),
    ("BRA-SA",     "Brasileirao trophy",                  ["troph", "taça", "taca"]),
    # — copas grandes —
    ("ESP-CDR",    "Copa del Rey trophy",                 ["troph", "copa"]),
    ("ENG-FAC",    "FA Cup trophy",                       ["troph", "cup"]),
    ("DEU-DFB",    "DFB-Pokal trophy",                    ["pokal", "troph"]),
    ("ITA-CI",     "Coppa Italia trophy",                 ["troph", "coppa"]),
    ("FRA-CDF",    "Coupe de France trophy",              ["troph", "coupe"]),
    # — genericos por tipo (fallback de cualquier competicion sin foto) —
    ("GEN-l1",     "football league championship trophy", ["troph"]),
    ("GEN-cp",     "football cup trophy silver",          ["troph", "cup"]),
    ("GEN-eu",     "european football cup trophy",        ["troph", "cup"]),
    ("GEN-wc",     "football world cup trophy club",      ["troph"]),
]


def norm(s: str) -> str:
    import unicodedata
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(c for c in s if unicodedata.category(c) != "Mn")


def api_get(params: dict):
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    for intento in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:
            print(f"  [api] intento {intento + 1} fallo: {e}")
            time.sleep(6 + intento * 8)
    return None


def search_trophy(query: str, tokens: list[str]):
    """Primer candidato cuyo titulo lleva vocabulario de trofeo."""
    params = {
        "action": "query", "format": "json", "generator": "search",
        "gsrsearch": query, "gsrnamespace": 6, "gsrlimit": 10,
        "prop": "imageinfo", "iiprop": "url|size|mime", "iiurlwidth": SIDE,
    }
    data = api_get(params)
    pages = (data or {}).get("query", {}).get("pages") or {}
    for p in sorted(pages.values(), key=lambda x: x.get("index", 99)):
        title = p.get("title") or ""
        low = norm(title)
        if not any(t in low for t in tokens):
            continue
        if any(bad in low for bad in ("logo", "svg", "map", "diagram", "illustration", "drawing")):
            continue
        ii = (p.get("imageinfo") or [{}])[0]
        mime = ii.get("mime") or ""
        if not mime.startswith("image/") or mime.endswith("svg+xml"):
            continue
        if (ii.get("width") or 0) < 200:
            continue
        return p, ii
    return None, None


def download(url: str) -> bytes | None:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=40) as r:
            return r.read()
    except Exception:
        return None


def convert(raw: bytes) -> bytes | None:
    try:
        from PIL import Image
    except ImportError:
        return raw
    im0 = Image.open(io.BytesIO(raw))
    # el alpha es ORO para la sala de trofeos: los PNG de Commons suelen ser
    # recortes transparentes y el museo necesita la pieza flotando en la
    # penumbra del nicho, no un rectangulo negro — webp lo preserva
    tiene_alpha = im0.mode in ("RGBA", "LA", "PA") or "transparency" in im0.info
    img = im0.convert("RGBA" if tiene_alpha else "RGB")
    if img.height > SIDE:
        w = round(img.width * SIDE / img.height)
        img = img.resize((w, SIDE), Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, "WEBP", quality=88)
    return buf.getvalue()


def main() -> None:
    muestra = "--muestra" in sys.argv
    lic = open(OUT / "_licencias.jsonl", "a", encoding="utf-8")
    ok = fallos = 0
    for comp, query, tokens in CURADO:
        destino = OUT / f"{comp}.webp"
        if destino.exists() and not muestra:
            print(f"[skip] {comp}: ya existe")
            ok += 1
            continue
        p, ii = search_trophy(query, tokens)
        if not p:
            print(f"[miss] {comp}: sin candidato para '{query}'")
            fallos += 1
            continue
        raw = download(ii.get("thumburl") or ii.get("url") or "")
        if not raw:
            print(f"[miss] {comp}: descarga fallo")
            fallos += 1
            continue
        webp = convert(raw)
        destino.write_bytes(webp)
        lic.write(json.dumps({"comp": comp, "file": p.get("title"), "url": ii.get("descriptionurl")}) + "\n")
        print(f"[ok] {comp}: {p.get('title')}")
        ok += 1
        time.sleep(2.5)
        if muestra and ok >= 3:
            break
    lic.close()
    print(f"[trofeos] {ok} ok, {fallos} fallos -> {OUT}")


if __name__ == "__main__":
    main()
