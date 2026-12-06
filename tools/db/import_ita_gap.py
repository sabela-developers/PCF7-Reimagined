#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Cierre del GAP de datos Serie A 2000/01 y 2001/02 (spec ROADMAP 'Gap datos').

Italia es la unica liga grande sin esas dos temporadas: la extraccion upstream
no tiene las plantillas bajo ITA-SA (los 6-7 grandes salen mal etiquetados
como ITA-L1 'Italy, other divisions' y el resto no esta). Este script:

  1. Recupera de enwiki las paginas de temporada por club
     ('2000-01 Atalanta BC season' etc.) listadas en la categoria
     'Italian football clubs <aaaa> season', con cache reanudable en disco
     y backoff paciente (convive con el harvester de estadios: Wikimedia
     estrangula por IP a nivel global).
  2. Parsea las plantillas {{Fs player|no=|pos=|nat=|name=}} (mini-parser de
     templates que respeta pipes dentro de [[enlaces|pipe]]).
  3. Resuelve qids con la tabla entity_wiki de OpenFootballBase (lang+title),
     sin necesidad de red.
  4. Extrae del upstream las filas ITA-L1 de los grandes ya parseadas
     (Roma con Batistuta/Totti etc.) y las reetiqueta como ITA-SA.
  5. Emite tools/db/squads_ita_gap.json con, por temporada:
       - participants: los 18 clubes reales (titulos upstream) — alimentan la
         reconstruccion por career de import_enriched para clubes sin pagina;
       - squads: plantillas por club en el formato crudo de la tabla squad
         (position GK/DF/MF/FW, antes del POS_MAP).

import_enriched.py fusiona este fichero si existe (ver GAP_FILE alli).

Uso: python tools/db/import_ita_gap.py [--offline] [--reintentar]
  --offline    no descarga nada; usa solo la cache (iterar el parser)
  --reintentar re-descarga incluso lo cacheado
