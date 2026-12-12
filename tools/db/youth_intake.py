#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Cantera del mundo vivo: jugadores reales ANTES de su debut.

Para cada temporada T y cada club, genera los juveniles: jugadores cuyo
debut real EN PRIMERA cae en T+1..T+3 y que se formaron en ese club (su
primera etapa senior es ahí). Así un Beckham que debutó en 1995 es visible
como promesa del Manchester United desde 1992, pero Zidane NO sale como
"juvenil" del Real Madrid en 2000 por mucho que fichara en 2001.

Reglas de calidad:
  - debut senior = primera etapa de la carrera que NO es un filial.
    Los filiales (Real Madrid Castilla, Barcelona B, Jong Ajax...) son
    parte de la cantera del club matriz: Portillo (Castilla 2001 ->
    Real Madrid 2002) es perla del Madrid con debut senior en 2002.
    Un filial se reconoce por patrones de nombre (Jong, B, II, Reserves,
    Primavera, U23...) o porque su nombre arranca con la raíz de un club
    posterior de la misma carrera.
  - edad en el año del debut senior <= MAX_DEBUT_AGE (sin traspasados).
  - fecha de nacimiento conocida (sin ella no hay edad que mostrar).

El potencial se estima de la trayectoria real. Si el jugador tiene
mediciones FIFA/FC (sofifa_import, CSV en artifacts/), el techo se toma de
ahí: potential real si se midió de joven; si la primera medición es tardía,
el pico extrapolado con la curva de carrera. Es el mejor estimador.

Para los SIN cobertura (~25% de la cantera), el techo heurístico usa la
evidencia de NIVEL REAL de la carrera (calibrado 2026-12-06, análisis en
artifacts/analysis/calib_*.py sobre los 45.8k juveniles con join como
ground truth):
  - internacionalidades absolutas (tabla national), la señal más directa,
    validadas cuando además jugó en una liga top5 (ENG/ESP/ITA/DEU/FRA):
    las caps de selecciones débiles o de carreras locales valen menos
    (mediana real de 50+ caps validados: 76; sin validar: 71);
  - años jugados en primera división top5 / del resto de países (nivel de
    la competición del club en cada año de la etapa, club_season +
    competition.level);
  - caps sub-21 como señal menor;
  - el ratio de apps/año solo modula +-1 dentro del tramo: NO discrimina
    el nivel real (un titular de Segunda suma lo mismo que uno del Madrid)
    y era la causa de la inflación original (mediocres con techo 85-95:
    mediana 86 la vieja fórmula vs mediana real 70; MAE 15.7 -> 4.6);
  - evidencia negativa: carrera en ligas cubiertas por FIFA/FC durante la
    ventana 2004+ sin aparecer en el juego (fringe incluso en liga grande)
    castiga solo a los sin señal alguna;
  - techos duros: sin señal fuerte nadie pasa de 74; internacional
    validado en liga grande puede llegar a 86 (p90 real del mejor estrato).
El destino queda abierto: el techo es oculto y determinista.

Salida: tools/db/youth_intake.json
  { "<season_label>": { "<club_wikipedia_title>": [ {player...} ] } }
