#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Verificador del slice I.9 (solidespoke: rescate pot/dob de v25).

Compara el índice de producción actual contra el estado pre-I.9,
reconstruido en memoria desactivando temporalmente los scans solidespoke:

  1. CONTROL NEGATIVO DE MEDIAS: el ovr de TODAS las mediciones del índice
     es bit a bit idéntico — la trampa de fin de ciclo no ha entrado.
  2. Ninguna medición nueva, ningún jugador nuevo (carga aditiva pura).
  3. pot de v25: fills exactamente en las mediciones que carecían de pot;
     ningún pot pisado fuera de v25 (no había ninguno, guarda a futuro).
  4. dob: fills exactamente en pids sin dob; guarda 02-29 activa.
  5. Reconocibles: Vitor Roque dob 2005-02-28 + pot 88 (evidencia julio),
     Yamal 95 / Comuzzo 84 / Jon Martín 82 / Güler 88 en v25 (junio).
  6. Predicción de techos de cantera: diff fifa_ceiling antes/después en
     la población afectada, reconstruyendo el estado previo desactivando
     los scans en memoria.

Uso: `python tools/db/verificar_solidespoke_i9.py` — exit 0 si todo cuadra.
"""
import json
import sys
from pathlib import Path

sys.stdout.reconfigure(errors="replace")

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import sofifa_import
from sofifa_import import load_index

failures = []


def check(cond, msg):
    print(("  OK  " if cond else " FALLO ") + msg)
    if not cond:
        failures.append(msg)


def meas_of(idx):
    return {str(pid): {str(v): [m.get("ovr"), m.get("pot")] for v, m in pm.meas.items()}
            for pid, pm in idx.players.items()}


def base_from_index(idx):
    """Forma de baseline pre-I.9 equivalente a la captura única original."""
    return {"meas": meas_of(idx),
            "dob": {str(pid): pm.dob for pid, pm in idx.players.items() if pm.dob}}


def load_index_sin_scans():
    """Reconstruye el índice pre-I.9 sin depender de artefactos no versionados."""
    jun_p, jul_p = sofifa_import.SOL_JUNE_PATH, sofifa_import.SOL_JULY_PATH
    sofifa_import.SOL_JUNE_PATH = Path("__noexiste__")
    sofifa_import.SOL_JULY_PATH = Path("__noexiste__")
    try:
        return load_index(force=True)
    finally:
        sofifa_import.SOL_JUNE_PATH, sofifa_import.SOL_JULY_PATH = jun_p, jul_p


def main():
    print("[i9] cargando índice pre-I.9 (scans desactivados en memoria)...")
    idx_prev = load_index_sin_scans()
    BASE = base_from_index(idx_prev)
    print("[i9] cargando índice de producción (post-I.9)...")
    idx = load_index(force=True)
    s = idx.stats

    print("[i9] 1. control negativo de medias (ovr bit a bit)...")
    now = meas_of(idx)
    diff_ovr = diff_meas_count = 0
    pids_new = pids_gone = 0
    for pid, vers in BASE["meas"].items():
        if pid not in now:
            pids_gone += 1
            continue
        for v, (ovr_b, pot_b) in vers.items():
            cur = now[pid].get(v)
            if cur is None:
                diff_meas_count += 1
                continue
            if cur[0] != ovr_b:
                diff_ovr += 1
    for pid in now:
        if pid not in BASE["meas"]:
            pids_new += 1
        else:
            for v in now[pid]:
                if v not in BASE["meas"][pid]:
                    diff_meas_count += 1
    check(diff_ovr == 0, f"ovr bit a bit idéntico en todas las mediciones (diffs={diff_ovr})")
    check(diff_meas_count == 0, f"ninguna medición nueva ni perdida (diffs={diff_meas_count})")
    check(pids_new == 0 and pids_gone == 0,
          f"ningún jugador nuevo ni perdido (nuevos={pids_new}, perdidos={pids_gone})")

    print("[i9] 2. fills de pot v25 contra predicción...")
    pot_jun = s.get("sol_june_pot_fill", 0)
    pot_jul = s.get("sol_july_pot_fill", 0)
    n25_pot = sum(1 for pm in idx.players.values() if 25 in pm.meas and pm.meas[25].get("pot") is not None)
    n25 = sum(1 for pm in idx.players.values() if 25 in pm.meas)
    print(f"      fills junio={pot_jun} julio={pot_jul} -> v25 con pot: {n25_pot}/{n25}")
    # Cuentas exactas con la guarda de esclavitud pot=ovr (ROADMAP I.9,
    # «noche II»): solo entra margen genuino pot>ovr. Medidas antes de la
    # regeneración final: junio 8260, julio fallback 2194.
    check(pot_jun == 8260 and pot_jul == 2194,
          f"volumen de fills exacto contra predicción con guarda de esclavitud "
          f"(junio=8260, julio=2194; obtenidos {pot_jun}/{pot_jul})")
    check(pot_jun + pot_jul == n25_pot, "fills == mediciones v25 con pot (ninguna preexistente)")
    # ningún pot fuera de v25 ha cambiado: baseline pot vs ahora
    pot_fuera = 0
    for pid, vers in BASE["meas"].items():
        if pid not in now:
            continue
        for v, (ovr_b, pot_b) in vers.items():
            cur = now[pid].get(v)
            if cur and v != "25" and cur[1] != pot_b:
                pot_fuera += 1
    check(pot_fuera == 0, f"pot fuera de v25 intacto (diffs={pot_fuera})")

    print("[i9] 3. fills de dob contra predicción...")
    dob_jun = s.get("sol_june_dob_fill", 0)
    dob_jul = s.get("sol_july_dob_fill", 0)
    print(f"      fills junio={dob_jun} julio={dob_jul} (predicción unión ~623)")
    check(600 <= dob_jun + dob_jul <= 650, "volumen dob coherente con la predicción (623)")
    # ningún dob preexistente pisado
    pisados = sum(1 for pid, d in BASE["dob"].items()
                  if idx.players.get(int(pid)) and idx.players[int(pid)].dob != d)
    check(pisados == 0, f"ningún dob preexistente pisado ({pisados})")
    # guarda 02-29: ningún pid del índice con dob 02-29 nuevo
    nuevos29 = sum(1 for pid, pm in idx.players.items()
                   if pm.dob and pm.dob[5:] == "02-29"
                   and BASE["dob"].get(str(pid)) != pm.dob)
    check(nuevos29 == 0, f"guarda 02-29 activa (nuevos artefactos={nuevos29})")

    print("[i9] 4. reconocibles...")
    def meas25(pid):
        pm = idx.players.get(pid)
        return (pm.meas.get(25) or {}).get("pot") if pm else None
    vr = idx.players.get(276589)
    check(vr is not None and vr.dob == "2005-02-28",
          f"Vitor Roque dob rescatada: {vr.dob if vr else 'sin pid'}")
    check(meas25(276589) == 88, f"Vitor Roque pot v25 = 88 (fallback julio): {meas25(276589)}")
    check(meas25(277643) == 95, f"Yamal pot v25 = 95: {meas25(277643)}")
    check(meas25(278340) == 84, f"Comuzzo pot v25 = 84: {meas25(278340)}")
    check(meas25(277225) == 82, f"Jon Martín pot v25 = 82: {meas25(277225)}")
    check(meas25(264309) == 88, f"Güler pot v25 = 88: {meas25(264309)}")

    print("[i9] 5. predicción de techos de cantera (antes/después en memoria)...")

    def ceiling(i, pid):
        pm = i.players.get(pid)
        if pm is None or not pm.meas:
            return None
        first_v = min(pm.meas)
        first = pm.meas[first_v]
        age_m = first.get("age") or i._age_at(pm.dob, sofifa_import.season_for_version(first_v))
        pot = first.get("pot") or 0
        if age_m is not None:
            pot = max(pot, round((first["ovr"] or 0) - i.curve_value(age_m)))
        if not first.get("pot") and i._carrera_censurada(pm):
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

    # población: primera medición v25 (las demás no cambian por construcción)
    cambios = []
    for pid, pm in idx.players.items():
        if not pm.meas or min(pm.meas) != 25:
            continue
        antes = ceiling(idx_prev, pid)
        despues = ceiling(idx, pid)
        if antes != despues:
            cambios.append((pid, antes, despues, pm.long_name[:30]))
    diffs = [d - a for _, a, d, _ in cambios if a and d]
    n_suben = sum(1 for x in diffs if x > 0)
    n_bajan = sum(1 for x in diffs if x < 0)
    if diffs:
        print(f"      techos que cambian: {len(cambios)} (suben {n_suben}, bajan {n_bajan}, "
              f"diff media {sum(diffs)/len(diffs):+.2f})")
    else:
        print("      sin cambios")
    check(len(cambios) > 400, "el rescate muerde en la población (centenares de techos)")
    check(n_suben > n_bajan, "la dirección neta es al alza (rescue de hueco estructural)")
    top = sorted(cambios, key=lambda x: -(x[2] - x[1]))[:8]
    for pid, a, d, nm in top:
        print(f"      sube: {nm} pid={pid} {a} -> {d}")
    bot = sorted(cambios, key=lambda x: (x[2] - x[1]))[:5]
    for pid, a, d, nm in bot:
        print(f"      baja: {nm} pid={pid} {a} -> {d}")
    com = next((c for c in cambios if c[0] == 278340), None)
    if com:
        print(f"      Comuzzo (documentado 86->84): {com[1]} -> {com[2]}")
    out = {"cambios": len(cambios), "suben": n_suben, "bajan": n_bajan,
           "detalle": [(p, a, d, nm) for p, a, d, nm in cambios]}
    (HERE / "verificar_solidespoke_i9_cambios.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")

    print(f"\n[i9] {'TODO OK' if not failures else f'{len(failures)} FALLOS'}")
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
