#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Digest internacional de mercado por temporada (EMPLEADOS F3.4).

Recorre el registro public/data/world.json (la fuente autorizada de ligas
jugables — la misma que deriveUefa usa en packboot) y, para cada temporada,
compone public/data/intl/<season-key>.json con lo mejor de cada liga en
formato compacto: el navegador no puede descargar 12-65 packs enteros
para arrancar una liga, pero sí este digest de pocas decenas de KB.

Por liga: hasta 8 profesionales con media >= 66, tope 3 por posición
(POR 2), ordenados por media. La región (europa/sudamerica/africa/asia)
se hornea aquí — el navegador nunca infiere geografía. Dedupe por qid en
toda la temporada: un traspaso de invierno no aparece dos veces. Cada
entrada lleva `cs` — la fuerza de la plantilla del club vendedor con la
fórmula exacta de strengthOfSquad (slice 15: es la reputación de origen
en la voluntad de fichaje; dato congelado de la temporada, como la media).

La tabla ISO-3 -> región es la misma gramática del plan (EMPLEADOS-PLAN
§F3.4): europa = lista UEFA idéntica a la de packboot (ISR/KAZ dentro,
como en la realidad); sudamerica = CONMEBOL; africa = CAF; asia = resto
(AFC + CONCACAF + Oceanía — la especie se llama «Asia y otros» por esto).

