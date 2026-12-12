#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Tercera ronda: quienes son los pids tipo-vitor-roque de pid bajo y
conflictos dob dentro de la poblacion de rescate."""
import csv, json, re, sys
from collections import Counter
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

# muestra de los pids bajos tipo vitor-roque
pob = {pid for pid, pm in idx.players.items()
       if pm.meas and min(pm.meas) == 25 and pm.meas[25].get("pot") is None}
vr_like = sorted(p for p in pob if (p not in jun or _int(jun[p].get("potential")) is None)
                 and p in jul and _int(jul[p].get("potential")) is not None)
muestra = []
for pid in vr_like[:8] + vr_like[len(vr_like)//2:len(vr_like)//2+4]:
    pm = idx.players[pid]
    row = jul[pid]
    muestra.append({
        "pid": pid, "nombre_indice": pm.long_name, "meas_versions": sorted(pm.meas),
        "ovr_v25": pm.meas[25]["ovr"], "age_v25": pm.meas[25].get("age"),
        "club_v25": pm.meas[25].get("club"),
        "jul_name": row.get("name"), "jul_club": row.get("club_name"),
        "jul_pot": row.get("potential"), "jul_ovr": row.get("overall_rating"),
        "jul_dob": row.get("dob"), "jul_pos": row.get("positions"),
    })
out["muestra_vr_like"] = muestra
out["vr_like_pid_bajo"] = sum(1 for p in vr_like if p < 150000)
out["vr_like_total"] = len(vr_like)

# edad de los vr_like segun v25: jovenes o veteranos?
edades = Counter()
for p in vr_like:
    a = idx.players[p].meas[25].get("age")
    edades["<=21" if a and a <= 21 else ("22-28" if a and a <= 28 else ("29+" if a else "?"))] += 1
out["vr_like_edades"] = dict(edades)

# conflictos dob dentro de la poblacion de rescate (857 solo-v25-sin-dob)
solo25 = {pid for pid, pm in idx.players.items() if set(pm.meas) == {25} and not pm.dob}
conf = []
n_ambas = 0
for p in sorted(solo25):
    d1 = (jul.get(p, {}).get("dob") or "").strip()
    d2 = (jun.get(p, {}).get("dob") or "").strip()
    if d1 and d2:
        n_ambas += 1
        if d1 != d2:
            conf.append((p, d1, d2, jul[p].get("name")))
out["rescate_dob_conflictos"] = {"poblacion": len(solo25), "con_dob_en_ambas": n_ambas,
                                 "conflictos": len(conf), "ejemplos": conf[:8]}
# cuantos ganan dob solo de julio / solo de junio
solo_jul_dob = sum(1 for p in solo25 if re.match(r"^\d{4}-\d{2}-\d{2}$", (jul.get(p, {}).get("dob") or "").strip())
                   and not re.match(r"^\d{4}-\d{2}-\d{2}$", (jun.get(p, {}).get("dob") or "").strip()))
solo_jun_dob = sum(1 for p in solo25 if re.match(r"^\d{4}-\d{2}-\d{2}$", (jun.get(p, {}).get("dob") or "").strip())
                   and not re.match(r"^\d{4}-\d{2}-\d{2}$", (jul.get(p, {}).get("dob") or "").strip()))
out["rescate_dob_desglose"] = {"solo_julio": solo_jul_dob, "solo_junio": solo_jun_dob}

# feb-29 en el conjunto de rescate: cuantos dob rescatados caen en 02-29
feb29 = sum(1 for p in solo25 if (jul.get(p, {}).get("dob") or jun.get(p, {}).get("dob") or "").strip()[5:] == "02-29")
out["rescate_dob_feb29"] = feb29

# feb-29 global en cada scan (tasa de artefacto)
f29jul = sum(1 for r in jul.values() if (r.get("dob") or "").strip()[5:] == "02-29")
f29jun = sum(1 for r in jun.values() if (r.get("dob") or "").strip()[5:] == "02-29")
out["feb29_scan"] = {"julio": f29jul, "junio": f29jun,
                     "tasa_julio_ppm": round(1e6 * f29jul / len(jul)),
                     "tasa_junio_ppm": round(1e6 * f29jun / len(jun))}

Path(HERE / "medir_sol3_out.json").write_text(json.dumps(out, ensure_ascii=False, indent=2, default=str), encoding="utf-8")
print(json.dumps(out, ensure_ascii=False, indent=2, default=str))
