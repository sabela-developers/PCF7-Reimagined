#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Importa las medias reales FIFA/FC (ver SOFIFA_FUENTE.md). Índice multi-fuente:

1. SoFIFA espejo (artifacts/sofifa/male_players_legacy.csv, FIFA 15-23, una
   fila por jugador/versión/update): para cada versión se conserva el update
   MÁS TEMPRANO (inicio de temporada, coherente con las plantillas del juego).
2. FIFA Index (artifacts/fifaindex/player_stats.csv, FIFA 05-20, scrapeado por
   lbenz730/fifa_model, una fila por jugador/versión): cubre la época retro
   2004/05-2013/14 con medición DIRECTA. Los player_id de FIFA Index son los
   propios de EA (los mismos que usa sofifa.com), así que la fusión por
   jugador es exacta: mismo pid = misma persona. Para versiones 15-20, en las
   que coexisten ambas fuentes, gana SoFIFA (trae potential y updates);
   FIFA Index rellena los huecos.
   FIFA Index no tiene las 6 categorías agregadas ni potential: las
   categorías se derivan de los atributos detallados (media ponderada de los
   disponibles, ver fifaindex_measure) y el potential se estima en
   estimate() con el pico real de carrera del propio jugador.
3. FC 24+ (artifacts/fc24plus/, ver SOFIFA_FUENTE.md fuente 3): cobertura
   DIRECTA de las temporadas 2023/24-2025/26, sin extrapolación hacia
   adelante desde FIFA 23. Tres ficheros:
   - fc24_belkin.csv: esquema SoFIFA multi-versión (espejo del dataset de
     Stefano Leone para FC 24); solo se cargan las filas de la versión 24,
     update 2 = ratings de lanzamiento (2023-09-22).
   - fc25_ea_launch.csv: ratings oficiales de lanzamiento de EA Sports FC 25
     (ea.com, scrape ya hecho por inboxpraveen): sin potential ni dob (el
     potential lo estima estimate() con el pico de carrera; la identidad la
     completa la fusión por pid con las demás versiones), pero con las 6
     categorías directas y los atributos detallados.
   - fc26_rovnez.csv: esquema SoFIFA exacto, snapshot de lanzamiento de
     FC 26 (update 4, 2025-09-19).
   - solidespoke_fc25.csv / solidespoke_fc25_june.csv: scans sofifa de fin
     de ciclo de FC 24 (2024-07-08) y FC 25 (2025-06-03). NO aportan
     mediciones (su ovr es de fin de temporada, incompatible con el ancla
     de lanzamiento): solo rescate aditivo de pot de v25, dob e identidad
     (slice I.9, ver _load_solidespoke).
   FC 24+ es escala moderna directa: NO se aplica remap (acotado a las
   versiones 5-6 en REMAP_ESCALA).

Uso como módulo:
    from sofifa_import import load_index
    idx = load_index()                      # cache en memoria del proceso
    hit = idx.match("Lionel Messi", "1987-06-24")
    est = idx.estimate(hit, season_year=2000, age_in_season=20)

Curva de carrera empírica (método de deltas intra-jugador): para cada par de
mediciones en versiones consecutivas del mismo jugador se acumula el salto de
overall por edad; la integral de esos saltos da la forma de la curva, que se
normaliza a pico 0. Se usa para extrapolar mediciones a temporadas sin
cobertura FIFA (antes de 2014/15, después de 2022/23 o huecos puntuales).

