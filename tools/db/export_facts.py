#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Inyecta HECHOS de carrera en los SeasonPacks (spec perfiles del ROADMAP).

Los perfiles de jugador se redactan en el motor por plantillas i18n; aquí
solo viajan hechos estructurados e idioma-neutros, filtrados al PASADO de
la temporada de cada pack (nada de spoilers: un pack 2000/01 no sabe lo
que pasó en 2001/02). El motor compone la prosa con PCF.i18n.

Hechos por jugador (clave "f", solo los que aplican — ausente = sin datos):
  j   año de llegada al club actual (primera etapa senior continua en él)
  ha/hg  partidos/goles de liga con ESTE club en temporadas anteriores
  ca/cg  partidos/goles de liga en TODA la carrera antes de esta temporada
         (nivel senior; si no hay filas stat_club se aproxima con las
         etapas de la trayectoria cerradas antes de la temporada)
  pa/pg  partidos/goles de liga la temporada inmediatamente anterior
         (nivel senior, cualquier club; suma si hubo traspaso de invierno)
  pcl  club del que procede (nombre real), solo si llegó al club en los
       últimos 2 años veniendo de otro club senior de otra familia
  hg0  1 si es canterano: primera etapa senior de la carrera en este club

Trayectoria por jugador (clave "tr", solo si hay algo que contar):
  {"c": [clubes], "d": [divisiones], "r": [[año, idxClub, idxDiv, part, gol], …]}
  filas temporada a temporada YA filtradas al pasado (año < inicio de la
  temporada del pack): filas exactas de stat_club cuando existen y filas de
  presencia (part/gol = -1, sin división) para los años de etapa senior sin
  estadística detallada. Las filas de competiciones de AÑO NATURAL (Brasil,
  escandinavas…) llevan un 6º elemento = 1 para que la UI pinte '1991' en
  vez del rango europeo '1991/92' — la etiqueta es un hecho de la fuente,
  no una convención impuesta. El motor las expande en la pestaña
  Trayectoria de la ficha de jugador de la Base de datos.