"""

import json
import re
import sys
import time
import unicodedata
from pathlib import Path

import duckdb
import requests

HERE = Path(__file__).resolve().parent
DATA = HERE.parent.parent / "artifacts" / "openfootballbase"
CACHE = HERE.parent.parent / "artifacts" / "ita_gap"
OUT = HERE / "squads_ita_gap.json"

UA = {"User-Agent": "PCF7-Reimagined/1.0 (proyecto personal educativo; contacto: usuario local)"}
API = "https://en.wikipedia.org/w/api.php"
MIN_INTERVAL = 2.0   # cortesia: convive con el harvester de estadios
_last = [0.0]

# Participantes REALES de la Serie A (verdad historica inmutable), con el
# titulo canonico del club en la tabla club de OpenFootballBase.
SERIE_A = {
    "2000-01": [
        "Atalanta BC", "AS Bari", "Bologna FC 1909", "Brescia Calcio",
        "ACF Fiorentina", "Inter Milan", "Juventus FC", "SS Lazio",
        "US Lecce", "AC Milan", "SSC Napoli", "Parma FC",
        "AC Perugia Calcio", "AS Reggina 1914", "AS Roma", "Udinese Calcio",
        "Hellas Verona F.C.", "LR Vicenza",
    ],
    "2001-02": [
        "Atalanta BC", "Bologna FC 1909", "Brescia Calcio", "AC ChievoVerona",
        "ACF Fiorentina", "Inter Milan", "Juventus FC", "SS Lazio",
        "US Lecce", "AC Milan", "Parma FC", "AC Perugia Calcio",
        "S.S.D. Piacenza Calcio 1919", "AS Roma", "Torino F.C.", "Udinese Calcio",
        "Venezia F.C.", "Hellas Verona F.C.",
    ],
}

# Palabras que se ignoran al casar el nombre del club con el titulo de la
# pagina de temporada enwiki (que no sigue el titulo canonico).
CLUB_NOISE = {
    "ac", "afc", "as", "ss", "ssc", "us", "fc", "calcio", "ssd", "1909",
    "1914", "1919", "bc", "f", "c", "lr", "s", "d", "u",
}


def throttle():
    now = time.monotonic()
    wait = _last[0] + MIN_INTERVAL - now
    if wait > 0:
        time.sleep(wait)
    _last[0] = time.monotonic()


def api_get(params: dict, offline: bool, api: str = API):
    """GET paciente a enwiki/itwiki: backoff largo ante 429 (Wikimedia
    estrangula por IP globalmente a causa del harvester; las pocas peticiones
    de este scraper acaban pasando)."""
    if offline:
        return None
    for attempt in range(7):
        throttle()
        try:
            r = requests.get(api, params=params, headers=UA, timeout=40)
        except Exception:
            r = None
        if r is not None and r.status_code == 200:
            try:
                return r.json()
            except ValueError:
                return None
        if r is not None and r.status_code == 429 or r is None:
            ra = 0
            if r is not None:
                try:
                    ra = int(r.headers.get("Retry-After", "0"))
                except (ValueError, AttributeError):
                    ra = 0
            wait = max(ra, 6 * (2 ** attempt))
            print(f"    [wiki] 429/timeout, esperando {wait}s", flush=True)
            time.sleep(wait)
        else:
            break
    return None


API_IT = "https://it.wikipedia.org/w/api.php"


def norm(s: str) -> str:
    s = unicodedata.normalize("NFD", (s or "").lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9 ]", "", s)


def club_tokens(title: str) -> set:
    return {t for t in norm(title).split() if t and t not in CLUB_NOISE and len(t) > 1}


def cache_path(title: str, lang: str = "en") -> Path:
    slug = re.sub(r"[^A-Za-z0-9]+", "_", title)[:120]
    return CACHE / "wiki" / f"{lang}__{slug}.json"


def fetch_wikitext(title: str, offline: bool, reintentar: bool,
                   api: str = API, lang: str = "en") -> str | None:
    """Wikitext cacheado por titulo. None si no existe la pagina o no hay red."""
    cp = cache_path(title, lang)
    if cp.exists() and not reintentar:
        try:
            return json.loads(cp.read_text(encoding="utf-8")).get("wikitext")
        except Exception:
            pass
    if offline:
        return None
    data = api_get({"action": "parse", "format": "json", "page": title,
                    "prop": "wikitext", "redirects": 1}, offline, api)
    wt = ((data or {}).get("parse") or {}).get("wikitext", {}).get("*")
    if wt:
        CACHE.joinpath("wiki").mkdir(parents=True, exist_ok=True)
        cp.write_text(json.dumps({"title": title, "wikitext": wt}, ensure_ascii=False), encoding="utf-8")
    return wt


def fetch_category(season_label: str, offline: bool, reintentar: bool) -> list[str]:
    """Titulos de pagina de la categoria 'Italian football clubs <Y0–Y1> season'."""
    y0, y1 = season_label.split("-")
    cat = f"Category:Italian football clubs {y0}–{y1} season"
    cp = CACHE / "wiki" / f"cat_{y0}_{y1}.json"
    if cp.exists() and not reintentar:
        try:
            return json.loads(cp.read_text(encoding="utf-8")).get("members", [])
        except Exception:
            pass
    if offline:
        return []
    data = api_get({"action": "query", "format": "json", "list": "categorymembers",
                    "cmtitle": cat, "cmlimit": 500, "cmnamespace": 0}, offline)
    members = [m["title"] for m in (data or {}).get("query", {}).get("categorymembers", [])]
    if members:
        CACHE.joinpath("wiki").mkdir(parents=True, exist_ok=True)
        cp.write_text(json.dumps({"members": members}, ensure_ascii=False), encoding="utf-8")
    return members


def split_template_params(body: str) -> list[str]:
    """Trocea el cuerpo de un template por '|' respetando [[enlaces|pipe]]
    y {{templates}} anidados."""
    parts, cur, depth_link, depth_tmpl = [], [], 0, 0
    i = 0
    while i < len(body):
        ch = body[i]
        two = body[i:i + 2]
        if two == "[[":
            depth_link += 1
            cur.append(two)
            i += 2
            continue
        if two == "]]" and depth_link:
            depth_link -= 1
            cur.append(two)
            i += 2
            continue
        if two == "{{":
            depth_tmpl += 1
            cur.append(two)
            i += 2
            continue
        if two == "}}" and depth_tmpl:
            depth_tmpl -= 1
            cur.append(two)
            i += 2
            continue
        if ch == "|" and not depth_link and not depth_tmpl:
            parts.append("".join(cur))
            cur = []
            i += 1
            continue
        cur.append(ch)
        i += 1
    parts.append("".join(cur))
    return parts


def clean_link(text: str) -> tuple[str, str | None]:
    """'[[Piá (footballer, born 1982)|Piá]]' -> ('Piá', 'Piá (footballer, born 1982)')
    '[[Domenico Morfeo]]' -> ('Domenico Morfeo', 'Domenico Morfeo')
    'Fabio Rustico' -> ('Fabio Rustico', None)"""
    m = re.search(r"\[\[([^\]|]+)(?:\|([^\]]*))?\]\]", text or "")
    if m:
        target = m.group(1).strip()
        display = (m.group(2) or "").strip() or target
        return display, target
    clean = re.sub(r"\[\[|\]\]", "", text or "").strip()
    clean = re.sub(r"'''", "", clean).strip()
    return clean, None


def parse_squad_templates(wt: str) -> list[dict]:
    """Filas {{Fs player|...}} o {{Football squad player|...}} (dos alias del
    mismo template en enwiki). Devuelve [{'shirt','position','nat','name',
    'link'}...] con posicion cruda GK/DF/MF/FW como el upstream."""
    out = []
    pat = r"\{\{\s*(?:[Ff]s\s+player|[Ff]ootball squad player)\b((?:[^{}]|\{\{[^{}]*\}\})*)\}\}"
    for m in re.finditer(pat, wt or ""):
        body = m.group(1)
        params = {}
        for part in split_template_params(body):
            if "=" in part:
                k, v = part.split("=", 1)
                params[k.strip().lower()] = v.strip()
        name_raw = params.get("name", "")
        display, target = clean_link(name_raw)
        if not display:
            continue
        pos = (params.get("pos") or "").upper().strip()
        if pos not in ("GK", "DF", "MF", "FW"):
            pos = None
        nat = (params.get("nat") or "").strip() or None
        no = params.get("no", "").strip()
        try:
            shirt = int(re.sub(r"[^0-9]", "", no)) if re.sub(r"[^0-9]", "", no) else None
        except ValueError:
            shirt = None
        out.append({"shirt": shirt, "position": pos, "nat": nat,
                    "name": display, "link": target})
    return out


# Encabezados de demarcacion del formato de listas (===Goalkeepers=== etc.):
# la posicion la da la seccion, no la fila.
SECTION_POS = [
    ("goalkeep", "GK"), ("portero", "GK"),
    ("defend", "DF"), ("defens", "DF"),
    ("midfield", "MF"), ("centrocamp", "MF"),
    ("attack", "FW"), ("forward", "FW"), ("striker", "FW"), ("delanter", "FW"),
    ("winger", "FW"),
]


def parse_squad_lists(wt: str) -> list[dict]:
    """Formato de listas por demarcacion:
        ===Goalkeepers===
        * {{flagicon|ITA}} [[Massimo Taibi]]
    Sin dorsales; la posicion viene del encabezado. Se ignoran bullets fuera
    de encabezados de demarcacion (tablas de traspasos, cuerpo tecnico...)."""
    out = []
    pos = None
    for line in (wt or "").splitlines():
        h = re.match(r"^={2,4}\s*(.+?)\s*={2,4}\s*$", line)
        if h:
            title = norm(h.group(1))
            pos = None
            for key, p in SECTION_POS:
                if title.startswith(key) or f" {key}" in title:
                    pos = p
                    break
            continue
        if pos and line.lstrip().startswith("*"):
            bullet = line.lstrip().lstrip("*").strip()
            if "[[" not in bullet:
                continue
            nat = None
            fm = re.search(r"\{\{\s*flagicon\|([^}|]+)", bullet, re.I)
            if fm:
                nat = fm.group(1).strip()
            display, target = clean_link(bullet)
            if not display or len(display) < 3:
                continue
            out.append({"shirt": None, "position": pos, "nat": nat,
                        "name": display, "link": target})
    return out


# Posicion fina de la celda (GK/RB/CB/DM/CM/AM/ST...) -> demarcacion gruesa.
FINE_TO_COARSE = {
    "GK": "GK",
    "RB": "DF", "LB": "DF", "CB": "DF", "DF": "DF", "RWB": "DF", "LWB": "DF",
    "SW": "DF", "FB": "DF",
    "DM": "MF", "CM": "MF", "AM": "MF", "RM": "MF", "LM": "MF", "MF": "MF",
    "RW": "FW", "LW": "FW", "W": "FW", "SS": "FW",
    "ST": "FW", "CF": "FW", "FW": "FW",
}

POS_WORDS = ("goalkeeper", "defender", "midfielder", "forward", "striker",
             "winger", "association football")


def parse_squad_tables(wt: str) -> list[dict]:
    """Formato de tabla wikitable clasico ('Squad information'): filas con
    celdas en lineas '| ...' (dorsal, jugador, bandera, posicion fina,
    nacimiento, procedencia) y cabeceras de demarcacion '! colspan=N| Xxx'.
    La celda de posicion trae el display fino (RB/CB/CM) pero la demarcacion
    gruesa manda la cabecera; la celda es fallback."""
    out = []
    # solo miramos dentro de tablas wikitable, y solo las de PLANTILLA: las
    # que llevan cabeceras colspan de demarcacion (Goalkeepers/Defenders...).
    # Las tablas de traspasos (colspan In/Out) y de estadisticas quedan fuera.
    for tbl in re.findall(r"\{\|[^\n]*wikitable[^\n]*\n(.*?)\n\|\}", wt or "", re.S):
        colspans = norm(" ".join(re.findall(r"colspan[^!\n]*", tbl)))
        if not any(key in colspans for key, _p in SECTION_POS):
            continue
        pos_section = None
        for chunk in tbl.split("|-"):
            lines = chunk.splitlines()
            header_text = " ".join(l for l in lines if l.lstrip().startswith("!"))
            if "colspan" in header_text:
                low = norm(header_text)
                pos_section = None
                for key, p in SECTION_POS:
                    if key in low:
                        pos_section = p
                        break
                continue
            cells = []
            for l in lines:
                ls = l.lstrip()
                if ls.startswith("|") and not ls.startswith(("|}", "|-")):
                    for piece in ls.lstrip("|").split("||"):
                        cells.append(piece.strip())
                elif ls.startswith("!") and "colspan" not in ls:
                    pass
            if len(cells) < 3:
                continue
            num = re.sub(r"[^0-9]", "", cells[0] or "")
            # localizar la celda del jugador: primera con [[..]] que no sea
            # bandera/posicion/dorsal
            player_cell = None
            nat = None
            fine = None
            shirt = int(num) if num else None
            for ci, cell in enumerate(cells):
                if nat is None:
                    fm = re.search(r"\{\{\s*flagicon\|([^}|]+)", cell, re.I)
                    if fm:
                        nat = fm.group(1).strip()
                if player_cell is None and "[[" in cell:
                    low = cell.lower()
                    if not any(w in low for w in POS_WORDS) and not re.match(
                            r"^\[\[(?:goalkeeper|defender|midfielder|forward)", low):
                        player_cell = cell
                        continue
                fm2 = re.search(r"\[\[[^\]|]+\|([A-Z]{1,4})\]\]", cell)
                if fm2 and fm2.group(1) in FINE_TO_COARSE and fine is None:
                    fine = fm2.group(1)
            if player_cell is None:
                continue
            display, target = clean_link(player_cell)
            if not display or len(display) < 3:
                continue
            pos = pos_section or FINE_TO_COARSE.get(fine or "", None)
            out.append({"shirt": shirt, "position": pos, "nat": nat,
                        "name": display, "link": target})
    return out


def parse_squad(wt: str) -> list[dict]:
    """Mejor extraccion disponible entre los tres formatos de enwiki:
    templates Fs player/Football squad player, listas por demarcacion y
    tabla wikitable clasica. Gana el que mas jugadores trae (con empate a
    favor del que lleva dorsales)."""
    tmpl = parse_squad_templates(wt)
    lists = parse_squad_lists(wt)
    tables = parse_squad_tables(wt)
    cands = [c for c in (tmpl, lists, tables) if c]
    if not cands:
        return []
    # gana el que mas jugadores CON POSICION trae; desempate por dorsales
    return max(cands, key=lambda c: (
        sum(1 for r in c if r.get("position")),
        sum(1 for r in c if r.get("shirt")),
        len(c)))


# Mapeo ruolo itwiki -> demarcacion gruesa upstream.
RUOLO_MAP = {"P": "GK", "D": "DF", "C": "MF", "A": "FW"}


def parse_squad_itwiki(wt: str) -> list[dict]:
    """Formato itwiki: {{Calciatore in rosa|n=1|nazione=ITA|nome=[[X]]|ruolo=P}}.
    ruolo P/D/C/A = portiere/difensore/centrocampista/attaccante."""
    out = []
    pat = r"\{\{\s*[Cc]alciatore in rosa\s*\|((?:[^{}]|\{\{[^{}]*\}\})*)\}\}"
    for m in re.finditer(pat, wt or ""):
        body = m.group(1)
        params = {}
        for part in split_template_params(body):
            if "=" in part:
                k, v = part.split("=", 1)
                params[k.strip().lower()] = v.strip()
        display, target = clean_link(params.get("nome", ""))
        display = display.strip("'").strip()
        if not display or len(display) < 3:
            continue
        ruolo = (params.get("ruolo") or "").upper().strip()
        pos = RUOLO_MAP.get(ruolo)
        nat = (params.get("nazione") or "").strip() or None
        no = re.sub(r"[^0-9]", "", params.get("n", "") or "")
        out.append({"shirt": int(no) if no else None, "position": pos,
                    "nat": nat, "name": display, "link": target})
    return out


def match_season_pages(category_pages: list[str], clubs: list[str], season_label: str) -> dict[str, str]:
    """Casa cada club participante con la pagina de temporada enwiki si esta
    en la categoria. Devuelve {club_title_upstream: page_title}."""
    y0, y1 = season_label.split("-")
    prefix = f"{y0}–{y1} "
    out = {}
    page_clubs = []
    for p in category_pages:
        if not p.startswith(prefix) or not p.endswith(" season"):
            continue
        page_clubs.append((p, p[len(prefix):-len(" season")]))
    used = set()
    for club in clubs:
        ctok = club_tokens(club)
        best = None
        best_score = 0.0
        for p, pc in page_clubs:
            if p in used:
                continue
            ptok = club_tokens(pc)
            if not ctok or not ptok:
                continue
            inter = ctok & ptok
            score = len(inter) / max(1, min(len(ctok), len(ptok)))
            if inter and score > best_score:
                best_score = score
                best = p
        if best and best_score >= 0.5:
            out[club] = best
            used.add(best)
    return out


def short_variants(club_title: str) -> list[str]:
    """Variantes cortas del nombre de club para componer candidatos de
    pagina por convencion: quita prefijos/sufijos societarios."""
    v = [club_title]
    t = club_title
    t = re.sub(r"\b(19\d\d|20\d\d)\b", "", t)          # anos de fundacion
    t = re.sub(r"\b(S\.?S\.?D\.?|S\.?S\.?|S\.S\.|A\.?C\.?F\.?|A\.?C\.?|A\.?S\.?|U\.?S\.?|S\.S\.C\.?|F\.?C\.?|L\.?R\.?)\b", "", t, flags=re.I)
    t = re.sub(r"\bCalcio\b", "", t, flags=re.I)
    t = re.sub(r"\s+", " ", t).strip(" .")
    if t and t != club_title:
        v.append(t)
    # forma corta de una sola palabra significativa (Bari, Lecce, Vicenza...)
    words = [w for w in t.split() if len(w) > 3]
    if len(words) == 1 and words[0] not in v:
        v.append(words[0])
    return list(dict.fromkeys(v))


def probe_existing(titles: list[str], offline: bool, api: str = API) -> dict[str, str]:
    """Verifica existencia en batch (una request) siguiendo redirecciones.
    Devuelve {titulo_pedido: titulo_final} solo para los que existen."""
    if offline or not titles:
        return {}
    existing = set()
    alias = {}
    for i in range(0, len(titles), 50):
        batch = titles[i:i + 50]
        data = api_get({"action": "query", "format": "json",
                        "titles": "|".join(batch), "redirects": 1}, offline, api)
        q = (data or {}).get("query") or {}
        pages = q.get("pages") or {}
        for p in pages.values():
            if not str(p.get("pageid", "")).startswith("-") and "missing" not in p:
                existing.add(p.get("title"))
        for n in q.get("normalized") or []:
            alias[n.get("from")] = n.get("to")
        for r in q.get("redirects") or []:
            alias[r.get("from")] = r.get("to")
    out = {}
    for t in titles:
        cur = t
        seen = set()
        while cur in alias and cur not in seen:
            seen.add(cur)
            cur = alias[cur]
        if cur in existing:
            out[t] = cur
    return out


def candidate_pages(club_title: str, season_label: str) -> list[str]:
    y0, y1 = season_label.split("-")
    return [f"{y0}–{y1} {v} season" for v in short_variants(club_title)]


IT_SOC_WORDS = ("associazione", "sportiva", "società", "societa", "unione",
                "calcio", "football", "club", "calcistica", "polisportiva",
                "hellas")


def it_short_name(local_title: str) -> str:
    """Nombre corto del club en italiano sin prefijo societario ni ano:
    'Associazione Sportiva Bari' -> 'Bari', 'Bologna Football Club 1909' ->
    'Bologna'. OJO: 'Hellas Verona' se queda en 'Verona' (hellas es prefijo
    societario a efectos de variantes; las paginas pueden usarlo o no)."""
    t = re.sub(r"\b(?:19\d\d|20\d\d)\b", "", local_title or "")
    words = [w for w in t.split() if w.lower() not in IT_SOC_WORDS]
    # fuera siglas tipo 'L.R.' o sueltas ('L', 'R'): 'L.R. Vicenza' -> 'Vicenza'
    words = [w for w in words if not re.fullmatch(r"(?:[A-Za-z]\.)+", w) and len(w) > 1]
    return " ".join(words).strip(" .") or (local_title or "")


def load_it_club_titles(con, clubs: list[str]) -> dict[str, str]:
    """titulo upstream -> titulo de club en itwiki via wikipedia_local_url."""
    g = (DATA / "club" / "*.parquet").as_posix()
    vals = ",".join("'" + c.replace("'", "''") + "'" for c in clubs)
    rows = con.execute(f"""
        SELECT wikipedia_title, wikipedia_local_url
        FROM read_parquet('{g}', union_by_name=true)
        WHERE wikipedia_title IN ({vals})
    """).fetchall()
    from urllib.parse import unquote
    out = {}
    for t, url in rows:
        if url and "it.wikipedia.org/wiki/" in url:
            out[t] = unquote(url.rsplit("/wiki/", 1)[-1]).replace("_", " ")
    return out


def it_candidate_pages(club_title: str, season_label: str, local_title: str | None) -> list[str]:
    """Candidatos de pagina de temporada en itwiki: '<Club> 2000-2001' con el
    titulo local y variantes societarias (el nombre de la epoca a menudo es
    distinto del actual: 'Associazione Sportiva Bari' vs 'SSC Bari')."""
    y0 = season_label.split("-")[0]
    sufx = f"{y0}-{int(y0) + 1}"
    short = it_short_name(local_title or club_title)
    bases = []
    if local_title:
        bases.append(local_title)
    for pre in ("Associazione Sportiva", "Associazione Calcio", "Unione Sportiva",
                "Società Sportiva Calcio", "Hellas Verona" if "verona" in short.lower() else "",
                "", "Calcio"):
        cand = f"{pre} {short}".strip()
        if cand:
            bases.append(cand)
    bases.append(f"{short} Calcio")
    bases.append(f"{short} Football Club")
    if "verona" in short.lower() and "Hellas Verona Football Club" not in bases:
        bases.append("Hellas Verona Football Club")
    seen = []
    for b in bases:
        if b and b not in seen:
            seen.append(b)
    return [f"{b} {sufx}" for b in seen]


def load_qid_index(titles: list[str], lang: str = "en") -> dict[str, str]:
    """Resuelve (lang, title) -> qid con entity_wiki de OpenFootballBase.
    Solo trae a memoria las filas que interesan."""
    if not titles:
        return {}
    con = duckdb.connect()
    g = (DATA / "entity_wiki" / "*.parquet").as_posix()
    qids = {}
    # trocear en lotes para la clausula IN
    for i in range(0, len(titles), 400):
        chunk = titles[i:i + 400]
        vals = ",".join("'" + t.replace("'", "''") + "'" for t in chunk)
        rows = con.execute(f"""
            SELECT title, qid FROM read_parquet('{g}', union_by_name=true)
            WHERE lang = '{lang}' AND title IN ({vals})
        """).fetchall()
        for t, q in rows:
            qids.setdefault(t, q)
    return qids


def extract_upstream_big(con) -> dict:
    """Filas ITA-L1 de squad upstream (los grandes mal etiquetados), ya con
    qids. Devuelve {season_label: {club: [filas]}} con season normalizado."""
    out = {}
    for parquet, label in (("2000-01", "2000-01"), ("2001-02", "2001-02")):
        g = (DATA / "squad" / f"{parquet}.*.parquet").as_posix()
        rows = con.execute(f"""
            SELECT club, player, player_qid, shirt_number, position, nationality
            FROM read_parquet('{g}', union_by_name=true)
            WHERE competition = 'ITA-L1'
        """).fetchall()
        season = out.setdefault(label, {})
        for club, player, qid, shirt, pos, nat in rows:
            season.setdefault(club, []).append({
                "name": player, "qid": qid or None, "shirt": shirt,
                "position": pos or None, "nationality": nat or None,
                "src": "upstream_ita_l1",
            })
    return out


def main() -> None:
    args = sys.argv[1:]
    offline = "--offline" in args
    reintentar = "--reintentar" in args

    con = duckdb.connect()
    print("[ita-gap] extrayendo grandes del upstream (ITA-L1)...", flush=True)
    upstream = extract_upstream_big(con)

    result = {"seasons": {}}
    all_links = set()
    scraped = {}   # (season, club) -> filas parseadas sin qid

    for label, clubs in SERIE_A.items():
        print(f"[ita-gap] {label}: {len(clubs)} participantes", flush=True)
        cat_pages = fetch_category(label, offline, reintentar)
        print(f"  categoria: {len(cat_pages)} paginas", flush=True)
        page_by_club = match_season_pages(cat_pages, clubs, label)
        # los que no casaron: probar candidatos por convencion (la pagina
        # puede existir fuera de la categoria) en una sola request batch
        missing = [c for c in clubs if c not in page_by_club]
        if missing:
            cands = {}
            for c in missing:
                for cp in candidate_pages(c, label):
                    cands[cp] = c
            found = probe_existing(sorted(cands), offline)
            for cp, final in sorted(found.items()):
                c = cands[cp]
                if c not in page_by_club:
                    page_by_club[c] = final
                    print(f"  convencion: {c} <- {final}", flush=True)
        print(f"  casadas {len(page_by_club)}/{len(clubs)} clubes con pagina:", flush=True)
        for c, p in sorted(page_by_club.items()):
            print(f"    {c} <- {p}", flush=True)
        for club in clubs:
            page = page_by_club.get(club)
            if not page:
                continue
            wt = fetch_wikitext(page, offline, reintentar)
            if not wt:
                print(f"    [aviso] sin wikitext para {page}", flush=True)
                continue
            rows = parse_squad(wt)
            if len(rows) < 11:
                print(f"    [aviso] {page}: solo {len(rows)} jugadores parseados", flush=True)
            scraped[(label, club)] = rows
            for r in rows:
                if r.get("link"):
                    all_links.add(r["link"])

    # --- via itwiki para los clubes sin cobertura (ni upstream completo ni
    # scrape enwiki): las paginas de temporada de clubes italianos menores
    # solo existen en la wiki local. spec: en/it wiki.
    all_clubs = sorted({c for clubs in SERIE_A.values() for c in clubs})
    it_titles = load_it_club_titles(con, all_clubs)
    scraped_it = {}
    it_links = set()
    for label, clubs in SERIE_A.items():
        uncovered = []
        for club in clubs:
            up = (upstream.get(label) or {}).get(club)
            if up and len(up) >= 11:
                continue
            rows = scraped.get((label, club))
            if rows and len(rows) >= 8:
                continue
            uncovered.append(club)
        if not uncovered:
            continue
        cands = {}
        for c in uncovered:
            for cp in it_candidate_pages(c, label, it_titles.get(c)):
                cands[cp] = c
        found = probe_existing(sorted(cands), offline, API_IT)
        page_it = {}
        for cp, final in sorted(found.items()):
            c = cands[cp]
            if c not in page_it:
                page_it[c] = final
        print(f"  itwiki {label}: {len(page_it)}/{len(uncovered)} clubes sin cobertura con pagina italiana", flush=True)
        for c, page in sorted(page_it.items()):
            print(f"    {c} <- it:{page}", flush=True)
            wt = fetch_wikitext(page, offline, reintentar, API_IT, "it")
            if not wt:
                print(f"    [aviso] sin wikitext itwiki para {page}", flush=True)
                continue
            rows = parse_squad_itwiki(wt)
            if len(rows) < 11:
                print(f"    [aviso] it:{page}: solo {len(rows)} jugadores parseados", flush=True)
            scraped_it[(label, c)] = rows
            for r in rows:
                if r.get("link"):
                    it_links.add(r["link"])

    print(f"[ita-gap] resolviendo qids de {len(all_links)} titulos enwiki...", flush=True)
    qid_by_title = load_qid_index(sorted(all_links), "en")
    print(f"  resueltos {len(qid_by_title)}/{len(all_links)}", flush=True)
    print(f"[ita-gap] resolviendo qids de {len(it_links)} titulos itwiki...", flush=True)
    qid_it = load_qid_index(sorted(it_links), "it")
    print(f"  resueltos en it {len(qid_it)}/{len(it_links)}", flush=True)
    # cascada: muchos titulos de jugador son identicos en enwiki/frwiki
    # ('Luigi Turci' es el mismo en las tres); entity_wiki.it apenas cubre
    # 2.5k entradas, asi que se completa con en y fr sobre el mismo string.
    pending_it = sorted(t for t in it_links if t not in qid_it)
    qid_en_fallback = load_qid_index(pending_it, "en")
    for t, q in qid_en_fallback.items():
        qid_it.setdefault(t, q)
    pending_it2 = sorted(t for t in it_links if t not in qid_it)
    qid_fr_fallback = load_qid_index(pending_it2, "fr")
    for t, q in qid_fr_fallback.items():
        qid_it.setdefault(t, q)
    print(f"  resueltos it+en+fr {len(qid_it)}/{len(it_links)}", flush=True)

    n_scrape_clubs = 0
    n_scrape_players = 0
    n_qid = 0

    def emit_rows(rows, qmap, src):
        nonlocal n_qid
        squad = []
        for r in rows:
            qid = qmap.get(r["link"]) if r.get("link") else None
            if qid:
                n_qid += 1
            squad.append({
                "name": r["name"], "qid": qid, "shirt": r["shirt"],
                "position": r["position"], "nationality": r["nat"],
                "src": src,
            })
        return squad

    for label, clubs in SERIE_A.items():
        sentry = result["seasons"].setdefault(label, {"participants": clubs, "squads": {}})
        for club in clubs:
            # cascada de preferencia: upstream curado > scrape enwiki >
            # scrape itwiki > upstream parcial > (career, sin entrada)
            up = (upstream.get(label) or {}).get(club)
            if up and len(up) >= 11:
                sentry["squads"][club] = up
                continue
            rows = scraped.get((label, club))
            if rows and len(rows) >= 8:
                sentry["squads"][club] = emit_rows(rows, qid_by_title, "enwiki_scrape")
                n_scrape_clubs += 1
                n_scrape_players += len(rows)
                continue
            rows_it = scraped_it.get((label, club))
            if rows_it and len(rows_it) >= 8:
                sentry["squads"][club] = emit_rows(rows_it, qid_it, "itwiki_scrape")
                n_scrape_clubs += 1
                n_scrape_players += len(rows_it)
                continue
            if up:
                # upstream aunque sea parcial (mejor que nada; el career completa)
                sentry["squads"][club] = up

    payload = {
        "schema_version": 1,
        "source": "enwiki_season_pages+upstream_ita_l1",
        "seasons": result["seasons"],
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    print(f"[ita-gap] OK -> {OUT}", flush=True)
    for label in SERIE_A:
        sq = result["seasons"][label]["squads"]
        nopl = [c for c in SERIE_A[label] if c not in sq]
        total = sum(len(v) for v in sq.values())
        print(f"  {label}: {len(sq)}/18 clubes con plantilla ({total} jugadores); "
              f"sin plantilla (career los reconstruira): {len(nopl)}", flush=True)
        for c in nopl:
            print(f"    - {c}", flush=True)
    print(f"  scrape: {n_scrape_clubs} clubes, {n_scrape_players} jugadores, {n_qid} con qid", flush=True)


if __name__ == "__main__":
    main()
