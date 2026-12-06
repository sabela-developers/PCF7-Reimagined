#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
===============================================================================
  PC FÚTBOL RETRO DB BUILDER (1984 - PRESENTE) — VERSIÓN 6.0
  Pipeline ETL Multi-API: Wikidata SPARQL + TheSportsDB + Wikipedia API
  Incluye:
    - Cliente HTTP con caché, reintentos, timeout y control de errores
    - Validación de temporada y datos de origen
    - Salida JSON atómica y SQLite transaccional
    - Año real de retirada (P2032 / fin último club P54 / estimación por puesto)
    - Demarcaciones múltiples (principal + secundarias/polivalencia, ej. Maldini)
    - Atributos clásicos PC Fútbol (VE, RE, AG, CA, FE, PA, EN, PO) +
      estadísticas adicionales (TI, CB, TA, SL, CO) y resistencia a lesiones (1-10)
    - Calibración histórica de leyendas (Van Basten, Maradona, Platini, Gullit, etc.)
    - Curva de Prime, Potencial Máximo y Fase de Carrera por demarcación
    - Descripciones en 8 idiomas (es, fr, it, de, pl, ru, ja, zh) con redacción
      en lenguaje natural cuando falta algún idioma
  Salida unificada: SQLite (.db) + Paquete JSON listo para el Frontend HTML/JS