Uso: python tools/db/export_intl_market.py
Re-ejecutable e idempotente: regenera los digests enteros (son pequeños).
"""
import json
import math
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
WORLD = ROOT / "public" / "data" / "world.json"
SEASONS = ROOT / "public" / "data" / "seasons"
OUT = ROOT / "public" / "data" / "intl"

# UEFA: copia exacta de la lista UEFA_ISO3 de packboot.js (si una cambia,
# la otra también — la copa y el mercado hablan de la misma Europa).
UEFA = {
    'ALB', 'ARM', 'AUT', 'AZE', 'BEL', 'BGR', 'BIH', 'BLR', 'CHE', 'CYP', 'CZE',
    'DEU', 'DNK', 'ENG', 'SCO', 'WAL', 'NIR', 'ESP', 'EST', 'FIN', 'FRA', 'GEO',
    'GRC', 'HRV', 'HUN', 'IRL', 'ISR', 'ITA', 'KAZ', 'LTU', 'LUX', 'LVA', 'MDA',
    'MKD', 'NLD', 'NOR', 'POL', 'PRT', 'ROU', 'RUS', 'SRB', 'SVK', 'SVN', 'SWE',
    'TUR', 'UKR',
}
CONMEBOL = {'ARG', 'BOL', 'BRA', 'CHL', 'COL', 'ECU', 'PER', 'PRY', 'URY', 'VEN'}
CAF = {
    'AGO', 'BDI', 'BEN', 'BFA', 'BWA', 'CAF', 'CIV', 'CMR', 'COD', 'COG', 'COM',
    'CPV', 'DJI', 'DZA', 'EGY', 'ERI', 'ETH', 'GAB', 'GHA', 'GIN', 'GMB', 'GNB',
    'GNQ', 'KEN', 'LBR', 'LBY', 'LSO', 'MAR', 'MDG', 'MLI', 'MOZ', 'MRT', 'MUS',
    'MWI', 'NAM', 'NER', 'NGA', 'RWA', 'SDN', 'SEN', 'SLE', 'SOM', 'SSD', 'STP',
    'SWZ', 'SYC', 'TCD', 'TGO', 'TUN', 'TZA', 'UGA', 'ZAF', 'ZMB', 'ZWE',
}


def round_half_up(x: float) -> int:
    # Math.round de JS (mitad hacia arriba), no el round bancario de Python
    return int(math.floor(x + 0.5))


def strength_of_squad(squad) -> int:
    """Replica exacta de la formula de packboot/evolution (slice 11):
    media de los 14 mejores x2 -84, acotada [52, 95]. Viaja en el digest
    como `cs` — la reputacion de origen del club vendedor (slice 15):
    el digest es dato congelado de la temporada, como la media o la edad."""
    meds = []
    for p in squad or []:
        med0 = (p.get('pcf') or {}).get('media') or 60
        meds.append(round_half_up(float(med0)))
    if not meds:
        return 52
    meds.sort(reverse=True)
    top = meds[:14]
    avg = sum(top) / len(top)
    return max(52, min(95, round_half_up(2.0 * avg - 84.0)))


def region_of(iso3: str) -> str:
    if iso3 in UEFA:
        return 'europa'
    if iso3 in CONMEBOL:
        return 'sudamerica'
    if iso3 in CAF:
        return 'africa'
    return 'asia'  # AFC + CONCACAF + Oceanía: la especie «Asia y otros»


def season_key(season: str) -> str:
    # '2000/2001' -> '2000-01' (mismo esquema que los nombres de pack)
    s = str(season)
    return s[:4] + '-' + s[-2:]


def main() -> int:
    if not WORLD.is_file():
        print("[export_intl_market] falta", WORLD)
        return 1
    reg = json.loads(WORLD.read_text(encoding="utf-8"))
    por_temporada = defaultdict(list)
    for lg in reg.get('leagues', []):
        por_temporada[lg['season']].append(lg)

    OUT.mkdir(parents=True, exist_ok=True)
    total_players = 0
    avisos = 0
    for season in sorted(por_temporada):
        ligas = por_temporada[season]
        players = []
        seen = set()
        for lg in ligas:
            pack_path = SEASONS / (lg['pack'] + '.json')
            if not pack_path.is_file():
                print(f"  [aviso] sin pack {lg['pack']} ({season})")
                avisos += 1
                continue
            pack = json.loads(pack_path.read_text(encoding="utf-8"))
            iso3 = str(lg.get('competition') or '').split('-')[0]
            reg_ = region_of(iso3)
            candidatos = []
            for c in pack.get('clubs', []):
                cid = c.get('club_qid') or c.get('club_wikipedia_title') or ''
                cs = strength_of_squad(c.get('squad', []))
                for p in c.get('squad', []):
                    med = round((p.get('pcf') or {}).get('media') or 0)
                    if med < 66:
                        continue
                    q = p.get('qid')
                    if not q or q in seen:
                        continue
                    candidatos.append((med, p, c, cid, cs))
            candidatos.sort(key=lambda t: -t[0])
            tope = {'POR': 2, 'DEF': 3, 'MED': 3, 'DEL': 3}
            cuenta = defaultdict(int)
            cogidos = 0
            for med, p, c, cid, cs in candidatos:
                if cogidos >= 8:
                    break
                pos = p.get('position') or 'MED'
                if cuenta[pos] >= tope.get(pos, 3):
                    continue
                cuenta[pos] += 1
                cogidos += 1
                seen.add(p['qid'])
                players.append({
                    'q': p['qid'],
                    'n': p.get('name') or '?',
                    'pos': pos,
                    'med': med,
                    'age': p.get('age_in_season'),
                    'nat': p.get('nationality'),
                    'club': c.get('club_name') or '',
                    'cid': cid,
                    'cs': cs,
                    'lg': lg.get('name') or '',
                    'ctry': lg.get('country') or '',
                    'iso3': iso3,
                    'reg': reg_,
                    'comp': lg.get('competition') or '',
                })
        # orden estable del digest: región, luego media descendente
        orden_reg = {'europa': 0, 'sudamerica': 1, 'africa': 2, 'asia': 3}
        players.sort(key=lambda x: (orden_reg.get(x['reg'], 9), -x['med'], x['n']))
        out = {'v': 1, 'season': season, 'players': players}
        key = season_key(season)
        (OUT / (key + '.json')).write_text(
            json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        total_players += len(players)
        por_reg = defaultdict(int)
        for x in players:
            por_reg[x['reg']] += 1
        print(f"[intl] {season}: {len(players)} jugadores de {len(ligas)} ligas "
              f"(europa {por_reg['europa']}, sudamérica {por_reg['sudamerica']}, "
              f"áfrica {por_reg['africa']}, asia {por_reg['asia']})")
    print(f"[export_intl_market] {total_players} jugadores en {len(por_temporada)} digests -> {OUT}"
          + (f" ({avisos} packs ausentes)" if avisos else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
