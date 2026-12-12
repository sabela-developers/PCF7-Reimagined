#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Sonda de validación del candidato I.10 «pot REVISADO de la última versión
medida como evidencia de techo de cantera» (2026-12-12 tarde).

Marco de la decisión (docs/ROADMAP.md I.10): la ancla ingenua del pico
realizado quedó CONDENADA (MAE 3.464 vs 2.847 de la curva contra el pot
ocultado de la primera medición — no reabrir). El candidato pendiente es
de OTRO tipo: no pretende estimar el pot que EA escribió en la primera
medición sino el TECHO REAL de la carrera — EA ya hizo el trabajo de
revisión entre entregas (Kanté pot 76 en FIFA 15 -> 90 en FIFA 18 = su
pico real). Por eso la validación correcta es contra el PICO REALIZADO
(la verdad de la carrera), no contra el pot inicial ocultado:

  MARCO B (decisión — alcanzabilidad): verdad = pico realizado (max ovr
  de la carrera completa). El techo ideal deja llegar al pico sin
  inflarlo: error = estimador - pico, con dos fallos asimétricos —
  catastrófico (estimador < pico: la carrera real es IMPOSIBLE en juego,
  la incoherencia lógica censuada en I.10) e inflación (estimador - pico
  > +3: techo regalado por encima de lo que el jugador fue).

  MARCO A (coste de fidelidad EA, solo informativo): error del mismo
  estimador contra el pot inicial ocultado — cuánto se aleja el
  candidato de lo que EA escribió en su día (la ceguera documentada de
  EA ante los late bloomers es parte de la fidelidad).

Estimadores (todo con la primera medición visible; el resto oculto salvo
la variante que se evalúa — hide-and-estimate honesto):
  a_prod    producción actual: max(pot1 si existe, curva) — réplica de
            fifa_ceiling; en P2 (sin pot en primera) solo la curva.
  a_curva   curva pura (control de calibración del harness: reproduce el
            baseline 2.847 de I.10 en el marco A de P1).
  b_pot1    pot inicial EA solo.
  c_lastraw pot de la ÚLTIMA versión medida, en crudo (trampa de
            esclavitud incluida: EA copia pot=ovr al cerrar el
            desarrollo — medida en I.9).
  c_lastgen pot de la última versión con margen GENUINO (pot > ovr).
  c_prepeak última versión genuina EN O ANTES de la versión del pico —
            la variante SIN MIRAR AL FUTURO respecto del momento de la
            verdad (las revisiones post-pico son de era de declive).
  c_max     máximo pot a través de versiones (el techo de la valoración
            EA en toda la carrera).
  c_atpeak  pot en la versión del pico realizado.
  d_hybrid  max(a_prod, c_lastgen) — la candidata IMPLEMENTABLE de cola:
            solo muerde cuando la revisión supera lo que producción ya
            da; el resto queda intacto (mediana cero por diseño).
  d_cap4/7  c_lastgen capado a pot1+4 / pot1+7 (control de euforia).

Poblaciones:
  P1  primera medición v15-20 CON pot real, carrera completa (n ~15k) —
      la población de verdad de la validación I.10, con el pico medido.
  P2  primera medición v5-14 (sin pot en la fuente), carrera completa y
      ALGUNA medición v15+ con pot — la población diana del defecto:
      donde la curva sola decide hoy y la revisión EA existe más abajo.

Estratos: edad de primera medición (<=19 / 20-23 / 24+) y estrato de gap
producción-pico (severo <= -10: los Kanté/Saliba; resto).

Regla permanente de la línea: una variante que no mejore a la curva en
MAE global Y documente su efecto por estratos no se implementa.