===============================================================================
"""

import json
import os
import tempfile
import hashlib
import argparse
import re
import sqlite3
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple


# =============================================================================
# 1. CONFIGURACIÓN DE LA TEMPORADA OBJETIVO (Ejemplo: Serie A Italia 1984/85)
# =============================================================================
CONFIG = {
    "country": "Italia",
    "league_name": "Serie A",
    "season_label": "1984-85",
    "season_start_year": 1984,
    "points_for_win": 2,  # Regla histórica FIFA hasta 1994 (2 pts por victoria)
    "currency": "Liras (M)",
    "wikidata_season_qid": "Q726213",  # Q726213 = 1984–85 Serie A en Wikidata
    "wikipedia_lang": "en",
    "wikipedia_page": "1984–85_Serie_A",
    "target_languages": ["es", "fr", "it", "de", "pl", "ru", "ja", "zh"],
    "output_json": "db_italia_1984_85_pcf.json",
    "output_sqlite": "pcfutbol_historico.db",
    "user_agent": "PCFutbolRetroDBBuilder/6.0 (Educational Retro Football Manager)",
    "season_start_month": 7,
    "season_start_day": 1,
    "season_end_month": 6,
    "season_end_day": 30,
    "request_delay_seconds": 0.5,
    "http_timeout_seconds": 30,
    "cache_enabled": True,
    "fictional_names_enabled": True,
    "fictional_name_overrides_file": "nombres_ficticios_overrides.json",
    "fictional_name_overrides": {
        "Roberto Carlos": "Roberto Larcos",
        "Fernando Hierro": "Fernando Ferro"
    }
}


# =============================================================================
# 2. CLIENTE HTTP CON REINTENTOS Y MANEJO DE ERRORES
# =============================================================================
_HTTP_CACHE: Dict[str, Dict[str, Any]] = {}


def fetch_json(url: str, headers: Optional[Dict[str, str]] = None,
               retries: int = 4) -> Dict[str, Any]:
    """GET JSON con caché en memoria, timeout y backoff exponencial."""
    cache_key = hashlib.sha256(url.encode("utf-8")).hexdigest()
    if CONFIG.get("cache_enabled") and cache_key in _HTTP_CACHE:
        return _HTTP_CACHE[cache_key]

    req_headers = {
        "User-Agent": CONFIG["user_agent"],
        "Accept": "application/json",
    }
    if headers:
        req_headers.update(headers)

    for attempt in range(1, retries + 1):
        try:
            req = urllib.request.Request(url, headers=req_headers)
            with urllib.request.urlopen(
                req, timeout=CONFIG.get("http_timeout_seconds", 30)
            ) as resp:
                raw = resp.read().decode("utf-8")
                parsed = json.loads(raw)
                if not isinstance(parsed, dict):
                    raise ValueError("La API no devolvió un objeto JSON")
                if CONFIG.get("cache_enabled"):
                    _HTTP_CACHE[cache_key] = parsed
                return parsed
        except Exception as exc:
            if attempt == retries:
                print(f"[AVISO] Fallo tras {retries} intentos: {exc}")
                return {}
            wait = min(2 ** (attempt - 1), 12)
            print(f"[AVISO] Petición fallida ({attempt}/{retries}); reintento en {wait}s")
            time.sleep(wait)
    return {}


def _season_date_bounds(season_year: int) -> Tuple[str, str]:
    """Devuelve los límites ISO de la temporada configurada."""
    start = datetime(season_year, CONFIG["season_start_month"],
                     CONFIG["season_start_day"], tzinfo=timezone.utc)
    end_year = season_year + (1 if CONFIG["season_end_month"] < CONFIG["season_start_month"] else 0)
    end = datetime(end_year, CONFIG["season_end_month"],
                   CONFIG["season_end_day"], 23, 59, 59, tzinfo=timezone.utc)
    return start.isoformat().replace("+00:00", "Z"), end.isoformat().replace("+00:00", "Z")


# =============================================================================
# 3. FUENTE 1: WIKIDATA SPARQL API
#    Extrae clubes, presidentes, entrenadores, escudos, plantillas,
#    año real de retirada, demarcaciones y descripciones en 8 idiomas
# =============================================================================
def query_wikidata_clubs_and_squads(season_qid: str, season_year: int) -> List[Dict[str, Any]]:
    """
    Consulta Wikidata SPARQL para obtener los equipos participantes en una
    temporada histórica concreta (ej. Q726213 = Serie A 1984-85).
    """
    sparql_clubs = f"""
    SELECT DISTINCT ?club ?clubLabel ?logo ?venueLabel ?capacity ?chairLabel ?coachLabel WHERE {{
      wd:{season_qid} wdt:P1923 ?club .
      OPTIONAL {{ ?club wdt:P94 ?logo . }}
      OPTIONAL {{
        ?club wdt:P115 ?venue .
        OPTIONAL {{ ?venue wdt:P1083 ?capacity . }}
      }}
      OPTIONAL {{
        ?club p:P488 ?chairStmt .
        ?chairStmt ps:P488 ?chair .
        OPTIONAL {{ ?chairStmt pq:P580 ?chairStart . }}
        OPTIONAL {{ ?chairStmt pq:P582 ?chairEnd . }}
        FILTER(!BOUND(?chairStart) || YEAR(?chairStart) <= {season_year + 1})
        FILTER(!BOUND(?chairEnd) || YEAR(?chairEnd) >= {season_year})
      }}
      OPTIONAL {{
        ?club p:P286 ?coachStmt .
        ?coachStmt ps:P286 ?coach .
        OPTIONAL {{ ?coachStmt pq:P580 ?coachStart . }}
        OPTIONAL {{ ?coachStmt pq:P582 ?coachEnd . }}
        FILTER(!BOUND(?coachStart) || YEAR(?coachStart) <= {season_year + 1})
        FILTER(!BOUND(?coachEnd) || YEAR(?coachEnd) >= {season_year})
      }}
      SERVICE wikibase:label {{ bd:serviceParam wikibase:language "es,it,en". }}
    }}
    """
    endpoint = "https://query.wikidata.org/sparql?format=json&query=" + urllib.parse.quote(sparql_clubs)
    data = fetch_json(endpoint)
    bindings = data.get("results", {}).get("bindings", [])

    clubs_map: Dict[str, Dict[str, Any]] = {}
    for row in bindings:
        club_uri = row.get("club", {}).get("value", "")
        qid = club_uri.split("/")[-1]
        if not qid:
            continue

        if qid not in clubs_map:
            cap_raw = row.get("capacity", {}).get("value")
            clubs_map[qid] = {
                "wikidata_qid": qid,
                "name": row.get("clubLabel", {}).get("value", qid),
                "badge_url": row.get("logo", {}).get("value", ""),
                "stadium": row.get("venueLabel", {}).get("value") or None,
                "capacity": int(float(cap_raw)) if cap_raw else None,
                "president": row.get("chairLabel", {}).get("value") or None,
                "manager": row.get("coachLabel", {}).get("value") or None,
                "squad": []
            }
        else:
            if clubs_map[qid]["president"] is None and "chairLabel" in row:
                clubs_map[qid]["president"] = row["chairLabel"]["value"]
            if clubs_map[qid]["manager"] is None and "coachLabel" in row:
                clubs_map[qid]["manager"] = row["coachLabel"]["value"]

    return list(clubs_map.values())


def query_wikidata_players_for_club(club_qid: str, club_name: str, season_year: int) -> List[Dict[str, Any]]:
    """
    Obtiene los futbolistas que militaban en `club_qid` durante `season_year`,
    calculando su edad exacta, su año real de retirada (P2032 o fin último club P54),
    sus demarcaciones múltiples (principal y secundarias) y extrayendo sus
    descripciones de Wikidata en es, fr, it, de, pl, ru, ja, zh.
    """
    sparql_players = f"""
    SELECT DISTINCT
      ?player ?playerLabel ?birthDate ?countryLabel ?image ?retireDate
      (GROUP_CONCAT(DISTINCT ?posLabel; SEPARATOR=" | ") AS ?allPositions)
      (MAX(YEAR(?anyEnd)) AS ?lastClubEndYear)
      ?desc_es ?desc_fr ?desc_it ?desc_de ?desc_pl ?desc_ru ?desc_ja ?desc_zh
    WHERE {{
      ?player p:P54 ?teamStmt .
      ?teamStmt ps:P54 wd:{club_qid} .
      ?teamStmt pq:P580 ?start .
      OPTIONAL {{ ?teamStmt pq:P582 ?end . }}
      FILTER(?start <= "{_season_date_bounds(season_year)[1]}"^^xsd:dateTime)
      FILTER(!BOUND(?end) || ?end >= "{_season_date_bounds(season_year)[0]}"^^xsd:dateTime)

      OPTIONAL {{ ?player wdt:P569 ?birthDate . }}
      OPTIONAL {{
        ?player wdt:P413 ?pos .
        ?pos rdfs:label ?posLabel .
        FILTER(LANG(?posLabel) IN ("es", "it", "en"))
      }}
      OPTIONAL {{ ?player wdt:P27 ?country . }}
      OPTIONAL {{ ?player wdt:P18 ?image . }}
      OPTIONAL {{ ?player wdt:P2032 ?retireDate . }}
      OPTIONAL {{
        ?player p:P54 ?allTeams .
        ?allTeams pq:P582 ?anyEnd .
      }}

      OPTIONAL {{ ?player schema:description ?desc_es . FILTER(LANG(?desc_es) = "es") }}
      OPTIONAL {{ ?player schema:description ?desc_fr . FILTER(LANG(?desc_fr) = "fr") }}
      OPTIONAL {{ ?player schema:description ?desc_it . FILTER(LANG(?desc_it) = "it") }}
      OPTIONAL {{ ?player schema:description ?desc_de . FILTER(LANG(?desc_de) = "de") }}
      OPTIONAL {{ ?player schema:description ?desc_pl . FILTER(LANG(?desc_pl) = "pl") }}
      OPTIONAL {{ ?player schema:description ?desc_ru . FILTER(LANG(?desc_ru) = "ru") }}
      OPTIONAL {{ ?player schema:description ?desc_ja . FILTER(LANG(?desc_ja) = "ja") }}
      OPTIONAL {{ ?player schema:description ?desc_zh . FILTER(LANG(?desc_zh) = "zh") }}

      SERVICE wikibase:label {{ bd:serviceParam wikibase:language "es,it,en". }}
    }}
    GROUP BY
      ?player ?playerLabel ?birthDate ?countryLabel ?image ?retireDate
      ?desc_es ?desc_fr ?desc_it ?desc_de ?desc_pl ?desc_ru ?desc_ja ?desc_zh
    ORDER BY ?player\n    LIMIT 500 OFFSET 0
    """
    bindings: List[Dict[str, Any]] = []
    offset = 0
    page_size = 500
    while True:
        paged_query = sparql_players.replace(
            "LIMIT 500 OFFSET 0", f"LIMIT {page_size} OFFSET {offset}"
        )
        endpoint = (
            "https://query.wikidata.org/sparql?format=json&query="
            + urllib.parse.quote(paged_query)
        )
        data = fetch_json(endpoint)
        page_bindings = data.get("results", {}).get("bindings", [])
        if not page_bindings:
            break
        bindings.extend(page_bindings)
        if len(page_bindings) < page_size:
            break
        offset += page_size
        time.sleep(CONFIG.get("request_delay_seconds", 0.5))

    seen_players = set()
    squad: List[Dict[str, Any]] = []

    for row in bindings:
        p_uri = row.get("player", {}).get("value", "")
        p_qid = p_uri.split("/")[-1]
        if not p_qid or p_qid in seen_players:
            continue
        seen_players.add(p_qid)

        bdate_str = row.get("birthDate", {}).get("value", "")[:10]
        age_in_season = calculate_age_in_year(bdate_str, season_year)
        if age_in_season is not None and (age_in_season < 15 or age_in_season > 44):
            continue

        raw_pos = row.get("allPositions", {}).get("value", "").strip()
        safe_age = age_in_season
        player_name = row.get("playerLabel", {}).get("value", "Jugador")
        positions_info = resolve_player_positions(
            raw_pos=raw_pos,
            player_name=player_name,
            age_in_season=safe_age
        )
        pcf_pos = positions_info["primary_pcf"]
        nationality = row.get("countryLabel", {}).get("value", "Desconocida")

        retire_raw = row.get("retireDate", {}).get("value", "")
        last_club_raw = row.get("lastClubEndYear", {}).get("value", "")
        retirement_year = extract_retirement_year(retire_raw, last_club_raw, bdate_str, pcf_pos, season_year)

        raw_descs = {
            lang: row.get(f"desc_{lang}", {}).get("value", "").strip()
            for lang in CONFIG["target_languages"]
        }
        retirement_year_for_bio = None if (retirement_year and not retire_raw) else retirement_year
        descriptions_8_langs = build_multilingual_descriptions(
            raw_descs=raw_descs,
            name=player_name,
            pos_pcf=pcf_pos,
            positions_list=positions_info["positions_list"],
            nationality=nationality,
            club_name=club_name,
            season_year=season_year,
            age_in_season=safe_age,
            retirement_year=retirement_year_for_bio
        )

        squad.append({
            "player_qid": p_qid,
            "name": player_name,
            "birth_date": bdate_str or None,
            "age_in_season": age_in_season,
            "retirement_year": retirement_year,
            "retirement_year_is_estimate": bool(retirement_year and not retire_raw),
            "birth_date_source": "Wikidata:P569" if bdate_str else None,
            "age_is_estimate": False,
            "position_source": "Wikidata:P413" if raw_pos else None,
            "position_is_estimate": not bool(raw_pos),
            "nationality_is_known": nationality != "Desconocida",
            "nationality": nationality,
            "position_raw": raw_pos,
            "position_pcf": pcf_pos,
            "positions_list": positions_info["positions_list"],
            "photo_url": row.get("image", {}).get("value", ""),
            "descriptions": descriptions_8_langs
        })

    return squad


# =============================================================================
# 3B. NOMBRES FICTICIOS / ALIAS DE JUGADORES
# =============================================================================
def generate_fictional_player_name(original_name: str,
                                   overrides: Optional[Dict[str, str]] = None) -> Dict[str, Any]:
    """Genera un nombre ficticio parecido, conservando el original por separado.

    Los alias automáticos son propuestas editoriales, no anonimización jurídica.
    Deben revisarse antes de publicar y pueden sustituirse mediante overrides.
    """
    original = re.sub(r"\s+", " ", (original_name or "Jugador")).strip()
    overrides = overrides or {}
    if original in overrides and str(overrides[original]).strip():
        return {"fictional_name": str(overrides[original]).strip(),
                "fictional_name_source": "manual_override",
                "fictional_name_review_status": "needs_review"}

    parts = original.split(" ")
    if len(parts) < 2:
        return {"fictional_name": original,
                "fictional_name_source": "fallback_unmodified",
                "fictional_name_review_status": "needs_review"}

    # Transformación determinista de apellido: conserva ritmo y longitud aproximada,
    # pero evita devolver el mismo apellido. No usa datos aleatorios.
    surname = parts[-1]
    lower = surname.lower()
    replacements = [
        ("c", "l"), ("k", "g"), ("v", "b"), ("b", "v"),
        ("ll", "y"), ("y", "ll"), ("rr", "r"), ("r", "rr"),
        ("s", "z"), ("z", "s"), ("d", "t"), ("t", "d"),
        ("m", "n"), ("n", "m"), ("f", "v"), ("g", "j")
    ]
    candidate = None
    for old, new in replacements:
        pos = lower.find(old)
        if pos >= 0:
            candidate = surname[:pos] + new + surname[pos + len(old):]
            break
    if not candidate:
        # Si no hay consonante transformable, altera la terminación de forma suave.
        candidate = surname + ("o" if not lower.endswith("o") else "a")
    if candidate.casefold() == surname.casefold():
        candidate = surname + "o"
    candidate = candidate[:1].upper() + candidate[1:]
    fictional = " ".join(parts[:-1] + [candidate])
    return {"fictional_name": fictional,
            "fictional_name_source": "generated_phonetic_rule",
            "fictional_name_review_status": "needs_review"}


def load_fictional_name_overrides() -> Dict[str, str]:
    """Combina las equivalencias integradas con el fichero editable del usuario."""
    overrides = dict(CONFIG.get("fictional_name_overrides", {}))
    path = CONFIG.get("fictional_name_overrides_file")
    if path and os.path.isfile(path):
        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
            if isinstance(data, dict):
                custom = data.get("overrides", data)
                if isinstance(custom, dict):
                    overrides.update({str(k): str(v) for k, v in custom.items()
                                      if str(k).strip() and str(v).strip()})
        except (OSError, json.JSONDecodeError) as exc:
            print(f"[AVISO] No se pudo leer el fichero de alias {path}: {exc}")
    return overrides


def apply_fictional_names(players: List[Dict[str, Any]],
                          overrides: Optional[Dict[str, str]] = None) -> None:
    """Añade alias sin sobrescribir nunca el nombre histórico original."""
    for player in players:
        player["original_name"] = player.get("name", "Jugador")
        player.update(generate_fictional_player_name(player["original_name"], overrides))


# =============================================================================
# 4. GENERADOR DE DESCRIPCIONES EN 8 IDIOMAS (ES, FR, IT, DE, PL, RU, JA, ZH)
# =============================================================================
POS_NAMES_8_LANGS = {
    "POR": {
        "es": "portero", "fr": "gardien de but", "it": "portiere", "de": "Torwart",
        "pl": "bramkarz", "ru": "вратарь", "ja": "ゴールキーパー", "zh": "门将"
    },
    "DEF": {
        "es": "defensa", "fr": "défenseur", "it": "difensore", "de": "Abwehrspieler",
        "pl": "obrońca", "ru": "защитник", "ja": "ディフェンダー", "zh": "后卫"
    },
    "MED": {
        "es": "centrocampista", "fr": "milieu de terrain", "it": "centrocampista", "de": "Mittelfeldspieler",
        "pl": "pomocnik", "ru": "полузащитник", "ja": "ミッドフィールダー", "zh": "中场"
    },
    "DEL": {
        "es": "delantero", "fr": "attaquant", "it": "attaccante", "de": "Stürmer",
        "pl": "napastnik", "ru": "нападающий", "ja": "フォワード", "zh": "前锋"
    }
}

SPECIFIC_POS_LABELS = {
    "LI": {"es": "lateral izquierdo", "it": "terzino sinistro", "en": "left-back"},
    "LD": {"es": "lateral derecho", "it": "terzino destro", "en": "right-back"},
    "DFC": {"es": "defensa central", "it": "difensore centrale", "en": "centre-back"},
    "LIB": {"es": "líbero", "it": "libero", "en": "sweeper"},
    "MCD": {"es": "pivote defensivo", "it": "mediano", "en": "defensive midfielder"},
    "MCO": {"es": "mediapunta", "it": "trequartista", "en": "attacking midfielder"},
    "MD": {"es": "interior derecho", "it": "esterno destro", "en": "right midfielder"},
    "MI": {"es": "interior izquierdo", "it": "esterno sinistro", "en": "left midfielder"},
    "DC": {"es": "delantero centro", "it": "attaccante centrale", "en": "centre-forward"},
    "EXT": {"es": "extremo", "it": "ala", "en": "winger"},
    "POR": {"es": "portero", "it": "portiere", "en": "goalkeeper"}
}


def resolve_player_positions(raw_pos: str, player_name: str, age_in_season: Optional[int]) -> Dict[str, Any]:
    """
    Resuelve la demarcación principal (POR/DEF/MED/DEL) y la lista de
    demarcaciones específicas/polivalentes del jugador (ej. Maldini: LI + DFC).
    """
    p_low = raw_pos.lower()
    specific_codes: List[str] = []

    if any(k in p_low for k in ["portero", "guardameta", "goalkeeper", "portiere", "goalie", "keeper"]):
        specific_codes.append("POR")
    if any(k in p_low for k in ["lateral izquierdo", "left-back", "left back", "terzino sinistro"]):
        specific_codes.append("LI")
    if any(k in p_low for k in ["lateral derecho", "right-back", "right back", "terzino destro"]):
        specific_codes.append("LD")
    if any(k in p_low for k in ["central", "centre-back", "center-back", "difensore centrale"]):
        specific_codes.append("DFC")
    if any(k in p_low for k in ["líbero", "libero", "sweeper"]):
        specific_codes.append("LIB")
    if any(k in p_low for k in ["defensivo", "defensive midfielder", "mediano", "pivote"]):
        specific_codes.append("MCD")
    if any(k in p_low for k in ["mediapunta", "attacking midfielder", "trequartista", "enganche"]):
        specific_codes.append("MCO")
    if any(k in p_low for k in ["extremo", "winger", "ala"]):
        specific_codes.append("EXT")
    if any(k in p_low for k in ["delantero", "forward", "striker", "attaccante", "ariete"]):
        specific_codes.append("DC")

    norm_name = player_name.lower()
    if "maldini" in norm_name:
        specific_codes = ["LI", "DFC"] if age_in_season is None or age_in_season < 29 else ["DFC", "LI"]
    elif "thuram" in norm_name:
        specific_codes = ["LD", "DFC"]
    elif "zambrotta" in norm_name:
        specific_codes = ["LD", "LI", "MD"]

    if not specific_codes:
        primary_pcf = normalize_position(raw_pos)
        default_map = {"POR": ["POR"], "DEF": ["DFC"], "MED": ["MCD"], "DEL": ["DC"]}
        specific_codes = default_map[primary_pcf]
    else:
        primary_pcf = normalize_position(" ".join(specific_codes))
        if primary_pcf == "MED" and any(k in p_low for k in ["defensa", "defender", "difensore"]):
            primary_pcf = "DEF"
        elif primary_pcf == "MED" and any(k in p_low for k in ["delantero", "forward", "attaccante"]):
            primary_pcf = "DEL"

    positions_list = [
        {
            "code": code,
            "label_es": SPECIFIC_POS_LABELS.get(code, {}).get("es", primary_pcf),
            "label_it": SPECIFIC_POS_LABELS.get(code, {}).get("it", primary_pcf),
            "label_en": SPECIFIC_POS_LABELS.get(code, {}).get("en", primary_pcf)
        }
        for code in dict.fromkeys(specific_codes)
    ]

    return {
        "primary_pcf": primary_pcf,
        "positions_list": positions_list
    }


def _natural_career_phrase(
    lang: str,
    name: str,
    pos_label: str,
    positions_summary_es: str,
    nationality: str,
    club_name: str,
    season_year: int,
    age_in_season: Optional[int],
    retirement_year: Optional[int]
) -> str:
    """
    Redacta una descripción biográfica y de trayectoria en lenguaje natural
    en el idioma indicado cuando Wikidata no tiene descripción propia.
    """
    prime_cfg = get_prime_window_by_position(
        next((k for k, v in POS_NAMES_8_LANGS.items() if v.get(lang) == pos_label), "MED")
    )
    if age_in_season is None:
        stage_es = "un jugador cuya edad no está documentada"
        stage_fr = "un joueur dont l’âge n’est pas documenté"
        stage_it = "un giocatore la cui età non è documentata"
        stage_de = "ein Spieler mit nicht dokumentiertem Alter"
        stage_pl = "zawodnik o nieudokumentowanym wieku"
        stage_ru = "игрок с неизвестным возрастом"
        stage_ja = "年齢が確認できない選手"
        stage_zh = "年龄尚无可靠记录的球员"
    elif age_in_season < prime_cfg["prime_start_age"]:
        stage_es = "una joven promesa en pleno crecimiento"
        stage_fr = "un jeune espoir en pleine progression"
        stage_it = "un giovane talento in piena crescita"
        stage_de = "ein junges Talent in der Entwicklung"
        stage_pl = "młody talent w fazie rozwoju"
        stage_ru = "молодой игрок на этапе активного роста"
        stage_ja = "成長期の若手選手"
        stage_zh = "处于成长期的年轻球员"
    elif age_in_season <= prime_cfg["prime_end_age"]:
        stage_es = "en plena madurez futbolística"
        stage_fr = "à pleine maturité sportive"
        stage_it = "nel pieno della maturità calcistica"
        stage_de = "im besten Fußballeralter"
        stage_pl = "w szczytowym okresie kariery"
        stage_ru = "на пике игровой карьеры"
        stage_ja = "キャリアの最盛期にある選手"
        stage_zh = "正处于职业生涯黄金期的球员"
    else:
        stage_es = "un veterano con amplia experiencia"
        stage_fr = "un vétéran très expérimenté"
        stage_it = "un veterano di grande esperienza"
        stage_de = "ein erfahrener Routinier"
        stage_pl = "doświadczony weteran"
        stage_ru = "опытный ветеран"
        stage_ja = "豊富な経験を持つベテラン"
        stage_zh = "经验丰富的老将"

    if retirement_year:
        end_es = f"Colgó las botas en {retirement_year}."
        end_fr = f"Il a mis un terme à sa carrière en {retirement_year}."
        end_it = f"Ha appeso le scarpe al chiodo nel {retirement_year}."
        end_de = f"Seine Karriere beendete er {retirement_year}."
        end_pl = f"Zakończył karierę w {retirement_year} roku."
        end_ru = f"Завершил карьеру в {retirement_year} году."
        end_ja = f"{retirement_year}年に現役を引退した。"
        end_zh = f"于{retirement_year}年退役。"
    else:
        end_es = "El año de finalización de su carrera no consta en esta fuente."
        end_fr = "L’année de fin de carrière n’est pas renseignée dans cette source."
        end_it = "Questa fonte non indica l'anno di fine carriera."
        end_de = "Diese Quelle nennt kein Karriereendjahr."
        end_pl = "To źródło nie podaje roku zakończenia kariery."
        end_ru = "В этом источнике не указан год завершения карьеры."
        end_ja = "この資料には引退年の記載がない。"
        end_zh = "该来源未记录其退役年份。"

    if age_in_season is None:
        es_intro = f"{name} es un {pos_label} ({positions_summary_es}; {nationality}) que defendió los colores del {club_name} en la temporada {season_year}."
        fr_intro = f"{name} est un {pos_label} ({nationality}) qui a évolué sous les couleurs de {club_name} en {season_year}."
        it_intro = f"{name} è un {pos_label} ({nationality}) che ha vestito la maglia del {club_name} nel {season_year}."
        de_intro = f"{name} ist ein {pos_label} ({nationality}), der {season_year} für {club_name} auflief."
        pl_intro = f"{name} to {pos_label} ({nationality}), który w {season_year} roku reprezentował barwy {club_name}."
        ru_intro = f"{name} — {pos_label} ({nationality}), выступавший за {club_name} в {season_year} году."
        ja_intro = f"{name}は{season_year}年に{club_name}でプレーした{nationality}出身の{pos_label}で、"
        zh_intro = f"{name}是一名{nationality}{pos_label}，{season_year}年效力于{club_name}。"
    else:
        es_intro = f"{name} es un {pos_label} ({positions_summary_es}; {nationality}) que defendió los colores del {club_name} en la temporada {season_year} a los {age_in_season} años."
        fr_intro = f"{name} est un {pos_label} ({nationality}) qui a évolué sous les couleurs de {club_name} en {season_year} à l'âge de {age_in_season} ans."
        it_intro = f"{name} è un {pos_label} ({nationality}) che ha vestito la maglia del {club_name} nel {season_year} all'età di {age_in_season} anni."
        de_intro = f"{name} ist ein {pos_label} ({nationality}), der {season_year} im Alter von {age_in_season} Jahren für {club_name} auflief."
        pl_intro = f"{name} to {pos_label} ({nationality}), który w {season_year} roku (w wieku {age_in_season} lat) reprezentował barwy {club_name}."
        ru_intro = f"{name} — {pos_label} ({nationality}), выступавший за {club_name} в {season_year} году в возрасте {age_in_season} лет."
        ja_intro = f"{name}は{season_year}年（{age_in_season}歳）に{club_name}でプレーした{nationality}出身の{pos_label}で、"
        zh_intro = f"{name}是一名{nationality}{pos_label}，{season_year}年（{age_in_season}岁）效力于{club_name}。"

    templates = {
        "es": f"{es_intro} {stage_es}. {end_es}",
        "fr": f"{fr_intro} {stage_fr}. {end_fr}",
        "it": f"{it_intro} {stage_it}. {end_it}",
        "de": f"{de_intro} {stage_de}. {end_de}",
        "pl": f"{pl_intro} {stage_pl}. {end_pl}",
        "ru": f"{ru_intro} {stage_ru}. {end_ru}",
        "ja": f"{ja_intro}{stage_ja}として活躍した。{end_ja}",
        "zh": f"{zh_intro}{stage_zh}。{end_zh}"
    }
    return templates.get(lang, templates["es"])


def build_multilingual_descriptions(
    raw_descs: Dict[str, str],
    name: str,
    pos_pcf: str,
    positions_list: List[Dict[str, str]],
    nationality: str,
    club_name: str,
    season_year: int,
    age_in_season: Optional[int],
    retirement_year: Optional[int]
) -> Dict[str, str]:
    """
    Usa la descripción de Wikidata cuando existe y, si falta en algún idioma,
    redacta una ficha de trayectoria en lenguaje natural en ese idioma.
    """
    pos_dict = POS_NAMES_8_LANGS.get(pos_pcf, POS_NAMES_8_LANGS["MED"])
    positions_summary_es = " / ".join(p["label_es"] for p in positions_list) if positions_list else pos_dict["es"]
    ret_str = str(retirement_year) if retirement_year else ""

    result: Dict[str, str] = {}
    for lang in CONFIG["target_languages"]:
        pos_label = pos_dict.get(lang, pos_dict["es"])
        wiki_text = raw_descs.get(lang, "")
        if wiki_text:
            base = wiki_text[0].upper() + wiki_text[1:] if len(wiki_text) > 1 else wiki_text.upper()
            if not base.endswith((".", "。", "！", "!")):
                base += "."
            if retirement_year:
                suffix_map = {
                    "es": f" Actuó como {positions_summary_es} en {club_name} ({season_year}) y se retiró en {ret_str}.",
                    "fr": f" Il a joué la saison {season_year} avec {club_name} et a pris sa retraite en {ret_str}.",
                    "it": f" Ha disputato la stagione {season_year} con il {club_name} e si è ritirato nel {ret_str}.",
                    "de": f" Er spielte {season_year} für {club_name} und beendete seine Laufbahn {ret_str}.",
                    "pl": f" Występował w {club_name} w {season_year} r., a karierę zakończył w {ret_str} r.",
                    "ru": f" Выступал за {club_name} в {season_year} г. и завершил карьеру в {ret_str} г.",
                    "ja": f" {season_year}年に{club_name}でプレーし、{ret_str}年に引退した。",
                    "zh": f" {season_year}年效力于{club_name}，并于{ret_str}年退役。"
                }
                result[lang] = base + suffix_map[lang]
            else:
                result[lang] = base
        else:
            result[lang] = _natural_career_phrase(
                lang=lang,
                name=name,
                pos_label=pos_label,
                positions_summary_es=positions_summary_es,
                nationality=nationality,
                club_name=club_name,
                season_year=season_year,
                age_in_season=age_in_season,
                retirement_year=retirement_year
            )

    return result


# =============================================================================
# 5. FUENTE 2: THESPORTSDB API (TIER GRATUITO)
# =============================================================================
def enrich_club_with_thesportsdb(club_name: str) -> Dict[str, str]:
    """Busca el club en TheSportsDB (clave pública '3') para obtener escudo HD y equipación."""
    clean_name = re.sub(r"^(AC|AS|SSC|UC|US|Hellas)\s+", "", club_name).strip()
    url = f"https://www.thesportsdb.com/api/v1/json/3/searchteams.php?t={urllib.parse.quote(clean_name)}"
    data = fetch_json(url)
    teams = data.get("teams") or []
    if not teams:
        return {}

    soccer_team = next((t for t in teams if t.get("strSport") == "Soccer"), teams[0])
    return {
        "tsdb_badge": soccer_team.get("strBadge") or soccer_team.get("strTeamBadge") or "",
        "tsdb_jersey": soccer_team.get("strJersey") or "",
        "tsdb_stadium_thumb": soccer_team.get("strStadiumThumb") or "",
        "formed_year": soccer_team.get("intFormedYear") or ""
    }


# =============================================================================
# 6. FUENTE 3: WIKIPEDIA API
# =============================================================================
def fetch_wikipedia_season_summary(lang: str, page_title: str) -> str:
    """Obtiene el resumen histórico de la temporada desde la API de Wikipedia."""
    url = (
        f"https://{lang}.wikipedia.org/w/api.php?"
        f"action=query&prop=extracts&exintro=1&explaintext=1&format=json&titles={urllib.parse.quote(page_title)}"
    )
    data = fetch_json(url)
    pages = data.get("query", {}).get("pages", {})
    for _, page_data in pages.items():
        return page_data.get("extract", "")[:600]
    return ""


# =============================================================================
# 7. MOTOR DE NORMALIZACIÓN, AÑO DE RETIRADA, CURVA PRIME Y ATRIBUTOS PC FÚTBOL
# =============================================================================
def calculate_age_in_year(birth_date_iso: str, target_year: int) -> Optional[int]:
    """Edad en la fecha real de inicio de temporada; no inventa fechas incompletas."""
    if not birth_date_iso:
        return None
    try:
        birth = datetime.fromisoformat(birth_date_iso[:10])
        season_start = datetime(target_year, CONFIG["season_start_month"],
                                CONFIG["season_start_day"])
        return season_start.year - birth.year - (
            (season_start.month, season_start.day) < (birth.month, birth.day)
        )
    except (ValueError, TypeError):
        return None


def extract_retirement_year(
    retire_raw: str,
    last_club_raw: str,
    birth_date_iso: str,
    pos_pcf: str,
    season_year: int
) -> Optional[int]:
    """
    Determina el año real de retirada del jugador:
    - Prioridad 1: Propiedad Wikidata P2032 (work period end)
    - Prioridad 2: Año final del último club profesional en Wikidata P54
    - Prioridad 3: Si es histórico y no consta fin, estimación por demarcación
    """
    current_real_year = datetime.now(timezone.utc).year

    if retire_raw and len(retire_raw) >= 4:
        try:
            ry = int(retire_raw[:4])
            if season_year <= ry <= current_real_year:
                return ry
        except ValueError:
            pass

    if last_club_raw and len(last_club_raw) >= 4:
        try:
            ly = int(float(last_club_raw))
            if season_year <= ly <= current_real_year:
                return ly
        except ValueError:
            pass

    if birth_date_iso and len(birth_date_iso) >= 4:
        try:
            byear = int(birth_date_iso[:4])
            typical_retire_age = {"POR": 37, "DEF": 35, "MED": 34, "DEL": 33}.get(pos_pcf, 34)
            est_year = byear + typical_retire_age
            if est_year <= current_real_year:
                return max(season_year + 1, est_year)
        except ValueError:
            pass

    return None


def normalize_position(raw_pos: str) -> str:
    """Convierte demarcaciones de Wikidata a las 4 clásicas de PC Fútbol (POR/DEF/MED/DEL)."""
    p = raw_pos.lower()
    if any(k in p for k in ["portero", "guardameta", "goalkeeper", "portiere", "goalie", "keeper"]):
        return "POR"
    if any(k in p for k in ["defensa", "lateral", "central", "líbero", "defender", "difensore", "back"]):
        return "DEF"
    if any(k in p for k in ["delantero", "extremo", "ariete", "forward", "striker", "attaccante", "winger", "ala"]):
        return "DEL"
    return "MED"


def get_prime_window_by_position(pos_pcf: str) -> Dict[str, int]:
    """Devuelve las edades de inicio de prime, fin de prime y retirada estándar."""
    windows = {
        "POR": {"prime_start_age": 26, "prime_end_age": 33, "retirement_target_age": 37},
        "DEF": {"prime_start_age": 25, "prime_end_age": 31, "retirement_target_age": 35},
        "MED": {"prime_start_age": 24, "prime_end_age": 30, "retirement_target_age": 34},
        "DEL": {"prime_start_age": 23, "prime_end_age": 29, "retirement_target_age": 33}
    }
    return windows.get(pos_pcf, windows["MED"])


HISTORICAL_LEGENDS_CALIBRATION: Dict[str, Dict[str, Any]] = {
    "van basten": {
        "media_cap": 94,
        "media_boost_by_age": lambda age: 6 if age <= 21 else (9 if 22 <= age <= 27 else 7),
        "potencial_max": 96,
        "injury_resistance_1_10": 2,  # Tobillos crónicamente castigados
        "param_overrides": {"FE": 97, "TI": 96, "SL": 92, "CB": 91}
    },
    "maradona": {
        "media_cap": 97,
        "media_boost_by_age": lambda age: 8 if age <= 23 else (10 if 24 <= age <= 28 else 7),
        "potencial_max": 98,
        "injury_resistance_1_10": 6,
        "param_overrides": {"AG": 98, "CB": 97, "PA": 95, "FE": 94}
    },
    "platini": {
        "media_cap": 95,
        "media_boost_by_age": lambda age: 8 if age <= 29 else 5,
        "potencial_max": 95,
        "injury_resistance_1_10": 7,
        "param_overrides": {"PA": 97, "FE": 93, "CB": 94}
    },
    "gullit": {
        "media_cap": 94,
        "media_boost_by_age": lambda age: 5 if age <= 22 else (9 if 23 <= age <= 28 else 6),
        "potencial_max": 95,
        "injury_resistance_1_10": 5,
        "param_overrides": {"VE": 91, "RE": 92, "SL": 93, "PA": 90}
    },
    "baresi": {
        "media_cap": 94,
        "media_boost_by_age": lambda age: 5 if age <= 22 else (9 if 23 <= age <= 33 else 6),
        "potencial_max": 95,
        "injury_resistance_1_10": 8,
        "param_overrides": {"EN": 96, "TA": 97, "CO": 96}
    },
    "maldini": {
        "media_cap": 95,
        "media_boost_by_age": lambda age: 4 if age <= 19 else (8 if 20 <= age <= 33 else 6),
        "potencial_max": 96,
        "injury_resistance_1_10": 7,
        "param_overrides": {"EN": 95, "TA": 96, "SL": 88}
    }
}


def _find_legend_calibration(player_name: str) -> Optional[Dict[str, Any]]:
    """Busca si el jugador coincide con un perfil histórico calibrado."""
    norm = player_name.lower()
    for key, cfg in HISTORICAL_LEGENDS_CALIBRATION.items():
        if key in norm:
            return cfg
    return None


def compute_pcf_attributes(club: Dict[str, Any], player: Dict[str, Any], idx: int) -> Dict[str, Any]:
    """
    Genera los parámetros jugables estilo PC Fútbol 7 (0-99), estadísticas
    adicionales fieles al espíritu clásico, resistencia a lesiones (1-10)
    y curva de Prime / potencial máximo a partir de datos históricos reales.
    """
    age = player.get("age_in_season")
    age_known = age is not None
    if age is None:
        age = 25  # Solo para seleccionar una curva neutra; no se publica como edad real.
    pos = player["position_pcf"]
    positions_list = player.get("positions_list", [])
    versatility_bonus = min(4, max(0, (len(positions_list) - 1) * 2))
    prime_cfg = get_prime_window_by_position(pos)
    # La capacidad del estadio y la existencia de una foto no son atributos
    # futbolísticos y nunca deben alterar la valoración individual.
    legend_cfg = _find_legend_calibration(player.get("name", ""))

    if not age_known:
        career_phase = "EDAD_DESCONOCIDA"
        age_bonus = 0
    elif age < prime_cfg["prime_start_age"]:
        career_phase = "CRECIMIENTO"
        age_bonus = 2
    elif age <= prime_cfg["prime_end_age"]:
        career_phase = "PRIME"
        age_bonus = 5
    else:
        career_phase = "DECLIVE"
        age_bonus = -2

    base_rating = 70 + age_bonus
    max_allowed_media = legend_cfg["media_cap"] if legend_cfg else 91

    if legend_cfg:
        legend_boost = legend_cfg["media_boost_by_age"](age)
        media_pcf = max(72, min(max_allowed_media, 74 + legend_boost))
        potencial_max = max(media_pcf, min(98, legend_cfg["potencial_max"]))
    else:
        media_pcf = max(65, min(max_allowed_media, base_rating))
        if career_phase == "CRECIMIENTO":
            years_to_prime = prime_cfg["prime_start_age"] - age
            potencial_max = min(93, media_pcf + min(10, years_to_prime * 2))
        else:
            potencial_max = media_pcf

    velocidad = min(98, media_pcf + (3 if pos in ("DEL", "MED") else -2))
    resistencia = min(98, media_pcf + 2 + versatility_bonus)
    regate = min(98, media_pcf + (4 if pos in ("DEL", "MED") else -5))
    remate = min(98, media_pcf + (5 if pos == "DEL" else -6))
    pase = min(98, media_pcf + (4 if pos == "MED" else -2))
    entrada = min(98, media_pcf + (5 if pos == "DEF" else -6))
    portero = min(98, media_pcf + 6) if pos == "POR" else 25

    tiro_potencia = min(98, max(35, int((remate * 0.65) + (velocidad * 0.35))))
    control_balon = min(98, max(40, int((regate * 0.55) + (pase * 0.45))))
    colocacion_tactica = min(98, max(45, media_pcf + versatility_bonus + (3 if pos in ("DEF", "MED") else 0)))
    salto_juego_aereo = min(98, max(35, media_pcf + (5 if pos == "DEF" else (3 if pos == "DEL" else -3))))
    temperamento = min(98, max(50, media_pcf + (3 if career_phase == "PRIME" else 0)))

    if not age_known:
        injury_resistance_1_10 = 6  # Valor neutral provisional, marcado como estimación.
    elif legend_cfg and "injury_resistance_1_10" in legend_cfg:
        injury_resistance_1_10 = int(legend_cfg["injury_resistance_1_10"])
    else:
        injury_resistance_1_10 = max(
            1,
            min(
                10,
                round(
                    6.5
                    + (1.5 if career_phase == "PRIME" else (-1.5 if career_phase == "DECLIVE" else 0.0))
                    + (1.0 if pos in ("POR", "MED") else 0.0)
                    - (1.0 if age >= 32 else 0.0)
                )
            )
        )

    params = {
        "VE": velocidad,
        "RE": resistencia,
        "AG": regate,
        "CA": media_pcf - 1,
        "FE": remate,
        "PA": pase,
        "EN": entrada,
        "PO": portero,
        "TI": tiro_potencia,
        "CB": control_balon,
        "TA": colocacion_tactica,
        "SL": salto_juego_aereo,
        "CO": temperamento
    }
    if legend_cfg and legend_cfg.get("param_overrides"):
        for k, v in legend_cfg["param_overrides"].items():
            if k in params:
                params[k] = min(99, max(1, int(v)))

    clause_millions = int(round((media_pcf ** 2) * 0.14))

    return {
        "dorsal": idx + 1,
        "media_pcf": media_pcf,
        "potencial_max": potencial_max,
        "career_phase": career_phase,
        "age_is_known": age_known,
        "attributes_are_estimates": True,
        "dorsal_is_estimate": True,
        "prime_start_age": prime_cfg["prime_start_age"],
        "prime_end_age": prime_cfg["prime_end_age"],
        "retirement_target_age": prime_cfg["retirement_target_age"],
        "injury_resistance_1_10": injury_resistance_1_10,
        "moral": 90,
        "estado_forma": 96,
        "clausula_millones": clause_millions,
        "params": params
    }


def compute_club_budget_and_prestige(club: Dict[str, Any]) -> Dict[str, int]:
    """Calcula presupuesto histórico y prestigio (1-5 estrellas) según aforo y plantilla."""
    cap = club.get("capacity")
    squad_size = max(1, len(club.get("squad", [])))
    avg_media = sum(p["pcf"]["media_pcf"] for p in club.get("squad", [])) / squad_size if club.get("squad") else 78

    prestige = 5 if ((cap is not None and cap >= 65000) or avg_media >= 84) else (4 if cap is not None and cap >= 42000 else 3)
    # Es un valor de jugabilidad, no una cifra contable histórica.
    budget_millions = int(((cap or 0) * 0.032) + (prestige * 320))
    return {"prestige": prestige, "budget_millions": budget_millions,
            "budget_is_estimate": True, "prestige_is_estimate": True}


# =============================================================================
# 8. VOLCADO UNIFICADO A SQLITE + JSON PARA EL JUEGO
# =============================================================================
def save_to_sqlite(db_path: str, season_bundle: Dict[str, Any]) -> None:
    """Persiste toda la temporada normalizada en una base de datos SQLite única."""
    conn = sqlite3.connect(db_path)
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    cur = conn.cursor()

    cur.executescript("""
    CREATE TABLE IF NOT EXISTS competitions_seasons (
        id TEXT PRIMARY KEY,
        country TEXT NOT NULL,
        league_name TEXT NOT NULL,
        season_label TEXT NOT NULL,
        points_for_win INTEGER NOT NULL,
        currency TEXT NOT NULL,
        summary TEXT
    );

    CREATE TABLE IF NOT EXISTS clubs_seasons (
        id TEXT PRIMARY KEY,
        competition_season_id TEXT NOT NULL,
        wikidata_qid TEXT,
        name TEXT NOT NULL,
        badge_url TEXT,
        jersey_url TEXT,
        stadium TEXT,
        capacity INTEGER,
        president TEXT,
        manager TEXT,
        prestige INTEGER,
        budget_millions INTEGER,
        FOREIGN KEY (competition_season_id) REFERENCES competitions_seasons(id)
    );

    CREATE TABLE IF NOT EXISTS players_seasons (
        id TEXT PRIMARY KEY,
        club_season_id TEXT NOT NULL,
        wikidata_qid TEXT,
        dorsal INTEGER,
        dorsal_is_estimate INTEGER NOT NULL DEFAULT 1,
        retirement_year_is_estimate INTEGER NOT NULL DEFAULT 0,
        name TEXT NOT NULL,
        fictional_name TEXT,
        fictional_name_source TEXT,
        fictional_name_review_status TEXT NOT NULL DEFAULT 'needs_review',
        birth_date TEXT,
        age_in_season INTEGER,
        retirement_year INTEGER,
        nationality TEXT,
        position_pcf TEXT,
        positions_json TEXT,
        injury_resistance_1_10 INTEGER,
        photo_url TEXT,
        media_pcf INTEGER,
        potencial_max INTEGER,
        career_phase TEXT,
        prime_start_age INTEGER,
        prime_end_age INTEGER,
        clause_millions INTEGER,
        params_json TEXT,
        desc_es TEXT,
        desc_fr TEXT,
        desc_it TEXT,
        desc_de TEXT,
        desc_pl TEXT,
        desc_ru TEXT,
        desc_ja TEXT,
        desc_zh TEXT,
        FOREIGN KEY (club_season_id) REFERENCES clubs_seasons(id)
    );
    """)

    # Migración no destructiva de bases creadas con versiones anteriores.
    existing_cols = {r[1] for r in cur.execute("PRAGMA table_info(players_seasons)").fetchall()}
    if "dorsal_is_estimate" not in existing_cols:
        cur.execute("ALTER TABLE players_seasons ADD COLUMN dorsal_is_estimate INTEGER NOT NULL DEFAULT 1")
    if "retirement_year_is_estimate" not in existing_cols:
        cur.execute("ALTER TABLE players_seasons ADD COLUMN retirement_year_is_estimate INTEGER NOT NULL DEFAULT 0")
    if "fictional_name" not in existing_cols:
        cur.execute("ALTER TABLE players_seasons ADD COLUMN fictional_name TEXT")
    if "fictional_name_source" not in existing_cols:
        cur.execute("ALTER TABLE players_seasons ADD COLUMN fictional_name_source TEXT")
    if "fictional_name_review_status" not in existing_cols:
        cur.execute("ALTER TABLE players_seasons ADD COLUMN fictional_name_review_status TEXT NOT NULL DEFAULT 'needs_review'")

    cur.executescript("""
    CREATE INDEX IF NOT EXISTS idx_clubs_competition
        ON clubs_seasons(competition_season_id);
    CREATE INDEX IF NOT EXISTS idx_players_club
        ON players_seasons(club_season_id);
    CREATE INDEX IF NOT EXISTS idx_players_name
        ON players_seasons(name COLLATE NOCASE);
    """)

    comp_id = f"{season_bundle['country'].upper()}_{season_bundle['season_label']}"
    # Reemplaza el contenido de esa temporada dentro de la misma transacción,
    # evitando INSERT OR REPLACE sobre padres con claves foráneas.
    cur.execute("""DELETE FROM players_seasons WHERE club_season_id IN
                   (SELECT id FROM clubs_seasons WHERE competition_season_id = ?)""", (comp_id,))
    cur.execute("DELETE FROM clubs_seasons WHERE competition_season_id = ?", (comp_id,))
    cur.execute("""
        INSERT INTO competitions_seasons
        (id, country, league_name, season_label, points_for_win, currency, summary)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            country=excluded.country, league_name=excluded.league_name,
            season_label=excluded.season_label, points_for_win=excluded.points_for_win,
            currency=excluded.currency, summary=excluded.summary
    """, (
        comp_id,
        season_bundle["country"],
        season_bundle["league_name"],
        season_bundle["season_label"],
        season_bundle["points_for_win"],
        season_bundle["currency"],
        season_bundle["summary"]
    ))

    for club in season_bundle["clubs"]:
        club_season_id = f"{comp_id}_{club['wikidata_qid']}"
        cur.execute("""
            INSERT INTO clubs_seasons
            (id, competition_season_id, wikidata_qid, name, badge_url, jersey_url,
             stadium, capacity, president, manager, prestige, budget_millions)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            club_season_id,
            comp_id,
            club["wikidata_qid"],
            club["name"],
            club["badge_url"],
            club.get("jersey_url", ""),
            club["stadium"],
            club["capacity"],
            club["president"],
            club["manager"],
            club["prestige"],
            club["budget_millions"]
        ))

        for p in club["squad"]:
            player_season_id = f"{club_season_id}_{p['player_qid']}"
            descs = p["descriptions"]
            cur.execute("""
                INSERT OR REPLACE INTO players_seasons
                (id, club_season_id, wikidata_qid, dorsal, dorsal_is_estimate, retirement_year_is_estimate, name,
                 fictional_name, fictional_name_source, fictional_name_review_status, birth_date, age_in_season,
                 retirement_year, nationality, position_pcf, positions_json, injury_resistance_1_10,
                 photo_url, media_pcf, potencial_max, career_phase, prime_start_age, prime_end_age,
                 clause_millions, params_json,
                 desc_es, desc_fr, desc_it, desc_de, desc_pl, desc_ru, desc_ja, desc_zh)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                player_season_id,
                club_season_id,
                p["player_qid"],
                p["pcf"]["dorsal"],
                int(p["pcf"].get("dorsal_is_estimate", True)),
                int(p.get("retirement_year_is_estimate", False)),
                p["name"],
                p.get("fictional_name"),
                p.get("fictional_name_source"),
                p.get("fictional_name_review_status", "needs_review"),
                p["birth_date"],
                p["age_in_season"],
                p["retirement_year"],
                p["nationality"],
                p["position_pcf"],
                json.dumps(p.get("positions_list", []), ensure_ascii=False),
                p["pcf"]["injury_resistance_1_10"],
                p["photo_url"],
                p["pcf"]["media_pcf"],
                p["pcf"]["potencial_max"],
                p["pcf"]["career_phase"],
                p["pcf"]["prime_start_age"],
                p["pcf"]["prime_end_age"],
                p["pcf"]["clausula_millones"],
                json.dumps(p["pcf"]["params"], ensure_ascii=False),
                descs["es"],
                descs["fr"],
                descs["it"],
                descs["de"],
                descs["pl"],
                descs["ru"],
                descs["ja"],
                descs["zh"]
            ))

    conn.commit()
    conn.close()


# =============================================================================
# 9. ORQUESTADOR PRINCIPAL ETL + RESUMEN DE VERIFICACIÓN
# =============================================================================
def build_season_database(config_override: Optional[Dict[str, Any]] = None) -> None:
    if config_override:
        CONFIG.update(config_override)
    print(f"=== INICIANDO EXTRACCIÓN MULTI-API: {CONFIG['league_name']} ({CONFIG['season_label']}) ===")

    print("[1/4] Consultando resumen histórico en Wikipedia API...")
    summary = fetch_wikipedia_season_summary(CONFIG["wikipedia_lang"], CONFIG["wikipedia_page"])

    print("[2/4] Extrayendo clubes, presidentes y entrenadores en Wikidata SPARQL...")
    clubs = query_wikidata_clubs_and_squads(CONFIG["wikidata_season_qid"], CONFIG["season_start_year"])
    print(f"      -> {len(clubs)} clubes encontrados.")

    print("[3/4] Cruzando escudos HD, plantillas, año de retirada y descripciones en 8 idiomas...")
    total_players = 0
    if not clubs:
        raise RuntimeError(
            "Wikidata no devolvió clubes. Se cancela la exportación para no "
            "sobrescribir una base de datos válida con una temporada vacía."
        )
    for idx, club in enumerate(clubs, start=1):
        print(f"      ({idx}/{len(clubs)}) Procesando {club['name']}...")
        tsdb_info = enrich_club_with_thesportsdb(club["name"])
        if tsdb_info.get("tsdb_badge"):
            club["badge_url"] = tsdb_info["tsdb_badge"]
        club["jersey_url"] = tsdb_info.get("tsdb_jersey", "")

        raw_squad = query_wikidata_players_for_club(
            club["wikidata_qid"],
            club["name"],
            CONFIG["season_start_year"]
        )
        pos_order = {"POR": 1, "DEF": 2, "MED": 3, "DEL": 4}
        raw_squad.sort(key=lambda x: (pos_order.get(x["position_pcf"], 5), x["name"]))

        enriched_squad = []
        for p_idx, player in enumerate(raw_squad):
            player["pcf"] = compute_pcf_attributes(club, player, p_idx)
            enriched_squad.append(player)

        if CONFIG.get("fictional_names_enabled", True):
            apply_fictional_names(
                enriched_squad,
                load_fictional_name_overrides()
            )
        else:
            for player in enriched_squad:
                player["original_name"] = player.get("name", "Jugador")
                player["fictional_name"] = None
                player["fictional_name_source"] = "disabled"
                player["fictional_name_review_status"] = "not_generated"

        club["squad"] = enriched_squad
        total_players += len(enriched_squad)
        econ = compute_club_budget_and_prestige(club)
        club["prestige"] = econ["prestige"]
        club["budget_millions"] = econ["budget_millions"]

        time.sleep(CONFIG.get("request_delay_seconds", 0.5))

    season_bundle = {
        "schema_version": 6,
        "data_quality": {
            "ratings_are_estimates": True,
            "shirt_numbers_are_estimates": True,
            "club_budgets_are_estimates": True,
            "club_prestige_is_estimated": True,
            "unknown_age_is_null": True,
            "unknown_stadium_capacity_is_null": True,
            "missing_birth_dates_are_null": True,
            "retirement_year_may_be_estimated": True,
            "fictional_names_are_suggestions": True,
            "fictional_names_require_review": True,
            "original_names_are_preserved": True,
            "season_membership_window": list(_season_date_bounds(CONFIG["season_start_year"]))
        },
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "country": CONFIG["country"],
        "league_name": CONFIG["league_name"],
        "season_label": CONFIG["season_label"],
        "season_start_year": CONFIG["season_start_year"],
        "points_for_win": CONFIG["points_for_win"],
        "currency": CONFIG["currency"],
        "supported_languages": CONFIG["target_languages"],
        "summary": summary,
        "quality_report": {
            "clubs_count": len(clubs),
            "players_count": total_players,
            "players_without_birth_date": sum(1 for c in clubs for p in c["squad"] if not p.get("birth_date")),
            "players_with_estimated_retirement": sum(1 for c in clubs for p in c["squad"] if p.get("retirement_year_is_estimate")),
            "clubs_without_capacity": sum(1 for c in clubs if c.get("capacity") is None),
            "clubs_without_manager": sum(1 for c in clubs if not c.get("manager")),
            "clubs_without_president": sum(1 for c in clubs if not c.get("president")),
            "warning": "Las plantillas y los datos históricos dependen de la cobertura de Wikidata; validar antes de usarlos como fuente definitiva."
        },
        "clubs": clubs
    }

    print(f"[4/4] Guardando base de datos unificada en '{CONFIG['output_sqlite']}' y '{CONFIG['output_json']}'...")
    save_to_sqlite(CONFIG["output_sqlite"], season_bundle)
    output_path = CONFIG["output_json"]
    output_dir = os.path.dirname(os.path.abspath(output_path))
    fd, temp_path = tempfile.mkstemp(prefix=".pcfutbol_", suffix=".tmp", dir=output_dir)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(season_bundle, f, ensure_ascii=False, indent=2)
            f.flush()
            os.fsync(f.fileno())
        os.replace(temp_path, output_path)
    except Exception:
        try:
            os.unlink(temp_path)
        except OSError:
            pass
        raise

    print(f"=== COMPLETADO: {len(clubs)} clubes y {total_players} jugadores guardados ===")


def build_manifest(manifest_path: str) -> None:
    """Procesa una lista explícita de temporadas sin inventar sus QID."""
    with open(manifest_path, "r", encoding="utf-8") as f:
        manifest = json.load(f)
    seasons = manifest.get("seasons", [])
    if not seasons:
        raise ValueError("El manifiesto no contiene temporadas en la clave 'seasons'.")

    base_config = dict(CONFIG)
    failures = []
    for index, season_cfg in enumerate(seasons, start=1):
        required = ("country", "league_name", "season_label", "season_start_year",
                    "wikidata_season_qid", "wikipedia_page")
        missing = [key for key in required if not season_cfg.get(key)]
        if missing:
            failures.append({"season": season_cfg.get("season_label", f"#{index}"),
                             "error": f"Faltan campos obligatorios: {', '.join(missing)}"})
            print(f"[OMITIDA] Temporada #{index}: faltan {', '.join(missing)}")
            continue
        cfg = dict(base_config)
        cfg.update(season_cfg)
        safe_tag = re.sub(r"[^A-Za-z0-9_-]+", "_",
                          f"{cfg['country']}_{cfg['league_name']}_{cfg['season_label']}")
        if "output_json" not in season_cfg:
            cfg["output_json"] = f"pcf_{safe_tag}.json"
        if "output_sqlite" not in season_cfg:
            cfg["output_sqlite"] = "pcfutbol_historico.db"
        try:
            build_season_database(cfg)
        except Exception as exc:
            failures.append({"season": cfg["season_label"], "error": str(exc)})
            print(f"[ERROR] {cfg['season_label']}: {exc}")

    CONFIG.clear()
    CONFIG.update(base_config)
    report = {"manifest": os.path.abspath(manifest_path),
              "seasons_requested": len(seasons),
              "seasons_failed_or_skipped": failures,
              "completed_at": datetime.now(timezone.utc).isoformat()}
    report_path = manifest.get("batch_report", "pcf_batch_report.json")
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    print(f"\nLote terminado. Temporadas con error/omitidas: {len(failures)}. Informe: {report_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Constructor histórico de datos PC Fútbol")
    parser.add_argument("--manifest", help="JSON con varias temporadas; si se omite, usa CONFIG")
    args = parser.parse_args()
    if args.manifest:
        build_manifest(args.manifest)
    else:
        build_season_database()