#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Sonda de validación del defecto del pico realizado en la era FIFA Index
(pieza grande de la tanda siguiente a I.9 — NO implementar sin esta
validación, diseño pendiente en docs/ROADMAP.md I.8 final / I.10).

El defecto medido en I.8: para carreras COMPLETAS con primera medición en
v5-14 (era FIFA Index, sin pot en la fuente) el techo de `fifa_ceiling` por
extrapolación de curva ignora el pico realizado MEDIDO — 851 jugadores con
gap >10 (Kanté techo 62 vs pico real 90) y 8856 con gap <=0. La incoherencia
de fondo es LÓGICA, no estadística: el potencial es el techo de crecimiento
en juego (evolution.js) — un jugador no puede crecer por encima de su
potencial, luego un techo por debajo del pico que el jugador REALMENTE
alcanzó hace su carrera imposible en juego.

Preguntas abiertas que esta sonda responde con datos:
  Q1. Censo exacto de la incoherencia: distribución del gap
      (techo_producción - pico_realizado) en completas first-v5-14,
      por edad de la primera medición. ¿Dónde muerde?
  Q2. Calibración del margen EA en la era con pot real (v15-23): cuánto
      queda el pot de la primera medición por encima del pico realizado,
      por edad de primera medición — el «margen de euforia» que EA mismo
      aplica. Es la única evidencia empírica disponible de cómo se
      calibra un potencial real (transferible a la era FIFA Index).
  Q3. Validación hide-and-estimate NO circular del ancla de pico en la
      era SoFIFA: para primeras mediciones CON pot real y carrera
      completa, ocultar el pot y comparar el error de (a) producción
      (extrapolación de curva), (b) ancla de pico realizado,
      (c) ancla + margen calibrado de Q2 — contra el pot ocultado.
      Si (b)/(c) no mejoran a (a) en la era con verdad medida, el fix
      no se sostiene y hay que repensar el diseño.
  Q4. Asimetría documentada: estimate() en la vía directa YA ancla el
      pico realizado para <=23 (max ovr de la carrera) — fifa_ceiling
      no. Cuantificar la divergencia entre ambos consumidores hoy.
  Q5. Pregunta de diseño de I.8: ¿techos que BAJAN? Con el ancla, el
      techo de un jugador completo sería max(extrapolación, pico+margen):
      nunca baja del pico+margen pero puede bajar de la extrapolación si
      esta era más alta... medir cuántos bajarían y cuánto — es el radio
      de explosión real del fix.

