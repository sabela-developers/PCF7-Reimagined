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
import json
import re
import unicodedata
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
CSV_PATH = HERE.parent.parent / "artifacts" / "sofifa" / "male_players_legacy.csv"
FIFAINDEX_PATH = HERE.parent.parent / "artifacts" / "fifaindex" / "player_stats.csv"
REPORT = HERE / "sofifa_link_report.json"

# FIFA 05 = temporada 2004/05 ... FIFA 23 = 2022/23.
def version_for_season(season_year: int) -> int:
    return season_year - 1999

def season_for_version(fifa_version: int) -> int:
    return fifa_version + 1999

MIN_VERSION = 5
MAX_VERSION = 23

# Letras que NFKD no descompone pero conviene plegar para el join de nombres.
FOLD = str.maketrans({
    "ł": "l", "Ł": "l", "ß": "ss", "ø": "o", "Ø": "o", "ð": "d", "Ð": "d",
    "þ": "th", "Þ": "th", "đ": "d", "Đ": "d", "æ": "ae", "Æ": "ae",
    "œ": "oe", "Œ": "oe", "ı": "i", "ș": "s", "ț": "t", "ğ": "g",
})

PARTICLES = {"de", "del", "la", "le", "el", "van", "von", "da", "dos", "das",
             "di", "den", "der", "ten", "ter", "bin", "al", "ibn", "mac", "mc"}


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
    m = {
        "upd": 0,
        "pos": (row.get("club_position") or "").strip() or None,
        "club": (row.get("club") or "").strip() or None,
        "fpos": (row.get("preferred_positions") or "").split("/")[0].strip() or None,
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
    __slots__ = ("pid", "long_name", "short_name", "dob", "tokens", "meas")

    def __init__(self, pid, long_name, short_name, dob):
        self.pid = pid
        self.long_name = long_name
        self.short_name = short_name
        self.dob = dob
        self.tokens = name_tokens(long_name) | name_tokens(short_name)
        self.meas = {}  # fifa_version -> dict compacto

    def add(self, row: dict, version: int):
        """Conserva el update más temprano de cada versión (inicio de temporada)."""
        cur = self.meas.get(version)
        upd = _num(row, "fifa_update") or 0
        if cur is not None and cur["upd"] <= upd:
            return
        m = {"upd": upd, "pos": (row.get("club_position") or "").strip() or None,
             "club": (row.get("club_name") or "").strip() or None,
             "fpos": (row.get("player_positions") or "").split(",")[0].strip() or None,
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
        self.curve = {}            # edad -> delta vs pico (<= 0)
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
        Ronaldo Nazário 18 vs 22 de septiembre). La vía dob puede fallar por
        errores de fecha en nuestra BD (p.ej. un año mal en Wikidata); las
        vías por nombre son entonces el respaldo. Los homónimos sin desempate
        claro quedan registrados como ambiguos.
        """
        motivo_dob = None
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
            return None, "ambiguo_nombre"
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
                    return None, "ambiguo_nombre"
        # último recurso: mismo año-mes de nacimiento + solape de tokens
        # único (errores de días en las fuentes; ver docstring).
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
                    return best[0][1], "dob_cercano"
        return None, motivo_dob or "sin_match"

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
                else:
                    pot = m["ovr"]
            return {"kind": "directa", "meas": m, "overall": m["ovr"],
                    "potential": max(pot, m["ovr"])}
        if not pm.meas or age_in_season is None:
            return None
        # medición más cercana en el tiempo (empate: la anterior)
        vm = min(pm.meas, key=lambda v: (abs(v - vt), 0 if v < vt else 1))
        m = pm.meas[vm]
        age_m = m.get("age")
        if age_m is None:
            # edad en la medición aproximada por dob y temporada de la versión
            age_m = self._age_at(pm.dob, season_for_version(vm))
        if age_m is None:
            return None
        peak_est = m["ovr"] - self.curve_value(age_m)
        ovr = peak_est + self.curve_value(age_in_season)
        ovr = max(50, min(97, round(ovr)))
        pot = max(ovr, round(peak_est))
        if m.get("pot") and age_m <= 24:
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

    def curve_value(self, age: int) -> float:
        """Delta de overall respecto al pico (<= 0), interpolado y acotado."""
        if not self.curve:
            return 0.0
        age = max(16, min(41, age))
        if age in self.curve:
            return self.curve[age]
        lo = max((a for a in self.curve if a < age), default=None)
        hi = min((a for a in self.curve if a > age), default=None)
        if lo is None:
            return self.curve[hi]
        if hi is None:
            return self.curve[lo]
        frac = (age - lo) / (hi - lo)
        return self.curve[lo] + (self.curve[hi] - self.curve[lo]) * frac

    # ------------------------------------------------------------------
    def compute_curve(self):
        """Curva de carrera por deltas intra-jugador en versiones consecutivas."""
        deltas = defaultdict(list)  # edad en v -> salto de overall a v+1
        for pm in self.players.values():
            vs = sorted(pm.meas)
            for a, b in zip(vs, vs[1:]):
                if b != a + 1:
                    continue
                ma, mb = pm.meas[a], pm.meas[b]
                if ma.get("age") is None:
                    continue
                deltas[ma["age"]].append(mb["ovr"] - ma["ovr"])
        mean_delta = {a: sum(ds) / len(ds) for a, ds in deltas.items() if len(ds) >= 30}
        if not mean_delta:
            return
        # integra los saltos desde la edad más joven observada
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
        # Corrección del declive: el empírico queda casi plano a partir de los
        # 30 por sesgo de supervivencia (solo siguen medidos los que NO se han
        # retirado, precisamente los que decaen menos). La evidencia real de
        # las propias mediciones (Totti 79 a los 38 con pico real ~88 en su
        # época FIFA 07-09, Buffon 82 a los 37 con pico ~91) implica un
        # declive medio de ~1 punto/año desde los 29. La rampa joven (< 29)
        # sí es fiable: casi todos mejoran y permanecen medidos.
        anchor_age = 29
        if anchor_age in curve:
            anchor = curve[anchor_age]
            for a in curve:
                if a > anchor_age:
                    curve[a] = min(curve[a], anchor - 1.0 * (a - anchor_age))
        self.curve = {a: round(v, 2) for a, v in curve.items()}
        self.stats["curve"] = self.curve
        self.stats["curve_samples"] = {a: len(deltas[a]) for a in ages}


def _load_sofifa(idx: SofifaIndex, path: Path) -> tuple[int, int]:
    """Volcado SoFIFA (FIFA 15-23): update más temprano por versión."""
    rows = meas = 0
    with open(path, newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            rows += 1
            try:
                pid = int(row["player_id"])
                version = int(row["fifa_version"])
            except (KeyError, ValueError):
                continue
            pm = idx.players.get(pid)
            if pm is None:
                pm = PlayerMeasurements(pid, row.get("long_name") or "",
                                        row.get("short_name") or "",
                                        (row.get("dob") or "")[:10])
                idx.players[pid] = pm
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
            pm = idx.players.get(pid)
            name = (row.get("name") or "").strip()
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
    for pm in idx.players.values():
        if pm.dob:
            idx.by_dob[pm.dob].append(pm.pid)
            try:
                idx.by_ym[(int(pm.dob[0:4]), int(pm.dob[5:7]))].append(pm.pid)
            except (ValueError, IndexError):
                pass
        for nm in {norm_name(pm.long_name), norm_name(pm.short_name)} - {""}:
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
    print("[sofifa] curva de carrera (delta vs pico):")
    print("  " + " ".join(f"{a}:{d:+.1f}" for a, d in sorted(idx.curve.items())))
    # sanity: top medias FIFA 19 (temporada 2018/19) y FIFA 11 (2010/11)
    for v in (19, 11, 7):
        top = sorted(((pm.meas[v]["ovr"], pm.long_name) for pm in idx.players.values() if v in pm.meas),
                     reverse=True)[:10]
        print(f"[sofifa] top 10 FIFA {v} ({season_for_version(v)}/{str(season_for_version(v)+1)[2:]}):")
        for ovr, name in top:
            print(f"  {ovr} {name}")


if __name__ == "__main__":
    main()
