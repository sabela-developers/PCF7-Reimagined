#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Extension estratificada de la validacion del pico realizado (I.10 en
investigacion). La validacion global de medir_pico_realizado condeno el
ancla ingenua (MAE 3.46 vs 2.85). Pero el defecto vive en la COLA — la
pregunta correcta es estratificada: dentro del estrato donde la produccion
queda muy por debajo del pico realizado, que estimador se acerca mas al
pot real EA? Y el estimador estimate()-style max(ovr_first, pico) que ya
usa el juego en la via directa, como queda?"""
import json, sys
from collections import defaultdict
from pathlib import Path
sys.stdout.reconfigure(errors="replace")
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from sofifa_import import load_index, season_for_version

idx = load_index()
out = {}

def pico_realizado(pm):
    return max((m["ovr"] for m in pm.meas.values() if m.get("ovr")), default=None)

def edad_en(pm, v):
    a = pm.meas[v].get("age")
    if a is None and pm.dob:
        a = idx._age_at(pm.dob, season_for_version(v))
    return a

# misma poblacion de validacion: primera v15-20 CON pot real, carrera completa
rows = []
for pid, pm in idx.players.items():
    if not pm.meas:
        continue
    first_v = min(pm.meas)
    if not 15 <= first_v <= 20:
        continue
    pot_real = pm.meas[first_v].get("pot")
    if pot_real is None or idx._carrera_censurada(pm):
        continue
    first = pm.meas[first_v]
    edad1 = edad_en(pm, first_v)
    pico = pico_realizado(pm)
    if edad1 is None or pico is None or not first.get("ovr"):
        continue
    curva = max(62, min(95, round(first["ovr"] - idx.curve_value(edad1))))
    rows.append({"pid": pid, "pot_real": pot_real, "curva": curva,
                 "pico": pico, "ovr1": first["ovr"], "edad": edad1,
                 "name": pm.long_name})

# estratos por la incoherencia que produccion tendria: curva - pico
def estrato(g):
    if g <= -10: return "severo(<=-10)"
    if g <= -5: return "moderado(-10..-5)"
    if g < 0: return "leve(-5..0)"
    if g <= 5: return "coherente(0..5)"
    return "sobre(>5)"

strat = defaultdict(lambda: defaultdict(list))
glob = defaultdict(list)
for r in rows:
    g = r["curva"] - r["pico"]
    est = {
        "a_prod_curva": r["curva"],
        "b_ancla_max_curva_pico": max(r["curva"], r["pico"]),
        "d_estimate_style": max(r["ovr1"], r["pico"]),
    }
    e = estrato(g)
    for k, v in est.items():
        strat[e][k].append(v - r["pot_real"])
        glob[k].append(v - r["pot_real"])

def stats(vals):
    if not vals: return {}
    n = len(vals)
    return {"n": n, "mae": round(sum(abs(x) for x in vals) / n, 3),
            "sesgo": round(sum(vals) / n, 3)}

out["global"] = {k: stats(v) for k, v in glob.items()}
out["estratos"] = {}
for e in sorted(strat):
    out["estratos"][e] = {k: stats(v) for k, v in strat[e].items()}

# descomposicion del estrato severo: que hace EA con los late bloomers?
sev = [r for r in rows if r["curva"] - r["pico"] <= -10]
if sev:
    diffs = sorted((r["pot_real"] - r["pico"], r["name"], r["pot_real"], r["pico"], r["curva"]) for r in sev)
    out["estrato_severo"] = {
        "n": len(sev),
        "pot_real_menos_pico_media": round(sum(d[0] for d in diffs) / len(diffs), 2),
        "pot_real_menos_pico_p50": sorted(d[0] for d in diffs)[len(diffs)//2],
        "pot_real_menos_curva_media": round(sum(r["pot_real"] - r["curva"] for r in sev) / len(sev), 2),
        "ejemplos": diffs[:8] + diffs[len(diffs)//2:len(diffs)//2+4],
    }

# variante quirurgica: max(curva, pico) SOLO cuando el gap supera T; medir MAE global
# y por umbral — es la candidata de diseño si mejora en el estrato severo sin
# contaminar el resto
for T in (4, 6, 8, 10):
    errs = []
    for r in rows:
        base = r["curva"]
        est = max(r["curva"], r["pico"]) if (r["pico"] - r["curva"]) >= T else base
        errs.append(est - r["pot_real"])
    out[f"quirurgico_T{T}"] = stats(errs)

# y la variante coherencia-pura: elevar solo hasta el pico (sin margen) cuando
# curva < pico — es b_ancla ya medida; aqui la de solo-casos-incoherentes con gap>=1
for T in (1, 2, 3):
    errs = []
    for r in rows:
        est = max(r["curva"], r["pico"]) if (r["pico"] - r["curva"]) >= T else r["curva"]
        errs.append(est - r["pot_real"])
    out[f"quirurgico_T{T}"] = stats(errs)

Path(HERE / "medir_pico2_out.json").write_text(json.dumps(out, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
print(json.dumps(out, ensure_ascii=False, indent=1, default=str))