Salida: JSON homónimo + informe por stdout.
"""
import json
import sys
from collections import defaultdict
from pathlib import Path

sys.stdout.reconfigure(errors="replace")

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import sofifa_import
from sofifa_import import load_index, season_for_version

OUT = HERE / "medir_pico_realizado_out.json"


def ceiling_production(idx, pm):
    """Réplica exacta de fifa_ceiling de youth_intake.py (post-I.8)."""
    if not pm.meas:
        return None
    first_v = min(pm.meas)
    first = pm.meas[first_v]
    age_m = first.get("age") or idx._age_at(pm.dob, season_for_version(first_v))
    pot = first.get("pot") or 0
    if age_m is not None:
        pot = max(pot, round((first["ovr"] or 0) - idx.curve_value(age_m)))
    if not first.get("pot") and idx._carrera_censurada(pm):
        vec = None
        for v, mv in pm.meas.items():
            if v <= first_v or not mv.get("pot"):
                continue
            d = v - first_v
            if d <= 2 and (vec is None or d < vec[0]):
                vec = (d, mv["pot"])
        if vec is not None:
            pot = max(pot, vec[1])
    return max(62, min(95, round(pot))) if pot > 0 else None


def dist(vals):
    vals = sorted(vals)
    if not vals:
        return {}
    n = len(vals)
    return {"n": n, "media": round(sum(vals) / n, 2),
            "p10": vals[n // 10], "p25": vals[n // 4], "p50": vals[n // 2],
            "p75": vals[3 * n // 4], "p90": vals[9 * n // 10]}


def main():
    print("[pico] cargando índice...")
    idx = load_index()
    out = {}

    def pico_realizado(pm):
        return max((m["ovr"] for m in pm.meas.values() if m.get("ovr")), default=None)

    def edad_en(pm, v):
        m = pm.meas[v]
        a = m.get("age")
        if a is None and pm.dob:
            a = idx._age_at(pm.dob, season_for_version(v))
        return a

    # ------------------------------------------------------------------
    # Q1: censo de la incoherencia en completas first-v5-14
    # ------------------------------------------------------------------
    pob_q1 = []
    for pid, pm in idx.players.items():
        if not pm.meas or min(pm.meas) > 14 or min(pm.meas) < 5:
            continue
        first_v = min(pm.meas)
        if pm.meas[first_v].get("pot") is not None:
            continue  # era con pot: no es el defecto
        if idx._carrera_censurada(pm):
            continue  # solo COMPLETAS
        pico = pico_realizado(pm)
        techo = ceiling_production(idx, pm)
        if pico is None or techo is None:
            continue
        edad1 = edad_en(pm, first_v)
        pob_q1.append((pid, techo, pico, techo - pico, edad1, pm.long_name))

    gaps = [g for *_, g, _e, _n in [(p[0], p[3], p[4], p[5]) for p in pob_q1]]
    gaps = [p[3] for p in pob_q1]
    negativos = [p for p in pob_q1 if p[3] < 0]   # techo por debajo del pico: incoherente
    out["Q1_censo"] = {
        "poblacion": len(pob_q1),
        "gap_distribucion": dist(gaps),
        "incoherentes_neg": len(negativos),
        "incoherentes_gap_menor_10": sum(1 for p in pob_q1 if p[3] <= -10),
        "incoherentes_gap_menor_5": sum(1 for p in pob_q1 if -10 < p[3] <= -5),
        "sobrevalorados_gap_mayor_10": sum(1 for p in pob_q1 if p[3] >= 10),
        "top_infravalorados": sorted(
            [(p[5], p[1], p[2], p[3], p[4]) for p in negativos],
            key=lambda x: x[3])[:15],
    }
    # por edad de primera medición
    by_age = defaultdict(list)
    for p in pob_q1:
        if p[4] is not None:
            b = "<=19" if p[4] <= 19 else ("20-23" if p[4] <= 23 else "24+")
            by_age[b].append(p[3])
    out["Q1_gap_por_edad_primera"] = {k: dist(v) for k, v in sorted(by_age.items())}

    # ------------------------------------------------------------------
    # Q2: margen EA en la era con pot real (v15-20 primera medición,
    # completa): pot_first - pico_realizado por edad de primera medición.
    # ------------------------------------------------------------------
    margenes = defaultdict(list)
    margen_all = []
    for pid, pm in idx.players.items():
        if not pm.meas:
            continue
        first_v = min(pm.meas)
        if not 15 <= first_v <= 20:
            continue
        pot_real = pm.meas[first_v].get("pot")
        if pot_real is None:
            continue
        if idx._carrera_censurada(pm):
            continue
        pico = pico_realizado(pm)
        edad1 = edad_en(pm, first_v)
        if pico is None or edad1 is None:
            continue
        m = pot_real - pico
        margen_all.append(m)
        b = "<=19" if edad1 <= 19 else ("20-23" if edad1 <= 23 else "24+")
        margenes[b].append(m)
    out["Q2_margen_ea_pot_menos_pico"] = {
        "global": dist(margen_all),
        "por_edad_primera": {k: dist(v) for k, v in sorted(margenes.items())},
    }

    # ------------------------------------------------------------------
    # Q3: hide-and-estimate no circular en la era SoFIFA (verdad = pot
    # real ocultado de la primera medición, completas v15-20):
    #   (a) produccion: extrapolación de curva sola (sin el pot ocultado)
    #   (b) ancla: max(curva, pico realizado)
    #   (c) ancla+margen: max(curva, pico + margen_ea(edad)) con el margen
    #       medido en Q2 por tramo de edad
    # ------------------------------------------------------------------
    margen_tabla = {}
    for b, vals in margenes.items():
        if vals:
            margen_tabla[b] = round(sum(vals) / len(vals), 2)

    def tramo(edad):
        return "<=19" if edad <= 19 else ("20-23" if edad <= 23 else "24+")

    err = {"a_prod": [], "b_ancla": [], "c_ancla_margen": []}
    sesgo = {"a_prod": [], "b_ancla": [], "c_ancla_margen": []}
    n_val = 0
    for pid, pm in idx.players.items():
        if not pm.meas:
            continue
        first_v = min(pm.meas)
        if not 15 <= first_v <= 20:
            continue
        pot_real = pm.meas[first_v].get("pot")
        if pot_real is None:
            continue
        if idx._carrera_censurada(pm):
            continue
        first = pm.meas[first_v]
        edad1 = edad_en(pm, first_v)
        pico = pico_realizado(pm)
        if edad1 is None or pico is None or not first.get("ovr"):
            continue
        # estimadores SIN el pot ocultado
        curva = round(first["ovr"] - idx.curve_value(edad1))
        curva = max(62, min(95, curva))
        ancla = max(curva, pico)
        ancla_margen = max(curva, round(pico + margen_tabla.get(tramo(edad1), 0)))
        ancla = max(62, min(95, ancla))
        ancla_margen = max(62, min(95, ancla_margen))
        for key, est in (("a_prod", curva), ("b_ancla", ancla), ("c_ancla_margen", ancla_margen)):
            err[key].append(abs(est - pot_real))
            sesgo[key].append(est - pot_real)
        n_val += 1
    out["Q3_hide_estimate"] = {
        "n": n_val,
        "margen_tabla_usada": margen_tabla,
        "mae": {k: round(sum(v) / len(v), 3) for k, v in err.items()},
        "sesgo": {k: round(sum(v) / len(v), 3) for k, v in sesgo.items()},
    }

    # ------------------------------------------------------------------
    # Q4: divergencia estimate() vs fifa_ceiling hoy (completas v5-14):
    # estimate directo ya ancla pico para <=23 — cuantificar cuántos
    # techos de cantera quedan por debajo del pot que estimate() daría.
    # ------------------------------------------------------------------
    div = []
    for pid, techo, pico, gap, edad1, nm in pob_q1:
        pm = idx.players[pid]
        first_v = min(pm.meas)
        first = pm.meas[first_v]
        if edad1 is not None and edad1 <= 23:
            pot_estimate = max(first["ovr"], pico)  # réplica vía directa estimate()
            if techo < pot_estimate:
                div.append((pid, techo, pot_estimate, nm))
    out["Q4_divergencia_estimate"] = {
        "n_techo_menor_que_estimate": len(div),
        "ejemplos": sorted(div, key=lambda x: x[1] - x[2])[:10],
    }

    # ------------------------------------------------------------------
    # Q5: radio de explosión del fix — con ancla+margen aplicada a la
    # población del defecto (completas first-v5-14 sin pot): cuántos
    # techos SUBEN, cuántos BAJAN (los que la extrapolación inflaba por
    # encima del pico+margen) y cuánto.
    # ------------------------------------------------------------------
    suben = bajan = igual = 0
    diffs_subida = []
    diffs_bajada = []
    ejemplos_bajada = []
    for pid, techo, pico, gap, edad1, nm in pob_q1:
        if edad1 is None:
            continue
        margen = margen_tabla.get(tramo(edad1), 0)
        fix = max(techo, round(pico + margen))
        fix = max(62, min(95, fix))
        if fix > techo:
            suben += 1
            diffs_subida.append(fix - techo)
        elif fix < techo:
            bajan += 1
            diffs_bajada.append(fix - techo)
            if len(ejemplos_bajada) < 400:
                ejemplos_bajada.append((nm, techo, fix, pico, edad1))
        else:
            igual += 1
    out["Q5_radio_explosion"] = {
        "suben": suben, "bajan": bajan, "igual": igual,
        "subida_media": round(sum(diffs_subida) / len(diffs_subida), 2) if diffs_subida else 0,
        "bajada_media": round(sum(diffs_bajada) / len(diffs_bajada), 2) if diffs_bajada else 0,
        "ejemplos_bajada": sorted(ejemplos_bajada, key=lambda x: x[2] - x[1])[:12],
        "nota": "con union de maximo (fix = max(techo, pico+margen)) NADIE baja — "
                "la columna bajan simula el ancla como sustitucion, para medir "
                "la inflacion preexistente de la extrapolacion",
    }

    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
    print(json.dumps(out, ensure_ascii=False, indent=1, default=str)[:6000])
    print(f"\n[pico] informe completo en {OUT.name}")


if __name__ == "__main__":
    main()