Palmarés por jugador (clave "pal", solo si hay algo que contar):
  {"c": [clubes campeones], "cn": {comp: nombre}, "t": [[año, comp, idxClub, cat], …]}
  Títulos de club ganados por las plantillas en las que el jugador ESTABA,
  ya filtrados al pasado (año < inicio de la temporada del pack — mismo
  invariante anti-spoilers que tr). cat como en el palmarés de clubes
  (l1/l2/cp/eu/wc). Decisión de diseño medida (2026-12-10): SIN umbral de
  partidos — stat_club tiene huecos sistemáticos (Roberto Carlos no tiene
  fila de liga en 1999/00; Guti y Campo no tienen filas en absoluto) y
  cualquier umbral excluiría campeones reales. La membresía es la evidencia
  disponible, en orden de fuerza:
    1. FUERTE: fila de stat_club del jugador en el club campeón esa
       temporada (cualquier competición — la fila prueba la plantilla) o
       cesión explícita (loan) AL campeón que cubre esa temporada.
    2. DÉBIL: la etapa senior de propiedad del infobox cubre la temporada
       del título (convención europea ey-1; año completo si la tendencia
       del club es de año natural), salvo dos vetos de contradicción — el
       infobox NO corta la etapa del propietario durante las cesiones,
       así que esta evidencia cede ante:
       · el jugador tiene filas exactas esa temporada y NINGUNA es del
         campeón (estaba en otro sitio; un traspasado a mitad de curso se
         salva porque también tiene fila en el campeón — caso Eto'o 1999);
       · una cesión (loan) a otro club cubre ese año.
  Las filas de competiciones de año natural llevan un 5º elemento = 1 en t
  para que la UI pinte '1992' en vez del rango europeo (misma convención
  que tr; la tendencia se mide en el club campeón).

Criterios:
  - Solo competición de liga (competition_group = 'League') para los hechos
    de carrera; la membresía de palmarés usa TODAS las filas del club.
  - Filiales excluidos del relato senior (misma lógica que youth_intake:
    patrones de nombre + Castilla) y raíces de familia compartidas.
  - Join club por qid con fallback a raíz de nombre normalizada.

Uso: python tools/db/export_facts.py [un-solo-pack.json]
Se invoca también desde export_game.py (cadena de regeneración).
"""

import json
import re
import sys
from collections import defaultdict
from pathlib import Path

import duckdb

from youth_intake import club_root, is_reserve_name

HERE = Path(__file__).resolve().parent
DATA = HERE.parent.parent / "artifacts" / "openfootballbase"
SEASONS_DIR = HERE.parent.parent / "public" / "data" / "seasons"

RECENT_ARRIVAL = 2     # llegada en los últimos N años -> relato de fichaje
# Castilla y los equipos "C" españoles (Real Madrid C, Barcelona C) son filiales
# que el patrón general de youth_intake no cubre (B/II/III, Jong, U23...).
EXTRA_RESERVE = re.compile(r"\bcastilla\b|\sC\.?$", re.I)


def is_reserve(title: str) -> bool:
    return is_reserve_name(title) or bool(EXTRA_RESERVE.search(title or ""))


def norm_label_year(label: str) -> int:
    """'2000-01' -> 2000; '2015' -> 2015."""
    m = re.match(r"(\d{4})", label or "")
    return int(m.group(1)) if m else 0


def category(country_code: str, level: int) -> str:
    """Categoría de competición, idéntica a export_club_facts (consistencia
    con el palmarés de clubes del museo)."""
    if country_code == "EUR":
        return "eu"
    if country_code in ("WLD", "FIFA"):
        return "wc"
    if level == 1:
        return "l1"
    if level == 2:
        return "l2"
    return "cp"



# ---------------------------------------------------------------------------
# Internacionalidades (tablas stat_national y national de OpenFootballBase)
# ---------------------------------------------------------------------------
# stat_national trae filas POR AÑO NATURAL (competition_group='Total' o el
# desglose disjunto Friendly+Competitive — medido 2026-12-10: no hay solapes
# entre Total y el desglose para el mismo equipo-año; los grupos exóticos
# 'Goals'/'Apps'/'Bulgaria'… son ruido de parseo y se ignoran: solo 3
# jugadores existen exclusivamente ahí). national trae las ETAPAS del
# infobox (years_raw, caps, goals agregados) — mucha más cobertura pero
# grano grueso: sus totales son una foto del FINAL de la carrera, así que
# la etapa en curso en la temporada del pack se CENSURA (año de fin y
# números fuera) para no filtrar el futuro.

# ISO alpha-2 para Intl.DisplayNames en el motor; los tokens de 3 letras
# son especiales (home nations y entidades históricas) y llevan traducción
# manual en i18n.js. Los nombres no mapeados (selecciones B/militares/XI,
# concatenaciones corruptas del infobox, equipos no soberanos marginales)
# se omiten: la fuente no los cubre con limpieza y antes vale un hueco
# honesto que un dato inventado.
NT_ISO = {
    "Afghanistan": "AF", "Albania": "AL", "Algeria": "DZ", "Andorra": "AD",
    "Angola": "AO", "Antigua and Barbuda": "AG", "Argentina": "AR",
    "Armenia": "AM", "Aruba": "AW", "Australia": "AU", "Austria": "AT",
    "Azerbaijan": "AZ", "Bahrain": "BH", "Barbados": "BB", "Belarus": "BY",
    "Belgium": "BE", "Belize": "BZ", "Benin": "BJ", "Bermuda": "BM",
    "Bolivia": "BO", "Bosnia and Herzegovina": "BA", "Brazil": "BR",
    "Brunei": "BN", "Bulgaria": "BG", "Burkina Faso": "BF", "Burundi": "BI",
    "Cameroon": "CM", "Canada": "CA", "Cape Verde": "CV",
    "Central African Republic": "CF", "Chad": "TD", "Chile": "CL",
    "China": "CN", "Chinese Taipei": "TW", "Colombia": "CO", "Comoros": "KM",
    "Congo": "CG", "Congo DR": "CD", "DR Congo": "CD", "Costa Rica": "CR",
    "Croatia": "HR", "Cuba": "CU", "Curaçao": "CW", "Cyprus": "CY",
    "Czech Republic": "CZ", "Czech": "CZ", "Denmark": "DK",
    "Dominican Republic": "DO", "Ecuador": "EC", "Egypt": "EG",
    "El Salvador": "SV", "Equatorial Guinea": "GQ", "Eritrea": "ER",
    "Estonia": "EE", "Eswatini": "SZ", "Ethiopia": "ET",
    "Faroe Islands": "FO", "Finland": "FI", "France": "FR",
    "French Guiana": "GF", "Gabon": "GA", "Gambia": "GM", "The Gambia": "GM",
    "Georgia": "GE", "Germany": "DE", "Ghana": "GH", "Gibraltar": "GI",
    "Greece": "GR", "Grenada": "GD", "Guadeloupe": "GP", "Guam": "GU",
    "Guatemala": "GT", "Guinea": "GN", "Guinea-Bissau": "GW", "Guyana": "GY",
    "Haiti": "HT", "Honduras": "HN", "Hong Kong": "HK", "Hungary": "HU",
    "Iceland": "IS", "India": "IN", "Indonesia": "ID", "Iran": "IR",
    "Iraq": "IQ", "Israel": "IL", "Italy": "IT", "Ivory Coast": "CI",
    "Jamaica": "JM", "Japan": "JP", "Jordan": "JO", "Kazakhstan": "KZ",
    "Kenya": "KE", "Kuwait": "KW", "Kyrgyzstan": "KG", "Laos": "LA",
    "Latvia": "LV", "Lebanon": "LB", "Liberia": "LR", "Libya": "LY",
    "Liechtenstein": "LI", "Lithuania": "LT", "Luxembourg": "LU",
    "Macedonia": "MK", "North Macedonia": "MK", "NorthMacedonia": "MK",
    "Madagascar": "MG", "Malawi": "MW", "Malaysia": "MY", "Mali": "ML",
    "Malta": "MT", "Martinique": "MQ", "Mauritania": "MR", "Mauritius": "MU",
    "Mexico": "MX", "Moldova": "MD", "Mongolia": "MN", "Montenegro": "ME",
    "Montserrat": "MS", "Morocco": "MA", "Mozambique": "MZ", "Namibia": "NA",
    "Netherlands": "NL", "Netherland": "NL", "New Caledonia": "NC",
    "New Zealand": "NZ", "Nicaragua": "NI", "Niger": "NE", "Nigeria": "NG",
    "North Korea": "KP", "Norway": "NO", "Oman": "OM", "Pakistan": "PK",
    "Palestine": "PS", "Panama": "PA", "Papua New Guinea": "PG",
    "Paraguay": "PY", "Peru": "PE", "Philippines": "PH", "Poland": "PL",
    "Portugal": "PT", "Puerto Rico": "PR", "Qatar": "QA", "Romania": "RO",
    "Russia": "RU", "Rwanda": "RW", "Saint Kitts and Nevis": "KN",
    "Saint Lucia": "LC", "Saint Martin": "MF", "São Tomé and Príncipe": "ST",
    "Saudi Arabia": "SA", "Senegal": "SN", "Serbia": "RS", "Seychelles": "SC",
    "Sierra Leone": "SL", "Singapore": "SG", "Slovakia": "SK",
    "Slovenia": "SI", "Somalia": "SO", "South Africa": "ZA",
    "South Korea": "KR", "Korea Republic": "KR", "South Sudan": "SS",
    "Spain": "ES", "Sri Lanka": "LK", "Sudan": "SD", "Suriname": "SR",
    "Sweden": "SE", "Switzerland": "CH", "Syria": "SY", "Tajikistan": "TJ",
    "Tanzania": "TZ", "Thailand": "TH", "Togo": "TG",
    "Trinidad and Tobago": "TT", "Tunisia": "TN", "Turkey": "TR",
    "Turkmenistan": "TM", "UAE": "AE", "United Arab Emirates": "AE",
    "Uganda": "UG", "Ukraine": "UA", "United States": "US", "Uruguay": "UY",
    "Uzbekistan": "UZ", "Venezuela": "VE", "Vietnam": "VN", "Zambia": "ZM",
    "Zimbabwe": "ZW", "Republic of Ireland": "IE", "Ireland": "IE",
    # Home nations y entidades históricas: token de 3 letras con traducción
    # manual en i18n.js (Intl.DisplayNames no las resuelve o las recicla
    # mal — YU/SU/DD/CS/AN apuntan a los herederos modernos).
    "England": "ENG", "Scotland": "SCO", "Wales": "WAL",
    "Northern Ireland": "NIR",
    "Yugoslavia": "YUG", "FR Yugoslavia": "YUG", "SFR Yugoslavia": "YUG",
    "Serbia and Montenegro": "SCG", "Soviet Union": "URS", "USSR": "URS",
    "CIS": "CIS", "Czechoslovakia": "TCH", "East Germany": "DDR",
    "West Germany": "FRG", "Netherlands Antilles": "ANT",
}

NT_GOOD_GROUPS = ("Total", "Friendly", "Competitive")


def parse_nt_team(name):
    """'Spain U21' / 'Portugal 16' / 'Argentina Olympic' -> (token, nivel).

    Nivel 0 = absoluta; 15-23 = categoría juvenil (Olympic = sub-23).
    Devuelve (None, 0) si el país no está en el mapa (selecciones B,
    militares, XI ligueros, concatenaciones corruptas…): la fila se omite.
    """
    n = re.sub(r"\s+", " ", (name or "").strip())
    lv = 0
    m = re.search(r"[\s-]+U-?(\d{1,2})$", n, re.I)
    if m:
        lv = int(m.group(1))
        n = n[: m.start()].strip()
    else:
        m = re.search(r"[\s-]+(\d{1,2})$", n)
        if m and 15 <= int(m.group(1)) <= 23:
            lv = int(m.group(1))
            n = n[: m.start()].strip()
        elif re.search(r"\s+Olympic( Team)?$", n, re.I):
            lv = 23
            n = re.sub(r"\s+Olympic( Team)?$", "", n, flags=re.I).strip()
    n = re.sub(r"[-\s]+$", "", n).strip()
    n = re.sub(r"\s+national team$", "", n, flags=re.I).strip()
    return NT_ISO.get(n), lv


def parse_years_raw(raw):
    """'1991–2006' -> (1991, 2006); '1989' -> (1989, 1989); '2024–' abierto.

    La fuente mezcla guiones ASCII, en-dash, minus sign U+2212 y entidades
    HTML sin decodificar ('2012&ndash;'). Abierto = 9999 (sigue en activo
    en la foto de la fuente). Devuelve None si no se puede parsear.
    """
    t = (raw or "").strip().replace("&ndash;", "–")
    t = t.replace("−", "–").replace("-", "–")
    m = re.match(r"^(\d{4})\s*–\s*(\d{4})$", t)
    if m:
        return int(m.group(1)), int(m.group(2))
    m = re.match(r"^(\d{4})\s*–\s*$", t)
    if m:
        return int(m.group(1)), 9999
    m = re.match(r"^(\d{4})$", t)
    if m:
        y = int(m.group(1))
        return y, y
    return None


def load_indexes():
    """Una pasada duckdb: trayectorias, stats de liga, membresías de
    plantilla, cesiones y palmarés de club (winner/competition).

    Devuelve (career, stats, cal_tendency, membership, loans, titles, comps):
      career/stats/cal_tendency — como siempre (stats solo filas de LIGA).
      membership[qid][año] — clubes (nombre, qid) con CUALQUIER fila de
        stat_club esa temporada (deduplicados): la evidencia exacta de
        plantilla para el palmarés usa todas las competiciones, no solo
        liga (Roberto Carlos no tiene fila de liga en 1999/00 pero sí 23
        partidos entre copa y Champions — la fila prueba la plantilla).
      loans[qid] — etapas cedidas [(sy, ey, club, cqid)] del infobox.
      cal_qid — tendencia de calendario por QID de club (el palmarés la
        consulta por el qid del campeón: la raíz no siempre casa porque
        winner usa el nombre oficial largo).
      titles — índice de títulos de club por qid Y por raíz de nombre:
        clave -> [(año, comp, cat, winner_qid, winner_name)].
      comps — {código: nombre_en} de las competiciones con títulos.
    """
    con = duckdb.connect()
    g = lambda t: (DATA / t / "*.parquet").as_posix()

    career_rows = con.execute(f"""
        SELECT player_qid, club_name, club_qid, start_year, end_year, apps, goals, loan
        FROM read_parquet('{g('career')}', union_by_name=true)
        WHERE player_qid IS NOT NULL AND start_year IS NOT NULL
    """).fetchall()
    stat_rows = con.execute(f"""
        SELECT player_qid, club, club_qid, season, apps, goals, division, competition_group
        FROM read_parquet('{g('stat_club')}', union_by_name=true)
        WHERE player_qid IS NOT NULL AND season IS NOT NULL
    """).fetchall()
    winner_rows = con.execute(f"""
        SELECT competition, season_start, winner_name, winner_qid
        FROM read_parquet('{g('winner')}', union_by_name=true)
        WHERE winner_qid IS NOT NULL AND season_start IS NOT NULL
    """).fetchall()
    comp_rows = con.execute(f"""
        SELECT code, name_en, country_code, level
        FROM read_parquet('{g('competition')}', union_by_name=true)
    """).fetchall()
    nt_year_rows = []
    nt_stint_rows = []
    if (DATA / "stat_national").exists():
        nt_year_rows = con.execute(f"""
            SELECT player_qid, team, year, competition_group, apps, goals
            FROM read_parquet('{g('stat_national')}', union_by_name=true)
            WHERE player_qid IS NOT NULL
        """).fetchall()
    if (DATA / "national").exists():
        nt_stint_rows = con.execute(f"""
            SELECT player_qid, team_name, years_raw, caps, goals
            FROM read_parquet('{g('national')}', union_by_name=true)
            WHERE player_qid IS NOT NULL
        """).fetchall()

    career = defaultdict(list)
    loans = defaultdict(list)
    for qid, club, cqid, sy, ey, apps, goals, loan in career_rows:
        sy, ey = int(sy), int(ey) if ey else int(sy)
        # Las cesiones siguen EN la trayectoria (son carrera real: facts y
        # tr no cambian) y además se indexan aparte — el palmarés las usa
        # para el veto (cedido FUERA esa temporada) y para la evidencia
        # fuerte (una cesión EN el campeón es membresía explícita).
        career[qid].append((sy, ey, club or "", cqid or "",
                            int(apps or 0), int(goals or 0)))
        if loan:
            loans[qid].append((sy, ey, club or "", cqid or ""))
    for entries in career.values():
        entries.sort()

    stats = defaultdict(list)
    membership = defaultdict(lambda: defaultdict(list))
    # Tendencia de calendario por club: las ligas de año natural (Brasil,
    # escandinavas, MLS…) etiquetan la temporada con un solo año ('1991')
    # y las europeas con rango ('1994-95'). Se acumula por raíz de club
    # para las filas de presencia, que no traen etiqueta propia.
    cal_tendency = defaultdict(lambda: [0, 0])   # raíz -> [filas_natural, filas_rango]
    cal_qid = defaultdict(lambda: [0, 0])        # qid  -> idem (el palmarés joinea por qid:
                                                 # 'Clube de Regatas do Flamengo' en winner es
                                                 # 'Flamengo' en stat_club — la raíz no casa)
    for qid, club, cqid, season, apps, goals, division, grp in stat_rows:
        label = str(season or "").strip()
        yr = norm_label_year(label)
        if not yr:
            continue
        cname, cq = club or "", cqid or ""
        # Membresía de plantilla (palmarés): cualquier competición cuenta,
        # deduplicada por (año, club) — las filas '(loan)' se conservan tal
        # cual porque la raíz del nombre las limpia el join de club_root.
        seen = membership[qid][yr]
        if not any(cq == cq2 and cname == cn2 for cn2, cq2 in seen):
            seen.append((cname, cq))
        if grp != "League":
            continue
        cal = 0 if re.search(r"[-–/]", label[4:]) else 1
        root = club_root(cname) or cname.strip().lower()
        if root:
            cal_tendency[root][0 if cal else 1] += 1
        if cq:
            cal_qid[cq][0 if cal else 1] += 1
        stats[qid].append((yr, cname, cq, int(apps or 0), int(goals or 0),
                           str(division) if division else "", cal))

    comps = {}
    comp_cat = {}
    for code, name, cc, level in comp_rows:
        comps[code] = name or code
        comp_cat[code] = category(cc or "", int(level or 0))
    titles = defaultdict(list)
    for comp, year, wname, wqid in winner_rows:
        if comp not in comp_cat:
            continue
        row = (int(year), comp, comp_cat[comp], wqid or "", wname or "")
        titles[wqid].append(row)
        wroot = club_root(wname or "") or (wname or "").strip().lower()
        if wroot:
            titles["r:" + wroot].append(row)
    # Internacionalidades. nt_year[qid][(token, nivel)][año] = [apps, goals];
    # una fila 'Total' del equipo-año es autoridad y sustituye cualquier suma
    # del desglose (medido: nunca coexisten). nt_stints[qid] = etapas del
    # infobox [(sy, ey, token, nivel, caps, goals)] con ey=9999 si abierta.
    nt_year = defaultdict(lambda: defaultdict(dict))
    skipped_team = set()
    for qid, team, year, grp, apps, goals in nt_year_rows:
        if grp not in NT_GOOD_GROUPS:
            continue
        ys = str(year or "")
        if not re.match(r"^\d{4}$", ys):
            continue
        token, lv = parse_nt_team(team)
        if not token:
            if team:
                skipped_team.add(team)
            continue
        slot = nt_year[qid][(token, lv)]
        y = int(ys)
        a, gl = int(apps or 0), int(goals or 0)
        if grp == "Total":
            slot[y] = [a, gl]
        elif y not in slot:
            slot[y] = [a, gl]
        else:
            slot[y][0] += a
            slot[y][1] += gl
    nt_stints = defaultdict(list)
    for qid, team, raw, caps, goals in nt_stint_rows:
        token, lv = parse_nt_team(team)
        if not token:
            continue
        span = parse_years_raw(raw)
        if not span:
            continue
        nt_stints[qid].append((span[0], span[1], token, lv,
                               int(caps) if caps is not None else -1,
                               int(goals) if goals is not None else -1))
    for entries in nt_stints.values():
        entries.sort()
    if skipped_team:
        print(f"[facts] nt: {len(skipped_team)} nombres de selección fuera del mapa (omitidos)")
    return career, stats, cal_tendency, membership, loans, titles, comps, cal_qid, nt_year, nt_stints


def same_club(cname: str, cqid: str, club_qid: str, root: str) -> bool:
    if cqid and club_qid and cqid == club_qid:
        return True
    r = club_root(cname)
    return bool(root) and bool(r) and r == root


def family(cname: str, root: str) -> bool:
    """El club comparte familia con la raíz dada (matriz/filial)."""
    r = club_root(cname)
    if not r or not root:
        return False
    return r.startswith(root) or root.startswith(r)


def trajectory_for(qid: str, y0: int, career: dict, stats: dict, cal_tendency: dict) -> dict | None:
    """Trayectoria senior temporada a temporada, filtrada al PASADO (y < y0).

    Compone dos fuentes reales con criterio anti-spoilers por construcción:
      - filas exactas de stat_club (año, club, división, partidos, goles) —
        autoridad por temporada cuando existen;
      - presencia por etapas de la trayectoria del infobox (career): cada
        año cerrado de una etapa senior aporta una fila de presencia sin
        números (partidos/goles desconocidos -> -1, división desconocida).
        La etapa "1994-2010" cubre las temporadas que arrancan en 1994..2009
        (convención europea ya usada en facts_for; las ligas de año natural
        completan su último año gracias a las filas exactas, cuando existen).

    Devuelve {"c": [club...], "d": [división...], "r": [[y, ci, di, a, g], …]}
    con índices en los diccionarios por jugador, o None si no hay nada que
    contar. Los clubes filiales no entran (misma lógica que el relato).
    """
    stints = career.get(qid) or []
    srows = stats.get(qid) or []
    if not stints and not srows:
        return None

    rows = {}   # (year, raíz) -> [y, cname, div, apps, goals, cal]  (apps/goals -1 = desconocido)

    def emit(y: int, cname: str, div: str, apps: int, goals: int, cal: int) -> None:
        if not cname or y >= y0 or y <= 0:
            return
        root = club_root(cname) or cname.strip().lower()
        k = (y, root)
        if k in rows:
            # Dos filas del mismo club en la misma temporada (duplicado de la
            # fuente): se suman los números si ambos los traen.
            old = rows[k]
            if apps >= 0 and old[3] >= 0:
                old[3] += apps
                old[4] += goals
            return
        rows[k] = [y, cname, div, apps, goals, cal]

    # 1) Filas exactas de liga (autoridad por temporada). Su propia etiqueta
    #    dice si la competición es de año natural ('1991') o de rango.
    for yr, cname, cqid, apps, goals, div, cal in srows:
        if is_reserve(cname):
            continue
        emit(yr, cname, div or "", apps, goals, cal)

    # 2) Presencia por etapas senior: rellena los años sin fila exacta. La
    #    tendencia de calendario del club (acumulada de todas las filas de
    #    la fuente) decide si el año se pinta suelto o como rango.
    for sy, ey, cname, cqid, apps, goals in stints:
        if is_reserve(cname):
            continue
        root = club_root(cname) or cname.strip().lower()
        tend = cal_tendency.get(root) or [0, 0]
        cal = 1 if tend[0] > tend[1] else 0
        last = max(ey - 1, sy)          # temporada de inicio ey NO jugada (convención europea)
        for y in range(sy, min(last, y0 - 1) + 1):
            if (y, root) in rows:
                continue
            emit(y, cname, "", -1, -1, cal)

    if not rows:
        return None
    ordered = sorted(rows.values(), key=lambda r: (r[0], r[1]))
    clubs, divs = [], []
    cidx, didx = {}, {}
    out = []
    for y, cname, div, apps, goals, cal in ordered:
        if cname not in cidx:
            cidx[cname] = len(clubs)
            clubs.append(cname)
        di = -1
        if div:
            if div not in didx:
                didx[div] = len(divs)
                divs.append(div)
            di = didx[div]
        row = [y, cidx[cname], di, apps, goals]
        if cal:
            row.append(1)   # temporada de año natural: se pinta '1991', no '1991/92'
        out.append(row)
    return {"c": clubs, "d": divs, "r": out}


def palmares_for(qid: str, y0: int, career: dict, stats: dict, cal_tendency: dict,
                 membership: dict, loans: dict, titles: dict, comps: dict, cal_qid: dict) -> dict | None:
    """Palmarés por membresía en plantillas campeonas, filtrado al PASADO.

    Recorre los títulos de los clubes donde el jugador tuvo presencia
    senior (índice titles por qid y raíz) y cuenta los anteriores a la
    temporada del pack con la evidencia de membresía descrita en la
    cabecera (fuerte: fila exacta o cesión al campeón; débil: etapa de
    propiedad, con vetos de contradicción). Sin umbral de partidos:
    stat_club tiene huecos sistemáticos y cualquier umbral excluiría
    campeones reales — la membresía es la verdad disponible.

    Devuelve {"c": [club campeón…], "cn": {comp: nombre}, "t": filas}
    con filas [año, comp, idxClub, cat] ordenadas por año (5º elemento=1
    en competiciones de año natural, tendencia medida en el campeón),
    o None si no hay nada que contar.
    """
    stints = career.get(qid) or []
    memb = membership.get(qid) or {}
    if not stints and not memb:
        return None

    # Clubes del jugador: qids y raíces de sus filas y etapas senior.
    # pref guarda el NOMBRE que el jugador usa en su propia evidencia
    # (stat_club primero, career después): el campeón se rotula con el
    # mismo nombre de entrada que la trayectoria y el alias de la ficha
    # sale idéntico en las dos pestañas — con el winner_name oficial largo
    # la mutación era otra ('Real Madridejos' en trayectoria vs 'Real
    # Madrrid Club de Fútvol' en palmarés por el mismo club).
    keys = set()
    pref = {}

    def note_key(cname: str, cqid: str) -> None:
        if cqid:
            keys.add(cqid)
        root = club_root(cname) or cname.strip().lower()
        if root:
            keys.add("r:" + root)

    def note_pref(cname: str, cqid: str) -> None:
        clean = re.sub(r"\s*\(loan\)\s*$", "", cname or "").strip()
        if not clean:
            return
        if cqid and cqid not in pref:
            pref[cqid] = clean
        root = club_root(cname) or cname.strip().lower()
        if root and ("r:" + root) not in pref:
            pref["r:" + root] = clean

    for yr, mclubs in sorted(memb.items()):
        for cname, cqid in mclubs:
            if is_reserve(cname):
                continue
            note_key(cname, cqid)
            note_pref(cname, cqid)
    for sy, ey, cname, cqid, apps, goals in stints:
        if is_reserve(cname):
            continue
        note_key(cname, cqid)
        note_pref(cname, cqid)

    def natural_of(wname: str, wqid: str = "") -> bool:
        if wqid:
            tend = cal_qid.get(wqid) or [0, 0]
            if tend[0] or tend[1]:
                return tend[0] > tend[1]
        root = club_root(wname) or wname.strip().lower()
        tend = cal_tendency.get(root) or [0, 0]
        return tend[0] > tend[1]

    def covers(sy: int, ey: int, year: int, natural: bool) -> bool:
        last = ey if natural else max(ey - 1, sy)
        return sy <= year <= last

    def same(cname: str, cqid: str, wqid: str, wroot: str) -> bool:
        return same_club(cname, cqid, wqid, wroot)

    found = {}   # (año, comp) -> [year, comp, cat, wname]; wqid en wqid_of
    wqid_of = {}
    for key in keys:
        for year, comp, cat, wqid, wname in titles.get(key) or []:
            if year >= y0 or (year, comp) in found:
                continue
            wroot = club_root(wname) or wname.strip().lower()
            rows_year = memb.get(year) or []
            # 1) evidencia fuerte: fila exacta en el campeón esa temporada.
            exacta = any(same(cn, cq, wqid, wroot) for cn, cq in rows_year)
            if not exacta:
                # cesión explícita AL campeón que cubre la temporada.
                nat = natural_of(wname, wqid)
                exacta = any(same(cn, cq, wqid, wroot) and covers(sy, ey, year, nat)
                             for sy, ey, cn, cq in loans.get(qid) or [])
            if exacta:
                found[(year, comp)] = [year, comp, cat, wname]
                wqid_of[(comp, year)] = wqid
                continue
            # 2) evidencia débil: etapa de propiedad en el campeón.
            nat = natural_of(wname, wqid)
            en_club = False
            loan_keys = {(sy, ey, cn, cq) for sy, ey, cn, cq in loans.get(qid) or []}
            for sy, ey, cname, cqid, apps, goals in stints:
                if is_reserve(cname) or (sy, ey, cname, cqid) in loan_keys:
                    continue
                if not same(cname, cqid, wqid, wroot):
                    continue
                root = club_root(cname) or cname.strip().lower()
                tend = cal_tendency.get(root) or [0, 0]
                if covers(sy, ey, year, tend[0] > tend[1]):
                    en_club = True
                    break
            if not en_club:
                continue
            # veto 1: filas exactas esa temporada y ninguna del campeón.
            if rows_year:
                continue
            # veto 2: cesión a otro club que cubre ese año.
            if any(not same(cn, cq, wqid, wroot) and sy <= year <= ey
                   for sy, ey, cn, cq in loans.get(qid) or []):
                continue
            found[(year, comp)] = [year, comp, cat, wname]
            wqid_of[(comp, year)] = wqid

    if not found:
        return None
    rows = sorted(found.values())
    clubs, cidx = [], {}
    out = []
    used_comps = {}
    for year, comp, cat, wname in rows:
        wqid = wqid_of.get((comp, year), "")
        wroot = club_root(wname) or wname.strip().lower()
        nombre = pref.get(wqid) or pref.get("r:" + wroot) or wname
        if nombre not in cidx:
            cidx[nombre] = len(clubs)
            clubs.append(nombre)
        row = [year, comp, cidx[nombre], cat]
        if natural_of(wname, wqid):
            row.append(1)
        out.append(row)
        if comp in comps:
            used_comps[comp] = comps[comp]
    return {"c": clubs, "cn": used_comps, "t": out}



def internac_for(qid: str, y0: int, nt_year: dict, nt_stints: dict) -> dict | None:
    """Internacionalidades reales, filtradas al PASADO (año < y0).

    Dos granos combinados con honestidad anti-spoilers:
      - filas por año natural de stat_national (y): [año, idxEquipo, part,
        gol] — solo años cerrados antes de la temporada del pack;
      - etapas del infobox de national (s) para los equipos SIN filas por
        año: [inicio, fin, idxEquipo, caps, goles]. La etapa terminada
        antes de la temporada enseña sus totales finales; la que estaba
        EN CURSO se censura (fin=0, caps/goles=-1 -> '—'): sus números
        reales son una foto del final de la carrera y filtrarían el
        futuro. Etapas que empiezan en y0 o después ni siquiera existen.

    Equipos con token compacto: ISO alpha-2 ('ES') o token especial de 3
    letras ('ENG', 'YUG'…), con sufijo '-NN' para categorías juveniles
    ('ES-21', 'PT-16'). El motor traduce con Intl.DisplayNames + la tabla
    manual de i18n.js. Devuelve {"t": [...], "y": [...], "s": [...]} o
    None si no hay nada que contar.
    """
    years = nt_year.get(qid) or {}
    stints = nt_stints.get(qid) or []
    teams, tidx = [], {}

    def slot(token: str, lv: int) -> int:
        key = token if not lv else f"{token}-{lv}"
        if key not in tidx:
            tidx[key] = len(teams)
            teams.append(key)
        return tidx[key]

    out_y = []
    con_year_rows = set()
    for (token, lv), slotrows in sorted(years.items()):
        for y in sorted(slotrows):
            if y >= y0:
                continue
            apps, goals = slotrows[y]
            out_y.append([y, slot(token, lv), apps, goals])
        if slotrows and any(y < y0 for y in slotrows):
            con_year_rows.add((token, lv))

    out_s = []
    for sy, ey, token, lv, caps, goals in stints:
        if (token, lv) in con_year_rows:
            continue  # el desglose por año ya cuenta esta selección
        if sy >= y0:
            continue  # etapa futura: ni existe en la temporada del pack
        if ey < y0:
            out_s.append([sy, ey, slot(token, lv), caps, goals])
        else:
            out_s.append([sy, 0, slot(token, lv), -1, -1])  # censurada: en curso

    if not out_y and not out_s:
        return None
    out_y.sort()
    out_s.sort()
    return {"t": teams, "y": out_y, "s": out_s}


def facts_for(qid: str, club_qid: str, club_title: str, y0: int,
              career: dict, stats: dict) -> dict:
    stints = career.get(qid) or []
    srows = stats.get(qid) or []
    if not stints and not srows:
        return {}
    root = club_root(club_title)

    # Stats de liga de temporadas ANTERIORES, nivel senior.
    past = [r for r in srows if r[0] < y0]
    senior_past = [r for r in past if not is_reserve(r[1])]

    # ha/hg: con ESTA camiseta (qid o raíz exacta; los filiales no cuentan).
    mine = [r for r in past if same_club(r[1], r[2], club_qid, root) and not is_reserve(r[1])]
    ha = sum(r[3] for r in mine)
    hg = sum(r[4] for r in mine)

    # ca/cg: toda la carrera senior antes de esta temporada. La fuente de
    # stats por temporada tiene huecos enormes en los 90 (Roberto Carlos no
    # tiene filas en toda su etapa europea), así que el total es el MÁXIMO
    # de la suma de filas y la aproximación por etapas: cada etapa senior
    # aporta sus apps/goals prorrateados a los años cerrados antes de T.
    ca = sum(r[3] for r in senior_past)
    cg = sum(r[4] for r in senior_past)
    ca_st = cg_st = 0
    for sy, ey, cname, cqid, apps, goals in stints:
        if is_reserve(cname):
            continue
        span = max(1, ey - sy)          # temporadas cerradas de la etapa
        before = min(max(y0 - sy, 0), span)
        if before:
            ca_st += round(apps * before / span)
            cg_st += round(goals * before / span)
    ca = max(ca, ca_st)
    cg = max(cg, cg_st)
    # ha/hg con el mismo criterio híbrido para la etapa en el club actual.
    ha_st = hg_st = 0
    for sy, ey, cname, cqid, apps, goals in stints:
        if is_reserve(cname) or not same_club(cname, cqid, club_qid, root):
            continue
        span = max(1, ey - sy)
        before = min(max(y0 - sy, 0), span)
        if before:
            ha_st += round(apps * before / span)
            hg_st += round(goals * before / span)
    ha = max(ha, ha_st)
    hg = max(hg, hg_st)

    # pa/pg: temporada inmediatamente anterior (suma si hubo traspaso).
    prev = [r for r in senior_past if r[0] == y0 - 1]
    pa = sum(r[3] for r in prev) if prev else None
    pg = sum(r[4] for r in prev) if prev else None

    # j: inicio de la etapa senior continua en el club actual que cubre T.
    j = None
    for sy, ey, cname, cqid, apps, goals in stints:
        if is_reserve(cname):
            continue
        if same_club(cname, cqid, club_qid, root) and sy <= y0 and ey >= y0 - 1:
            j = sy if j is None else min(j, sy)

    # pcl: club senior de otra familia del que procede (llegada reciente).
    pcl = None
    if j is not None and 0 <= y0 - j <= RECENT_ARRIVAL:
        best = None
        for sy, ey, cname, cqid, apps, goals in stints:
            if same_club(cname, cqid, club_qid, root) or is_reserve(cname):
                continue
            if family(cname, root):
                continue
            if sy < j and ey >= j - 1:  # etapa activa justo antes de la llegada
                if best is None or ey > best[1]:
                    best = (cname, ey)
        if best is None:
            # Sin solape exacto: la etapa senior más reciente cerrada antes de j.
            for sy, ey, cname, cqid, apps, goals in stints:
                if same_club(cname, cqid, club_qid, root) or is_reserve(cname):
                    continue
                if family(cname, root):
                    continue
                if ey < j and (best is None or ey > best[1]):
                    best = (cname, ey)
        if best:
            pcl = best[0]

    # canterano: primera etapa senior de la carrera ES este club.
    homegrown = False
    first = None
    for sy, ey, cname, cqid, apps, goals in stints:
        if is_reserve(cname):
            continue
        if family(cname, root) and not same_club(cname, cqid, club_qid, root):
            continue  # filial de la propia familia con otro nombre
        first = (sy, cname, cqid)
        break
    if first and same_club(first[1], first[2], club_qid, root):
        homegrown = True

    out = {}
    if j is not None:
        out["j"] = j
    if homegrown:
        out["hg0"] = 1
    if ha:
        out["ha"] = ha
    if hg:
        out["hg"] = hg
    if ca:
        out["ca"] = ca
    if cg:
        out["cg"] = cg
    if pa:
        out["pa"] = pa
        if pg:
            out["pg"] = pg
    if pcl:
        out["pcl"] = pcl
    return out


def inject_pack(path: Path, idx: tuple) -> tuple[int, int]:
    (career, stats, cal_tendency, membership, loans, titles, comps, cal_qid,
     nt_year, nt_stints) = idx
    pack = json.loads(path.read_text(encoding="utf-8"))
    y0 = norm_label_year(pack.get("season_label") or "")
    hit = total = 0
    for club in pack.get("clubs", []):
        cqid = club.get("club_qid") or ""
        title = club.get("club_name") or club.get("club_wikipedia_title") or ""
        club_hit = 0
        for p in club.get("squad") or []:
            qid = p.get("qid")
            if not qid:
                for k in ("f", "tr", "pal", "nt"):
                    p.pop(k, None)
                continue
            f = facts_for(qid, cqid, title, y0, career, stats)
            if f:
                p["f"] = f
                club_hit += 1
            else:
                p.pop("f", None)
            tr = trajectory_for(qid, y0, career, stats, cal_tendency)
            if tr:
                p["tr"] = tr
            else:
                p.pop("tr", None)
            pal = palmares_for(qid, y0, career, stats, cal_tendency, membership, loans, titles, comps, cal_qid)
            if pal:
                p["pal"] = pal
            else:
                p.pop("pal", None)
            nt = internac_for(qid, y0, nt_year, nt_stints)
            if nt:
                p["nt"] = nt
            else:
                p.pop("nt", None)
        if club_hit:
            hit += 1
            total += club_hit
    path.write_text(json.dumps(pack, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return hit, total


def inject_all(only: Path | None = None, resume: bool = False) -> tuple[int, int, int]:
    if not (DATA / "career").exists():
        print(f"[facts] AVISO: no existe {DATA}; packs sin hechos de carrera")
        return 0, 0, 0
    print("[facts] cargando trayectorias, stats, membresías y palmarés de club...")
    idx = load_indexes()
    (career, stats, cal_tendency, membership, loans, titles, comps, cal_qid,
     nt_year, nt_stints) = idx
    print(f"[facts] {len(career)} trayectorias, {len(stats)} jugadores con stats de liga, "
          f"{len(titles)} clubes/raíces con títulos")
    paths = [only] if only else sorted(SEASONS_DIR.glob("*.json"))
    packs = clubs = players = skipped = 0
    for path in paths:
        if not path.exists():
            continue
        # Reanudación barata (--reanudar): el pack ya inyectado se salta.
        # Seguro porque inject_pack escribe el archivo entero al final: un
        # pack o tiene pal en sus jugadores o es que no se llegó a escribir.
        # No vale para regenerar con lógica nueva: para eso, pasada completa.
        if resume:
            try:
                prev = json.loads(path.read_text(encoding="utf-8"))
                if any(pl.get("pal") for c in prev.get("clubs", []) for pl in (c.get("squad") or [])):
                    skipped += 1
                    continue
            except Exception:
                pass
        hc, n = inject_pack(path, idx)
        packs += 1
        clubs += hc
        players += n
    if skipped:
        print(f"[facts] {skipped} packs ya inyectados, saltados")
    return packs, clubs, players


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    only = Path(args[0]) if args else None
    packs, clubs, players = inject_all(only, resume="--reanudar" in sys.argv)
    print(f"[facts] hechos inyectados en {packs} packs: {players} jugadores de {clubs} clubes")


if __name__ == "__main__":
    main()
