#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Rellena la lista de clubes de temporadas sin P1923 en Wikidata extrayéndola de
la tabla de clasificación del artículo inglés de Wikipedia.

Se apoya en los patrones reales de las plantillas de clasificación:
  - `|name_XXX=[[Full|Label]]`  ({{#invoke:sports table}})
  - `|name=[[Full|Label]]`      ({{fb cl team}} y variantes)
  - `|label=[[Full|Label]]`     ({{Location map~}}, cuando enumera equipos)
y, como red de seguridad, las filas de tablas `|1 || [[Club]] ||`.

Salida: tools/db/clubs_wikipedia.json (clubes con `qid: null`; el enlazado a
Wikidata queda para un paso posterior).
"""

import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
USER_AGENT = "PCF7-Reimagined/0.1 (educational football club filler)"

MANIFEST = HERE / "temporadas_manifest.json"
REPORT = HERE / "clubs_report.json"
OUT = HERE / "clubs_wikipedia.json"

# 1) |name_XXX=[[Full|Label]] o |name=[[Full|Label]]
NAME_LINK_RE = re.compile(r"\|\s*name_[A-Za-z0-9]+=\s*\[\[([^|\]]+)(?:\|([^\]]+))?\]\]")
FB_NAME_RE = re.compile(r"{{fb cl team[^}]*?\|\s*name\s*=\s*\[\[([^|\]]+)(?:\|([^\]]+))?\]\]")
LOCMAP_RE = re.compile(r"{{Location map~[^}]*?\|\s*label\s*=\s*\[\[([^|\]]+)(?:\|([^\]]+))?\]\]")
# Tabla plana: | 1 || [[Club]] || ...  (solo si los patrones anteriores no bastan)
PLAIN_ROW_RE = re.compile(r"^\|\s*\d+\s*\|\|\s*\[\[([^|\]]+)(?:\|([^\]]+))?\]\]", re.M)
# Tabla transcluida: {{2021–22 Primeira Liga table}} -> Template:2021–22 Primeira Liga table
TRANS_TABLE_RE = re.compile(r"\{\{([^{}|]*\btable\b[^{}]*)\}\}")


def get_json(url: str, retries: int = 5, backoff_s: int = 25) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    for attempt in range(1, retries + 1):
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            if exc.code == 429 and attempt < retries:
                print(f"      [429] esperando {backoff_s}s")
                time.sleep(backoff_s)
                continue
            raise
        except Exception:
            if attempt < retries:
                time.sleep(backoff_s)
                continue
            raise
    raise RuntimeError("get_json: reintentos agotados")


def fetch_wikitext(title: str) -> str:
    url = ("https://en.wikipedia.org/w/api.php?action=parse&format=json"
           + "&prop=wikitext&formatversion=2&redirects=1&page="
           + urllib.parse.quote(title))
    data = get_json(url)
    return data.get("parse", {}).get("wikitext", "")


def clean(raw: str) -> str:
    name = raw.strip()
    name = re.sub(r"^(File|Image|Category|Template):", "", name, flags=re.I)
    return name.strip()


def dedupe(links) -> list:
    """Devuelve entradas únicas por nombre canónico (el destino del enlace)."""
    out = []
    seen = set()
    for full, label in links:
        full = clean(full)
        if not full or full in seen:
            continue
        seen.add(full)
        out.append({"name": full, "short": clean(label) if label else full})
    return out


def first_block(wikitext: str, pattern: str) -> str:
    """Devuelve el primer bloque `{{...}}` que casa con `pattern` (sin distinguir mayúsculas)."""
    m = re.search(pattern, wikitext, re.I)
    if not m:
        return ""
    pos = m.start()
    depth = 0
    i = pos
    while i < len(wikitext) - 1:
        if wikitext[i:i + 2] == "{{":
            depth += 1
            i += 2
            continue
        if wikitext[i:i + 2] == "}}":
            depth -= 1
            i += 2
            if depth == 0:
                return wikitext[pos:i]
            continue
        i += 1
    return wikitext[pos:]


def extract_clubs(wikitext: str) -> list:
    # Fuente preferente y autoritativa: la PRIMERA tabla de clasificación
    # ({{#invoke:sports table}} con `|name_XXX=[[Full|Label]]`). Se limita al
    # primer bloque para no tragarse una segunda división o un playoff.
    block = first_block(wikitext, r"\{\{#invoke:\s*sports table")
    table = dedupe(NAME_LINK_RE.findall(block or wikitext))
    if len(table) >= 8:
        return table

    # Alternativas, priorizando una sola fuente autoritativa para no sumar
    # plantillas distintas con nombres canónicos diferentes.
    for source in (FB_NAME_RE, LOCMAP_RE, PLAIN_ROW_RE):
        entries = dedupe(source.findall(wikitext))
        if len(entries) >= 8:
            return entries
    return []


def main() -> None:
    manifest = {f"{s['league_name']}|{s['season_label']}": s for s in
                json.loads(MANIFEST.read_text(encoding="utf-8"))["seasons"]}
    report = json.loads(REPORT.read_text(encoding="utf-8"))
    empty = report["seasons_without_clubs"]

    out = {}
    ok = 0
    for key in empty:
        season = manifest.get(key)
        title = season.get("wikipedia_page") if season else None
        if not title:
            out[key] = {"clubs": [], "error": "sin página wikipedia en el manifiesto"}
            continue
        try:
            wikitext = fetch_wikitext(title)
            clubs = extract_clubs(wikitext)
            # Tabla de clasificación transcluida en una página aparte.
            if len(clubs) < 8:
                for tpl in TRANS_TABLE_RE.findall(wikitext):
                    tpl_wt = fetch_wikitext(f"Template:{tpl.strip()}")
                    clubs = extract_clubs(wikitext + "\n" + tpl_wt)
                    if len(clubs) >= 8:
                        break
            out[key] = {
                "country": season["country"],
                "league_name": season["league_name"],
                "season_label": season["season_label"],
                "season_qid": season["wikidata_season_qid"],
                "wikipedia_page": title,
                "clubs": [{"name": c["name"], "short": c["short"], "qid": None, "source": "wikipedia"} for c in clubs],
            }
            ok += 1
            print(f"  {key}: {len(clubs)} clubes")
        except Exception as exc:
            out[key] = {"clubs": [], "error": str(exc)}
            print(f"  {key}: ERROR {exc}")
        time.sleep(0.4)

    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    good = sum(1 for v in out.values() if len(v["clubs"]) >= 8)
    print(f"\n[fill] {ok}/{len(empty)} procesadas; {good} con >=8 clubes -> {OUT}")


if __name__ == "__main__":
    main()