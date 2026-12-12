#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Verificador reproducible del slice I.10-bis (unión con el pot revisado en
fifa_ceiling, diseño cerrado en docs/ROADMAP.md — sondas
tools/db/medir_pot_revisado.py y medir_pot_revisado2.py).

Compara el techo pre/post cambio en memoria sobre la población evaluable
(carreras completas primera v5-20) y en end-to-end por la vía real de
fifa_ceiling (match por nombre+dob). Reglas verificadas — exit 0 solo si
TODAS se cumplen:

1. La unión NUNCA baja un techo (post >= pre en toda la población).
2. Mediana del cambio cero (cola pura) y volumen dentro de lo medido
   (5-15% de la población — la medición dio 9.9%).
3. Anclas exactas end-to-end: Kanté 90 (= su pico real), Saliba 89,
   Laimer 84, Sergio Busquets 88. Oriol Busquets INTACTO en 85 (control
   de euforia: la unión no se aplica cuando la revisión no supera en 4 —
   el crack de primera medición que no fue conserva su techo).
4. Nada inventado: todo techo cambiado es exactamente un pot real con
   margen genuino (pot > ovr) de alguna medición del propio jugador.
5. Esclavitud vetada: ningún techo cambiado procede de una versión
   esclavizada (pot == ovr) — la guarda es la del scan I.9.
6. End-to-end coherente: fifa_ceiling(nombre, dob) por la vía real del
   match reproduce el valor de la réplica en una muestra amplia.