CLI: `python tools/db/sofifa_import.py` imprime estadísticas de cobertura.
"""

import csv
import html
import itertools
import json
import os
import re
import unicodedata
from collections import defaultdict
from difflib import SequenceMatcher
from pathlib import Path

HERE = Path(__file__).resolve().parent
CSV_PATH = HERE.parent.parent / "artifacts" / "sofifa" / "male_players_legacy.csv"
FIFAINDEX_PATH = HERE.parent.parent / "artifacts" / "fifaindex" / "player_stats.csv"
FC24PLUS_DIR = HERE.parent.parent / "artifacts" / "fc24plus"
FC24_PATH = FC24PLUS_DIR / "fc24_belkin.csv"
FC25_PATH = FC24PLUS_DIR / "fc25_ea_launch.csv"
FC26_PATH = FC24PLUS_DIR / "fc26_rovnez.csv"
SOL_JULY_PATH = FC24PLUS_DIR / "solidespoke_fc25.csv"        # scan fin ciclo FC 24 (2024-07-08)
SOL_JUNE_PATH = FC24PLUS_DIR / "solidespoke_fc25_june.csv"   # scan fin ciclo FC 25 (2025-06-03)
REPORT = HERE / "sofifa_link_report.json"

# FIFA 05 = temporada 2004/05 ... FIFA 23 = 2022/23, FC 24 = 2023/24 ...
def version_for_season(season_year: int) -> int:
    return season_year - 1999

def season_for_version(fifa_version: int) -> int:
    return fifa_version + 1999

MIN_VERSION = 5
MAX_VERSION = 26

# Letras que NFKD no descompone pero conviene plegar para el join de nombres.
FOLD = str.maketrans({
    "ł": "l", "Ł": "l", "ß": "ss", "ø": "o", "Ø": "o", "ð": "d", "Ð": "d",
    "þ": "th", "Þ": "th", "đ": "d", "Đ": "d", "æ": "ae", "Æ": "ae",
    "œ": "oe", "Œ": "oe", "ı": "i", "ș": "s", "ț": "t", "ğ": "g",
})

PARTICLES = {"de", "del", "la", "le", "el", "van", "von", "da", "dos", "das",
             "di", "den", "der", "ten", "ter", "bin", "al", "ibn", "mac", "mc"}


def _uname(s: str) -> str:
    """Nombre de las fuentes con entidades HTML escapadas de verdad.

    El scrape de FIFA Index viene con entidades sin desescapar
    ('Paul O&#39;Grady', "Bruno N&#39;Gotty"): los tokens quedaban corruptos
    ('o39grady') y el jugador era inalcanzable para cualquier solape —
    109 jugadores medidos en el inventario 2026-12-12. Se desescapa en la
    carga de todas las fuentes por uniformidad (es idempotente en nombres
    sanos).
    """
    return html.unescape(s or "")


def norm_name(name: str) -> str:
    """Minúsculas sin acentos ni signos; espacios colapsados."""
    if not name:
        return ""
    n = unicodedata.normalize("NFKD", name.translate(FOLD))
    n = "".join(ch for ch in n if not unicodedata.combining(ch))
    n = re.sub(r"[^a-z0-9 ]", "", n.lower())
    return re.sub(r"\s+", " ", n).strip()


def name_tokens(name: str) -> set:
    """Tokens significativos (sin partículas ni iniciales sueltas)."""
    return {t for t in norm_name(name).split() if len(t) >= 2 and t not in PARTICLES}


# ---------------------------------------------------------------------------
# Plegado de transliteración para la capa dob+translit del join (ladrillo
# 2026-12-06, mediciones en artifacts/analysis/translit_medir2_out.json).
# Equivalencias de romanización cirílica/eslava aplicadas sobre tokens ya
# normalizados (minúsculas ascii sin apóstrofos): dígrafos sh/zh/kh/ch/cz,
# y/j/i y w/v intercambiables, letras dobles colapsadas (off/of, gg/g).
# 'shevchenko' -> 'sevcenko', 'andriy' -> 'andrii' = fold('andrij').
_DIGRAPH_RULES = [
    ("shch", "s"), ("tsch", "c"), ("sch", "s"), ("sh", "s"), ("zh", "z"),
    ("kh", "k"), ("ch", "c"), ("cz", "c"), ("cs", "c"), ("th", "t"),
]
_CHAR_RULES = [("y", "i"), ("j", "i"), ("w", "v"), ("x", "ks")]


def fold_translit(tok: str) -> str:
    """Plegado fonético ligero para comparar romanizaciones alternativas."""
    t = tok
    for a, b in _DIGRAPH_RULES:
        t = t.replace(a, b)
    for a, b in _CHAR_RULES:
        t = t.replace(a, b)
    out = []
    for ch in t:
        if not out or out[-1] != ch:
            out.append(ch)
    return "".join(out)


def translit_pairs(our_tokens: set, pm_tokens: set, min_len: int = 3) -> list:
    """Emparejamiento bipartito voraz de tokens por similitud de transliteración.

    Devuelve los pares [(ratio, token_nuestro, token_fifa)] ordenados por
    ratio descendente, sin reutilizar tokens. La evidencia de la medición
    (translit_medir2) es tajante: los falsos positivos de una regla de UN
    par eran casi todos matches de solo nombre de pila (andreas~andres,
    marios~marius — diccionario cerrado, coincidencias frecuentes), mientras
    las transliteraciones verdaderas casan DOS tokens a la vez porque la
    romanización afecta a nombre y apellido consistentemente.
    """
    pairs = []
    for t1 in our_tokens:
        if len(t1) < min_len:
            continue
        f1 = fold_translit(t1)
        for t2 in pm_tokens:
            if len(t2) < min_len:
                continue
            r = SequenceMatcher(None, f1, fold_translit(t2)).ratio()
            pairs.append((r, t1, t2))
    pairs.sort(key=lambda x: -x[0])
    used1, used2, out = set(), set(), []
    for r, t1, t2 in pairs:
        if t1 in used1 or t2 in used2:
            continue
        used1.add(t1)
        used2.add(t2)
        out.append((r, t1, t2))
    return out


# Umbrales medidos en translit_medir2 (2026-12-06): con dos pares disjuntos
# (mejor >= 0.8, segundo >= 0.7) la tasa de falsos positivos del control
# negativo (dob desplazada ±2 días) cae al 0.03% por consulta frente a un
# 0.76% de recuperaciones — ratio FP/verdadero ~0.05, y los ejemplos de FP
# restantes son artefactos del control (nombres idénticos que en producción
# ya resuelve la etapa dob+nombre). Con UN solo par el ratio era ~1.7:
# inaceptable.
TRANSLIT_THR1 = 0.8
TRANSLIT_THR2 = 0.7


def _num(row: dict, key: str):
    v = (row.get(key) or "").strip()
    if not v:
        return None
    # algunas celdas traen modificadores tipo "74+1" (updates): parte base
    m = re.match(r"(\d+)", v)
    return int(m.group(1)) if m else None


# Columnas del CSV -> claves compactas de la medición. Son las necesarias para
# la matriz de atributos PCF (documentada en generate_attributes.py).
MEASURE_COLS = {
    "overall": "ovr", "potential": "pot",
    "pace": "pace", "shooting": "shot", "passing": "pass_", "dribbling": "drib",
    "defending": "def", "physic": "phys",
    "power_stamina": "stam", "power_shot_power": "shotp", "skill_ball_control": "ctrl",
    "mentality_positioning": "posi", "mentality_vision": "vis",
    "power_jumping": "jump", "attacking_heading_accuracy": "head",
    "mentality_composure": "comp",
    "goalkeeping_diving": "gkdiv", "goalkeeping_handling": "gkhan",
    "goalkeeping_kicking": "gkkic", "goalkeeping_positioning": "gkpos",
    "goalkeeping_reflexes": "gkref",
}


def _fnum(row: dict, key: str):
    """Entero NA-seguro para el CSV de FIFA Index (vacíos y 'NA' -> None)."""
    v = (row.get(key) or "").strip()
    if not v or v == "NA":
        return None
    m = re.match(r"(\d+)", v)
    return int(m.group(1)) if m else None


# ---------------------------------------------------------------------------
# Remap de escala de las versiones viejas (FIFA 05/06) a la escala moderna.
#
# Evidencia empírica (medición en artifacts/analysis/, 2026-12-06):
# - QQ emparejado de cohortes (mismo jugador en versiones vecinas, edad
#   23-29): las fronteras F07->F08 ... F14->F15 son PLANAS en todos los
#   cuantiles p50-p99.5 => FIFA 07-15 comparten una única escala (la moderna;
#   SoFIFA la continúa en 15-23). FIFA 07/08 NO están infladas: no se tocan.
# - En la frontera F06->F07 el exceso de delta sobre el baseline moderno
#   (regresión a la media + envejecimiento, medido en fronteras 07-15) crece
#   con el rating: ~0 en 72-77, -1.4 en 78-81, -2.4 en 85-87, -2.8 en 88-90,
#   -4.5 en 91+ (deltas pooled por tramo, edad 23-28). Es la forma de un
#   estiramiento lineal real = a*(viejo-c)+c con pivote c~72.
# - Ajuste ponderado sobre los tramos altos: a=0.82, c=72. Coherente con las
#   estrellas concretas (Buffon F05 97 -> F07 92; Henry F05 97 con F07 90 ya
#   en declive; Casillas F06 95 -> F07 89).
# - La frontera F05->F06 apenas muestra exceso (las estrellas jóvenes apenas
#   caen entre ambas): FIFA 05 y 06 comparten el MISMO estiramiento, así que
#   se aplica el mismo remap a las dos. Límite conocido: si FIFA05 estuviera
#   algo más estirada en la cola 94+, el error residual es de ~1 punto.
# - El remap se aplica también a los atributos detallados: la escala estirada
#   es propia de TODAS las medias del juego viejo (los atributos 90+ abundan
#   en FIFA05/06 igual que los overall), y así overall y categorías quedan
#   consistentes entre sí.
REMAP_ESCALA = {5: (0.82, 72.0), 6: (0.82, 72.0)}

# Claves de la medición que son medias 1-99 y comparten la escala (no se
# remapean upd/age ni las claves de texto pos/club/fpos; pot es None en FIFA
# Index de todas formas).
_REMAP_KEYS = tuple(MEASURE_COLS.values())


def remap_escala(m: dict, version: int) -> dict:
    """Aplica el remap lineal de escala a una medición de FIFA Index vieja."""
    params = REMAP_ESCALA.get(version)
    if params is None:
        return m
    a, c = params
    out = dict(m)
    for k in _REMAP_KEYS:
        v = out.get(k)
        if v is not None:
            out[k] = max(40, min(99, round(a * (v - c) + c)))
    return out


def _mean_avail(vals) -> int | None:
    vals = [v for v in vals if v is not None]
    return round(sum(vals) / len(vals)) if vals else None


def fifaindex_measure(row: dict) -> dict | None:
    """Medición compacta desde una fila de FIFA Index (FIFA 05-20).

    Las 6 categorías agregadas no existen en las versiones viejas: se derivan
    como media simple de los atributos detallados disponibles de esa versión
    (algunos solo existen desde FIFA 11, ver glosario de lbenz730/fifa_model;
    los huecos los cubre después el fallback heurístico de params_from_fifa):
      pace  = acceleration/sprint_speed      shot = finishing/shot_power/long_shots
      pass_ = short_pass/long_pass/crossing  drib = dribbling/ball_control
      def   = marking/tackles/interceptions  phys = strength/stamina/jumping
    Sin potential en la fuente: queda None y lo estima estimate().
    """
    def g(k):
        return _fnum(row, k)

    ovr = g("rating")
    if ovr is None:
        return None
    # preferred_positions viene separada por BARRAS ("CF/ST") y conserva el
    # orden de preferencia: la lista completa alimenta las posiciones
    # alternativas pf2 (spec pf2 2026-12-06); fpos sigue siendo la primera.
    plist = [t.strip().upper() for t in (row.get("preferred_positions") or "").split("/")
             if t.strip()]
    m = {
        "upd": 0,
        "pos": (row.get("club_position") or "").strip() or None,
        "club": (row.get("club") or "").strip() or None,
        "fpos": plist[0] if plist else None,
        "plist": plist,
        "age": g("age"),
        "ovr": ovr,
        "pot": None,
        "pace": _mean_avail([g("acceleration"), g("sprint_speed")]),
        "shot": _mean_avail([g("finishing"), g("shot_power"), g("long_shots")]),
        "pass_": _mean_avail([g("short_pass"), g("long_pass"), g("crossing")]),
        "drib": _mean_avail([g("dribbling"), g("ball_control")]),
        "def": _mean_avail([g("marking"), g("stand_tackle"), g("slide_tackle"),
                            g("interceptions")]),
        "phys": _mean_avail([g("strength"), g("stamina"), g("jumping")]),
        "stam": g("stamina"), "shotp": g("shot_power"), "ctrl": g("ball_control"),
        "posi": g("att_position"), "vis": g("vision"), "jump": g("jumping"),
        "head": g("heading"), "comp": g("composure"),
        "gkdiv": g("gk_diving"), "gkhan": g("gk_handling"), "gkkic": g("gk_kicking"),
        "gkpos": g("gk_positioning"), "gkref": g("gk_reflexes"),
    }
    return m


class PlayerMeasurements:
    __slots__ = ("pid", "long_name", "short_name", "dob", "tokens", "meas", "gk",
                 "aliases")

    def __init__(self, pid, long_name, short_name, dob):
        self.pid = pid
        self.long_name = _uname(long_name)
        self.short_name = _uname(short_name)
        self.dob = dob
        self.tokens = name_tokens(self.long_name) | name_tokens(self.short_name)
        self.meas = {}  # fifa_version -> dict compacto
        self.gk = None  # tri-estado: None sin evaluar / True / False
        self.aliases = []  # grafías absorbidas en fusiones I.11 ('Ivica Olic'
        # ASCII al fusionarse con 'Ivica Olić') — el join por nombre exacto
        # debe seguir encontrando al canónico por cualquiera de sus grafías

    def is_gk(self) -> bool:
        """Portero si alguna medición lo marca como GK (posición de club o
        preferida). club_position es 'Sub'/'Res' para muchos suplentes, así
        que basta con una evidencia; los falsos positivos no existen en la
        práctica (nadie se improvisa de portero en FIFA)."""
        if self.gk is None:
            self.gk = any(
                (m.get("pos") or "").upper().startswith("GK")
                or (m.get("fpos") or "").upper().startswith("GK")
                for m in self.meas.values())
        return self.gk

    def add(self, row: dict, version: int):
        """Conserva el update más temprano de cada versión (inicio de temporada)."""
        cur = self.meas.get(version)
        upd = _num(row, "fifa_update") or 0
        if cur is not None and cur["upd"] <= upd:
            return
        # player_positions viene separada por COMAS ("ST, CF, RW") en orden de
        # preferencia: la lista completa alimenta las posiciones alternativas
        # pf2 (spec pf2 2026-12-06); fpos sigue siendo la primera.
        plist = [t.strip().upper() for t in (row.get("player_positions") or "").split(",")
                 if t.strip()]
        m = {"upd": upd, "pos": (row.get("club_position") or "").strip() or None,
             "club": (row.get("club_name") or "").strip() or None,
             "fpos": plist[0] if plist else None,
             "plist": plist,
             "age": _num(row, "age")}
        for col, key in MEASURE_COLS.items():
            m[key] = _num(row, col)
        if m["ovr"] is None:
            return
        self.meas[version] = m


class SofifaIndex:
    def __init__(self):
        self.players = {}          # player_id -> PlayerMeasurements
        self.by_dob = defaultdict(list)    # dob -> [player_id]
        self.by_ym = defaultdict(list)     # (year, month) -> [player_id]
        self.by_norm = defaultdict(list)   # norm(long_name) -> [player_id]
        self.by_token = defaultdict(set)   # token -> {player_id} (indice invertido)
        self.curve = {}            # edad -> delta vs pico (<= 0), campo
        self.curve_gk = {}         # idem porteros (pico ~33, declive lento)
        self.stats = {}
        self._cache = {}           # (norm_name, dob) -> resultado de match()

    # ------------------------------------------------------------------
    def compatible(self, pm: PlayerMeasurements, name: str) -> int:
        """Solape de tokens significativos entre nuestro nombre y el SoFIFA."""
        ours = name_tokens(name)
        if not ours:
            return 0
        return len(ours & pm.tokens)

    def match(self, name: str, birth_date: str | None):
        """Cache de proceso: el join es determinista por (nombre, dob) y las
        plantillas repiten el mismo jugador en temporadas consecutivas."""
        key = (norm_name(name), (birth_date or "")[:10])
        if key not in self._cache:
            self._cache[key] = self._match_impl(name, birth_date)
        return self._cache[key]

    def _match_impl(self, name: str, birth_date: str | None):
        """Devuelve (PlayerMeasurements, metodo) o (None, motivo).

        Cascada: dob + solape de nombre -> nombre exacto normalizado ->
        subconjunto de tokens único -> dob cercano (mismo año-mes, solape
        único: absorbe errores pequeños de fecha en las fuentes, p.ej.
        Ronaldo Nazário 18 vs 22 de septiembre) -> dob exacta + DOS pares
        de tokens transliterados (romanizaciones cirílicas/eslavas que no
        comparten ningún token exacto: 'Ševčenko' vs 'Shevchenko'). La vía
        dob puede fallar por errores de fecha en nuestra BD (p.ej. un año
        mal en Wikidata); las vías por nombre son entonces el respaldo.

        Reparación de las capas dob (inventario 2026-12-12, diseño y
        mediciones en docs/ROADMAP.md «Inventario medido del estado
        SoFIFA», sonda tools/db/medir_join_dobcapas.py):
        - `ambiguo_nombre` ya NO es terminal cuando hay fecha de nacimiento:
          antes abortaba la cascada y las capas dob —que existen justo para
          desambiguar por fecha— nunca llegaban a actuar (Ronaldo, Adriano,
          Cafu o Luis Muriel caían a heurística). Ahora la ambigüedad se
          anota y la cascada sigue; solo se devuelve si nada la resuelve.
        - `dob_cercano` endurecido: la medición demostró que con solape de
          UN solo token en nombre compuesto era una fábrica de falsos
          positivos (5% de confirmación por club: 'Christian Möckel' casaba
          con 'Christian Panucci' por nombre de pila y año-mes). Solo se
          acepta con consulta monónima, solape >= 2 tokens o evidencia de
          transliteración de dos pares (misma regla que dob+translit).
        """
        motivo_dob = None
        ambiguo = False
        if birth_date:
            cands = [self.players[pid] for pid in self.by_dob.get(birth_date[:10], [])]
            if cands:
                scored = sorted(((self.compatible(pm, name), pm) for pm in cands),
                                key=lambda x: -x[0])
                best, s = scored[0][1], scored[0][0]
                if s >= 1 and (len(scored) == 1 or scored[1][0] < s):
                    return best, "dob+nombre"
                # apodos de token único: "Rober" vs "Robert" — mismo jugador
                # si un único candidato de esa fecha tiene un token que lo
                # cubre por prefijo (la fecha exacta hace fuerte el desempate).
                q = name_tokens(name)
                if s == 0 and len(q) == 1:
                    tok = next(iter(q))
                    if len(tok) >= 4:
                        pref = [pm for _s, pm in scored
                                if any(t != tok and (t.startswith(tok) or tok.startswith(t))
                                       for t in pm.tokens)]
                        if len(pref) == 1:
                            return pref[0], "dob+apodo"
                motivo_dob = "dob_sin_solape" if s == 0 else "ambiguo_dob"
                # la fecha puede estar mal en NUESTRA base: se sigue en cascada

        nn = norm_name(name)
        pids = self.by_norm.get(nn, [])
        if len(pids) == 1:
            pm = self.players[pids[0]]
            if not birth_date or not pm.dob or pm.dob == birth_date[:10]:
                return pm, "nombre_exacto"
            return pm, "nombre_exacto_dobdistinta"
        if len(pids) > 1:
            if not birth_date:
                return None, "ambiguo_nombre"
            # con fecha la ambigüedad no es terminal: las capas dob
            # desambiguan (reordenación 2026-12-12, ver docstring).
            ambiguo = True
        # coincidencia por subconjunto de tokens (nombre común vs nombre legal)
        q = name_tokens(name)
        if len(q) >= 2:
            sets = [self.by_token.get(t, set()) for t in q]
            if all(sets):
                common = set.intersection(*sets)
                sub = [self.players[pid] for pid in common
                       if q <= self.players[pid].tokens]
                if len(sub) == 1:
                    pm = sub[0]
                    if not birth_date or not pm.dob or pm.dob == birth_date[:10]:
                        return pm, "nombre_subset"
                    return pm, "nombre_subset_dobdistinta"
                if len(sub) > 1:
                    if not birth_date:
                        return None, "ambiguo_nombre"
                    ambiguo = True
        # último recurso: mismo año-mes de nacimiento + solape de tokens
        # único (errores de días en las fuentes; ver docstring). ENDURECIDO
        # 2026-12-12: el solape débil de 1 token en nombre compuesto estaba
        # dominado por falsos positivos (homónimos de pila); solo se acepta
        # mononimio, solape >= 2 o evidencia de transliteración de dos pares.
        if birth_date and len(birth_date) >= 7:
            try:
                ym = (int(birth_date[0:4]), int(birth_date[5:7]))
            except ValueError:
                ym = None
            if ym:
                cands = [self.players[pid] for pid in self.by_ym.get(ym, [])]
                scored = sorted(((self.compatible(pm, name), pm) for pm in cands),
                                key=lambda x: -x[0])
                best = [x for x in scored if x[0] >= 1]
                if best and best[0][0] >= 1 and (len(best) == 1 or best[1][0] < best[0][0]):
                    pm, ntok = best[0][1], best[0][0]
                    fuerte = len(q) <= 1 or ntok >= 2
                    if not fuerte:
                        # evidencia de transliteración sobre el candidato:
                        # rescata 'Yevhen Levchenko'~'Yevgeni Levchenko' y los
                        # griegos (Evangelos/Ewangelos); rechaza los homónimos
                        # de pila e incluso hermanos (Archil~/Shota Arveladze).
                        pairs = translit_pairs(q, pm.tokens)
                        fuerte = (len(pairs) >= 2 and pairs[0][0] >= TRANSLIT_THR1
                                  and pairs[1][0] >= TRANSLIT_THR2)
                    if fuerte:
                        return pm, "dob_cercano"
                    # solape débil rechazado: la cascada continúa (la capa
                    # translit de dob exacta aún puede aplicar) y si nada
                    # rescata el jugador cae a heurística honesta.
        # última capa (ladrillo transliteración 2026-12-06): dob EXACTA +
        # dos pares de tokens disjuntos con similitud de transliteración
        # alta (mejor >= 0.8, segundo >= 0.7) y UN ÚNICO candidato de la
        # fecha que la cumple — nunca se abre la puerta a homónimos sin
        # fecha ni a desempates ambiguos. Rescata las romanizaciones
        # cirílicas/eslavas/árabes/griegas sin solape de tokens exactos
        # (Andrij Ševčenko vs Andriy Shevchenko, ambos nacidos el mismo
        # día). Medición y control negativo en
        # artifacts/analysis/translit_medir2_out.json: ~88 recuperaciones
        # globales con ratio FP/verdadero ~0.05 (cota superior: el control
        # incluye artefactos de nombre idéntico que en producción ya
        # resuelve la etapa dob+nombre).
        if birth_date:
            cands = [self.players[pid] for pid in self.by_dob.get(birth_date[:10], [])]
            if cands:
                q = name_tokens(name)
                hits = []
                for pm in cands:
                    pairs = translit_pairs(q, pm.tokens)
                    if (len(pairs) >= 2 and pairs[0][0] >= TRANSLIT_THR1
                            and pairs[1][0] >= TRANSLIT_THR2):
                        hits.append(pm)
                if len(hits) == 1:
                    return hits[0], "dob+translit"
        return None, "ambiguo_nombre" if ambiguo else (motivo_dob or "sin_match")

    # ------------------------------------------------------------------
    def _carrera_censurada(self, pm: PlayerMeasurements, edad_min: int = 24) -> bool:
        """True si el pid no tiene NINGUNA medición a edad >= edad_min: la
        ventana de pico (24-29) no está medida y el «pico de carrera» es
        censura de cobertura o de salida del juego, no un techo real.
        Uniforme por diseño (no distingue porteros — dirección conservadora
        preexistente, límite documentado en I.7)."""
        for v, mv in pm.meas.items():
            a = mv.get("age")
            if a is None and pm.dob:
                a = self._age_at(pm.dob, season_for_version(v))
            if a is not None and a >= edad_min:
                return False
        return True

    def _vecino_pot(self, pm: PlayerMeasurements, vt: int):
        """Evidencia de potential de las mediciones vecinas del mismo pid:
        media del pot real del vecino más cercano hacia adelante y del más
        cercano hacia atrás cuando existen ambos (interpolación temporal —
        el potencial EA deriva a la baja con el tiempo y la verdad queda en
        medio; validada MAE 2.25 vs 4.41 de la regla del pico censurado en
        el escenario v25); el único disponible en caso contrario; None si
        ninguna vecina trae pot."""
        fwd = bwd = None
        for v, mv in pm.meas.items():
            if v == vt or not mv.get("pot"):
                continue
            d = abs(v - vt)
            if v > vt and (fwd is None or d < fwd[0]):
                fwd = (d, mv["pot"])
            elif v < vt and (bwd is None or d < bwd[0]):
                bwd = (d, mv["pot"])
        if fwd and bwd:
            return round((fwd[1] + bwd[1]) / 2)
        if fwd:
            return fwd[1]
        if bwd:
            return bwd[1]
        return None

    # ------------------------------------------------------------------
    def estimate(self, pm: PlayerMeasurements, season_year: int, age_in_season: int | None):
        """Estima overall/potential/medición para una temporada.

        Devuelve dict(kind='directa'|'curva', meas=..., overall=..., potential=...).
        """
        vt = version_for_season(season_year)
        if vt in pm.meas:
            m = pm.meas[vt]
            pot = m.get("pot") or 0
            if not pot:
                # FIFA Index no trae potential: para un jugador joven el techo
                # real es el pico de su propia carrera medida (dato, no
                # extrapolación); pasados los 24 el potential es la propia media.
                age = age_in_season if age_in_season is not None else m.get("age")
                if age is not None and age <= 23:
                    peak = max((x["ovr"] for x in pm.meas.values() if x.get("ovr")),
                               default=m["ovr"])
                    pot = max(m["ovr"], peak)
                    # Censura de carrera (slice I.7, 2026-12-12 — diseño y
                    # validación en docs/ROADMAP.md «Inventario medido del
                    # estado SoFIFA», sonda tools/db/medir_potential_vecinos.py):
                    # el pico medido solo acota el techo cuando la carrera
                    # ESTÁ medida. El juvenil de FC 25 (sin pot en la fuente)
                    # tiene la carrera cortada por el final de la cobertura
                    # (v26) años antes de su pico real — Endrick quedaba
                    # pot 77 = media y no podía crecer en carrera. Con la
                    # carrera censurada se añade la evidencia vecina en
                    # unión de máximo: nunca baja un techo correcto
                    # (Koulibaly mantiene 89) y rescata los techos reales
                    # (Endrick 77→91, el pot real de FC26 del mismo pid).
                    if self._carrera_censurada(pm):
                        vec = self._vecino_pot(pm, vt)
                        if vec is not None:
                            pot = max(pot, vec)
                else:
                    pot = m["ovr"]
            return {"kind": "directa", "meas": m, "overall": m["ovr"],
                    "potential": max(pot, m["ovr"])}
        if not pm.meas or age_in_season is None:
            return None
        gk = pm.is_gk()
        # Estimación multi-medición: cada medición implica un valor en la edad
        # objetivo a través de la curva, y se promedian ponderados por
        # 1/(distancia+1)^2 — la más cercana domina y las lejanas afinan.
        # Usar solo la medición más cercana desperdicia el resto de evidencia
        # y deja la estimación a merced del ruido de UNA versión (las medias
        # viejas traen además sobrevaloraciones individuales que el remap de
        # escala no puede corregir: Makélélé 91 en FIFA05 cuando su
        # consistencia moderna posterior era ~80). Con trayectorias que siguen
        # la curva media el promedio coincide con la estimación de antes; con
        # desviaciones se reduce la varianza. Límite conocido: los que
        # maduran muy pronto (Raúl, Owen) quedan algo infravalorados en sus
        # temporadas pre-pico, porque la rampa media espera mejora que ellos
        # ya habían consumado — la corrección fina exigiría pendientes por
        # jugador (modelo jerárquico), pendiente si hace falta.
        vm = min(pm.meas, key=lambda v: (abs(v - vt), 0 if v < vt else 1))
        m = pm.meas[vm]
        num_t = num_p = den = 0.0
        n_usadas = 0
        for v, mv in pm.meas.items():
            age_m = mv.get("age")
            if age_m is None:
                age_m = self._age_at(pm.dob, season_for_version(v))
            if age_m is None or not mv.get("ovr"):
                continue
            dist = abs(v - vt)
            w = 1.0 / ((dist + 1) ** 2)
            peak_i = mv["ovr"] - self.curve_value(age_m, gk)
            tgt_i = peak_i + self.curve_value(age_in_season, gk)
            num_t += w * tgt_i
            num_p += w * peak_i
            den += w
            n_usadas += 1
        if not n_usadas:
            return None
        ovr = max(50, min(97, round(num_t / den)))
        peak_est = num_p / den
        pot = max(ovr, round(peak_est))
        age_m_near = m.get("age") or self._age_at(pm.dob, season_for_version(vm))
        if m.get("pot") and age_m_near is not None and age_m_near <= 24:
            pot = max(pot, m["pot"])
        return {"kind": "curva", "meas": m, "overall": ovr,
                "potential": min(98, pot), "distancia": abs(vm - vt)}

    def _age_at(self, dob: str | None, season_year: int):
        if not dob or len(dob) < 10:
            return None
        try:
            y, m, d = int(dob[0:4]), int(dob[5:7]), int(dob[8:10])
        except ValueError:
            return None
        age = season_year - y
        if (m, d) > (7, 1):
            age -= 1
        return age

    def curve_value(self, age: int, gk: bool = False) -> float:
        """Delta de overall respecto al pico (<= 0), interpolado y acotado.
        Fuera del rango medido se extiende con el valor del borde más cercano."""
        curve = self.curve_gk if gk and self.curve_gk else self.curve
        if not curve:
            return 0.0
        age = max(16, min(41, age))
        if age in curve:
            return curve[age]
        lo = max((a for a in curve if a < age), default=None)
        hi = min((a for a in curve if a > age), default=None)
        if lo is None:
            return curve[hi]
        if hi is None:
            return curve[lo]
        frac = (age - lo) / (hi - lo)
        return curve[lo] + (curve[hi] - curve[lo]) * frac

    # ------------------------------------------------------------------
    def compute_curve(self):
        """Curvas de carrera por deltas intra-jugador en versiones consecutivas.

        Dos curvas separadas: campo y PORTEROS. La evidencia empírica (2026-12-06,
        ~8.5k transiciones GK) es rotunda: los porteros maduran más lento,
        llegan al pico hacia los 32-33 (vs 29 en campo) y declinan mucho más
        despacio después (~0.5 puntos/año vs 1 en campo — Buffon 88 a los 39
        en FIFA18 con pico ~92). Ignorarlo inflaba el pico estimado de los
        porteros veteranos al extrapolar hacia atrás (César 84+ cuando sus
        mediciones 33-35 eran planas en 80: con la curva GK ese 80 ES el pico).
        """
        deltas = defaultdict(list)   # campo: edad en v -> salto de overall a v+1
        deltas_gk = defaultdict(list)
        for pm in self.players.values():
            target = deltas_gk if pm.is_gk() else deltas
            vs = sorted(pm.meas)
            for a, b in zip(vs, vs[1:]):
                if b != a + 1:
                    continue
                ma, mb = pm.meas[a], pm.meas[b]
                if ma.get("age") is None:
                    continue
                target[ma["age"]].append(mb["ovr"] - ma["ovr"])
        self.curve = self._integrate_curve(deltas, anchor_age=29, anchor_slope=1.0)
        self.curve_gk = self._integrate_curve(deltas_gk, anchor_age=33, anchor_slope=0.5)
        self.stats["curve"] = self.curve
        self.stats["curve_gk"] = self.curve_gk

    @staticmethod
    def _integrate_curve(deltas, anchor_age: int, anchor_slope: float):
        """Integra los deltas medios por edad en una curva normalizada a pico 0.

        Corrección del declive por sesgo de supervivencia: el empírico queda
        casi plano pasado el pico porque solo siguen medidos los que NO se han
        retirado, precisamente los que decaen menos. La evidencia real de las
        propias mediciones (Totti 79 a los 38 con pico real ~88 en su época
        FIFA 07-09, Buffon 82 a los 37 con pico ~91) implica un declive medio
        de ~1 punto/año desde el pico en jugadores de campo (la mitad en
        porteros). La rampa joven sí es fiable: casi todos mejoran y
        permanecen medidos.
        """
        mean_delta = {a: sum(ds) / len(ds) for a, ds in deltas.items() if len(ds) >= 30}
        if not mean_delta:
            return {}
        ages = sorted(mean_delta)
        curve = {}
        acc = 0.0
        first = ages[0]
        curve[first] = 0.0
        for a in ages:
            if a == first:
                continue
            acc += mean_delta.get(a - 1, 0.0)
            curve[a] = acc
        peak = max(curve.values())
        curve = {a: v - peak for a, v in curve.items()}
        if anchor_age in curve:
            anchor = curve[anchor_age]
            for a in curve:
                if a > anchor_age:
                    curve[a] = min(curve[a], anchor - anchor_slope * (a - anchor_age))
        return {a: round(v, 2) for a, v in curve.items()}


def _load_sofifa(idx: SofifaIndex, path: Path, min_version: int | None = None) -> tuple[int, int]:
    """Volcado esquema SoFIFA: update más temprano por versión.

    Sirve tanto para el espejo legacy (FIFA 15-23) como para los ficheros
    FC 24/26 de la fuente 3 (mismo esquema; el de FC 24 trae además las
    versiones 15-23 como float '15.0'-'24.0' — de ahí el parseo float-safe
    y el filtro min_version para no duplicar lo que ya cubre el legacy).
    """
    rows = meas = 0
    with open(path, newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            rows += 1
            try:
                pid = int(row["player_id"])
                version = int(float(row["fifa_version"]))
            except (KeyError, ValueError, TypeError):
                continue
            if min_version is not None and version < min_version:
                continue
            pm = idx.players.get(pid)
            if pm is None:
                pm = PlayerMeasurements(pid, row.get("long_name") or "",
                                        row.get("short_name") or "",
                                        (row.get("dob") or "")[:10])
                idx.players[pid] = pm
            else:
                # fusión: enriquece identidad sin pisar lo ya cargado
                for nm in (row.get("long_name") or "", row.get("short_name") or ""):
                    pm.tokens |= name_tokens(_uname(nm))
                if not pm.dob:
                    pm.dob = (row.get("dob") or "")[:10]
            before = len(pm.meas)
            pm.add(row, version)
            meas += len(pm.meas) - before
    return rows, meas


def _load_fifaindex(idx: SofifaIndex, path: Path) -> tuple[int, int]:
    """Scrape de FIFA Index (FIFA 05-20): una fila por jugador/versión.

    Los player_id son los de EA (mismo espacio que SoFIFA), así que la fusión
    es exacta por pid. SoFIFA gana en las versiones 15-20 donde coexisten;
    FIFA Index solo rellena versiones sin medición previa. Los nombres de
    FIFA Index suelen ser el nombre corto/común ('Casillas'): se suman a los
    tokens y al short_name para mejorar el join.
    """
    rows = meas = 0
    with open(path, newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            rows += 1
            try:
                pid = int(row["player_id"])
                version = int(row["season"])
            except (KeyError, ValueError):
                continue
            if not MIN_VERSION <= version <= MAX_VERSION:
                continue
            m = fifaindex_measure(row)
            if m is None:
                continue
            m = remap_escala(m, version)
            pm = idx.players.get(pid)
            name = _uname(row.get("name")).strip()
            if pm is None:
                pm = PlayerMeasurements(pid, name, name,
                                        (row.get("birthdate") or "")[:10])
                idx.players[pid] = pm
            else:
                # fusión: enriquece identidad sin pisar lo de SoFIFA
                pm.tokens |= name_tokens(name)
                if not pm.dob:
                    pm.dob = (row.get("birthdate") or "")[:10]
                if not pm.short_name or len(name) < len(pm.short_name):
                    pm.short_name = name
            if version not in pm.meas:
                pm.meas[version] = m
                meas += 1
    return rows, meas


def _fcnum(row: dict, key: str):
    """Entero NA-seguro para el CSV de ratings EA FC 25 (vacíos -> None)."""
    v = (row.get(key) or "").strip()
    if not v:
        return None
    m = re.match(r"(\d+)", v)
    return int(m.group(1)) if m else None


def _load_fc25_ea(idx: SofifaIndex, path: Path) -> tuple[int, int]:
    """Ratings oficiales de lanzamiento de EA Sports FC 25 (versión 25).

    Scrape de ea.com/games/ea-sports-fc/ratings ya hecho por inboxpraveen
    (ver SOFIFA_FUENTE.md fuente 3). Una fila por jugador. Esquema propio:
    sin player_id en columna (va en la URL final, misma numeración de EA que
    sofifa — verificado: Messi 158023, Mbappé 231747, Yamal 277643), sin dob
    ni potential, pero con las 6 categorías DIRECTAS (PAC/SHO/PAS/DRI/DEF/
    PHY son exactamente las categorías que muestra sofifa) y los atributos
    detallados. La identidad (dob/nombre completo) la completa la fusión por
    pid con las versiones 15-24 y 26 — los debutantes nuevos de 2024/25
    aparecen también en FC 26, así que el hueco de dob residual es mínimo.
    Se eligió frente al scan sofifa de jun-2025 (fin de temporada y con las
    columnas de atributos vacías por un cambio de markup): ratings de
    lanzamiento coherentes con las plantillas de inicio de temporada.
    """
    rows = meas = 0
    with open(path, newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            rows += 1
            murl = re.search(r"/(\d+)/?$", (row.get("url") or "").strip())
            if not murl:
                continue
            pid = int(murl.group(1))
            ovr = _fcnum(row, "OVR")
            if ovr is None:
                continue
            def g(k):
                return _fcnum(row, k)
            # La web oficial de EA solo publica UNA posición por jugador
            # (verificado en la fuente: 12 valores únicos, ninguno múltiple):
            # plist queda de un único token y no produce secundarias pf2 —
            # correcto según la spec ("sin inventar").
            pos1 = (row.get("Position") or "").strip().upper() or None
            m = {
                "upd": 0,
                "pos": pos1,
                "club": (row.get("Team") or "").strip() or None,
                "fpos": pos1,
                "plist": [pos1] if pos1 else [],
                "age": g("Age"),
                "ovr": ovr,
                "pot": None,  # la web oficial no publica potential: lo estima estimate()
                # las 6 categorías vienen directas (misma escala sofifa)
                "pace": g("PAC"), "shot": g("SHO"), "pass_": g("PAS"),
                "drib": g("DRI"), "def": g("DEF"), "phys": g("PHY"),
                "stam": g("Stamina"), "shotp": g("Shot Power"),
                "ctrl": g("Ball Control"), "posi": g("Positioning"),
                "vis": g("Vision"), "jump": g("Jumping"),
                "head": g("Heading Accuracy"), "comp": g("Composure"),
                "gkdiv": g("GK Diving"), "gkhan": g("GK Handling"),
                "gkkic": g("GK Kicking"), "gkpos": g("GK Positioning"),
                "gkref": g("GK Reflexes"),
            }
            name = _uname(row.get("Name")).strip()
            pm = idx.players.get(pid)
            if pm is None:
                pm = PlayerMeasurements(pid, name, name, "")
                idx.players[pid] = pm
            else:
                pm.tokens |= name_tokens(name)
                if not pm.short_name or len(name) < len(pm.short_name):
                    pm.short_name = name
            if 25 not in pm.meas:
                pm.meas[25] = m
                meas += 1
    return rows, meas


def _sol_int(v):
    """Entero estricto para los scans solidespoke (solo dígitos; si no, None).

    A diferencia de _num no admite prefijos parciales: la sanidad de columnas
    se midió con parseo estricto (0 violaciones de pot >= ovr, sonda
    medir_solidespoke) y cualquier celda contaminada queda fuera en vez de
    rescatada a medias.
    """
    v = (v or "").strip()
    m = re.match(r"^(\d+)$", v)
    return int(m.group(1)) if m else None


def _load_solidespoke(idx: SofifaIndex, path: Path) -> tuple[int, int, int]:
    """Scan sofifa solidespoke de fin de ciclo (FC 24 jul-2024 / FC 25 jun-2025).

    Carga ADITIVA de rescate (slice I.9, 2026-12-12 — diseño y mediciones en
    docs/ROADMAP.md «I.9», sondas tools/db/medir_solidespoke.py y
    medir_sol2/3_out.json): solo rellena el pot de mediciones v25 que carecen
    de él (TODAS — la fuente EA launch no lo publica), el dob de pids sin dob
    (exactamente los 857 solo-v25 del índice) y los tokens de nombre. NUNCA
    crea jugadores ni mediciones ni toca el overall: el scan es de fin de
    ciclo y su ovr incorpora la revisión de forma de la temporada (medido
    +1.46 de media en <=21 años junio vs lanzamiento), incompatible con el
    ancla de lanzamiento de v25 — la trampa de diseño documentada. El pot en
    cambio es evidencia de escala carrera validada por el drift intra-versión
    de FC 24 (p50=0, p10/p90=-2/+2 sobre 15490 jugadores). El scan de junio
    (misma versión v25) se carga primero; el de julio (FC 24 fin de ciclo)
    queda de fallback para los ausentes de junio — la clase Vitor Roque,
    evidencia medida a distancia 1 hacia atrás dentro del sobre validado
    d<=2 de I.8.

    Guarda anti-artefacto: los dob «*-02-29» se tratan como ausentes — la
    fuente los usa como placeholder de fecha desconocida (1.6% de las filas,
    23 veces la tasa natural). En la población de rescate no hay ninguno,
    pero la guarda protege el dato si el alcance crece.
    """
    rows = pot_fill = dob_fill = 0
    with open(path, newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            rows += 1
            pid = _sol_int(row.get("player_id"))
            if pid is None:
                continue
            pm = idx.players.get(pid)
            if pm is None:
                # no se crean jugadores: sus mediciones no entran (trampa ovr)
                continue
            for nm in (row.get("full_name") or "", row.get("name") or ""):
                pm.tokens |= name_tokens(_uname(nm))
            dob = (row.get("dob") or "").strip()[:10]
            if (not pm.dob and re.match(r"^\d{4}-\d{2}-\d{2}$", dob)
                    and dob[5:] != "02-29"):
                pm.dob = dob
                dob_fill += 1
            pot = _sol_int(row.get("potential"))
            ovr_scan = _sol_int(row.get("overall_rating"))
            # Guarda de esclavitud pot=ovr (medida 2026-12-12: en los scans
            # NO hay ni un solo jugador de <=21 años esclavizado y sí 100%
            # de los veteranos — EA esclaviza pot=ovr al terminar el
            # desarrollo, 1519/1519 en 34+): cuando el scan muestra
            # pot==ovr el número no es evidencia de techo sino el propio
            # ovr DE FIN DE TEMPORADA replicado — importarlo colaría la
            # revisión de forma por el canal del pot (Lewandowski ovr 88 de
            # lanzamiento -> pot 89 esclavizado al ovr revisado de junio).
            # Solo entra el margen genuino (pot > ovr): la evidencia de
            # techo real del jugador en desarrollo; los esclavizados ya los
            # resuelve bien la maquinaria preexistente (pot=ovr de
            # estimate(), correcta por la misma convención de EA).
            if (pot is not None and ovr_scan is not None and pot > ovr_scan
                    and 25 in pm.meas and pm.meas[25].get("pot") is None):
                pm.meas[25]["pot"] = pot
                pot_fill += 1
    return rows, pot_fill, dob_fill


# ---------------------------------------------------------------------------
# Fusión de identidades duplicadas (slice I.11, 2026-12-12 — diseño cerrado y
# censo reproducible en docs/ROADMAP.md «I.11», sonda
# tools/db/medir_identidades_duplicadas.py). Existen pids duplicados de la
# MISMA persona por variantes ASCII/unicode ('Ivica Olic' pid 139953 solo v5
# vs 'Ivica Olić' pid 148138 v6-17, mismo dob) u otros artefactos upstream.
# Fragmentan la carrera medida y —peor— ROMPELAN el join: los dos fragmentos
# empatan en las capas de desambiguación y el jugador cae a heurística
# ('Ivica Olić|1979-09-14': 19 filas sin join por ambiguo_nombre).
# La fusión es por evidencia múltiple, NUNCA por una señal: la fecha de
# nacimiento sola no basta (2005-02-28 la comparten Vitor Roque, Buchmann,
# Moreno, Mullen y Kosidis — personas distintas) y el nombre solo tampoco
# (los gemelos Rafael/Fábio da Silva comparten dob, apellidos y club).
# ---------------------------------------------------------------------------

def _dup_tok_compat(x: str, y: str) -> bool:
    if not x or not y:
        return False
    if x == y:
        return True
    return len(x) >= 4 and len(y) >= 4 and (x.startswith(y) or y.startswith(x))


def _dup_club_overlap(c1: str | None, c2: str | None) -> int:
    """Solape de tokens de club normalizado ('Hamburg SV' vs 'Hamburger SV')."""
    t1 = {t for t in norm_name(c1 or "").split() if len(t) >= 3}
    t2 = {t for t in norm_name(c2 or "").split() if len(t) >= 3}
    if not t1 or not t2:
        return 0
    n = len(t1 & t2)
    for x in t1:
        for y in t2:
            if x != y and len(x) >= 5 and len(y) >= 5 and (x.startswith(y) or y.startswith(x)):
                n += 1
    return n


def _dup_evidence(pa: PlayerMeasurements, pb: PlayerMeasurements) -> dict | None:
    """Evidencia de un par de pids para la clasificación de duplicados.

    None si no hay NINGÚN solape de tokens (espacio homónimo puro — nunca
    fusionable). Solo se implementan los campos que la regla final consume.
    """
    if not (pa.tokens & pb.tokens):
        return None
    va, vb = sorted(pa.meas), sorted(pb.meas)
    shared = sorted(set(va) & set(vb))
    diffs, club_conflicto, club_coincide = [], 0, 0
    for v in shared:
        ma, mb = pa.meas[v], pb.meas[v]
        if ma.get("ovr") and mb.get("ovr"):
            diffs.append(abs(ma["ovr"] - mb["ovr"]))
        ca, cb = ma.get("club"), mb.get("club")
        if ca and cb and ca != "NA" and cb != "NA":
            if _dup_club_overlap(ca, cb) >= 1:
                club_coincide += 1
            else:
                club_conflicto += 1
    na_l, nb_l = norm_name(pa.long_name), norm_name(pb.long_name)
    na_s, nb_s = norm_name(pa.short_name), norm_name(pb.short_name)
    fold_equal = bool(na_l and na_l == nb_l) or bool(na_s and na_s == nb_s and len(na_s) > 3)
    ta, tb = pa.tokens, pb.tokens
    subset = bool(ta and tb and (ta <= tb or tb <= ta))

    def first_tok(pm):
        nn = norm_name(pm.long_name)
        return nn.split()[0] if nn.split() else ""

    fta, ftb = first_tok(pa), first_tok(pb)
    first_shared = bool(fta and ftb and (
        _dup_tok_compat(fta, ftb) or fta in tb or ftb in ta
        or any(_dup_tok_compat(fta, t) for t in tb) or any(_dup_tok_compat(ftb, t) for t in ta)))
    return {
        "dobs": (pa.dob, pb.dob),
        "names": (pa.long_name, pb.long_name),
        "n_shared": len(shared),
        "disjoint": not shared,
        "max_ovr_diff": max(diffs) if diffs else None,
        "club_conflicto": club_conflicto,
        "club_coincide": club_coincide,
        "fold_equal": fold_equal,
        "subset": subset,
        "first_shared": first_shared,
        "n_tokens": len(ta & tb),
    }


def _dup_dob_rel(dobs: tuple) -> str:
    """Relación de dob con la guarda anti-artefacto 02-29 (la misma de I.9):
    la fuente usa «*-02-29» como placeholder de fecha desconocida y los
    jugadores anonimizados de la liga brasileña la cargan en masa — el censo
    midió que TODOS los grupos multi-vía falsos se construían sobre ella.
    Un placeholder NO es evidencia de identidad: se trata como ausente."""
    da, db = dobs
    da = da if da and da[5:] != "02-29" else ""
    db = db if db and db[5:] != "02-29" else ""
    if da and db:
        return "equal" if da == db else "different"
    if da or db:
        return "one_missing"
    return "both_missing"


def _dup_mergeable(ev: dict) -> bool:
    """True si el par es fusión casi segura — regla FINAL medida por estratos
    en el censo I.11 (ver ROADMAP; cada regla rechazada lleva su fábrica de
    homónimos documentada: hermanos Romero, 'Kevin Nicholson'/'Kevin
    Henderson', monónimo 'Cristiano' x8, dobles nombres 'Juan Carlos')."""
    # vetos estructurales
    if _dup_dob_rel(ev["dobs"]) != "equal":
        # la clase (a) exige dob exacta real; el canal sin-dob quedó
        # documentado como fábrica de falsos positivos y NO se implementa
        return False
    if ev["n_shared"] >= 2 and (
            (ev["max_ovr_diff"] or 0) > 2 or ev["club_conflicto"] >= 2):
        return False  # carreras paralelas: la firma de los gemelos da Silva
    if ev["n_shared"] >= 1 and ev["club_conflicto"] >= 1 and not ev["club_coincide"]:
        return False
    # consistencia en solapados: con versiones compartidas la divergencia de
    # ovr > 2 sin veto estructural (una sola versión en común) es la clase
    # (b) solape_ambiguo del censo — los hermanos Morisaki/Matsuda CJK y los
    # nombres idénticos divergentes entre fuentes NO se fusionan
    if not ev["disjoint"] and ev["max_ovr_diff"] is not None and ev["max_ovr_diff"] > 2:
        return False
    # identidad de pila: fold igual, subconjunto o transliteración fuerte
    if ev["fold_equal"] or ev["subset"]:
        return True
    if ev["first_shared"]:
        qa = name_tokens(ev["names"][0])
        qb = name_tokens(ev["names"][1])
        pairs = translit_pairs(qa, qb)
        if (len(pairs) >= 2 and pairs[0][0] >= 0.9 and pairs[1][0] >= 0.8
                and min(len(pairs[0][1]), len(pairs[0][2]),
                        len(pairs[1][1]), len(pairs[1][2])) >= 5):
            return True
    return False


def _meas_completeness(m: dict) -> int:
    """Nº de valores no-nulos de la medición (criterio de completitud para
    resolver el solape intra-versión: naturalmente gana SoFIFA sobre FIFA
    Index, que no trae pot ni las 6 categorías)."""
    return sum(1 for k in MEASURE_COLS.values() if m.get(k) is not None)


def _better_measurement(ma: dict, mb: dict) -> dict:
    """La más completa de dos mediciones de la misma versión; desempate el
    update más temprano (inicio de temporada, filosofía del pipeline) y
    después la primera (canónico). Jamás inventa valores: el resultado es
    siempre una de las dos fuentes."""
    ca, cb = _meas_completeness(ma), _meas_completeness(mb)
    if ca != cb:
        return ma if ca > cb else mb
    ua, ub = ma.get("upd") or 0, mb.get("upd") or 0
    if ua != ub:
        return ma if ua < ub else mb
    return ma


def _merge_duplicate_identities(idx: SofifaIndex) -> dict:
    """Detecta y fusiona los grupos de pids duplicados de la misma persona.

    Recomputación dinámica en cada carga (determinista — sin artefacto que
    envejezca), acotada al canal dob porque la clase (a) exige dob exacta.
    Devuelve stats para el informe del pipeline.
    """
    by_dob = defaultdict(list)
    for pm in idx.players.values():
        if pm.dob and pm.dob[5:] != "02-29":
            by_dob[pm.dob].append(pm)
    pares = {}  # (pid_lo, pid_hi) -> mergeable
    for d, ps in by_dob.items():
        if len(ps) < 2:
            continue
        for pa, pb in itertools.combinations(sorted(ps, key=lambda p: p.pid), 2):
            ev = _dup_evidence(pa, pb)
            if ev is not None:
                pares[(pa.pid, pb.pid)] = (ev, _dup_mergeable(ev))
    aprobados = [k for k, (_ev, ok) in pares.items() if ok]
    # union-find sobre los pares aprobados
    parent = {}

    def find(x):
        parent.setdefault(x, x)
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    for a, b in aprobados:
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[ra] = rb
    grupos = defaultdict(set)
    for a, b in aprobados:
        grupos[find(a)].update((a, b))
    stats = {"dup_grupos": 0, "dup_pids_absorbidos": 0, "dup_grupos_degradados": 0,
             "dup_meas_conflictos": 0, "dup_detalle": {}}
    for g in grupos.values():
        # validación hub-spoke: cada miembro exige evidencia (a) DIRECTA
        # contra el canónico (el pid con más mediciones) — un miembro sin
        # ella encadena personas distintas: el grupo entero se degrada.
        canonical = max(sorted(g), key=lambda p: (len(idx.players[p].meas), -p))
        if len(g) > 2:
            ok = True
            for x in sorted(g):
                if x == canonical:
                    continue
                par = pares.get(tuple(sorted((x, canonical))))
                if par is None or not par[1]:
                    ok = False
                    break
            if not ok:
                stats["dup_grupos_degradados"] += 1
                continue
        stats["dup_detalle"][str(canonical)] = sorted(x for x in g if x != canonical)
        pm_c = idx.players[canonical]
        for x in sorted(g):
            if x == canonical:
                continue
            pm_a = idx.players[x]
            # identidad: unión aditiva, jamás se pisa lo existente; las
            # grafías del absorbido sobreviven como alias consultables por
            # el join (sin ellas el nombre exacto desaparecería del índice
            # y sus filas de pack caerían a la capa de subconjunto, que
            # empata con homónimos — medido: 3 claves perdidas sin alias)
            for nm in (pm_a.long_name, pm_a.short_name):
                if nm and nm not in (pm_c.long_name, pm_c.short_name) and nm not in pm_c.aliases:
                    pm_c.aliases.append(nm)
            pm_c.tokens |= pm_a.tokens
            # los nombres del canónico NO se reemplazan (cada grafía es
            # superficie de join — las variantes viven en aliases); solo se
            # rellenan si el canónico carecía de ellos
            if not pm_c.long_name:
                pm_c.long_name = pm_a.long_name
            if not pm_c.short_name:
                pm_c.short_name = pm_a.short_name
            if not pm_c.dob:
                pm_c.dob = pm_a.dob
            for v, m in pm_a.meas.items():
                cur = pm_c.meas.get(v)
                if cur is None:
                    pm_c.meas[v] = m
                else:
                    stats["dup_meas_conflictos"] += 1
                    pm_c.meas[v] = _better_measurement(cur, m)
            pm_c.gk = None  # tri-estado: se recalcula perezoso
            del idx.players[x]
            stats["dup_pids_absorbidos"] += 1
        stats["dup_grupos"] += 1
    return stats


def load_index(csv_path: Path | None = None, force: bool = False) -> SofifaIndex:
    """Carga las fuentes disponibles y construye el índice (cache de proceso)."""
    global _CACHE
    if not force and "_CACHE" in globals():
        return _CACHE
    idx = SofifaIndex()
    rows = meas = 0
    path = csv_path or CSV_PATH
    if path.exists():
        r, mcount = _load_sofifa(idx, path)
        rows += r
        meas += mcount
        idx.stats["sofifa_rows"] = r
    if FIFAINDEX_PATH.exists():
        r, mcount = _load_fifaindex(idx, FIFAINDEX_PATH)
        rows += r
        meas += mcount
        idx.stats["fifaindex_rows"] = r
        idx.stats["fifaindex_meas"] = mcount
    # FC 24+: versiones nuevas (24-26), no solapan con nada anterior.
    # FC 24 y FC 26 comparten el esquema SoFIFA; FC 25 es el scrape de los
    # ratings oficiales de EA (ver _load_fc25_ea).
    if FC24_PATH.exists():
        r, mcount = _load_sofifa(idx, FC24_PATH, min_version=24)
        rows += r
        meas += mcount
        idx.stats["fc24_rows"] = r
        idx.stats["fc24_meas"] = mcount
    if FC25_PATH.exists():
        r, mcount = _load_fc25_ea(idx, FC25_PATH)
        rows += r
        meas += mcount
        idx.stats["fc25_rows"] = r
        idx.stats["fc25_meas"] = mcount
    if FC26_PATH.exists():
        r, mcount = _load_sofifa(idx, FC26_PATH, min_version=24)
        rows += r
        meas += mcount
        idx.stats["fc26_rows"] = r
        idx.stats["fc26_meas"] = mcount
    # Slice I.9: rescate aditivo solidespoke — solo pot de v25, dob y tokens;
    # nunca ovr ni mediciones nuevas (trampa de fin de ciclo documentada).
    # Orden: junio primero (misma versión v25), julio de fallback — el fill
    # solo actúa sobre huecos, así que la preferencia queda garantizada.
    if SOL_JUNE_PATH.exists():
        r, pf, df = _load_solidespoke(idx, SOL_JUNE_PATH)
        idx.stats["sol_june_rows"] = r
        idx.stats["sol_june_pot_fill"] = pf
        idx.stats["sol_june_dob_fill"] = df
    if SOL_JULY_PATH.exists():
        r, pf, df = _load_solidespoke(idx, SOL_JULY_PATH)
        idx.stats["sol_july_rows"] = r
        idx.stats["sol_july_pot_fill"] = pf
        idx.stats["sol_july_dob_fill"] = df
    # Slice I.11: fusión de identidades duplicadas — tras todas las cargas
    # (solidespoke aporta dobs/tokens que la evidencia consume) y ANTES de
    # construir los índices de búsqueda y la curva de carrera, que ya se
    # benefician de las carreras completas. OJO: el join deja de sufrir la
    # ambigüedad de los fragmentos gemelos (el caso Olić, ver ROADMAP I.11).
    if os.environ.get("PCF_NO_DUPMERGE") != "1":
        idx.stats.update(_merge_duplicate_identities(idx))
    for pm in idx.players.values():
        if pm.dob:
            idx.by_dob[pm.dob].append(pm.pid)
            try:
                idx.by_ym[(int(pm.dob[0:4]), int(pm.dob[5:7]))].append(pm.pid)
            except (ValueError, IndexError):
                pass
        for nm in ({norm_name(pm.long_name), norm_name(pm.short_name)}
                   | {norm_name(a) for a in pm.aliases}) - {""}:
            if pm.pid not in idx.by_norm[nm]:
                idx.by_norm[nm].append(pm.pid)
        for tok in pm.tokens:
            idx.by_token[tok].add(pm.pid)
    idx.stats["rows"] = rows
    idx.stats["players"] = len(idx.players)
    idx.stats["measurements"] = sum(len(pm.meas) for pm in idx.players.values())
    idx.compute_curve()
    _CACHE = idx
    return idx


def main():
    import sys
    sys.stdout.reconfigure(errors="replace")
    idx = load_index()
    s = idx.stats
    print(f"[sofifa] filas CSV: {s['rows']}, jugadores: {s['players']}, "
          f"mediciones (jugador x version): {s['measurements']}")
    versions = defaultdict(int)
    for pm in idx.players.values():
        for v in pm.meas:
            versions[v] += 1
    print("[sofifa] jugadores por version:",
          " ".join(f"F{v}:{n}" for v, n in sorted(versions.items())))
    print("[sofifa] curva de carrera campo (delta vs pico):")
    print("  " + " ".join(f"{a}:{d:+.1f}" for a, d in sorted(idx.curve.items())))
    print("[sofifa] curva de carrera porteros (delta vs pico):")
    print("  " + " ".join(f"{a}:{d:+.1f}" for a, d in sorted(idx.curve_gk.items())))
    # sanity: top medias de varias versiones (FC 25/26 incluidos si hay fuente 3)
    for v in (25, 26, 24, 19, 11, 7):
        top = sorted(((pm.meas[v]["ovr"], pm.long_name) for pm in idx.players.values() if v in pm.meas),
                     reverse=True)[:10]
        print(f"[sofifa] top 10 FIFA {v} ({season_for_version(v)}/{str(season_for_version(v)+1)[2:]}):")
        for ovr, name in top:
            print(f"  {ovr} {name}")


if __name__ == "__main__":
    main()
