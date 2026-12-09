#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Genera los atributos PC Fútbol (VE/RE/AG/CA/FE/PA/EN/PO + TI/CB/TA/SL/CO,
resistencia a lesiones, media, potencial, fase de carrera y cláusula) para las
plantillas importadas de OpenFootballBase.

DOS FUENTES DE VALORACIÓN (spec ROADMAP "medias reales FIFA/FC via SoFIFA"):

1. **SoFIFA** (cuando hay join y el CSV espejo está en artifacts/sofifa/):
   - Temporadas 2004/05-2025/26: medición directa de esa versión FIFA/FC
     (FIFA 05 = 2004/05 ... FIFA 23 = 2022/23, FC 24 = 2023/24 ...
     FC 26 = 2025/26; cobertura y fuentes en tools/db/SOFIFA_FUENTE.md).
   - Resto de temporadas: extrapolación con la curva de carrera empírica
     (ver sofifa_import.py) desde la medición más cercana del jugador.
   - media PCF = overall FIFA en directo (la escala ya es la del motor:
     mediocre 60-70, estrella 88-94); potencial_max = potential real.
   - Los 13 params salen de los atributos FIFA con la matriz documentada
     en `params_from_fifa`.
   - NO reciben el delta por nivel de club: el overall FIFA ya refleja el
     nivel real del jugador; aplicarlo sería contar dos veces al grande.

2. **Heurística v6** (jugadores sin cobertura FIFA: retirados antes de 2014,
   ligas menores no incluidas en el juego de EA):
   - Reutiliza EXACTAMENTE la heurística del builder v6
     (`compute_pcf_attributes`) + bonus por titularidad real (partidos de liga
     de la temporada vía stat_club, o media de la etapa si no hay filas)
     y goles, y después el ajuste por nivel del club. Es determinista.
   - AJUSTE DE CLUB MULTIPLICATIVO (spec "calidad de plantillas" 2026-12-06:
     el delta aditivo plano inflaba a los don nadies — Corrales salía 82 en
     el Madrid porque la media top-14 empujaba a toda la plantilla):
       · con bonus positivo (minutos reales probados): el delta amplifica la
         señal propia del jugador — bonus × (1 + delta/20), clamp ±8;
       · con bonus nulo/negativo (no jugó): el club NO empuja nada;
       · sin datos de minutos: empuje tenue (delta × 0.3), así nadie sin
         minutos reales se acerca al titular medio de su club.
   - RECALIBRADO DE NIVEL POR LIGA-TEMPORADA (spec "puente trans-liga"
     2026-12-06, diseño y mediciones en
     artifacts/analysis/puente_transliga_diseno.md): la base+bonus de la
     heurística no discrimina la fuerza de la liga — inflaba +9-11 incluso
     en big5 y +12-17 en ligas menores (titulares del CSKA 2000/01 a 94,
     por encima de la Juventus real). Corrección: para cada jugador con
     cobertura FIFA de la liga-temporada (un ANCLA) se mide el delta entre
     lo que la heurística le habría dado y su media real; la mediana de
     esos deltas, con shrinkage jerárquico hacia la ventana ±2 temporadas
     de la misma liga (y luego hacia la media global de la temporada),
     es el shift de nivel que se resta de la base heurística de esa
     liga-temporada (clamp [-2, +18]). El shift es constante dentro de la
     liga: el orden y el spread internos no se tocan; nunca se aplica a
     sofifa/sofifa_curva (su media es real). Se evaluaron shift vs
     regresión vs z-match sobre los anclas y ganó el shift por no comprimir
     la cola (MAE resto 4.50 vs 13.29 sin corregir).

Cada jugador lleva `attributes_source` en su pcf: 'sofifa' (medición
directa), 'sofifa_curva' (extrapolada) o 'heuristica'. El informe de join
se vuelca en tools/db/sofifa_link_report.json.