"""
import json
import re
from collections import defaultdict
from pathlib import Path

import duckdb

HERE = Path(__file__).resolve().parent
DATA = HERE.parent.parent / "artifacts" / "openfootballbase"
OUT = HERE / "youth_intake.json"
WINDOW = (1, 3)  # debut en T+1..T+3 -> aparece como juvenil en T
MAX_DEBUT_AGE = 22  # un debutante mayor no es producto de cantera

# Índice SoFIFA opcional: techos reales para los juveniles con cobertura.
try:
    import sofifa_import
    SOFIFA = sofifa_import.load_index() if sofifa_import.CSV_PATH.exists() else None
except Exception:
    SOFIFA = None


def fifa_ceiling(name: str, birth_date: str | None) -> int | None:
    """Techo FIFA del jugador: potential real si se midió joven; si la
    primera medición es tardía, pico extrapolado con la curva de carrera.
    None si no hay cobertura.

    Evidencia vecina (slice I.8, 2026-12-12 — diseño y validación en
    docs/ROADMAP.md, sonda tools/db/medir_cantera_vecinos.py): las filas
    v25 no traen pot y la extrapolación de curva es un estimador de campo
    medio que no distingue al futuro crack del profesional medio con el
    mismo ovr de debut (Comuzzo v25 ovr 60 -> 71 pero su pot real en FC26
    es 86; Jauregizar 64 -> 72 vs 88 real). Cuando la primera medición
    carece de pot, la carrera está CENSURADA (ninguna medición a edad
    >= 24 — el pico no está medido) y el vecino fwd más cercano con pot
    está a distancia <= 2 versiones, se añade su pot en unión de máximo:
    nunca baja un techo correcto y rescata los reales. Los gates están
    validados por separado: sin ellos la unión EMPEORA el error (vecinos
    lejanos arrastran euforia EA revisada; en carreras completas el ruido
    se sistematiza). En la primera medición no existe vecino hacia atrás
    por construcción — es la mínima versión del pid."""
    if SOFIFA is None:
        return None
    pm, _m = SOFIFA.match(name, birth_date)
    if pm is None or not pm.meas:
        return None
    first_v = min(pm.meas)
    first = pm.meas[first_v]
    age_m = first.get("age") or SOFIFA._age_at(pm.dob, sofifa_import.season_for_version(first_v))
    pot = first.get("pot") or 0
    if age_m is not None:
        peak_est = (first["ovr"] or 0) - SOFIFA.curve_value(age_m)
        pot = max(pot, round(peak_est))
    if not first.get("pot") and SOFIFA._carrera_censurada(pm):
        vec = None
        for v, mv in pm.meas.items():
            if v <= first_v or not mv.get("pot"):
                continue
            d = v - first_v
            if d <= 2 and (vec is None or d < vec[0]):
                vec = (d, mv["pot"])
        if vec is not None:
            pot = max(pot, vec[1])
    if pot <= 0:
        return None
    techo = max(62, min(95, round(pot)))
    # Unión con el pot revisado (slice I.10-bis, 2026-12-12 tarde — diseño
    # cerrado en docs/ROADMAP.md, sondas tools/db/medir_pot_revisado.py y
    # medir_pot_revisado2.py): EA revisaba el potential ENTRE entregas y la
    # última versión del pid con margen genuino (pot > ovr estricto — la
    # guarda de esclavitud de I.9: EA copia pot=ovr al cerrar el desarrollo
    # y ese número es el ovr replicado, no evidencia de techo) es la
    # valoración más informada que EA llegó a escribir del jugador en
    # desarrollo. Cuando supera al techo vigente en al menos 4 puntos se
    # une en máximo: rescata a los late bloomers que la curva hace
    # imposibles (Kanté 62 -> 90 = su pico real exacto) sin tocar la
    # mediana (la unión solo muerde en la cola — 9.9% de techos medidos —
    # y jamás baja uno correcto; la euforia de los monstruos de
    # primeras mediciones queda intacta por construcción).
    rev = None
    for v in sorted(pm.meas):
        mv = pm.meas[v]
        rp, ro = mv.get("pot"), mv.get("ovr")
        if rp is not None and ro is not None and rp > ro:
            rev = rp
    if rev is not None and rev - techo >= 4:
        techo = max(62, min(95, max(techo, rev)))
    return techo

TOP5 = {"ENG", "ESP", "ITA", "DEU", "FRA"}  # ligas grandes (country.code FIFA-style)
# Ligas que EA FIFA/FC ha cubierto históricamente: jugar ahí en la ventana
# 2004+ sin aparecer en el juego es evidencia negativa de nivel.
FIFA_COVERED = {"ENG", "ESP", "ITA", "DEU", "FRA", "PRT", "NLD", "BEL", "TUR",
                "SCO", "CHE", "AUT", "RUS", "USA", "ARG", "BRA", "MEX", "POL",
                "DNK", "NOR", "SWE"}


def heuristic_ceiling(caps_sr: int, caps_u21: int, y_l1_top5: int,
                      y_l1_other: int, peak: float, fifa_window: bool) -> int:
    """Techo heurístico calibrado (ver docstring del módulo): la evidencia de
    nivel real de la carrera manda; el ratio de apps solo modula +-1.

    Los valores base salen de la mediana/p75 real de los juveniles CON join
    FIFA en cada estrato (artifacts/analysis/calib_final.py: MAE 4.6, sesgo
    +0.7). La fórmula es determinista y monótona en cada señal."""
    base = 66.0
    # internacional absoluto validado en liga top5: la evidencia más fuerte
    if caps_sr >= 50 and y_l1_top5 >= 3:
        base = max(base, 78)
    elif caps_sr >= 20 and y_l1_top5 >= 1:
        base = max(base, 75)
    elif caps_sr >= 5 and y_l1_top5 >= 1:
        base = max(base, 74)
    # caps sin validación de liga (selecciones débiles o carrera local)
    if caps_sr >= 50:
        base = max(base, 73)
    elif caps_sr >= 5:
        base = max(base, 72)
    elif caps_sr >= 1:
        base = max(base, 71)
    elif caps_u21 >= 3:
        base = max(base, 69)
    # nivel de liga alcanzado (independiente de las caps)
    if y_l1_top5 >= 5:
        base = max(base, 71)
    elif y_l1_top5 >= 1:
        base = max(base, 70)
    elif y_l1_other >= 5:
        base = max(base, 69)
    elif y_l1_other >= 1:
        base = max(base, 68)
    # titularidad sostenida: modulación fina, nunca la señal principal
    base += max(-1, min(1, round((peak - 15) / 10)))
    # evidencia negativa: en liga cubierta por FIFA en la ventana y aun así
    # sin medición; solo castiga a quien no tiene señal positiva alguna
    if fifa_window and caps_sr == 0 and y_l1_top5 == 0 and y_l1_other == 0:
        base -= 3
    # techos duros según la fuerza de la señal
    if (caps_sr >= 20 and y_l1_top5 >= 1) or (caps_sr >= 50 and y_l1_top5 >= 3):
        base = min(base, 86)
    elif caps_sr >= 1 or y_l1_top5 >= 1 or y_l1_other >= 5:
        base = min(base, 80)
    else:
        base = min(base, 74)
    return max(62, round(base))


STRUCT = {"fc", "cf", "afc", "sc", "ac", "cd", "rcd", "ud", "us", "as", "ss",
          "sk", "fk", "bk", "if", "sv", "ssc", "ogc", "rc", "calcio", "club", "the"}
RESERVE_RE = re.compile(
    r"\bjong\b|\breserves?\b|\bprimavera\b|\bu-?(?:1[789]|2[013])\b|"
    r"\byouth\b|\bacademy\b|\bjuvenil\b", re.I)
RESERVE_SUFFIX = re.compile(r"\s(?:B|II|III)\.?$")


def club_root(title: str) -> str:
    """Raíz significativa del nombre: sin tokens estructurales (FC, CF...)."""
    words = [w for w in re.split(r"\s+", (title or "").lower())
             if w.strip(".") not in STRUCT and any(ch.isalpha() for ch in w)]
    return " ".join(words)


def is_reserve_name(title: str) -> bool:
    t = (title or "").strip()
    if not t:
        return False
    return bool(RESERVE_RE.search(t) or RESERVE_SUFFIX.search(t))


def main():
    con = duckdb.connect()
    g = lambda t: (DATA / t / "*.parquet").as_posix()
    rows = con.execute(f"""
        SELECT c.player_qid, c.player, cl.wikipedia_title AS club, cl.wikidata_qid AS club_qid,
               c.start_year, c.end_year, c.apps, c.goals
        FROM read_parquet('{g('career')}', union_by_name=true) c
        JOIN read_parquet('{g('club')}', union_by_name=true) cl ON cl.wikidata_qid = c.club_qid
        WHERE c.player_qid IS NOT NULL AND c.start_year IS NOT NULL
    """).fetchall()
    births = {q: str(b)[:10] for q, b in con.execute(
        f"SELECT player_qid, birth_date FROM read_parquet('{g('birth')}', union_by_name=true)").fetchall()}
    pos_rows = con.execute(f"""
        SELECT player_qid, position, COUNT(*) n FROM read_parquet('{g('squad')}', union_by_name=true)
        WHERE position IS NOT NULL GROUP BY player_qid, position
    """).fetchall()
    pos = defaultdict(dict)
    for q, p, n in pos_rows:
        pos[q][p] = n

    # Internacionalidades por jugador: caps absolutos y sub-21 (señal de nivel
    # real para el techo heurístico). Caps "as published", sin verificar.
    nat = defaultdict(lambda: {"senior": 0, "u21": 0})
    for qid, team, caps in con.execute(f"""
        SELECT player_qid, team_name, MAX(caps) FROM read_parquet('{g('national')}', union_by_name=true)
        WHERE player_qid IS NOT NULL AND caps IS NOT NULL GROUP BY player_qid, team_name
    """).fetchall():
        t = (team or "").lower()
        if "u21" in t or "under-21" in t or "under 21" in t:
            nat[qid]["u21"] += caps
        elif not any(x in t for x in ("u17", "u18", "u19", "u20", "u23", "under", "olympic", " b")):
            nat[qid]["senior"] += caps

    # Nivel de liga de cada club por año: club_season da la competición y
    # competition.level si es primera división (1) o inferior.
    club_year_level = defaultdict(dict)  # club_title -> año -> (level, country)
    for club, season, level, country in con.execute(f"""
        SELECT cs.club, cs.season, cp.level, cp.country_code
        FROM read_parquet('{g('club_season')}', union_by_name=true) cs
        JOIN read_parquet('{g('competition')}', union_by_name=true) cp ON cp.code = cs.competition
    """).fetchall():
        try:
            y = int(str(season)[:4])
        except (ValueError, TypeError):
            continue
        club_year_level[club][y] = (level, country)

    # Trayectorias ordenadas por jugador.
    career = defaultdict(list)
    info = {}
    for qid, player, club, club_qid, sy, ey, apps, goals in rows:
        career[qid].append((sy or 9999, ey or (sy or 9999) + 1, club, apps or 0))
        info[qid] = player
    for entries in career.values():
        entries.sort()

    # Debut senior por jugador: primera etapa no-filial. Pico = mejor ratio apps/año.
    senior_debut = {}   # qid -> (club, year)
    peak = defaultdict(float)
    for qid, entries in career.items():
        for sy, ey, club, apps in entries:
            span = max(1, ey - sy + 1)
            peak[qid] = max(peak[qid], apps / span)
        for idx, (sy, ey, club, apps) in enumerate(entries):
            if is_reserve_name(club):
                continue
            rest = [club_root(other) for _s, _e, other, _a in entries[idx + 1:]]
            rest = [r for r in rest if r]
            low = club_root(club)
            if low and any(low.startswith(r) for r in rest):
                continue  # filial de un club posterior de la misma familia
            senior_debut[qid] = (club, sy)
            break

    def debut_age(qid, sy):
        b = births.get(qid)
        if not b or len(b) < 4:
            return None
        try:
            return sy - int(b[:4])
        except ValueError:
            return None

    POS_MAP = {"GK": "POR", "DF": "DEF", "MF": "MED", "FW": "DEL"}

    def level_signals(entries):
        """Años en L1 top5/resto y evidencia de ventana FIFA para una carrera.
        La tolerancia ±2 años absorbe las fichas de temporada ausentes."""
        y_l1_top5 = y_l1_other = 0
        fifa_window = False
        for s, e, c, _a in entries:
            levels = club_year_level.get(c) or {}
            if not levels:
                continue
            for y in range(s, min((e or s) + 1, s + 30)):
                lv = levels.get(y)
                if lv is None:
                    for dy in (1, -1, 2, -2):
                        lv = levels.get(y + dy)
                        if lv:
                            break
                if not lv:
                    continue
                level, country = lv
                if level == 1:
                    if country in TOP5:
                        y_l1_top5 += 1
                    else:
                        y_l1_other += 1
                if y >= 2004 and ((country in TOP5 and level <= 2)
                                  or (country in FIFA_COVERED and level == 1)):
                    fifa_window = True
        return y_l1_top5, y_l1_other, fifa_window

    # índice: club -> año -> juveniles
    by_club_year = defaultdict(list)
    techos_fifa = 0
    for qid, (club, sy) in senior_debut.items():
        age = debut_age(qid, sy)
        if age is None or age > MAX_DEBUT_AGE or age < 14:
            continue  # sin fecha fiable o debut tardío: fuera de la cantera
        t5, lo, fw = level_signals(career[qid])
        nn = nat.get(qid) or {}
        potencial = heuristic_ceiling(nn.get("senior", 0), nn.get("u21", 0),
                                      t5, lo, peak[qid], fw)
        psrc = "heuristica"
        ceiling = fifa_ceiling(info[qid], births.get(qid))
        if ceiling is not None:
            potencial, psrc = ceiling, "sofifa"
            techos_fifa += 1
        positions = pos.get(qid) or {}
        best_pos = POS_MAP.get(max(positions, key=positions.get), "MED") if positions else "MED"
        by_club_year[(club, sy)].append({
            "name": info[qid], "qid": qid, "position": best_pos,
            "birth_date": births.get(qid), "debut_year": sy,
            "potential": potencial, "potential_source": psrc,
        })

    # proyectar a temporadas: juvenil visible WINDOW años antes del debut
    seasons = {}
    for (club, dy), players in by_club_year.items():
        for delta in range(WINDOW[0], WINDOW[1] + 1):
            y = dy - delta
            label = f"{y}-{str(y + 1)[2:]}"
            seasons.setdefault((club, label), []).extend(
                {**p, "years_to_debut": delta} for p in players)

    out = {}
    n = 0
    for (club, label), players in seasons.items():
        seen = {}
        for p in players:
            k = (p["qid"], label)
            if k not in seen or p["years_to_debut"] < seen[k]["years_to_debut"]:
                seen[k] = p
        out.setdefault(label, {})[club] = sorted(seen.values(), key=lambda p: -p["potential"])
        n += len(seen)

    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[cantera] {len(out)} temporadas x club, {n} juveniles-reales proyectados -> {OUT}")
    print(f"[cantera] techos con potential FIFA real: {techos_fifa}")

    # resumen de la distribución heurística (vigilar inflaciones futuras)
    heur_vals = sorted(p["potential"] for clubs in out.values()
                       for ps in clubs.values() for p in ps
                       if p["potential_source"] == "heuristica")
    if heur_vals:
        nh = len(heur_vals)
        q = lambda f: heur_vals[min(nh - 1, int(f * nh))]
        print(f"[cantera] techo heurístico calibrado: n={nh} "
              f"p5={q(0.05)} p25={q(0.25)} med={q(0.5)} p75={q(0.75)} p95={q(0.95)} max={heur_vals[-1]}")


if __name__ == "__main__":
    main()
