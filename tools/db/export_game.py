#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Genera public/data/world.json: registro de ligas JUGABLES para el motor.

Lee los SeasonPacks de public/data/seasons/*.json y emite el índice que
consumen teamsel (mapa de países, franja de temporadas, clubes) y packboot.js
(carga del pack completo al entrar).

Reglas de inclusión:
  - Solo ligas con al menos MIN_CLUBS clubes con plantilla.
  - Si el número de clubes es impar, se descarta el más débil (el calendario
    round-robin del motor necesita un número par).
  - El país se mapea a ISO-2 (el mapa SVG del motor está en ISO-2). Ligas de
    países sin contrapartida en el mapa se excluyen.
  - Si dos competiciones caen en el mismo (temporada, ISO-2) — caso Inglaterra/
    Escocia, ambas GB — se conserva la de mayor cobertura.
"""

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from club_colors import kit_for
from export_youth import inject_all as inject_youth
from export_facts import inject_all as inject_facts
from export_club_facts import inject_all as inject_club_facts
from export_coaches import inject_all as inject_coaches
from export_positions import inject_all as inject_positions

HERE = Path(__file__).resolve().parent
SEASONS_DIR = HERE.parent.parent / "public" / "data" / "seasons"
OUT = HERE.parent.parent / "public" / "data" / "world.json"

MIN_CLUBS = 8

# ISO-3 (FIFA) -> ISO-2. Solo hacen falta los países presentes en el mapa del
# motor (84 códigos ISO-2); el resto se excluye del registro.
ISO2 = {
    "AGO": "AO", "ALB": "AL", "AND": "AD", "ARE": "AE", "ARG": "AR", "ARM": "AM",
    "AUS": "AU", "AUT": "AT", "AZE": "AZ", "BEL": "BE", "BGR": "BG", "BIH": "BA",
    "BLR": "BY", "BOL": "BO", "BRA": "BR", "CHE": "CH", "CHL": "CL", "CHN": "CN",
    "COD": "CD", "COL": "CO", "CYP": "CY", "CZE": "CZ", "DEU": "DE", "DNK": "DK",
    "DZA": "DZ", "ECU": "EC", "EGY": "EG", "ENG": "GB", "ESP": "ES", "EST": "EE",
    "FIN": "FI", "FRA": "FR", "GEO": "GE", "GIB": "GI", "GIN": "GN", "GRC": "GR",
    "HKG": "HK", "HRV": "HR", "HUN": "HU", "IDN": "ID", "IND": "IN", "IRL": "IE",
    "IRN": "IR", "IRQ": "IQ", "ISL": "IS", "ISR": "IL", "ITA": "IT", "JPN": "JP",
    "KAZ": "KZ", "KOR": "KR", "LTU": "LT", "LUX": "LU", "LVA": "LV", "MAR": "MA",
    "MDA": "MD", "MEX": "MX", "MKD": "MK", "MLT": "MT", "MYS": "MY", "NGA": "NG",
    "NIR": "GB", "NLD": "NL", "NOR": "NO", "PER": "PE", "PHL": "PH", "POL": "PL",
    "PRT": "PT", "PRY": "PY", "QAT": "QA", "ROU": "RO", "RUS": "RU", "SAU": "SA",
    "SCO": "GB", "SDN": "SD", "SGP": "SG", "SRB": "RS", "SVK": "SK", "SVN": "SI",
    "SWE": "SE", "THA": "TH", "TJK": "TJ", "TUN": "TN", "TUR": "TR", "TZA": "TZ",
    "UKR": "UA", "URY": "UY", "USA": "US", "UZB": "UZ", "VEN": "VE", "VNM": "VN",
    "WAL": "GB", "XKS": "XK", "ZAF": "ZA",
}

# ISO-2 presentes en el mapa del motor (js/mapdata.js). Se rellena en main()
# leyendo el propio mapdata para no divergir nunca.
MAPDATA = HERE.parent.parent / "public" / "js" / "mapdata.js"


def map_ids() -> set:
    src = MAPDATA.read_text(encoding="utf-8")
    m = re.search(r"PCF\.MAP\s*=\s*(\{.*\})\s*;?\s*$", src, re.S)
    data = json.loads(m.group(1))
    return {c["id"] for c in data["countries"] if c.get("id")}


def short_name(name: str) -> str:
    words = re.sub(r"[^A-Za-zÀ-ÿ0-9 ]", "", name or "").split()
    if len(words) >= 3:
        return "".join(w[0] for w in words if w[0].isalpha())[:3].upper() or "XXX"
    joined = "".join(words)
    return (joined[:3] if joined else "XXX").upper()


def norm_season(label: str) -> str:
    """'2000-01' -> '2000/2001' (formato nativo del motor). '2018' se queda."""
    m = re.fullmatch(r"(\d{4})-(\d{2})", label or "")
    if m:
        return f"{m.group(1)}/20{m.group(2)}"
    return (label or "").replace("-", "/")


def season_key(label: str) -> int:
    m = re.match(r"(\d{4})", label or "")
    return int(m.group(1)) if m else 0


def club_strength(squad: list) -> float:
    """Media de los 14 mejores jugadores, escalada a la fuerza del motor.

    Calibrada para medias reales FIFA/FC (spec SoFIFA): una plantilla top
    (media top14 ~88, un Madrid) sale ~92 y la colista de una liga mayor
    (~74) ~64. Pendiente 2.0: con medias reales la dispersión ya existe y
    solo hay que amplificarla con suavidad; con medias heurísticas planas
    (época pre-FIFA) el reparto queda comprimido pero ordenado."""
    meds = sorted((p.get("pcf", {}).get("media", 0) for p in squad), reverse=True)
    if not meds:
        return 0.0
    top = meds[:14]
    avg = sum(top) / len(top)
    return 2.0 * avg - 84.0


def main() -> None:
    # Primero la cantera: los packs llevan el filial de cada club (ladrillo
    # del mundo vivo). Idempotente; reescribe los season JSON in situ.
    packs_y, clubs_y, players_y = inject_youth()
    if packs_y:
        print(f"[youth] cantera inyectada: {players_y} juveniles en {clubs_y} clubes ({packs_y} packs)")
    # Hechos de carrera para los perfiles de jugador (spec perfiles ROADMAP):
    # estructurados, idioma-neutros y filtrados al pasado de cada temporada.
    packs_f, clubs_f, players_f = inject_facts()
    if packs_f:
        print(f"[facts] hechos de carrera: {players_f} jugadores de {clubs_f} clubes ({packs_f} packs)")
    # Hechos de club para las descripciones de equipo (misma mitad del spec):
    # fundación, apodo, palmarés y época dorada filtrados al pasado.
    packs_c, clubs_c = inject_club_facts()
    if packs_c:
        print(f"[clubfacts] hechos de club: {clubs_c} clubes ({packs_c} packs)")
    packs_e, coaches_h, clubs_e = inject_coaches()
    if packs_e:
        print(f"[coaches] entrenadores: {coaches_h} clubes ({packs_e} packs)")
    # Posición final de la temporada anterior (export_positions): el frontend
    # ordena los clubes de la Base de datos con ella. Sin descarga en la cadena:
    # usa la caché de artifacts/positions/fd_csv (se llena al correr el script).
    packs_p, clubs_p = inject_positions(skip_download=True)
    if packs_p:
        print(f"[positions] posiciones de la temporada anterior: {clubs_p} clubes ({packs_p} packs)")
    ids_in_map = map_ids()
    leagues = []
    skipped_small = skipped_map = collisions = 0
    strength_samples = []

    for path in sorted(SEASONS_DIR.glob("*.json")):
        pack = json.loads(path.read_text(encoding="utf-8"))
        comp = pack.get("competition") or path.stem.rsplit("-", 1)[0]
        iso3 = comp.split("-")[0].upper()
        iso2 = ISO2.get(iso3)
        if not iso2 or iso2 not in ids_in_map:
            skipped_map += 1
            continue

        clubs = []
        seen = set()
        for club in pack.get("clubs", []):
            squad = club.get("squad") or []
            if len(squad) < 8:
                continue
            cid = club.get("club_qid") or club.get("club_wikipedia_title") or club.get("club_name")
            if not cid or cid in seen:
                continue
            seen.add(cid)
            name = club.get("club_name") or club.get("club_wikipedia_title") or cid
            kit = kit_for(name, cid)
            real = (club.get("colors_hex") or "").split("|")
            real = [c.strip() for c in real if c.strip().startswith("#")]
            colors = real[:2] if len(real) >= 2 else kit[:2]
            clubs.append({
                "id": cid,
                "name": name,
                "short": short_name(name),
                "raw": club_strength(squad),
                "colors": colors,
                "pattern": kit[2],
            })

        if len(clubs) < MIN_CLUBS:
            skipped_small += 1
            continue
        # Fuerza por rango dentro de la liga: la media absoluta de los jugadores
        # sale muy plana de la heurística, así que la diferenciación competitiva
        # se reparte linealmente 62-92 del mejor al peor.
        clubs.sort(key=lambda c: -c["raw"])
        if len(clubs) % 2:
            clubs = clubs[:-1]  # número par para el round-robin
        # El nivel es la media real de sus 14 mejores jugadores (escalada),
        # no un ranking repartido: un equipo grande siempre sale grande.
        for club in clubs:
            club["strength"] = max(52, min(95, round(club["raw"])))
            del club["raw"]

        label = norm_season(pack.get("season_label") or "")
        strength_samples.extend(c["strength"] for c in clubs)
        leagues.append({
            "season": label,
            "country": iso2,
            "tier": 1,
            "name": pack.get("league_name") or comp,
            "competition": comp,
            "pack": path.stem,
            # Clubes reales de Segunda en el pack (Promanager: solo se
            # ofrecen ligas con segunda division documentada).
            "seg2": len(pack.get("segunda") or []),
            "teams": clubs,
        })

    # Colisiones (temporada, país): conserva la de mayor cobertura.
    best = {}
    for lg in leagues:
        key = (lg["season"], lg["country"])
        cur = best.get(key)
        if cur is None or len(lg["teams"]) > len(cur["teams"]):
            if cur is not None:
                collisions += 1
            best[key] = lg
        else:
            collisions += 1
    leagues = sorted(best.values(), key=lambda l: (season_key(l["season"]), l["country"]))

    payload = {
        "schema_version": 2,
        "source": "openfootballbase+wikidata",
        "leagues": leagues,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    seasons = sorted({l["season"] for l in leagues}, key=season_key)
    countries = sorted({l["country"] for l in leagues})
    big = {}
    for lg in leagues:
        big.setdefault(lg["competition"], 0)
        big[lg["competition"]] += 1
    top = sorted(big.items(), key=lambda x: -x[1])[:10]

    print(f"[game] {len(leagues)} ligas jugables -> {OUT}")
    print(f"  temporadas: {len(seasons)} ({seasons[0] if seasons else '-'} … {seasons[-1] if seasons else '-'})")
    print(f"  países: {len(countries)} -> {' '.join(countries)}")
    print(f"  excluidas: {skipped_small} por pocos clubes, {skipped_map} fuera del mapa, {collisions} colisiones")
    print(f"  competiciones top: {top}")
    if strength_samples:
        print(f"  strength min/med/max: {min(strength_samples)}/{sum(strength_samples)//len(strength_samples)}/{max(strength_samples)}")


if __name__ == "__main__":
    main()
