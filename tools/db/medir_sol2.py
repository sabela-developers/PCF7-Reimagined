#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Segunda ronda de mediciones solidespoke (input para el diseño I.9)."""
import csv, json, re, sys
from collections import Counter, defaultdict
from pathlib import Path
sys.stdout.reconfigure(errors="replace")
HERE = Path(__file__).resolve().parent
FC24PLUS = HERE.parent.parent / "artifacts" / "fc24plus"
sys.path.insert(0, str(HERE))
import sofifa_import
from sofifa_import import load_index

def _int(v):
    v = (v or "").strip()
    m = re.match(r"^(\d+)$", v)
    return int(m.group(1)) if m else None

def scan(path):
    per = {}
    with open(path, newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            pid = _int(row.get("player_id"))
            if pid is not None:
                per[pid] = row
    return per

jul = scan(FC24PLUS / "solidespoke_fc25.csv")
jun = scan(FC24PLUS / "solidespoke_fc25_june.csv")
# Reconstruir el índice pre-I.9: estas rondas miden lo que los scans
# aportaban antes de entrar en producción; sin desactivarlos las
# poblaciones del diseño ya no existirían.
_jun_p, _jul_p = sofifa_import.SOL_JUNE_PATH, sofifa_import.SOL_JULY_PATH
sofifa_import.SOL_JUNE_PATH = Path("__noexiste__")
sofifa_import.SOL_JULY_PATH = Path("__noexiste__")
idx = load_index(force=True)

out = {}

# 1. union pot para primera-med-v25-sin-pot: junio primero, julio fallback
def first25_sin_pot():
    r = set()
    for pid, pm in idx.players.items():
        if pm.meas and min(pm.meas) == 25 and pm.meas[25].get("pot") is None:
            r.add(pid)
    return r
pob = first25_sin_pot()
cob_jun = sum(1 for p in pob if p in jun and _int(jun[p].get("potential")) is not None)
solo_jul = sum(1 for p in pob if (p not in jun or _int(jun[p].get("potential")) is None)
              and p in jul and _int(jul[p].get("potential")) is not None)
out["pot_union_primera_v25"] = {"de": len(pob), "jun": cob_jun, "solo_jul_fallback": solo_jul,
                                "total": cob_jun + solo_jul,
                                "sin_cobertura": len(pob) - cob_jun - solo_jul}

# 2. drift intra-version del pot: julio-v24 fin vs belkin v24 lanzamiento (mismos pids)
drift_pot = []
drift_ovr24 = []
n_both = 0
for pid, pm in idx.players.items():
    if 24 not in pm.meas or pid not in jul:
        continue
    pl = pm.meas[24].get("pot")
    pj = _int(jul[pid].get("potential"))
    if pl is not None and pj is not None:
        drift_pot.append(pj - pl)
        n_both += 1
    ol = pm.meas[24].get("ovr")
    oj = _int(jul[pid].get("overall_rating"))
    if ol is not None and oj is not None:
        drift_ovr24.append(oj - ol)
def dist(vals):
    if not vals: return {}
    vals = sorted(vals); n = len(vals)
    return {"n": n, "media": round(sum(vals)/n, 2), "p10": vals[n//10], "p50": vals[n//2],
            "p90": vals[9*n//10], "pct_cero": round(100*sum(1 for v in vals if v==0)/n, 1),
            "pct_positivo": round(100*sum(1 for v in vals if v>0)/n, 1),
            "pct_negativo": round(100*sum(1 for v in vals if v<0)/n, 1)}
out["drift_pot_intrav24_julio_menos_launch"] = dist(drift_pot)
out["drift_ovr_intrav24_julio_menos_launch"] = dist(drift_ovr24)

# drift por edad del pot intra-v24 (euforia revisada en jovenes?)
by_age = defaultdict(list)
for pid, pm in idx.players.items():
    if 24 not in pm.meas or pid not in jul:
        continue
    pl = pm.meas[24].get("pot"); pj = _int(jul[pid].get("potential"))
    a = pm.meas[24].get("age")
    if pl is not None and pj is not None and a is not None:
        b = "<=21" if a <= 21 else ("22-28" if a <= 28 else "29+")
        by_age[b].append(pj - pl)
out["drift_pot_intrav24_por_edad"] = {k: dist(v) for k, v in sorted(by_age.items())}

# 3. consistencia dob entre scans (pids en ambos)
mism = []
both = 0
for pid in set(jul) & set(jun):
    d1 = (jul[pid].get("dob") or "").strip()
    d2 = (jun[pid].get("dob") or "").strip()
    if d1 and d2:
        both += 1
        if d1 != d2:
            mism.append((pid, d1, d2))
out["dob_consistencia"] = {"ambos": both, "mismatch": len(mism), "ejemplos": mism[:5]}

# 4. los 857 solo-v25-sin-dob: cuantos ganan TAMBIEN pot (poblacion del hueco profundo)
solo25 = {pid for pid, pm in idx.players.items() if set(pm.meas) == {25} and not pm.dob}
gana_ambos = sum(1 for p in solo25 if p in jun and _int(jun[p].get("potential")) is not None
                 and re.match(r"^\d{4}-\d{2}-\d{2}$", (jun[p].get("dob") or "").strip()))
gana_pot_cualquiera = sum(1 for p in solo25 if (p in jun and _int(jun[p].get("potential")) is not None)
                          or (p in jul and _int(jul[p].get("potential")) is not None))
out["solo25_sin_dob"] = {"n": len(solo25), "ganan_pot_jun": gana_ambos,
                         "ganan_pot_union": gana_pot_cualquiera}

# 5. sanidad columnas junio: pot >= ovr? (desalineacion la delataria)
viol = []
nn = 0
for pid, row in jun.items():
    o = _int(row.get("overall_rating")); p = _int(row.get("potential"))
    if o is not None and p is not None:
        nn += 1
        if p < o:
            viol.append((pid, o, p, (row.get("name") or "")[:30]))
out["sanidad_jun_pot_menor_ovr"] = {"n": nn, "violaciones": len(viol), "ejemplos": viol[:8]}
# misma sanidad julio
viol2 = []
nn2 = 0
for pid, row in jul.items():
    o = _int(row.get("overall_rating")); p = _int(row.get("potential"))
    if o is not None and p is not None:
        nn2 += 1
        if p < o:
            viol2.append((pid, o, p, (row.get("name") or "")[:30]))
out["sanidad_jul_pot_menor_ovr"] = {"n": nn2, "violaciones": len(viol2), "ejemplos": viol2[:8]}

# 6. Vitor Roque: pot julio 88 -> seria su evidencia; verificar cuantos como el
#    (ausentes de junio pero presentes en julio con pot) hay en la poblacion primera-v25
vr_like = sorted(p for p in pob if (p not in jun or _int(jun[p].get("potential")) is None)
                 and p in jul and _int(jul[p].get("potential")) is not None)
out["tipo_vitor_roque"] = {"n": len(vr_like), "ejemplos": vr_like[:10]}

# 7. cuantos de los qids cambiados por I.8 quedan cubiertos por pot medido
#    (aproximacion por pid: reconstruir la poblacion I.8 = primera v25 sin pot,
#    censurada, vecino fwd con pot a dist<=2)
def carrera_censurada(pm):
    for v, mv in pm.meas.items():
        a = mv.get("age")
        if a is None and pm.dob:
            a = idx._age_at(pm.dob, v + 1999)
        if a is not None and a >= 24:
            return False
    return True
n_i8 = 0; n_i8_cubiertos = 0
for pid in pob:
    pm = idx.players[pid]
    if not carrera_censurada(pm):
        continue
    vec = None
    for v, mv in pm.meas.items():
        if v <= 25 or not mv.get("pot"):
            continue
        d = v - 25
        if d <= 2 and (vec is None or d < vec[0]):
            vec = (d, mv["pot"])
    if vec is not None:
        n_i8 += 1
        if (pid in jun and _int(jun[pid].get("potential")) is not None) or \
           (pid in jul and _int(jul[pid].get("potential")) is not None):
            n_i8_cubiertos += 1
out["poblacion_i8"] = {"n_pid": n_i8, "con_pot_medido_tras_i9": n_i8_cubiertos}

# 8. diferencia pot junio vs pot vecino v26 para la poblacion I.8 (cuanto cambiaria el techo)
diffs = []
for pid in pob:
    pm = idx.players[pid]
    if pid not in jun or _int(jun[pid].get("potential")) is None:
        continue
    v26 = pm.meas.get(26, {}).get("pot")
    if v26:
        diffs.append((_int(jun[pid].get("potential")) - v26, pid,
                      _int(jun[pid].get("potential")), v26, pm.long_name[:30]))
out["pot_jun_menos_pot_v26_poblacion_i8"] = dist([d[0] for d in diffs])
out["ejemplos_diff"] = sorted(diffs)[:5] + sorted(diffs, reverse=True)[:5] if diffs else []

Path(HERE / "medir_sol2_out.json").write_text(json.dumps(out, ensure_ascii=False, indent=2, default=str), encoding="utf-8")
print(json.dumps(out, ensure_ascii=False, indent=2, default=str))
