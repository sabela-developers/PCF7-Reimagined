#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Extrae los clubes participantes por temporada usando SOLO la API de entidades
de Wikidata (wbgetentities / Special:EntityData). No depende de WDQS/SPARQL, que
durante cortes queda fuera de servicio.

Entrada: tools/db/temporadas_manifest.json (generado por catalog_seasons.py)
Salida:
  - tools/db/clubs.json        -> { "<comp>|<season_label>": { season_qid, clubs: [...] } }
  - tools/db/clubs_report.json -> resumen + temporadas sin clubes (para relleno)
"""

import json
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
USER_AGENT = "PCF7-Reimagined/0.1 (educational retro football manager club extractor)"

MANIFEST = HERE / "temporadas_manifest.json"
OUT_CLUBS = HERE / "clubs.json"
OUT_REPORT = HERE / "clubs_report.json"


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


def wbget_entities(qids, props: str, languages: str = "es|en") -> dict:
    """Resuelve hasta 50 QIDs por llamada con claims/labels/sitelinks."""
    out = {}
    for i in range(0, len(qids), 50):
        batch = qids[i:i + 50]
        params = {
            "action": "wbgetentities",
            "ids": "|".join(batch),
            "props": props,
            "languages": languages,
            "format": "json",
        }
        url = ("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode(params))
        data = get_json(url)
        out.update(data.get("entities", {}))
        time.sleep(0.3)
    return out


def claim_qids(entity: dict, pid: str) -> list:
    out = []
    for c in entity.get("claims", {}).get(pid, []):
        v = c.get("mainsnak", {}).get("datavalue", {}).get("value", {})
        if isinstance(v, dict) and v.get("id"):
            out.append(v["id"])
    return out


def label(entity: dict) -> str:
    for lang in ("es", "en"):
        val = entity.get("labels", {}).get(lang, {}).get("value")
        if val:
            return val
    return entity.get("id", "")


def main() -> None:
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    seasons = manifest["seasons"]
    print(f"[clubs] {len(seasons)} temporadas en el manifiesto")

    # 1. P1923 (clubes) de cada temporada, por lotes de 50.
    season_qids = [s["wikidata_season_qid"] for s in seasons]
    season_entities = wbget_entities(season_qids, "claims")

    season_club_qids = {}
    for s in seasons:
        entity = season_entities.get(s["wikidata_season_qid"], {})
        qids = claim_qids(entity, "P1923")
        key = f"{s['league_name']}|{s['season_label']}"
        season_club_qids[key] = (s, qids)

    # 2. Resolver clubes (nombre + presidente/entrenador/estadio en bruto).
    all_club_qids = sorted({q for _, qids in season_club_qids.values() for q in qids})
    print(f"[clubs] {len(all_club_qids)} clubes únicos; resolviendo...")
    club_entities = wbget_entities(all_club_qids, "claims|labels")

    # 3. Resolver referencias (estadios, presidentes, entrenadores).
    ref_qids = set()
    for club in club_entities.values():
        ref_qids.update(claim_qids(club, "P115"))  # estadio
        ref_qids.update(claim_qids(club, "P488"))  # presidente
        ref_qids.update(claim_qids(club, "P286"))  # entrenador
    ref_entities = wbget_entities(sorted(ref_qids), "labels")

    def name_of(qid: str) -> str:
        return label(ref_entities.get(qid, {})) if qid else None

    # 4. Ensamblar salida.
    clubs_out = {}
    report = {"seasons_total": len(seasons), "seasons_without_clubs": []}
    for key, (season, club_qids) in season_club_qids.items():
        clubs = []
        for qid in club_qids:
            club = club_entities.get(qid, {})
            clubs.append({
                "qid": qid,
                "name": label(club) or qid,
                "stadium": name_of(claim_qids(club, "P115")[0] if claim_qids(club, "P115") else None),
                "president": name_of(claim_qids(club, "P488")[0] if claim_qids(club, "P488") else None),
                "manager": name_of(claim_qids(club, "P286")[0] if claim_qids(club, "P286") else None),
            })
        clubs_out[key] = {
            "country": season["country"],
            "league_name": season["league_name"],
            "season_label": season["season_label"],
            "season_qid": season["wikidata_season_qid"],
            "clubs": clubs,
        }
        if not clubs:
            report["seasons_without_clubs"].append(key)

    OUT_CLUBS.write_text(json.dumps(clubs_out, ensure_ascii=False, indent=2), encoding="utf-8")
    report["seasons_with_clubs"] = len(clubs_out) - len(report["seasons_without_clubs"])
    report["clubs_without_clubs_count"] = len(report["seasons_without_clubs"])
    OUT_REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"\n[clubs] OK -> {OUT_CLUBS}")
    print(f"[clubs] temporadas sin clubes: {len(report['seasons_without_clubs'])}")


if __name__ == "__main__":
    main()