Entrada : tools/db/squads_enriched.json
Salida  : tools/db/players_attributes.json  (SeasonPack con atributos)
"""

import importlib.util
import json
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
SQUADS = HERE / "squads_enriched.json"
OUT = HERE / "players_attributes.json"
REPORT = HERE / "sofifa_link_report.json"

# Cargar el builder v6 como módulo para reutilizar su heurística.
MODULE_PATH = HERE / "pcfutbol_retro_db_builder_v6.py"
spec = importlib.util.spec_from_file_location("pcf_v6", MODULE_PATH)
v6 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(v6)

# El índice SoFIFA es opcional: sin el CSV todo cae en la heurística.
try:
    import sofifa_import
    SOFIFA = sofifa_import.load_index() if sofifa_import.CSV_PATH.exists() else None
except Exception as exc:  # pragma: no cover - defensivo: la heurística siempre vale
    print(f"[atributos] AVISO: no se pudo cargar SoFIFA ({exc}); todo heurístico")
    SOFIFA = None
if SOFIFA is None:
    print("[atributos] CSV SoFIFA no encontrado: medias 100% heurísticas")

DEFAULT_SPECIFIC = {
    "POR": [{"code": "POR", "label_es": "portero", "label_it": "portiere", "label_en": "goalkeeper"}],
    "DEF": [{"code": "DFC", "label_es": "defensa central", "label_it": "difensore centrale", "label_en": "centre-back"}],
    "MED": [{"code": "MCD", "label_es": "pivote defensivo", "label_it": "mediano", "label_en": "defensive midfielder"}],
    "DEL": [{"code": "DC", "label_es": "delantero centro", "label_it": "attaccante centrale", "label_en": "centre-forward"}],
}

MEDIA_FLOOR = 56
MEDIA_CAP = 94
# Con medias FIFA la media ya no se aplana: el techo sube al propio de FIFA.
MEDIA_CAP_SOFIFA = 97
CLUB_WEIGHT = 0.6

# Posicion FINA por jugador (spec ROADMAP 'Posiciones FINAS' 2026-12-06:
# "un centrocampista que juega de extremo debe salir de extremo"). Clave `pf`
# en el pack, vocabulario FIFA normalizado de 15 valores. Fuente: la medicion
# SoFIFA elegida para esa temporada — primero la posicion EN EL CLUB de esa
# version (donde juega realmente, salvo SUB/RES de suplentes) y si no la
# preferida de carrera; las variantes lateralizadas de centro (RCB/LCB...)
# colapsan al centro y las de banda se conservan.
# HONESTIDAD DE POSICIONES (spec ROADMAP 2026-12-07): pf SOLO se emite con
# evidencia FIFA real — sin cobertura la clave NO viaja y la UI muestra la
# demarcacion gruesa honesta (pfChips/pitchArt de database.js ya caen a la
# gruesa con pf ausente). El fallback anterior (CB para todo DEF, CM para
# todo MED...) era inferencia disfrazada de precision: el 53-62% de los
# jugadores llevaba un puesto fino inventado indistinguible del medido.
# Ademas el fallback es funcion pura de la gruesa, que ya esta en el pack:
# no se pierde ningun dato. Medicion en La Liga 2000/01 pre-cambio: los
# heuristicos eran 100% CM/CB/ST/GK de manual mientras los cubiertos
# repartian CAM/LM/RM/CDM reales — el aplanamiento era visible en el propio
# pack.
# Posiciones ALTERNATIVAS pf2 (spec ROADMAP 2026-12-06): array de hasta 3
# demarcaciones finas secundarias reales, extraidas de la lista de posiciones
# preferidas de la misma medicion FIFA elegida (ver pos_secundarias). Solo la
# llevan jugadores con primaria evidenciada y solo si la fuente trae
# mas de una posicion — nunca se inventan.
PF_VALID = {"GK", "RB", "CB", "LB", "RWB", "LWB", "CDM", "CM", "RM", "LM",
            "CAM", "RW", "LW", "CF", "ST"}
# Variantes lateralizadas observadas en las fuentes que colapsan a su puesto
# central/banda base. La familia se completó con el brick pf2 (2026-12-06)
# tras verificar contra las transiciones reales mismo-jugador a las primarias
# modernas (v15+): LWM/RWM -> LM/RM y L/RCDM -> CDM tienen modo empírico
# claro; L/RCAM son familia de centro lateralizada (como RCM/LCM) y LF/RF son
# delanteros (modo moderno ST, pero CF es el "forward" genérico del
# vocabulario y el spread observado CAM/LM/RM/LW es enorme — contaminación de
# carrera: los extremos se centralizan al envejecer). LAM/RAM NO se colapsan
# a propósito: son posiciones de banda atacante sin equivalente limpio y
# centrarlas empeora la fina (caso medido: Cristiano 2010/11 con pos=LAM
# pasaba de RW correcto por la preferida a CAM incorrecto); caen fuera del
# vocabulario y la fina usa entonces la preferida del jugador, más fiel.
PF_SIDE_COLLAPSE = {"RCB": "CB", "LCB": "CB", "RDM": "CDM", "LDM": "CDM",
                    "RCM": "CM", "LCM": "CM", "RS": "ST", "LS": "ST", "SW": "CB",
                    "RCAM": "CAM", "LCAM": "CAM",
                    "RCDM": "CDM", "LCDM": "CDM",
                    "LF": "CF", "RF": "CF", "LWM": "LM", "RWM": "RM"}
# Ruido de las fuentes que nunca es una posición jugable: SUB/RES son las
# marcas de suplente/reserva de club_position y el resto son vacíos típicos.
PF_RUIDO = {"", "SUB", "RES", "NONE", "N/A"}


def pos_fina(fifa: dict | None, position_gruesa: str) -> str | None:
    """Posicion fina del jugador en la temporada: SOLO evidencia FIFA real
    (spec ROADMAP 'Honestidad de posiciones' 2026-12-07). None cuando no la
    hay — sin cobertura, o con medicion cuyas posiciones son ruido/cae fuera
    del vocabulario — y la clave pf no se emite: la UI pinta entonces la
    demarcacion gruesa honesta en vez de una precision inventada. El parametro
    position_gruesa queda por compatibilidad de firma pero ya no se usa para
    rellenar."""
    if fifa:
        meas = (fifa.get("est") or {}).get("meas") or {}
        base = None
        for key in ("pos", "fpos"):
            raw = (meas.get(key) or "").upper().strip()
            raw = PF_SIDE_COLLAPSE.get(raw, raw)
            if raw in PF_VALID:
                base = raw
                break
        # Regla del extremo (decision usuario 2026-12-07): si la misma
        # medicion trae AMBAS variantes de banda (LM+LW o RM+RW), la de
        # extremo es la principal — es como la aficion entiende al jugador
        # (caso Diomande 'LM, RM, ST, LW': extremo, no interior).
        if base in ("LM", "RM"):
            wing = base[0] + "W"
            plist = [PF_SIDE_COLLAPSE.get((t or "").upper().strip(), (t or "").upper().strip())
                     for t in (meas.get("plist") or [])]
            if wing in plist:
                return wing
        return base
    return None


def pos_secundarias(fifa: dict | None, pf: str) -> list[str] | None:
    """Hasta 3 posiciones alternativas reales del jugador (spec ROADMAP pf2, ampliado
    2026-12-07 a 3: cubre el maximo observado en FC26, 1+3 — caso Diomande LM,RM,ST,LW
    2026-12-06): la lista de posiciones preferidas DE LA MISMA medición FIFA
    elegida para la temporada (meas['plist'], en orden de preferencia),
    normalizada con el mismo colapso lateral que la primaria, sin ruido
    (SUB/RES/vacíos), sin la que colapse a la primaria pf y sin duplicados
    tras el colapso ("RCM, CM" colapsa a una sola entrada CM).

    Devuelve None si no queda ninguna: la clave pf2 NO se emite entonces
    ("sin inventar" de la spec — una fuente de posición única como FC 25 no
    produce secundarias). Los jugadores heurísticos sin cobertura FIFA no
    llevan pf2 nunca.
    """
    if not fifa:
        return None
    meas = (fifa.get("est") or {}).get("meas") or {}
    plist = meas.get("plist") or []
    # Regla del extremo en alternativas (decision usuario 2026-12-07): si la
    # medicion trae evidencia de extremo (LW/RW) en cualquier banda, el
    # jugador es tipo extremo y las variantes LM/RM se muestran como LW/RW —
    # un extremo que juega a la otra banda lo hace DE extremo, no de
    # interior (caso Diomande 'LM, RM, ST, LW': extremo izquierdo principal,
    # extremo derecho secundario). Beckham ('RM, CM', sin RW) sigue interior.
    has_wing = any((PF_SIDE_COLLAPSE.get((t or "").upper().strip(), (t or "").upper().strip())) in ("LW", "RW") for t in plist)
    out: list[str] = []
    for tok in plist:
        raw = (tok or "").upper().strip()
        if raw in PF_RUIDO:
            continue
        raw = PF_SIDE_COLLAPSE.get(raw, raw)
        if has_wing and raw in ("LM", "RM"):
            raw = raw[0] + "W"
        if raw not in PF_VALID or raw == pf or raw in out:
            continue
        out.append(raw)
        if len(out) == 3:
            break
    return out or None


def age_in_season(birth: str | None, season_year: int) -> int | None:
    if not birth:
        return None
    try:
        y, m, d = int(birth[0:4]), int(birth[5:7]), int(birth[8:10])
    except (ValueError, IndexError):
        return None
    age = season_year - y
    if (m, d) > (7, 1):
        age -= 1
    return age


def stats_bonus(stats: dict, position: str) -> int | None:
    """Bonus en bruto por rendimiento real. None si no hay datos."""
    apy = stats.get("apps_per_year")
    if apy is None:
        return None
    if apy > 55:
        # Dato corrupto (nadie juega 55+ partidos de liga al año: suele ser
        # el total de carrera con un tramo mal fechado). Sin la guarda, un
        # suplente con stats rotas salía con media de estrella.
        return None
    if apy >= 25:
        bonus = 12
    elif apy >= 18:
        bonus = 9
    elif apy >= 10:
        bonus = 4
    elif apy >= 4:
        bonus = 1
    else:
        bonus = -4
    gpy = stats.get("goals_per_year") or 0
    if position in ("MED", "DEL"):
        if gpy >= 15:
            bonus += 6
        elif gpy >= 8:
            bonus += 3
        elif gpy >= 3:
            bonus += 1
    return bonus


def params_from_fifa(m: dict, overall: int, position: str, fallback: dict) -> dict:
    """Matriz FIFA -> params PCF (0-99). Los huecos usan el param heurístico.

    Mapeo (documentado en el spec): las 6 categorías FIFA cubren lo nuclear
    (pace->VE velocidad, shooting->FE remate, passing->PA pase, dribbling->AG
    regate, defending->EN entrada) y los detalles afinan el resto
    (stamina->RE resistencia, shot_power->TI, ball_control->CB,
    positioning/vision->TA colocación táctica, jumping+heading->SL juego
    aéreo, composure->CO temperamento). CA (calidad) sigue la convención del
    motor: media - 1. PO solo para porteros: mezcla de las cinco facetas de
    portero con peso en reflexiones/posicionamiento/estirada; al resto se le
    deja el 25 plano de la heurística. Los porteros tienen en FIFA valores
    bajos de campo (no regatean ni entran): es fiel a la realidad. Desde la
    táctica avanzada (2026-12-09), VE/RE/CA/EN/AG sí modulan en el frontend
    cuánto rinde cada vector de movimiento; el resto sigue siendo ficha.
    """
    def val(key: str) -> int | None:
        v = m.get(key)
        return int(v) if v is not None else None

    def pick(*keys: str, weights: list[float] | None = None) -> int | None:
        vals = [val(k) for k in keys]
        if any(v is None for v in vals):
            return None
        if weights:
            return round(sum(v * w for v, w in zip(vals, weights)))
        return vals[0]

    gk = None
    if position == "POR":
        parts = [(val("gkdiv"), .25), (val("gkref"), .25), (val("gkpos"), .25),
                 (val("gkhan"), .15), (val("gkkic"), .10)]
        if all(v is not None for v, _w in parts):
            gk = round(sum(v * w for v, w in parts))

    out = dict(fallback)  # copia: los huecos quedan con el valor heurístico
    mapping = {
        "VE": pick("pace"),
        "RE": pick("stam"),
        "AG": pick("drib"),
        "FE": pick("shot"),
        "PA": pick("pass_"),
        "EN": pick("def"),
        "TI": pick("shotp"),
        "CB": pick("ctrl"),
        "TA": pick("posi", "vis", weights=[0.6, 0.4]),
        "SL": pick("jump", "head", weights=[0.5, 0.5]),
        "CO": pick("comp"),
    }
    for key, v in mapping.items():
        if v is not None:
            out[key] = max(1, min(99, v))
    out["CA"] = max(1, min(99, overall - 1))
    if gk is not None:
        out["PO"] = max(1, min(99, gk))
    return out


def median(vals: list[float]) -> float | None:
    s = sorted(vals)
    n = len(s)
    if not n:
        return None
    mid = n // 2
    return float(s[mid]) if n % 2 else (s[mid - 1] + s[mid]) / 2.0


def heuristic_media(row: dict, delta: float, shift: float = 0.0) -> int:
    """Media final de la rama heurística (réplica exacta de la pasada 2).

    El shift de nivel de liga-temporada se resta de la base: como toda la
    amplificación de club se aplica sobre el bonus (no sobre la base),
    restar en la base equivale exactamente a restar en la media final en
    los tres sub-casos, y al ser constante por liga-temporada no altera el
    orden interno de la liga.
    """
    bonus = row["bonus"]
    base = row["base_media"] - shift
    if bonus is None:
        adj = base + delta * 0.3
    elif bonus <= 0:
        adj = base + bonus
    else:
        factor = 1 + max(-8.0, min(8.0, delta)) / 20.0
        adj = base + bonus * factor
    return max(MEDIA_FLOOR, min(MEDIA_CAP, round(adj)))


def pass1_rows(season: dict, season_year: int):
    """Pasada 1: filas en bruto por club y fuerza de plantilla por club.

    La fuerza del club usa la MEJOR media disponible de cada jugador
    (FIFA si hay join; heurística en bruto si no): es la señal más fiel
    del nivel real de la plantilla.
    """
    clubs_rows = []
    strength_by_club = {}
    for club in season["clubs"]:
        rows = [compute_row(p, idx, season_year) for idx, p in enumerate(club["squad"])]
        for r in rows:
            r["best_media"] = r["fifa"]["est"]["overall"] if r["fifa"] else r["raw_media"]
        clubs_rows.append((club, rows))
        top14 = sorted((r["best_media"] for r in rows), reverse=True)[:14]
        if top14:
            strength_by_club[club["club_wikipedia_title"]] = sum(top14) / len(top14)
    league_mean = (
        sum(strength_by_club.values()) / len(strength_by_club) if strength_by_club else 70.0
    )
    return clubs_rows, strength_by_club, league_mean


# --- Pasada 1.5: recalibrado de nivel por liga-temporada (puente de anclas) ---
# Diseño y validación empírica en artifacts/analysis/puente_transliga_diseno.md
# (2026-12-06). Constantes medidas: shrinkage n/(n+12) — con 12 anclas la
# mitad del peso es el prior jerárquico; clamp [-2, +18] cubre el rango real
# medido (+6..+17) con margen negativo pequeño para ligas top modernas.
SHIFT_SHRINK_K = 12.0
SHIFT_MIN, SHIFT_MAX = -2.0, 18.0
SHIFT_PRIOR_MIN_ANCLAS = 10
SHIFT_FALLBACK_GLOBAL = 11.0


def compute_league_shifts(seasons: dict) -> dict:
    """Shift de nivel por liga-temporada estimado con los anclas FIFA.

    Para cada ancla se mide delta = H - F (lo que la heurística le habría
    dado con ajuste de club incluido, menos su media real FIFA). El shift
    es la mediana de los deltas con shrinkage jerárquico: peso n/(n+12)
    hacia la observación de la liga-temporada y el resto hacia el prior —
    mediana pooled de la misma liga en la ventana ±2 temporadas (la era
    importa: Rusia 2000 no es Rusia 2018); si ese pool no llega a 10
    anclas, mediana global de todas las ligas de esa temporada, y en último
    caso +11 (media global medida en la ventana 2000-2006).

    Devuelve {(league_code, season_year): (shift, cap)}. cap es el techo
    dinámico de evidencia para la media heurística de la liga-temporada
    (ver abajo) o None si no hay anclas suficientes para estimarlo.
    """
    anchor_deltas = defaultdict(list)   # (league, year) -> [delta H-F]
    anchor_max = {}                     # (league, year) -> mejor media real
    anchor_n = defaultdict(int)
    year_deltas = defaultdict(list)     # year -> [delta] (global por era)
    for key, season in seasons.items():
        season_year = int(season["season_label"][:4])
        league = key.split("|")[0]
        clubs_rows, strength_by_club, league_mean = pass1_rows(season, season_year)
        for club, rows in clubs_rows:
            st = strength_by_club.get(club["club_wikipedia_title"], league_mean)
            delta = (st - league_mean) * CLUB_WEIGHT
            for r in rows:
                if r["fifa"]:
                    h = heuristic_media(r, delta, shift=0.0)
                    f = max(60, min(MEDIA_CAP_SOFIFA, round(r["fifa"]["est"]["overall"])))
                    anchor_deltas[(league, season_year)].append(h - f)
                    year_deltas[season_year].append(h - f)
                    anchor_n[(league, season_year)] += 1
                    prev = anchor_max.get((league, season_year), 0)
                    if f > prev:
                        anchor_max[(league, season_year)] = f

    shifts = {}
    caps = {}
    for key, season in seasons.items():
        season_year = int(season["season_label"][:4])
        league = key.split("|")[0]
        deltas = anchor_deltas.get((league, season_year), [])
        # prior: misma liga, ventana ±2 temporadas excluyendo la propia.
        pool = []
        for dy in (-2, -1, 1, 2):
            pool.extend(anchor_deltas.get((league, season_year + dy), []))
        if len(pool) >= SHIFT_PRIOR_MIN_ANCLAS:
            prior = median(pool)
        else:
            gpool = year_deltas.get(season_year, [])
            prior = median(gpool) if gpool else SHIFT_FALLBACK_GLOBAL
        if prior is None:
            prior = SHIFT_FALLBACK_GLOBAL
        obs = median(deltas)
        if obs is None:
            shift = prior
        else:
            w = len(deltas) / (len(deltas) + SHIFT_SHRINK_K)
            shift = w * obs + (1 - w) * prior
        shifts[(league, season_year)] = max(SHIFT_MIN, min(SHIFT_MAX, shift))
        # Techo dinámico por evidencia (vía b de la spec, complemento medido
        # post-regen 2026-12-06): el shift corrige el NIVEL de la liga pero no
        # acota la amplificación del bonus en el club dominante de una liga
        # débil — Demet'radze salía 85 en UKR-00 con el mejor ancla real en
        # 76, y el gap >+3 se daba en 113/979 packs (micro-ligas sobre todo).
        # Con ≥10 anclas, el mejor heurístico sin evidencia no puede superar
        # al mejor jugador CON evidencia real de su liga en más de 3 puntos;
        # sin anclas suficientes no se inventa techo (el shift ya baja el
        # nivel) — errar hacia abajo es la dirección conservadora documentada.
        if anchor_n.get((league, season_year), 0) >= SHIFT_PRIOR_MIN_ANCLAS:
            caps[(league, season_year)] = anchor_max[(league, season_year)] + 3
    return {k2: (shifts[k2], caps.get(k2)) for k2 in shifts}


def compute_row(player: dict, idx: int, season_year: int) -> dict:
    """Primera pasada: heurística v6 + join SoFIFA si existe."""
    position = player.get("position") or "MED"
    if position not in DEFAULT_SPECIFIC:
        position = "MED"
    age = age_in_season(player.get("birth_date"), season_year)
    pcf = v6.compute_pcf_attributes(
        {},
        {
            "name": player.get("name", ""),
            "position_pcf": position,
            "positions_list": DEFAULT_SPECIFIC[position],
            "age_in_season": age,
        },
        idx,
    )
    stats = player.get("career_stats") or {}
    bonus = stats_bonus(stats, position)
    raw = pcf["media_pcf"] + bonus if bonus is not None else pcf["media_pcf"]
    base = pcf["media_pcf"]

    fifa = None
    method = None
    if SOFIFA is not None:
        pm, method = SOFIFA.match(player.get("name", ""), player.get("birth_date"))
        if pm is not None:
            est = SOFIFA.estimate(pm, season_year, age)
            if est is not None:
                fifa = {"pm": pm, "est": est, "method": method}
            else:
                method = "sin_estimacion"

    return {
        "player": player,
        "position": position,
        "age": age,
        "pcf": pcf,
        "raw_media": raw,
        "base_media": base,
        "bonus": bonus,
        "fifa": fifa,
        "match_method": method,
    }


def main() -> None:
    squads = json.loads(SQUADS.read_text(encoding="utf-8"))
    seasons = squads["seasons"]

    # --- Pasada 1.5: recalibrado de nivel por liga-temporada (puente de
    # anclas, spec 2026-12-06). Recorre todas las temporadas midiendo el
    # delta heurística-vs-realidad de los jugadores con cobertura FIFA y
    # produce un shift por liga-temporada que la pasada 2 resta de la base
    # heurística. Las medias sofifa/sofifa_curva nunca se tocan.
    shifts = compute_league_shifts(seasons)
    if shifts:
        vals = sorted(s for s, _c in shifts.values())
        n_caps = sum(1 for _s, c in shifts.values() if c is not None)
        print(f"[puente] shifts de liga-temporada: n={len(vals)} "
              f"min={vals[0]:.1f} mediana={vals[len(vals)//2]:.1f} max={vals[-1]:.1f} "
              f"| techos dinámicos en {n_caps} liga-temporadas")

    out_seasons = {}
    total_players = 0
    rep_methods = defaultdict(int)
    rep_seasons = {}
    rep_shifts = {}
    for key, season in seasons.items():
        season_year = int(season["season_label"][:4])
        league = key.split("|")[0]
        shift, cap = shifts.get((league, season_year), (0.0, None))
        rep_shifts[key] = {"shift": round(shift, 2), "cap": cap}

        # --- Pasada 1: filas en bruto y fuerza de plantilla por club ---
        clubs_rows, strength_by_club, league_mean = pass1_rows(season, season_year)
        season_total = season_hit = 0
        for club, rows in clubs_rows:
            for r in rows:
                season_total += 1
                rep_methods[r["match_method"] or "heuristica"] += 1
                if r["fifa"]:
                    season_hit += 1
        rep_seasons[key] = {
            "jugadores": season_total,
            "con_sofifa": season_hit,
            "pct": round(100 * season_hit / season_total, 1) if season_total else 0,
        }

        # --- Pasada 2: ponderación por nivel del club (SOLO heurísticos) ---
        out_clubs = []
        for club, rows in clubs_rows:
            club_strength = strength_by_club.get(club["club_wikipedia_title"], league_mean)
            delta = (club_strength - league_mean) * CLUB_WEIGHT
            squad = []
            for r in rows:
                pcf = r["pcf"]
                fifa = r["fifa"]
                if fifa:
                    est = fifa["est"]
                    overall = est["overall"]
                    media = max(60, min(MEDIA_CAP_SOFIFA, round(overall)))
                    potencial = max(media, min(98, round(est["potential"])))
                    params = params_from_fifa(est["meas"], overall, r["position"], pcf["params"])
                    source = "sofifa" if est["kind"] == "directa" else "sofifa_curva"
                else:
                    media = heuristic_media(r, delta, shift)
                    if cap is not None:
                        # Techo dinámico por evidencia de la liga-temporada:
                        # sin evidencia nadie supera al mejor ancla real +3.
                        media = min(media, cap)
                    # El potencial hereda el nivel de la liga con el mismo
                    # shift (la proyección de un juvenil parte del nivel real
                    # de su entorno), nunca por debajo de la media corregida.
                    potencial = max(round(pcf["potencial_max"] - shift), media)
                    params = pcf["params"]
                    source = "heuristica"
                player = r["player"]
                pf = pos_fina(fifa, r["position"])
                # Las alternativas solo tienen sentido con primaria evidenciada:
                # sin pf no hay pf2 (spec honestidad 2026-12-07).
                pf2 = pos_secundarias(fifa, pf) if pf else None
                entry = {
                    "name": player["name"],
                    "qid": player.get("qid"),
                    "shirt": player.get("shirt"),
                    "position": r["position"],
                    "nationality": player.get("nationality"),
                    "birth_date": player.get("birth_date"),
                    "age_in_season": r["age"],
                    "pcf": {
                        "media": media,
                        "potencial_max": potencial,
                        "career_phase": pcf["career_phase"],
                        "age_is_known": pcf["age_is_known"],
                        "attributes_are_estimates": True,
                        "attributes_source": source,
                        "injury_resistance_1_10": pcf["injury_resistance_1_10"],
                        "clausula_millones": pcf["clausula_millones"],
                        "moral": 90,
                        "estado_forma": 96,
                        "params": params,
                    },
                }
                # pf solo viaja con evidencia FIFA real (spec honestidad de
                # posiciones 2026-12-07): sin cobertura la clave no se emite
                # y la UI muestra la demarcación gruesa honesta.
                if pf:
                    entry["pf"] = pf
                # pf2 solo viaja si hay secundarias reales en la medición
                # (spec: "si la fuente solo trae una, pf2 no se emite").
                if pf2:
                    entry["pf2"] = pf2
                squad.append(entry)
                total_players += 1
            out_clubs.append({
                "club_wikipedia_title": club["club_wikipedia_title"],
                "club_qid": club.get("club_qid"),
                "club_name": club.get("club_name"),
                "stadium": club.get("stadium"),
                "stadium_capacity": club.get("stadium_capacity"),
                "colors_hex": club.get("colors_hex"),
                "city": club.get("city"),
                "reconstructed": bool(club.get("reconstructed")),
                "squad": squad,
            })
        out_seasons[key] = {
            "country": season["country"],
            "league_name": season["league_name"],
            "season_label": season["season_label"],
            "competition": season["competition"],
            "clubs": out_clubs,
        }

    payload = {"schema_version": 1, "source": "openfootballbase+attributes", "seasons": out_seasons}
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[atributos] {len(out_seasons)} temporadas, {total_players} jugadores con atributos")
    print(f"[atributos] OK -> {OUT}")

    # Informe de join (misma filosofía que clubs_link_report.json).
    report = {
        "sofifa_disponible": SOFIFA is not None,
        "metodos_globales": dict(sorted(rep_methods.items(), key=lambda x: -x[1])),
        "temporadas": rep_seasons,
        "shifts_puente_transliga": rep_shifts,
    }
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    hit = sum(v for k, v in rep_methods.items()
              if k not in ("sin_match", "dob_sin_solape", "ambiguo_dob", "ambiguo_nombre",
                           "sin_estimacion", "heuristica", None))
    print(f"[sofifa] join global: {hit}/{total_players} ({100*hit/max(1,total_players):.1f}%) "
          f"-> informe en {REPORT.name}")


if __name__ == "__main__":
    main()
