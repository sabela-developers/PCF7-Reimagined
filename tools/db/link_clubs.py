#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Enlaza los nombres de clubes extraídos de Wikipedia con su QID de Wikidata y
unifica clubes.json (Wikidata) + clubs_wikipedia.json (Wikipedia) en un único
clubs_unified.json.

Estrategia para no bombardear la API:
  1. Empareja por nombre normalizado contra los 327 clubes ya resueltos.
  2. Solo los no emparejados pasan por wbsearchentities.
"""

import json
import os
import re
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
USER_AGENT = "PCF7-Reimagined/0.1 (educational football club linker)"

CLUBS_WIKIDATA = HERE / "clubs.json"
CLUBS_WIKIPEDIA = HERE / "clubs_wikipedia.json"
OUT = HERE / "clubs_unified.json"
OUT_REPORT = HERE / "clubs_link_report.json"


def norm(name: str) -> str:
    s = unicodedata.normalize("NFKD", name or "")
    s = "".join(c for c in s if not unicodedata.combining(c))
    s = s.lower()
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return " ".join(s.split())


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


def search_qid(name: str) -> str | None:
    url = ("https://www.wikidata.org/w/api.php?action=wbsearchentities"
           + "&search=" + urllib.parse.quote(name)
           + "&language=en&format=json&limit=5")
    data = get_json(url)
    for r in data.get("search", []):
        desc = (r.get("description") or "").lower()
        if any(k in desc for k in ("football", "futebol", "voetbal", "soccer")):
            return r["id"]
    # sin descripción clara: el primer resultado
    first = data.get("search", [{}])
    return first[0].get("id") if first else None


# Sin red por defecto: la búsqueda de QID está diferida por el rate-limit de
# Wikidata. Con `LINK_SEARCH=1` intenta resolver también los no emparejados.
DO_SEARCH = os.environ.get("LINK_SEARCH") == "1"


def main() -> None:
    wd = json.loads(CLUBS_WIKIDATA.read_text(encoding="utf-8"))
    wp = json.loads(CLUBS_WIKIPEDIA.read_text(encoding="utf-8"))

    # 1. Mapa nombre-normalizado -> QID desde los clubes ya resueltos.
    known = {}
    for season in wd.values():
        for club in season["clubs"]:
            known[norm(club["name"])] = club["qid"]
            known[norm(club["name"])] = club["qid"]

    unified = dict(wd)
    unresolved = {}
    searched = 0

    for key, wp_season in wp.items():
        clubs = []
        for club in wp_season["clubs"]:
            n = norm(club["name"])
            qid = known.get(n)
            if not qid and club["qid"]:
                qid = club["qid"]
            if not qid and DO_SEARCH:
                try:
                    qid = search_qid(club["name"])
                    searched += 1
                    time.sleep(0.4)
                except Exception as exc:
                    qid = None
                    unresolved.setdefault(key, []).append({"name": club["name"], "error": str(exc)})
                if qid:
                    known[n] = qid
            if not qid:
                unresolved.setdefault(key, []).append({"name": club["name"], "error": "sin QID"})
            clubs.append({
                "qid": qid,
                "name": club["name"],
                "short": club.get("short"),
                "source": club.get("source", "wikipedia"),
            })
        unified[key] = {
            "country": wp_season["country"],
            "league_name": wp_season["league_name"],
            "season_label": wp_season["season_label"],
            "season_qid": wp_season["season_qid"],
            "clubs": clubs,
        }

    OUT.write_text(json.dumps(unified, ensure_ascii=False, indent=2), encoding="utf-8")
    linked = sum(1 for s in unified.values() for c in s["clubs"] if c["qid"])
    total = sum(len(s["clubs"]) for s in unified.values())
    report = {
        "seasons_total": len(unified),
        "clubs_total": total,
        "clubs_linked": linked,
        "clubs_unlinked": total - linked,
        "search_calls": searched,
        "unresolved": unresolved,
    }
    OUT_REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[link] {linked}/{total} clubes con QID; {searched} búsquedas")
    print(f"[link] OK -> {OUT}")


if __name__ == "__main__":
    main()