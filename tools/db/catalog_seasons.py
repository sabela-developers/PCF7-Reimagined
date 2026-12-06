#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Catálogo de temporadas históricas 1985/86 -> presente.

Método principal (sin SPARQL/WDQS):
  1. Enumera los artículos de la categoría inglesa de Wikipedia
     (p. ej. "Category:La Liga seasons").
  2. Resuelve cada título a su QID de Wikidata por lotes (wbgetentities).
  3. Valida que el QID es una temporada de la competición (P3450) y extrae
     P580 / P1923 / enlace a Wikipedia.

Esto evita decenas de llamadas de búsqueda y se comporta bien con el
rate-limit de Wikimedia: usa 1 llamada a Wikipedia + 1..N lotes de 50 títulos.

Salidas:
  - tools/db/temporadas_manifest.json : manifiesto listo para el builder v6.
  - tools/db/catalog_report.json      : informe legible + validación.
"""

import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

USER_AGENT = "PCF7-Reimagined/0.1 (educational retro football manager catalog)"

# `points_for_win_2pt_until` marca el último año (inicio de temporada) en que
# la victoria valía 2 puntos; a partir del año siguiente vale 3. Para ligas que
# ya usaban 3 puntos en todo nuestro rango, se pone 0.
SERIES = [
    {
        "country": "España",
        "league_name": "Primera División",
        "series_qid": "Q324867",
        "category": "Category:La Liga seasons",
        "wikipedia_lang": "es",
        "points_for_win_2pt_until": 1995,
        "currency": "Pesetas (M)",
        "start_year": 1985,
    },
    {
        "country": "Italia",
        "league_name": "Serie A",
        "series_qid": "Q15804",
        "category": "Category:Serie A seasons",
        "wikipedia_lang": "en",
        "points_for_win_2pt_until": 1994,
        "currency": "Liras (M)",
        "start_year": 1985,
    },
    {
        "country": "Inglaterra",
        "league_name": "Premier League",
        "series_qid": "Q9448",
        "category": "Category:Premier League seasons",
        "wikipedia_lang": "en",
        "points_for_win_2pt_until": 0,
        "currency": "Libras (M)",
        "start_year": 1992,
    },
    {
        "country": "Alemania",
        "league_name": "Bundesliga",
        "series_qid": "Q82595",
        "category": "Category:Bundesliga seasons",
        "wikipedia_lang": "de",
        "points_for_win_2pt_until": 1994,
        "currency": "Marcos (M)",
        "start_year": 1985,
    },
    {
        "country": "Francia",
        "league_name": "Ligue 1",
        "series_qid": "Q13394",
        "category": "Category:Ligue 1 seasons",
        "wikipedia_lang": "fr",
        "points_for_win_2pt_until": 1993,
        "currency": "Francos (M)",
        "start_year": 1985,
    },
    {
        "country": "Portugal",
        "league_name": "Primeira Liga",
        "series_qid": "Q182994",
        "category": "Category:Primeira Liga seasons",
        "wikipedia_lang": "pt",
        "points_for_win_2pt_until": 1994,
        "currency": "Escudos (M)",
        "start_year": 1985,
    },
    {
        "country": "Países Bajos",
        "league_name": "Eredivisie",
        "series_qid": "Q167541",
        "category": "Category:Eredivisie seasons",
        "wikipedia_lang": "nl",
        "points_for_win_2pt_until": 1994,
        "currency": "Florines (M)",
        "start_year": 1985,
    },
]

HERE = Path(__file__).resolve().parent
MANIFEST_PATH = HERE / "temporadas_manifest.json"
REPORT_PATH = HERE / "catalog_report.json"

YEAR_RE = re.compile(r"^(\d{4})[–-](\d{4}|\d{2})\b")


def get_json(url: str, retries: int = 6, backoff_s: int = 30) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    for attempt in range(1, retries + 1):
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            if exc.code == 429 and attempt < retries:
                print(f"      [429] esperando {backoff_s}s (intento {attempt}/{retries})")
                time.sleep(backoff_s)
                continue
            raise
        except Exception:
            if attempt < retries:
                time.sleep(backoff_s)
                continue
            raise
    raise RuntimeError("get_json: reintentos agotados")


def wikipedia_category_members(category: str) -> list:
    """Todos los miembros de una categoría de Wikipedia (con paginación)."""
    titles = []
    cont = {}
    while True:
        params = {
            "action": "query",
            "list": "categorymembers",
            "cmtitle": category,
            "cmlimit": "500",
            "cmnamespace": "0",
            "format": "json",
        }
        params.update(cont)
        url = ("https://en.wikipedia.org/w/api.php?"
               + urllib.parse.urlencode(params))
        data = get_json(url)
        for m in data.get("query", {}).get("categorymembers", []):
            titles.append(m["title"])
        if "continue" in data:
            cont = {"cmcontinue": data["continue"]["cmcontinue"]}
            time.sleep(0.5)
        else:
            break
    return titles


def resolve_qids_by_title(titles: list) -> dict:
    """title (enwiki) -> QID, en lotes de 50."""
    out = {}
    for i in range(0, len(titles), 50):
        batch = titles[i:i + 50]
        params = {
            "action": "wbgetentities",
            "sites": "enwiki",
            "titles": "|".join(batch),
            "props": "claims|sitelinks|labels",
            "languages": "en|es",
            "format": "json",
        }
        url = ("https://www.wikidata.org/w/api.php?"
               + urllib.parse.urlencode(params))
        data = get_json(url)
        for qid, ent in data.get("entities", {}).items():
            if qid.startswith("Q"):
                title = ent.get("sitelinks", {}).get("enwiki", {}).get("title")
                if title:
                    out[title] = qid
        time.sleep(0.5)
    return out


def claim_ids(entity: dict, pid: str) -> list:
    out = []
    for c in entity.get("claims", {}).get(pid, []):
        dv = c.get("mainsnak", {}).get("datavalue", {}).get("value", {})
        if isinstance(dv, dict) and dv.get("id"):
            out.append(dv["id"])
    return out


def claim_time(entity: dict, pid: str) -> str:
    for c in entity.get("claims", {}).get(pid, []):
        t = c.get("mainsnak", {}).get("datavalue", {}).get("value", {}).get("time")
        if t:
            return t
    return ""


def season_label(year: int) -> str:
    return f"{year}-{str(year + 1)[2:]}"


def build() -> None:
    manifest_entries = []
    report = {"generated_at": datetime.now(timezone.utc).isoformat(), "series": []}

    for series in SERIES:
        print(f"[catálogo] {series['league_name']} vía {series['category']}")
        titles = wikipedia_category_members(series["category"])
        qid_by_title = resolve_qids_by_title(titles)

        selected = []
        missing = []
        seen_years = set()
        for title in titles:
            m = YEAR_RE.match(title)
            if not m:
                continue
            year = int(m.group(1))
            if year < series["start_year"]:
                continue
            qid = qid_by_title.get(title)
            if not qid:
                missing.append({"year": year, "title": title, "error": "sin QID"})
                continue
            # Validar competición por P3450.
            entity_url = (f"https://www.wikidata.org/wiki/Special:EntityData/{qid}.json")
            entity = get_json(entity_url)["entities"][qid]
            if series["series_qid"] not in claim_ids(entity, "P3450"):
                missing.append({"year": year, "title": title,
                                "error": f"{qid} no es temporada de {series['series_qid']}"})
                continue
            start = claim_time(entity, "P580")
            if start and int(start[1:5]) != year:
                missing.append({"year": year, "title": title, "error": "P580 no coincide"})
                continue
            pts = 2 if year <= series["points_for_win_2pt_until"] else 3
            entry = {
                "country": series["country"],
                "league_name": series["league_name"],
                "season_label": season_label(year),
                "season_start_year": year,
                "points_for_win": pts,
                "currency": series["currency"],
                "wikidata_season_qid": qid,
                "wikipedia_lang": series["wikipedia_lang"],
                "wikipedia_page": title,
            }
            if year in seen_years:
                continue
            seen_years.add(year)
            selected.append(entry)
            manifest_entries.append(entry)
            print(f"      {season_label(year)} -> {qid} "
                  f"(clubs={len(claim_ids(entity, 'P1923'))})")
            time.sleep(0.3)

        selected.sort(key=lambda e: e["season_start_year"])
        years = [e["season_start_year"] for e in selected]
        gaps = [b for a, b in zip(years, years[1:]) if b - a != 1]
        report["series"].append({
            "league_name": series["league_name"],
            "series_qid": series["series_qid"],
            "count": len(selected),
            "first": selected[0]["season_label"] if selected else None,
            "last": selected[-1]["season_label"] if selected else None,
            "gaps": gaps,
            "missing": missing,
            "qids": {e["season_label"]: e["wikidata_season_qid"] for e in selected},
        })
        print(f"      {len(selected)} temporadas; huecos: {gaps}; "
              f"sin resolver: {len(missing)}")

    manifest = {
        "batch_report": str(HERE / "pcf_batch_report.json"),
        "seasons": manifest_entries,
    }
    MANIFEST_PATH.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    REPORT_PATH.write_text(
        json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nManifiesto: {MANIFEST_PATH}")
    print(f"Informe:   {REPORT_PATH}")


if __name__ == "__main__":
    build()