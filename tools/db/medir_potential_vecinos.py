#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Medición del fix candidato «potential de la medición vecina» (sonda offline,
NO toca el pipeline). Deuda documentada en docs/ROADMAP.md I.6: las 16161
mediciones de FC 25 (v25) carecen de potential en la fuente y el pipeline lo
estima con el pico de carrera medida — sistemáticamente conservador en
juveniles porque su carrera está CENSURADA (la cobertura termina en v26 y un
juvenil de 2024/25 no ha llegado a su pico: Endrick queda pot 77=media,
Nyoni 64 vs real 84).

Lección de la primera pasada de esta sonda (2026-12-12): aplicar la vecina
en sustitución del pico ENGAÑA en la era FIFA Index — allí la carrera está
completa y el pico medido es la estimación correcta del techo mundo-vivo
(Koulibaly v13: pico real de carrera 89, vecina FIFA15 77 — bajarlo sería
un desastre de diseño). El defecto es SOLO la censura de carrera. Por eso el
candidato final es F2, unión de evidencias con máximo ACOTADA a la censura:

    directa sin pot, edad <= 23 y CARRERA CENSURADA (ninguna medición a
                       edad >= 24: el pico de la ventana 24-29 no está
                       medido):  pot = max(pico_carrera, evidencia_vecina)
    evidencia_vecina = media del pot del vecino fwd y bwd más cercanos que
                       tengan pot real (o el que exista solo); sin vecinos
                       no hay cambio. Suelo en el ovr propio (ya existente).
    carrera medida (alguna medición a edad >= 24), edad > 23 y rama curva:
                       SIN CAMBIOS — la primera pasada midió que F1 sin el
                       test de censura tocaba 4937 filas de la era FIFA Index
                       subiendo techos por encima del pico real alcanzado
                       (euforia EA en jugadores que no la cumplieron), justo
                       lo contrario del mundo-vivo; la curva ya tiene su vía
                       de upgrade por pot de la medición más cercana, que en
                       2026/27 usa el pot real de v26.

Preguntas, en orden de decisión:

1. VALIDACIÓN del estimador vecino (hide-and-estimate, no circular) en el
   escenario EXACTO de una fila v25: cobertura truncada en v+1. Variantes
   R0c/R0full/R1/R2/R3/R4/F1 contra el pot real ocultado, MAE/sesgo por
   tramo de edad. Y CONTROL DE INERCIA sin censura: cuánto se desvía F1 de
   la regla actual R0full cuando la carrera está completa (debe ser poco y
   solo hacia arriba) y cómo queda su error contra el pot real en ese mundo.

2. IMPACTO en la fuente: para cada medición v25 sin pot, hoy vs F1;
   cobertura (cuántas tienen vecino), distribución de diffs, ejemplos
   reconocibles y controles negativos (veteranos sin cambio, sin-vecinos
   sin cambio).

3. IMPACTO en los packs servidos: filas jugador×temporada que cambiarían,
   por era y tipo. Se verifica la INERCIA en la era FIFA Index (el máximo
   deja dominar al pico) y que las filas curva NO cambian. Materialidad en
   juego: el potential es el TECHO de crecimiento de evolution.js y viaja
   en el mercado F3.5 para jóvenes.

Salida: resumen por stdout + JSON en tools/db/medir_potential_vecinos.json.

    python tools/db/medir_potential_vecinos.py