Salida: tools/db/medir_pot_revisado_out.json + informe por stdout.
"""
import json
import sys
from collections import defaultdict
from pathlib import Path

sys.stdout.reconfigure(errors="replace")

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from sofifa_import import load_index, season_for_version

OUT = HERE / "medir_pot_revisado_out.json"

CLAMP_LO, CLAMP_HI = 62, 95


def clamp(v):
    return max(CLAMP_LO, min(CLAMP_HI, round(v)))


def stats_signed(vals):
    """MAE/sesgo sobre errores CON signo (estimador - verdad) + tasas de
    fallo asimétrico: catastrófico (<0 estricto — el techo queda por
    debajo de la verdad) e inflación (>+3)."""
    if not vals:
        return {}
    n = len(vals)
    return {
        "n": n,
        "mae": round(sum(abs(x) for x in vals) / n, 3),
        "sesgo": round(sum(vals) / n, 3),
        "pct_bajo": round(100 * sum(1 for x in vals if x < 0) / n, 1),
        "pct_bajo3+": round(100 * sum(1 for x in vals if x <= -4) / n, 1),
        "pct_infla3+": round(100 * sum(1 for x in vals if x >= 4) / n, 1),
    }


def main():
    print("[potrev] cargando índice...")
    idx = load_index()
    out = {}

    def edad_en(pm, v):
        a = pm.meas[v].get("age")
        if a is None and pm.dob:
            a = idx._age_at(pm.dob, season_for_version(v))
        return a

    def fila(pid, pm):
        """Rasgos comunes del jugador o None si no es evaluable."""
        first_v = min(pm.meas)
        first = pm.meas[first_v]
        edad1 = edad_en(pm, first_v)
        if edad1 is None or not first.get("ovr"):
            return None
        # pico realizado y su versión (la primera que lo alcanza)
        pico = None
        v_pico = None
        for v in sorted(pm.meas):
            o = pm.meas[v].get("ovr")
            if o and (pico is None or o > pico):
                pico, v_pico = o, v
        if pico is None:
            return None
        # pot por versión con su estado de esclavitud
        pots = {}
        for v, mv in pm.meas.items():
            p = mv.get("pot")
            if p is None:
                continue
            o = mv.get("ovr")
            pots[v] = {"pot": p, "ovr": o, "genuino": o is None or p > o}
        # producción no distingue porteros en la curva (límite documentado
        # de fifa_ceiling — réplica exacta, no mejora adelantada)
        curva = clamp(first["ovr"] - idx.curve_value(edad1))
        return {"pid": pid, "first_v": first_v, "ovr1": first["ovr"],
                "edad1": edad1, "pico": pico, "v_pico": v_pico,
                "pots": pots, "curva": curva, "name": pm.long_name}

    def variantes(r):
        """Todos los estimadores del jugador (None si la variante no aplica)."""
        first_v = r["first_v"]
        pot1 = r["pots"].get(first_v, {}).get("pot")
        a_prod = clamp(max(r["curva"], pot1 or 0))
        # última versión con pot / última genuina / última genuina pre-pico
        vs_pot = sorted(r["pots"])
        c_lastraw = r["pots"][vs_pot[-1]]["pot"] if vs_pot else None
        vs_gen = [v for v in vs_pot if r["pots"][v]["genuino"]]
        c_lastgen = r["pots"][vs_gen[-1]]["pot"] if vs_gen else None
        vs_pre = [v for v in vs_gen if v <= r["v_pico"]]
        c_prepeak = r["pots"][vs_pre[-1]]["pot"] if vs_pre else None
        c_max = max((p["pot"] for p in r["pots"].values()), default=None)
        c_atpeak = r["pots"].get(r["v_pico"], {}).get("pot")
        if c_atpeak is None and vs_pre:
            c_atpeak = r["pots"][vs_pre[-1]]["pot"]
        res = {"a_prod": a_prod,
               "a_curva": r["curva"],
               "b_pot1": clamp(pot1) if pot1 else None,
               "c_lastraw": clamp(c_lastraw) if c_lastraw else None,
               "c_lastgen": clamp(c_lastgen) if c_lastgen else None,
               "c_prepeak": clamp(c_prepeak) if c_prepeak else None,
               "c_max": clamp(c_max) if c_max else None,
               "c_atpeak": clamp(c_atpeak) if c_atpeak else None}
        if c_lastgen and pot1:
            res["d_cap4"] = clamp(min(c_lastgen, pot1 + 4))
            res["d_cap7"] = clamp(min(c_lastgen, pot1 + 7))
            res["d_hybrid"] = clamp(max(a_prod, c_lastgen))
        else:
            res["d_cap4"] = res["d_cap7"] = None
            res["d_hybrid"] = clamp(max(a_prod, c_lastgen or 0)) if c_lastgen else a_prod
        return res

    def evaluar(etiqueta):
        rows = []
        for pid, pm in idx.players.items():
            if not pm.meas or idx._carrera_censurada(pm):
                continue
            first_v = min(pm.meas)
            if etiqueta == "P1":
                if not 15 <= first_v <= 20 or pm.meas[first_v].get("pot") is None:
                    continue
            else:  # P2: primera v5-14 sin pot y alguna v15+ con pot
                if not 5 <= first_v <= 14 or pm.meas[first_v].get("pot") is not None:
                    continue
                if not any(v >= 15 and mv.get("pot") for v, mv in pm.meas.items()):
                    continue
            r = fila(pid, pm)
            if r:
                r["vars"] = variantes(r)
                rows.append(r)
        return rows

    def informe(rows, etiqueta):
        res = {"n": len(rows)}
        claves = ["a_prod", "a_curva", "b_pot1", "c_lastraw", "c_lastgen", "c_prepeak",
                  "c_max", "c_atpeak", "d_cap4", "d_cap7", "d_hybrid"]

        def errores(rows, verdad):
            err = defaultdict(list)
            for r in rows:
                for k in claves:
                    est = r["vars"].get(k)
                    if est is not None:
                        err[k].append(est - verdad(r))
            return err

        def por_estratos(rows, verdad):
            strat = defaultdict(lambda: defaultdict(list))
            for r in rows:
                gap = r["vars"]["a_prod"] - r["pico"]
                eg = "severo(<=-10)" if gap <= -10 else "resto"
                ea = "<=19" if r["edad1"] <= 19 else ("20-23" if r["edad1"] <= 23 else "24+")
                for eg2 in (eg, "edad:" + ea):
                    for k in claves:
                        est = r["vars"].get(k)
                        if est is not None:
                            strat[eg2][k].append(est - verdad(r))
            return {e: {k: stats_signed(v) for k, v in sorted(d.items())}
                    for e, d in sorted(strat.items())}

        # MARCO B — verdad = pico realizado
        errB = errores(rows, lambda r: r["pico"])
        res["marcoB_vs_pico"] = {
            "global": {k: stats_signed(v) for k, v in sorted(errB.items())},
            "estratos": por_estratos(rows, lambda r: r["pico"]),
        }
        # MARCO A — verdad = pot inicial ocultado (coste de fidelidad; solo P1)
        if etiqueta == "P1":
            errA = errores(rows, lambda r: r["pots"][r["first_v"]]["pot"])
            res["marcoA_vs_pot_inicial_coste_fidelidad"] = {
                k: stats_signed(v) for k, v in sorted(errA.items())}
        # euforia <=19: pot inicial - pico vs pot revisado - pico
        jov = [r for r in rows if r["edad1"] <= 19]
        if jov:
            d1 = [r["pots"][r["first_v"]]["pot"] - r["pico"] for r in jov
                  if r["pots"].get(r["first_v"], {}).get("pot")]
            d2 = [r["vars"]["c_lastgen"] - r["pico"] for r in jov if r["vars"].get("c_lastgen")]
            res["euforia_sub19"] = {
                "pot_inicial_menos_pico": stats_signed(d1),
                "pot_revisado_menos_pico": stats_signed(d2),
                "nota": "sesgo positivo = euforia EA (techo por encima de lo que "
                        "el jugador llegó a ser); la revision corrige si baja",
            }
        # censo de esclavitud en la última versión
        escl = defaultdict(lambda: [0, 0])
        for r in rows:
            vs = sorted(r["pots"])
            if not vs:
                continue
            ult = r["pots"][vs[-1]]
            ea = "<=19" if r["edad1"] <= 19 else ("20-23" if r["edad1"] <= 23 else "24+")
            escl[ea][0] += 0 if ult["genuino"] else 1
            escl[ea][1] += 1
        res["esclavitud_ultima_version"] = {
            k: {"esclavizados": v[0], "total": v[1],
                "pct": round(100 * v[0] / v[1], 1) if v[1] else 0}
            for k, v in sorted(escl.items())}
        # futuro: cuánto de c_lastgen viene de versiones POST-pico
        post = sum(1 for r in rows if r["pots"] and
                   max((v for v in r["pots"] if r["pots"][v]["genuino"]), default=0) > r["v_pico"])
        res["cobertura"] = {
            "con_pot_en_primera": sum(1 for r in rows if r["pots"].get(r["first_v"], {}).get("pot")),
            "con_alguna_genuina": sum(1 for r in rows if any(p["genuino"] for p in r["pots"].values())),
            "ultima_genuina_post_pico": post,
        }
        # radio de impacto de d_hybrid vs producción
        diffs = [(r["vars"]["d_hybrid"] - r["vars"]["a_prod"], r) for r in rows
                 if r["vars"].get("d_hybrid") is not None]
        cambios = [d for d, _ in diffs if d != 0]
        res["radio_hybrid"] = {
            "cambian": len(cambios), "total": len(diffs),
            "pct": round(100 * len(cambios) / len(diffs), 1) if diffs else 0,
            "subida_media": round(sum(cambios) / len(cambios), 2) if cambios else 0,
            "mediana_abs": sorted(abs(d) for d, _ in diffs)[len(diffs) // 2] if diffs else 0,
            "n_suben": sum(1 for d in cambios if d > 0),
            "n_bajan": sum(1 for d in cambios if d < 0),
        }
        # reparación de la incoherencia: casos con producción < pico que el
        # híbrido rescata (techo ya compatible con la carrera real)
        incoh = [r for r in rows if r["vars"]["a_prod"] < r["pico"]]
        if incoh:
            reparados = sum(1 for r in incoh if r["vars"]["d_hybrid"] >= r["pico"])
            res["reparacion_incoherencia"] = {
                "incoherentes_produccion": len(incoh),
                "pct_sobre_total": round(100 * len(incoh) / len(rows), 1),
                "reparados_por_hybrid": reparados,
                "pct_reparado": round(100 * reparados / len(incoh), 1),
            }
        return res

    for etq in ("P1", "P2"):
        rows = evaluar(etq)
        out[etq] = informe(rows, etq)
        # anclas reconocibles para el informe
        for nombre in ("Kanté", "Saliba", "Watkins", "Laimer", "Modric", "Busquets"):
            for r in rows:
                if nombre.lower() in (r["name"] or "").lower():
                    out[etq].setdefault("anclas", []).append({
                        "nombre": r["name"], "edad1": r["edad1"], "ovr1": r["ovr1"],
                        "pico": r["pico"], "curva": r["curva"],
                        "vars": {k: v for k, v in r["vars"].items() if v is not None}})
                    break

    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
    print(json.dumps(out, ensure_ascii=False, indent=1, default=str))
    print(f"\n[potrev] informe completo en {OUT.name}")


if __name__ == "__main__":
    main()