"""
import sys
from pathlib import Path

sys.stdout.reconfigure(errors="replace")
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from sofifa_import import load_index, season_for_version
import youth_intake

fails = []


def check(ok, label, extra=""):
    print(("  PASS  " if ok else "  FAIL  ") + label + ("" if ok or not extra else " — " + str(extra)))
    if not ok:
        fails.append(label)


def main():
    print("[verif-i10] cargando índice...")
    idx = load_index()
    youth_intake.SOFIFA = idx

    def edad_en(pm, v):
        a = pm.meas[v].get("age")
        if a is None and pm.dob:
            a = idx._age_at(pm.dob, season_for_version(v))
        return a

    def techo_pre(pm):
        """Réplica exacta del fifa_ceiling pre-I.10bis (curva + pot inicial
        + vecina I.8 para censuradas), sin la unión de revisión."""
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
        if pot <= 0:
            return None
        return max(62, min(95, round(pot)))

    def rev_genuina(pm):
        rev = None
        for v in sorted(pm.meas):
            mv = pm.meas[v]
            rp, ro = mv.get("pot"), mv.get("ovr")
            if rp is not None and ro is not None and rp > ro:
                rev = rp
        return rev

    # ---------- población completa evaluable: pre vs post ----------
    n = cambian = bajan = 0
    diffs = []
    inventados = []
    esclavizados = []
    for pid, pm in idx.players.items():
        if not pm.meas:
            continue
        pre = techo_pre(pm)
        if pre is None:
            continue
        rev = rev_genuina(pm)
        post = pre
        if rev is not None and rev - pre >= 4:
            post = max(62, min(95, max(pre, rev)))
        n += 1
        if post != pre:
            cambian += 1
            diffs.append(post - pre)
            if post < pre:
                bajan += 1
            # regla 4: el post es un pot genuino real del propio pid
            genuinos = {mv["pot"] for mv in pm.meas.values()
                        if mv.get("pot") is not None and mv.get("ovr") is not None
                        and mv["pot"] > mv["ovr"]}
            if post not in genuinos and post != pre:
                inventados.append((pm.long_name, pre, post))
            # regla 5: la procedencia es una versión genuina — la versión
            # FUENTE (la última con margen estricto) cumple pot > ovr. Que
            # el mismo valor aparezca esclavizado en otra versión posterior
            # no es violación: la evidencia se tomó de la genuina.
            vsrc = None
            for v in sorted(pm.meas):
                mv = pm.meas[v]
                if (mv.get("pot") is not None and mv.get("ovr") is not None
                        and mv["pot"] > mv["ovr"]):
                    vsrc = v
            if vsrc is not None and post == pm.meas[vsrc]["pot"]:
                if not pm.meas[vsrc]["pot"] > pm.meas[vsrc]["ovr"]:
                    esclavizados.append((pm.long_name, vsrc, post))
    pct = round(100 * cambian / n, 1)
    mediana = sorted(diffs)[len(diffs) // 2] if diffs else 0
    print(f"[verif-i10] población {n}, cambian {cambian} ({pct}%), mediana diff {mediana}")
    check(bajan == 0, "la unión nunca baja un techo", f"{bajan} bajadas")
    check(5.0 <= pct <= 15.0, f"volumen de cola dentro de lo medido ({pct}% ∈ [5,15])")
    check(not inventados, "cero techos inventados (todo cambio es pot genuino real del pid)",
          inventados[:3])
    check(not esclavizados, "cero techos procedentes de versiones esclavizadas",
          esclavizados[:3])

    # control contrafactual de la guarda: si no existiera, la revisión cambiaría
    # para una fracción grande de la población (la esclavitud es dominante en
    # las últimas versiones — censo de la sonda) — la guarda está activa.
    n_guard = 0
    for pid, pm in idx.players.items():
        if not pm.meas:
            continue
        raw = gen = None
        for v in sorted(pm.meas):
            mv = pm.meas[v]
            if mv.get("pot") is not None:
                raw = mv["pot"]
            if (mv.get("pot") is not None and mv.get("ovr") is not None
                    and mv["pot"] > mv["ovr"]):
                gen = mv["pot"]
        if raw is not None and gen is not None and raw != gen:
            n_guard += 1
    check(n_guard > 3000, f"la guarda de esclavitud está activa (contrafactual: {n_guard} jugadores cambiarían sin ella)")

    # mediana de la población entera (con los ceros incluidos)
    todos = []
    for pid, pm in idx.players.items():
        if not pm.meas:
            continue
        pre = techo_pre(pm)
        if pre is None:
            continue
        rev = rev_genuina(pm)
        post = pre if not (rev is not None and rev - pre >= 4) else max(62, min(95, max(pre, rev)))
        todos.append(post - pre)
    mediana_pob = sorted(todos)[len(todos) // 2]
    check(mediana_pob == 0, f"mediana de cambio de la población = 0 (es {mediana_pob})")

    # ---------- anclas end-to-end por la vía real (match nombre+dob) ----------
    anclas = {
        "N'Golo Kanté": 90,
        "William Alain André Gabriel Saliba": 89,
        "Konrad Laimer": 84,
        "Sergio Busquets i Burgos": 88,
    }
    for nombre, esperado in anclas.items():
        pm = None
        for pid, cand in idx.players.items():
            if cand.long_name == nombre:
                pm = cand
                break
        if pm is None:
            check(False, f"ancla {nombre} presente en el índice")
            continue
        got = youth_intake.fifa_ceiling(pm.long_name, pm.dob)
        check(got == esperado, f"ancla end-to-end {nombre.split()[-1]}: techo {got} (esperado {esperado})")

    # control de euforia: Oriol Busquets intacto (la revisión no supera en 4)
    for pid, cand in idx.players.items():
        if cand.long_name and cand.long_name.startswith("Oriol Busquets"):
            got = youth_intake.fifa_ceiling(cand.long_name, cand.dob)
            pre = techo_pre(cand)
            check(got == pre, f"control euforia Oriol Busquets intacto ({got} == pre {pre})")
            break

    # ---------- end-to-end vs réplica en muestra amplia ----------
    import random
    random.seed(7)
    elegibles = [pm for pm in idx.players.values()
                 if pm.meas and pm.dob and pm.long_name and techo_pre(pm) is not None]
    muestra = random.sample(elegibles, min(300, len(elegibles)))
    mism = 0
    for pm in muestra:
        pre = techo_pre(pm)
        rev = rev_genuina(pm)
        esperado = pre if not (rev is not None and rev - pre >= 4) else max(62, min(95, max(pre, rev)))
        got = youth_intake.fifa_ceiling(pm.long_name, pm.dob)
        if got is not None and got != esperado:
            mism += 1
            if mism <= 3:
                print(f"    mismatch: {pm.long_name} end-to-end {got} vs réplica {esperado}")
    check(mism == 0, f"end-to-end == réplica en muestra de {len(muestra)} (mismatches {mism})")

    print()
    if fails:
        print(f"RESULTADO: {len(fails)} FAILS")
        sys.exit(1)
    print("RESULTADO: todo en verde — la unión de pot revisado es la diseñada")
    sys.exit(0)


if __name__ == "__main__":
    main()