"""

import json
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
SEASONS_DIR = ROOT / "public" / "data" / "seasons"
OUT = HERE / "medir_potential_vecinos.json"

sys.path.insert(0, str(HERE))
import sofifa_import  # noqa: E402


# ---------------------------------------------------------------------------
# Piezas del estimador
# ---------------------------------------------------------------------------

def peak_rule(meas_vals, ovr, age):
    """Regla actual del pipeline (estimate, rama directa): pico de carrera
    medida para jóvenes (<=23), la propia media pasados los 24."""
    if age is not None and age <= 23:
        peak = max((x["ovr"] for x in meas_vals if x.get("ovr")), default=ovr)
        return max(ovr, peak)
    return ovr


def vecino_r4(meas, vt):
    """Evidencia de potential de las mediciones vecinas (mismo pid): media del
    pot del vecino más cercano hacia adelante y del más cercano hacia atrás
    cuando existen ambos (interpolación temporal — el potencial EA deriva a
    la baja con el tiempo y la verdad queda en medio); el único disponible en
    caso contrario; None si ninguna medición vecina trae pot. Devuelve
    (pot_vecino, distancia_min) o (None, None)."""
    fwd = bwd = None
    for v, mv in meas.items():
        if v == vt or not mv.get("pot"):
            continue
        d = abs(v - vt)
        if v > vt and (fwd is None or d < fwd[0]):
            fwd = (d, mv["pot"])
        elif v < vt and (bwd is None or d < bwd[0]):
            bwd = (d, mv["pot"])
    if fwd and bwd:
        return round((fwd[1] + bwd[1]) / 2), min(fwd[0], bwd[0])
    if fwd:
        return fwd[1], fwd[0]
    if bwd:
        return bwd[1], bwd[0]
    return None, None


def carrera_censurada(pm, idx, edad_min=24):
    """True si el jugador NO tiene ninguna medición a edad >= edad_min: su
    pico de carrera (ventana 24-29) no está medido — bien porque la cobertura
    termina (el caso v25) bien porque salió del juego antes de llegar. Es el
    test operativo del defecto: con el pico medido la regla del pico es la
    correcta del mundo-vivo y la vecina no se consulta."""
    for v, mv in pm.meas.items():
        a = mv.get("age")
        if a is None and pm.dob:
            a = idx._age_at(pm.dob, v + 1999)
        if a is not None and a >= edad_min:
            return False
    return True


def estima(variante, meas, vt, ovr, age, censurada=True):
    """Potential estimado por variante. meas viene censurado o completo según
    el escenario de validación; en producción es el dict completo."""
    base = peak_rule(meas.values(), ovr, age)
    if variante in ("R0c", "R0full"):
        return base
    vec, _d = vecino_r4(meas, vt)
    if vec is None:
        return base
    if variante == "R4":
        return max(ovr, vec)
    if variante == "F1":
        return max(base, vec)
    if variante == "F2":
        # unión de evidencias SOLO con carrera censurada: con el pico medido
        # la evidencia vecina no se consulta (inercia estructural retro)
        return max(base, vec) if censurada else base
    raise ValueError(variante)


def tramo_edad(age):
    if age is None:
        return "?"
    if age <= 19:
        return "<=19"
    if age <= 23:
        return "20-23"
    if age <= 27:
        return "24-27"
    return "28+"


# ---------------------------------------------------------------------------
# Parte 1 — validación hide-and-estimate
# ---------------------------------------------------------------------------

def parte1(idx):
    VARIANTES = ("R0c", "R4c", "F1c", "F2c")   # escenario censurado v25
    VARIANTES_FULL = ("R0full", "F1full")  # control de inercia sin censura
    err = {v: defaultdict(list) for v in VARIANTES + VARIANTES_FULL}
    desviacion_inercia = defaultdict(list)   # tramo -> [F1full - R0full]
    n_targets = 0
    for pm in idx.players.values():
        for vt in sorted(pm.meas):
            if vt < 15 or vt > 23:
                continue
            m = pm.meas[vt]
            real = m.get("pot")
            if not real or not m.get("ovr"):
                continue
            age = m.get("age")
            if age is None and pm.dob:
                age = idx._age_at(pm.dob, sofifa_import.season_for_version(vt))
            cens = {v: mv for v, mv in pm.meas.items() if v <= vt + 1}
            n_targets += 1
            tramo = tramo_edad(age)
            # las etiquetas censuradas se mapean a la variante real; el
            # escenario lo fija el dict de mediciones que se pasa
            real_variant = {"R0c": "R0c", "R4c": "R4", "F1c": "F1", "F2c": "F2"}
            est_c = {v: estima(real_variant[v], cens, vt, m["ovr"], age) for v in VARIANTES}
            for variante in VARIANTES:
                err[variante][tramo].append(est_c[variante] - real)
            r0f = estima("R0full", pm.meas, vt, m["ovr"], age)
            f1f = estima("F1", pm.meas, vt, m["ovr"], age)
            err["R0full"][tramo].append(r0f - real)
            err["F1full"][tramo].append(f1f - real)
            desviacion_inercia[tramo].append(f1f - r0f)

    def resumen(diffs):
        if not diffs:
            return {"n": 0}
        return {"n": len(diffs),
                "mae": round(sum(abs(d) for d in diffs) / len(diffs), 2),
                "sesgo": round(sum(diffs) / len(diffs), 2)}

    res = {}
    for variante in VARIANTES + VARIANTES_FULL:
        por_tramo = {}
        allv = []
        for tramo in ("<=19", "20-23", "24-27", "28+", "?"):
            diffs = err[variante].get(tramo, [])
            allv.extend(diffs)
            if diffs:
                por_tramo[tramo] = resumen(diffs)
        res[variante] = dict(resumen(allv), por_tramo=por_tramo)
    inercia = {}
    for tramo in ("<=19", "20-23", "24-27", "28+", "?"):
        ds = desviacion_inercia.get(tramo, [])
        if ds:
            inercia[tramo] = {
                "n": len(ds),
                "cambian": sum(1 for d in ds if d != 0),
                "suben": sum(1 for d in ds if d > 0),
                "bajan": sum(1 for d in ds if d < 0),
                "desv_media": round(sum(ds) / len(ds), 2),
                "max": max(ds),
            }
    return {"targets": n_targets, "variantes": res, "inercia_f1_vs_r0full": inercia}


# ---------------------------------------------------------------------------
# Parte 2 — impacto en las mediciones v25 de la fuente
# ---------------------------------------------------------------------------

def f2_directa(pm, idx, vt, ovr, age):
    """Regla candidata final sobre los datos completos de producción."""
    return estima("F2", pm.meas, vt, ovr, age, carrera_censurada(pm, idx))


def parte2(idx):
    n25 = n25_sin_pot = 0
    con_vecino = sin_vecino = 0
    diffs = []
    ejemplos = []
    vet_cambian = 0
    vet_n = 0
    jovenes_sin_vecino_cambian = 0
    jovenes_sin_vecino_n = 0
    for pm in idx.players.values():
        m25 = pm.meas.get(25)
        if m25 is None or not m25.get("ovr"):
            continue
        n25 += 1
        if m25.get("pot"):
            continue
        n25_sin_pot += 1
        age = m25.get("age")
        if age is None and pm.dob:
            age = idx._age_at(pm.dob, 2024)
        actual = peak_rule(pm.meas.values(), m25["ovr"], age)
        nuevo = f2_directa(pm, idx, 25, m25["ovr"], age)
        vec, dvec = vecino_r4(pm.meas, 25)
        joven = age is not None and age <= 23
        if vec is not None:
            con_vecino += 1
        else:
            sin_vecino += 1
            if joven:
                jovenes_sin_vecino_n += 1
                if nuevo != actual:
                    jovenes_sin_vecino_cambian += 1
        d = nuevo - actual
        diffs.append(d)
        if age is not None and age >= 24:
            vet_n += 1
            if d != 0:
                vet_cambian += 1
        ejemplos.append({
            "pid": pm.pid, "nombre": pm.short_name or pm.long_name,
            "edad": age, "ovr25": m25["ovr"], "pot_hoy": actual,
            "pot_fix": nuevo, "diff": d, "dist_vecino": dvec,
            "pot_real_fc26": (pm.meas.get(26) or {}).get("pot"),
        })
    return {
        "mediciones_v25": n25, "sin_pot": n25_sin_pot,
        "con_vecino_pot": con_vecino, "sin_vecino_pot": sin_vecino,
        "cambian": sum(1 for d in diffs if d != 0),
        "suben": sum(1 for d in diffs if d > 0),
        "bajan": sum(1 for d in diffs if d < 0),
        "diff_media": round(sum(diffs) / len(diffs), 2) if diffs else 0,
        "dist_diff": {
            "+1..+2": sum(1 for d in diffs if 1 <= d <= 2),
            "+3..+5": sum(1 for d in diffs if 3 <= d <= 5),
            "+6..+10": sum(1 for d in diffs if 6 <= d <= 10),
            ">+10": sum(1 for d in diffs if d > 10),
            "negativo": sum(1 for d in diffs if d < 0),
        },
        "control_24plus": {"n": vet_n, "cambian": vet_cambian},
        "control_jovenes_sin_vecino": {"n": jovenes_sin_vecino_n,
                                       "cambian": jovenes_sin_vecino_cambian},
        "top_subidas": sorted(ejemplos, key=lambda x: -x["diff"])[:15],
        "top_bajadas": sorted(ejemplos, key=lambda x: x["diff"])[:8],
        "reconocibles": sorted((e for e in ejemplos
                                if e["ovr25"] and e["ovr25"] >= 72 and e["diff"] >= 3),
                               key=lambda x: -x["diff"])[:20],
    }


# ---------------------------------------------------------------------------
# Parte 3 — impacto en los packs servidos (materialidad en juego)
# ---------------------------------------------------------------------------

def estimate_con_fix(idx, pm, season_year, age_in_season):
    """estimate() de producción con F1 aplicada SOLO en la rama directa.
    La rama curva queda intacta por diseño (acotado)."""
    cur = idx.estimate(pm, season_year, age_in_season)
    if cur is None:
        return None
    if cur["kind"] != "directa":
        return cur
    vt = sofifa_import.version_for_season(season_year)
    m = pm.meas[vt]
    if m.get("pot"):
        return cur
    age = age_in_season if age_in_season is not None else m.get("age")
    if age is None or age > 23:
        return cur                      # rama >23 (pot=ovr) no se toca
    pot = f2_directa(pm, idx, vt, m["ovr"], age)
    cur = dict(cur)
    cur["potential"] = max(pot, m["ovr"])
    return cur


def parte3(idx):
    por_era = defaultdict(lambda: defaultdict(int))
    ejemplos = []
    n_rows = n_curva_cambian = 0
    vet_cambian = 0
    for path in sorted(SEASONS_DIR.glob("*.json")):
        try:
            pack = json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            continue
        label = pack.get("season_label") or ""
        try:
            year = int(label[:4])
        except (ValueError, IndexError):
            continue
        for club in pack.get("clubs", []):
            for pl in club.get("squad", []):
                src = (pl.get("pcf") or {}).get("attributes_source")
                if src not in ("sofifa", "sofifa_curva"):
                    continue
                pm, _met = idx.match(pl["name"], pl.get("birth_date"))
                if pm is None or not pm.meas:
                    continue
                age = pl.get("age_in_season")
                cur = idx.estimate(pm, year, age)
                fix = estimate_con_fix(idx, pm, year, age)
                if cur is None or fix is None:
                    continue
                pot_hoy = max(cur["overall"], min(98, round(cur["potential"])))
                pot_fix = max(fix["overall"], min(98, round(fix["potential"])))
                d = pot_fix - pot_hoy
                if d == 0:
                    continue
                if src == "sofifa_curva":
                    n_curva_cambian += 1
                    continue
                if age is not None and age >= 24:
                    vet_cambian += 1
                n_rows += 1
                era = "pre2004" if year <= 2003 else (
                    "2004-2013" if year <= 2013 else (
                        "2014-2022" if year <= 2022 else (
                            "2023-2025" if year <= 2025 else "2026")))
                por_era[era]["n"] += 1
                por_era[era]["suma"] += d
                if d >= 3:
                    por_era[era]["sube3plus"] += 1
                if d >= 6:
                    por_era[era]["sube6plus"] += 1
                if d < 0:
                    por_era[era]["bajan"] += 1
                ejemplos.append({
                    "pack": path.name, "jugador": pl["name"],
                    "edad": age, "media": pl["pcf"].get("media"),
                    "pot_hoy": pot_hoy,
                    "pot_fix": pot_fix, "diff": d, "src": src,
                })
    era_out = {}
    for k in sorted(por_era):
        v = por_era[k]
        era_out[k] = {
            "filas_que_cambian": v["n"],
            "diff_media": round(v["suma"] / v["n"], 2) if v["n"] else 0,
            "suben3plus": v["sube3plus"],
            "suben6plus": v["sube6plus"],
            "bajan": v["bajan"],
        }
    subidas = sorted((e for e in ejemplos if e["diff"] > 0), key=lambda x: -x["diff"])
    bajadas = sorted((e for e in ejemplos if e["diff"] < 0), key=lambda x: x["diff"])
    laliga24 = sorted((e for e in ejemplos if "ESP-LL-2024-25" in e["pack"]),
                      key=lambda x: -x["diff"])
    return {
        "filas_directa_que_cambian_total": n_rows,
        "filas_curva_que_cambian": n_curva_cambian,
        "control_24plus_que_cambian": vet_cambian,
        "por_era": era_out,
        "top_subidas": subidas[:15],
        "top_bajadas": bajadas[:10],
        "laliga_2024_25": laliga24[:20],
        "laliga_2024_25_n": len(laliga24),
    }


def main():
    print("cargando índice sofifa…")
    idx = sofifa_import.load_index()
    print(f"índice: {len(idx.players)} jugadores")

    print("parte 1: validación hide-and-estimate (censurado v25 + inercia)…")
    p1 = parte1(idx)
    print("parte 2: impacto en mediciones v25 de la fuente…")
    p2 = parte2(idx)
    print("parte 3: impacto en los packs servidos…")
    p3 = parte3(idx)

    out = {"parte1_validacion": p1, "parte2_fuente_v25": p2, "parte3_packs": p3}
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")

    print("\n== PARTE 1 — validación (error estimador - pot real ocultado) ==")
    print("escenario censurado v25 (cobertura truncada en v+1):")
    for variante in ("R0c", "R4c", "F1c", "F2c"):
        r = p1["variantes"][variante]
        print(f"  {variante:7s} MAE {r['mae']:5.2f} sesgo {r['sesgo']:+5.2f} | "
              + " ".join(f"{t}:{d['mae']:.1f}/{d['sesgo']:+.1f}"
                         for t, d in sorted(r["por_tramo"].items())))
    print("control sin censura (carrera completa):")
    for variante in ("R0full", "F1full"):
        r = p1["variantes"][variante]
        print(f"  {variante:7s} MAE {r['mae']:5.2f} sesgo {r['sesgo']:+5.2f} | "
              + " ".join(f"{t}:{d['mae']:.1f}/{d['sesgo']:+.1f}"
                         for t, d in sorted(r["por_tramo"].items())))
    print("inercia F1 vs regla actual SIN censura (desviación F1full-R0full):")
    for tramo, v in sorted(p1["inercia_f1_vs_r0full"].items()):
        print(f"  {tramo:6s} n={v['n']:6d} cambian {v['cambian']:6d} "
              f"(suben {v['suben']}, bajan {v['bajan']}) desv {v['desv_media']:+.2f} max +{v['max']}")

    print("\n== PARTE 2 — impacto en v25 (fuente) ==")
    print(f"  v25 sin pot: {p2['sin_pot']}/{p2['mediciones_v25']}; "
          f"con vecino: {p2['con_vecino_pot']}, sin vecino: {p2['sin_vecino_pot']}")
    print(f"  cambian {p2['cambian']} (suben {p2['suben']}, bajan {p2['bajan']}), "
          f"diff media {p2['diff_media']:+.2f}; dist {json.dumps(p2['dist_diff'])}")
    c1 = p2["control_24plus"]
    c2 = p2["control_jovenes_sin_vecino"]
    print(f"  control 24+: {c1['cambian']}/{c1['n']} cambian (debe ser 0)")
    print(f"  control jóvenes sin vecino: {c2['cambian']}/{c2['n']} cambian (debe ser 0)")
    print("  reconocibles (ovr25>=72, subida >=3):")
    for e in p2["reconocibles"][:12]:
        print(f"    {e['nombre'][:28]:28s} edad {e['edad']} ovr {e['ovr25']} "
              f"pot {e['pot_hoy']} -> {e['pot_fix']} (real fc26: {e['pot_real_fc26']})")
    print("  top subidas:")
    for e in p2["top_subidas"][:6]:
        print(f"    {e['nombre'][:28]:28s} edad {e['edad']} ovr {e['ovr25']} "
              f"pot {e['pot_hoy']} -> {e['pot_fix']} (real fc26: {e['pot_real_fc26']})")

    print("\n== PARTE 3 — impacto en packs servidos ==")
    print(f"  filas directa que cambian: {p3['filas_directa_que_cambian_total']}; "
          f"filas curva que cambian: {p3['filas_curva_que_cambian']} (debe ser 0); "
          f"control 24+: {p3['control_24plus_que_cambian']} (debe ser 0)")
    for k, v in p3["por_era"].items():
        print(f"    {k:12s} n={v['filas_que_cambian']:6d} diff {v['diff_media']:+.2f} "
              f">=3:{v['suben3plus']} >=6:{v['suben6plus']} bajan:{v['bajan']}")
    print(f"  La Liga 2024/25: {p3['laliga_2024_25_n']} filas cambian; top:")
    for e in p3["laliga_2024_25"][:12]:
        print(f"    {e['jugador'][:28]:28s} edad {e['edad']} med {e['media']} "
              f"pot {e['pot_hoy']} -> {e['pot_fix']}")
    print(f"\nJSON completo en {OUT}")


if __name__ == "__main__":
    main()
