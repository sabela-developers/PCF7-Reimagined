#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Extensión de diseño de medir_pot_revisado.py (I.10): barrido de umbral de
la unión de cola y daño diferencial honesto. La primera sonda midió que el
pot revisado genuino rescata el estrato severo (MAE 2.58 vs 12.10) pero la
unión simple hereda inflación de euforia en <=19. Pregunta de diseño: un
gate T (aplicar la unión solo cuando la revisión supera a producción en
al menos T puntos) conserva el rescate severo sin la inflación del resto?

Medida diferencial honesta por jugador: error_hibrido - error_prod en valor
absoluto contra el pico — negativo = la unión MEJORA, positivo = EMPEORA.
Solo en la cola tocada (donde difieren), por estrato de edad.
"""
import json
import sys
from collections import defaultdict
from pathlib import Path

sys.stdout.reconfigure(errors="replace")
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from sofifa_import import load_index, season_for_version

OUT = HERE / "medir_pot_revisado2_out.json"
CLAMP_LO, CLAMP_HI = 62, 95

def clamp(v):
    return max(CLAMP_LO, min(CLAMP_HI, round(v)))

def main():
    print("[potrev2] cargando índice...")
    idx = load_index()
    out = {}

    def edad_en(pm, v):
        a = pm.meas[v].get("age")
        if a is None and pm.dob:
            a = idx._age_at(pm.dob, season_for_version(v))
        return a

    rows = []
    for pid, pm in idx.players.items():
        if not pm.meas or idx._carrera_censurada(pm):
            continue
        first_v = min(pm.meas)
        if not 5 <= first_v <= 20:
            continue
        first = pm.meas[first_v]
        edad1 = edad_en(pm, first_v)
        if edad1 is None or not first.get("ovr"):
            continue
        pico = None
        for v in sorted(pm.meas):
            o = pm.meas[v].get("ovr")
            if o and (pico is None or o > pico):
                pico = o
        if pico is None:
            continue
        pot1 = first.get("pot")
        curva = clamp(first["ovr"] - idx.curve_value(edad1))
        prod = clamp(max(curva, pot1 or 0))
        # última genuina (pot > ovr estricto — guarda de esclavitud I.9)
        lastgen = None
        for v in sorted(pm.meas):
            p, o = pm.meas[v].get("pot"), pm.meas[v].get("ovr")
            if p is not None and o is not None and p > o:
                lastgen = p
        gap = prod - pico
        rows.append({"prod": prod, "curva": curva, "pico": pico,
                     "lastgen": clamp(lastgen) if lastgen else None,
                     "edad1": edad1, "gap": gap,
                     "name": pm.long_name, "first_v": first_v})

    def estrato_edad(e):
        return "<=19" if e <= 19 else ("20-23" if e <= 23 else "24+")

    # ---- barrido de umbral: hybrid_T = max(prod, lastgen) si lastgen-prod >= T
    res_t = {}
    for T in (0, 2, 3, 4, 5, 6, 8):
        err_glob = []
        cata = infla = cambian = 0
        diffs_edad = defaultdict(list)   # error diferencial en la cola tocada
        reparados = incoherentes = 0
        for r in rows:
            lg = r["lastgen"]
            aplica = lg is not None and lg - r["prod"] >= T
            est = max(r["prod"], lg) if aplica else r["prod"]
            err_glob.append(est - r["pico"])
            if est < r["pico"]:
                cata += 1
            if est - r["pico"] >= 4:
                infla += 1
            if r["prod"] < r["pico"]:
                incoherentes += 1
                if est >= r["pico"]:
                    reparados += 1
            if aplica and est != r["prod"]:
                cambian += 1
                diffs_edad[estrato_edad(r["edad1"])].append(
                    abs(est - r["pico"]) - abs(r["prod"] - r["pico"]))
        n = len(err_glob)
        res_t[T] = {
            "mae": round(sum(abs(x) for x in err_glob) / n, 3),
            "pct_bajo": round(100 * cata / n, 1),
            "pct_infla3+": round(100 * infla / n, 1),
            "cambian": cambian, "pct_cambian": round(100 * cambian / n, 1),
            "pct_incoherentes_reparados": round(100 * reparados / incoherentes, 1) if incoherentes else 0,
            "diferencial_cola": {
                e: {"n": len(v), "mejora_media": round(sum(v) / len(v), 3),
                    "pct_mejora": round(100 * sum(1 for x in v if x < 0) / len(v), 1),
                    "pct_empeora": round(100 * sum(1 for x in v if x > 0) / len(v), 1)}
                for e, v in sorted(diffs_edad.items()) if v},
        }

    out["barrido_umbral"] = res_t
    out["nota_diferencial"] = ("mejora_media < 0 = la unión reduce el error contra "
                               "el pico en la cola tocada; pct_mejora/empeora = "
                               "reparto de jugadores mejorados/empeorados")
    # control: la producción sola, mismas columnas
    err0 = [r["prod"] - r["pico"] for r in rows]
    out["produccion_sola"] = {
        "mae": round(sum(abs(x) for x in err0) / len(err0), 3),
        "pct_bajo": round(100 * sum(1 for x in err0 if x < 0) / len(err0), 1),
        "pct_infla3+": round(100 * sum(1 for x in err0 if x >= 4) / len(err0), 1),
    }
    out["n"] = len(rows)

    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(out, ensure_ascii=False, indent=1))
    print(f"\n[potrev2] informe en {OUT.name}")

if __name__ == "__main__":
    main()
