#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Medición del fix candidato «techo de cantera con evidencia vecina»
(sonda offline, NO toca el pipeline). Continuación del slice I.7
(docs/ROADMAP.md): `youth_intake.py::fifa_ceiling` calcula el techo como
max(pot real de la primera medición, pico extrapolado por curva desde esa
medición) — pero las filas v25 no traen pot y la era FIFA Index (v5-v14)
tampoco, así que esos jugadores quedan con la extrapolación simple de la
curva, un estimador de campo medio que no distingue al futuro crack del
profesional medio cuando ambos tienen el mismo ovr de debut (Comuzzo v25
ovr 60 -> techo 71 pero su pot real en FC26 es 86; Jauregizar 64 -> 72
vs 88 real).

Diferencia estructural con el slice I.7 (estimate de plantillas): aquí el
ancla es SIEMPRE la primera medición del pid (min versión), así que no
existe medición hacia atrás — la evidencia vecina posible es solo fwd, la
más cercana con pot real. La interpolación fwd+bwd de I.7 degenera a
«fwd más cercano» por construcción. La validación lo tiene en cuenta.

Preguntas, en orden de decisión:

1. VALIDACIÓN hide-and-estimate no circular: población de primeras
   mediciones CON pot real (v15+), pot ocultado. Estimadores:
     R0 = producción sin pot: extrapolación de curva desde la primera
          medición (clamp [62,95] incluido, exactamente como fifa_ceiling);
     R1 = evidencia vecina sola: pot del vecino fwd más cercano con pot;
     R2 = max(R0, R1) — la unión candidata.
   MAE/sesgo global y por distancia del vecino (1/2/3+) y tramo de edad.
   Pregunta clave del relevo: la primera medición puede ser AÑOS posterior
   a la temporada de cantera — se mide el error por distancia para decidir
   si hace falta ponderar. Control de carreras completas (medición a edad
   >=24): ¿la extrapolación ya es correcta ahí y la vecina solo añade
   ruido? Es la pregunta del caso FIFA Index (first v5-14 sin pot): esas
   carreras suelen estar completas y su vecino fwd con pot está LEJOS.

2. IMPACTO en youth_intake.json: reproducción exacta del techo actual
   (0 divergencias o la sonda no vale), cuántos juveniles únicos cambian
   con R2, por era de primera medición (v25 / FIFA Index v5-14 / resto),
   distribución de diffs, ejemplos reconocibles (Jauregizar/Comuzzo) y
   controles negativos: primera medición CON pot no cambia; sin vecino no
   cambia; suelo 62 / techo 95 se mantienen.

3. IMPACTO en los packs servidos (materialidad en juego): de los 1986
   jugadores first-v25, cuántos entran realmente en las canteras de los
   packs y en qué temporadas/eras; entradas youth que cambiarían por era
   de pack; interacción con el corte top-12 por club.

Salida: resumen por stdout + JSON en tools/db/medir_cantera_vecinos.json.

    python tools/db/medir_cantera_vecinos.py
"""

import json
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
SEASONS_DIR = ROOT / "public" / "data" / "seasons"
INTAKE = HERE / "youth_intake.json"
OUT = HERE / "medir_cantera_vecinos.json"

sys.path.insert(0, str(HERE))
import sofifa_import  # noqa: E402


def clamp_techo(pot):
    """El clamp exacto de fifa_ceiling en producción."""
    return max(62, min(95, round(pot)))


def techo_r0(idx, pm):
    """Techo de producción SIN pot en la primera medición: extrapolación de
    curva simple. None si no se puede calcular (sin edad u ovr)."""
    first_v = min(pm.meas)
    first = pm.meas[first_v]
    age_m = first.get("age")
    if age_m is None:
        age_m = idx._age_at(pm.dob, sofifa_import.season_for_version(first_v))
    if age_m is None or not first.get("ovr"):
        return None
    peak_est = first["ovr"] - idx.curve_value(age_m)
    if peak_est <= 0:
        return None
    return clamp_techo(peak_est)


def vecino_fwd_pot(pm):
    """Evidencia vecina de la primera medición: pot real del vecino fwd más
    cercano (no existe bwd — la primera medición es la mínima por
    definición). Devuelve (pot, distancia) o (None, None)."""
    first_v = min(pm.meas)
    best = None
    for v, mv in pm.meas.items():
        if v <= first_v or not mv.get("pot"):
            continue
        d = v - first_v
        if best is None or d < best[0]:
            best = (d, mv["pot"])
    if best is None:
        return None, None
    return best[1], best[0]


def carrera_completa(idx, pm, edad_min=24):
    """True si hay alguna medición a edad >= edad_min (la ventana de pico
    está medida). Inverso del test de censura de I.7."""
    for v, mv in pm.meas.items():
        a = mv.get("age")
        if a is None and pm.dob:
            a = idx._age_at(pm.dob, sofifa_import.season_for_version(v))
        if a is not None and a >= edad_min:
            return True
    return False


# ---------------------------------------------------------------------------
# Parte 1 — validación hide-and-estimate
# ---------------------------------------------------------------------------

def parte1(idx):
    """Población: primera medición CON pot real (v15+). Se oculta el pot y
    se comparan R0/R1/R2 contra el real ocultado. Estratificado por
    distancia del vecino fwd y tramo de edad; control de carrera completa."""
    err = defaultdict(lambda: defaultdict(list))   # estimador -> estrato -> diffs
    diag_realizado = defaultdict(list)             # estrato -> (pico_realizado - pot_real)
    n = 0
    n_con_vecino = 0
    for pm in idx.players.values():
        if not pm.meas:
            continue
        first_v = min(pm.meas)
        first = pm.meas[first_v]
        real = first.get("pot")
        if not real or not first.get("ovr"):
            continue
        age = first.get("age")
        if age is None and pm.dob:
            age = idx._age_at(pm.dob, sofifa_import.season_for_version(first_v))
        r0 = techo_r0(idx, pm)
        if r0 is None:
            continue
        vec, dvec = vecino_fwd_pot(pm)
        n += 1
        # estratos: distancia del vecino x tramo de edad x completitud
        tramo = "<=19" if (age or 99) <= 19 else ("20-23" if age <= 23 else "24+")
        dist = "sin_vecino" if dvec is None else ("d1" if dvec == 1 else ("d2" if dvec == 2 else "d3+"))
        completa = carrera_completa(idx, pm)
        clave = (tramo, dist, "completa" if completa else "censurada")
        if vec is not None:
            n_con_vecino += 1
            r1 = clamp_techo(max(first["ovr"], vec))
            r2 = clamp_techo(max(r0, vec))
        else:
            r1 = r2 = r0
        err["R0"][clave].append(r0 - real)
        err["R1"][clave].append(r1 - real)
        err["R2"][clave].append(r2 - real)
        # diagnóstico mundo-vivo: distancia del pico realizado al pot EA
        peak_real = max((x["ovr"] for x in pm.meas.values() if x.get("ovr")), default=None)
        if peak_real is not None and completa:
            diag_realizado[tramo].append(peak_real - real)

    def resumen(diffs):
        if not diffs:
            return {"n": 0}
        return {"n": len(diffs),
                "mae": round(sum(abs(d) for d in diffs) / len(diffs), 2),
                "sesgo": round(sum(diffs) / len(diffs), 2)}

    # agregado por estimador: global + por distancia + por edad + completitud
    out = {"poblacion": n, "con_vecino": n_con_vecino, "estimadores": {}}
    for est in ("R0", "R1", "R2"):
        allv = []
        por_dist = defaultdict(list)
        por_edad = defaultdict(list)
        por_compl = defaultdict(list)
        for (tramo, dist, compl), diffs in err[est].items():
            allv.extend(diffs)
            por_dist[dist].extend(diffs)
            por_edad[tramo].extend(diffs)
            por_compl[compl].extend(diffs)
        out["estimadores"][est] = {
            "global": resumen(allv),
            "por_distancia": {k: resumen(v) for k, v in sorted(por_dist.items())},
            "por_edad": {k: resumen(v) for k, v in sorted(por_edad.items())},
            "por_completitud": {k: resumen(v) for k, v in sorted(por_compl.items())},
        }
    # cruce distancia x completitud para la pregunta FIFA Index: vecinos
    # lejanos con carrera completa — ¿R2 sigue ganando o la curva ya iba bien?
    cruce = {}
    for est in ("R0", "R1", "R2"):
        for (tramo, dist, compl), diffs in err[est].items():
            if dist != "sin_vecino":
                k = f"{compl}|{dist}"
                cruce.setdefault(k, {}).setdefault(est, []).extend(diffs)
    out["cruce_distancia_completitud"] = {
        k: {est: resumen(d) for est, d in v.items()} for k, v in sorted(cruce.items())}
    out["diag_pico_realizado_menos_pot_ea"] = {
        t: resumen(d) for t, d in sorted(diag_realizado.items())}
    return out


# ---------------------------------------------------------------------------
# Parte 1b — validación de la regla FINAL acotada (censura + distancia)
# ---------------------------------------------------------------------------

def parte1b(idx, dist_max=2):
    """Segunda pasada de validación, ahora de las variantes FINALES exactas.
    La primera pasada condenó la unión incondicional: en vecinos lejanos
    (d3+) empeora el MAE tanto en carreras completas como censuradas — la
    euforia EA del vecino lejano contamina. Las variantes:

      V0  = producción hoy (extrapolación de curva, sin pot);
      V1  = unión max(curva, vecino) cuando la carrera está CENSURADA
            (ninguna medición a edad >= 24) y el vecino fwd está a
            distancia <= dist_max — la regla candidata final;
      V2  = igual pero sin cap de distancia (control: cuánto daño hace
            el vecino lejano dentro de las censuradas);
      V3  = sin gate de censura, solo cap de distancia (control: si el
            gate sobra porque la distancia ya lo captura todo).

    Escenario de producción exacto: la primera medición carece de pot.
    Población: primeras mediciones CON pot real (ocultado) — el gate de
    censura y la distancia se evalúan sobre la carrera real del jugador.
    """
    err = defaultdict(list)          # variante -> diffs (global)
    por_dist = defaultdict(lambda: defaultdict(list))
    por_edad = defaultdict(lambda: defaultdict(list))
    aplican = defaultdict(int)       # variante -> cuántas veces muerde la unión
    n = 0
    for pm in idx.players.values():
        if not pm.meas:
            continue
        first_v = min(pm.meas)
        first = pm.meas[first_v]
        real = first.get("pot")
        if not real or not first.get("ovr"):
            continue
        age = first.get("age")
        if age is None and pm.dob:
            age = idx._age_at(pm.dob, sofifa_import.season_for_version(first_v))
        r0 = techo_r0(idx, pm)
        if r0 is None:
            continue
        vec, dvec = vecino_fwd_pot(pm)
        cens = not carrera_completa(idx, pm)
        n += 1
        tramo = "<=19" if (age or 99) <= 19 else ("20-23" if age <= 23 else "24+")
        dist = "sin_vecino" if dvec is None else ("d1" if dvec == 1 else ("d2" if dvec == 2 else "d3+"))
        cerca = vec is not None and dvec <= dist_max
        est = {}
        est["V0"] = r0
        # V1: censurada + distancia capada
        est["V1"] = clamp_techo(max(r0, vec)) if (cens and cerca) else r0
        # V2: censurada, cualquier distancia
        est["V2"] = clamp_techo(max(r0, vec)) if (cens and vec is not None) else r0
        # V3: sin gate de censura, distancia capada
        est["V3"] = clamp_techo(max(r0, vec)) if cerca else r0
        for k in est:
            if est[k] != r0:
                aplican[k] += 1
            err[k].append(est[k] - real)
            por_dist[k][dist].append(est[k] - real)
            por_edad[k][tramo].append(est[k] - real)

    def resumen(diffs):
        if not diffs:
            return {"n": 0}
        return {"n": len(diffs),
                "mae": round(sum(abs(d) for d in diffs) / len(diffs), 2),
                "sesgo": round(sum(diffs) / len(diffs), 2)}

    out = {"poblacion": n, "dist_max": dist_max, "variantes": {}}
    for k in sorted(err):
        out["variantes"][k] = {
            "global": resumen(err[k]),
            "union_muerde_en": aplican[k],
            "por_distancia": {kk: resumen(v) for kk, v in sorted(por_dist[k].items())},
            "por_edad": {kk: resumen(v) for kk, v in sorted(por_edad[k].items())},
        }
    return out


# ---------------------------------------------------------------------------
# Parte 2 — impacto en youth_intake.json
# ---------------------------------------------------------------------------

def parte2(idx):
    if not INTAKE.exists():
        return {"error": "no existe youth_intake.json"}
    intake = json.loads(INTAKE.read_text(encoding="utf-8"))
    # qids únicos con techo sofifa + reproducción del techo actual
    qids = {}
    for label, clubs in intake.items():
        for club, players in clubs.items():
            for p in players:
                if p.get("potential_source") != "sofifa":
                    continue
                qids.setdefault(p["qid"], (p["name"], p.get("birth_date"), p["potential"]))
    repro_total = 0
    repro_diff = 0
    cambios = []
    controles = {"con_pot_primera": {"n": 0, "cambian": 0},
                 "sin_vecino": {"n": 0, "cambian": 0},
                 "clamp_95": 0, "clamp_62": 0}
    por_era_first = defaultdict(lambda: {"n": 0, "cambian": 0, "suma_diff": 0})
    for qid, (name, dob, pot_stored) in qids.items():
        pm, _met = idx.match(name, dob)
        if pm is None or not pm.meas:
            continue
        # reproducción exacta de fifa_ceiling de producción
        first_v = min(pm.meas)
        first = pm.meas[first_v]
        age_m = first.get("age") or idx._age_at(pm.dob, sofifa_import.season_for_version(first_v))
        pot_prod = first.get("pot") or 0
        if age_m is not None:
            peak_est = (first["ovr"] or 0) - idx.curve_value(age_m)
            pot_prod = max(pot_prod, round(peak_est))
        if pot_prod <= 0:
            continue
        techo_prod = clamp_techo(pot_prod)
        repro_total += 1
        if techo_prod != pot_stored:
            repro_diff += 1
            continue  # sin reproducción exacta no se puede medir el diff
        # candidato R2: unión con la evidencia vecina fwd
        vec, dvec = vecino_fwd_pot(pm)
        techo_r2 = techo_prod
        if not (first.get("pot")) and vec is not None:
            base = max((first.get("pot") or 0), round((first["ovr"] or 0) - idx.curve_value(age_m)))
            techo_r2 = clamp_techo(max(base, vec))
        d = techo_r2 - techo_prod
        era = ("v25" if first_v == 25 else
               "fifaindex_v5_14" if first_v <= 14 else
               "v15_20_sinpot" if first_v <= 20 and not first.get("pot") else
               "con_pot_primera")
        por_era_first[era]["n"] += 1
        if first.get("pot"):
            controles["con_pot_primera"]["n"] += 1
            if d != 0:
                controles["con_pot_primera"]["cambian"] += 1
        elif vec is None:
            controles["sin_vecino"]["n"] += 1
            if d != 0:
                controles["sin_vecino"]["cambian"] += 1
        if d != 0:
            por_era_first[era]["cambian"] += 1
            por_era_first[era]["suma_diff"] += d
            if techo_r2 >= 95:
                controles["clamp_95"] += 1
            if techo_r2 <= 62:
                controles["clamp_62"] += 1
            cambios.append({
                "qid": qid, "nombre": name, "first_v": first_v, "era": era,
                "edad_first": age_m, "ovr_first": first.get("ovr"),
                "techo_hoy": techo_prod, "techo_r2": techo_r2, "diff": d,
                "dist_vecino": dvec, "pot_vecino": vec,
                "carrera_completa": carrera_completa(idx, pm),
            })
    era_out = {}
    for k, v in sorted(por_era_first.items()):
        era_out[k] = {"juveniles": v["n"], "cambian": v["cambian"],
                      "diff_media": round(v["suma_diff"] / v["cambian"], 2) if v["cambian"] else 0}
    return {
        "qids_sofifa_en_intake": len(qids),
        "reproduccion": {"total": repro_total, "divergencias": repro_diff},
        "por_era_primera_medicion": era_out,
        "controles": controles,
        "total_que_cambian": len(cambios),
        "top_subidas": sorted(cambios, key=lambda x: -x["diff"])[:15],
        "cambios_v25": sorted((c for c in cambios if c["era"] == "v25"),
                              key=lambda x: -x["diff"])[:20],
        "cambios_fifaindex": sorted((c for c in cambios if c["era"] == "fifaindex_v5_14"),
                                    key=lambda x: -x["diff"])[:15],
        "todos_los_cambios": sorted(cambios, key=lambda x: -x["diff"]),
    }


# ---------------------------------------------------------------------------
# Parte 2b — impacto de la regla FINAL (V1) en youth_intake.json + diagnóstico
# del defecto FIFA Index contra el pico realizado
# ---------------------------------------------------------------------------

def techo_v1(idx, pm, dist_max=2):
    """La regla candidata final exacta sobre un pm: producción + unión de la
    evidencia vecina solo sin pot en la primera medición, carrera censurada
    y vecino fwd a distancia <= dist_max. Devuelve (techo, detalle)."""
    first_v = min(pm.meas)
    first = pm.meas[first_v]
    age_m = first.get("age") or idx._age_at(pm.dob, sofifa_import.season_for_version(first_v))
    pot = first.get("pot") or 0
    if age_m is not None:
        peak_est = (first["ovr"] or 0) - idx.curve_value(age_m)
        pot = max(pot, round(peak_est))
    if pot <= 0:
        return None, None
    base = pot
    aplico = False
    if not first.get("pot"):
        vec, dvec = vecino_fwd_pot(pm)
        if vec is not None and dvec <= dist_max and not carrera_completa(idx, pm):
            pot = max(pot, vec)
            aplico = pot != base
    return clamp_techo(pot), {"aplica": aplico, "base": clamp_techo(base)}


def parte2b(idx, dist_max=2):
    """Impacto de V1 en los qids sofifa del intake + el diagnóstico mundo-vivo
    del caso FIFA Index: para carreras COMPLETAS first-v5-14, distancia entre
    el techo actual (extrapolación) y el pico realizado medido — el defecto
    real de esa era no es la falta de vecino sino que la extrapolación ignora
    el pico medido (Busquets techo 68 con pico real ~89)."""
    intake = json.loads(INTAKE.read_text(encoding="utf-8"))
    qids = {}
    for label, clubs in intake.items():
        for club, players in clubs.items():
            for p in players:
                if p.get("potential_source") == "sofifa":
                    qids.setdefault(p["qid"], (p["name"], p.get("birth_date"), p["potential"]))
    cambios = []
    n = 0
    controles = {"con_pot_primera": {"n": 0, "cambian": 0},
                 "sin_vecino": {"n": 0, "cambian": 0},
                 "completa_cerca": {"n": 0, "cambian": 0},
                 "censurada_lejos": {"n": 0, "cambian": 0}}
    por_era = defaultdict(lambda: {"n": 0, "cambian": 0, "suma": 0})
    diag_fifaindex = []   # (techo_actual, pico_realizado, nombre, first_v, edad)
    for qid, (name, dob, pot_stored) in qids.items():
        pm, _m = idx.match(name, dob)
        if pm is None or not pm.meas:
            continue
        first_v = min(pm.meas)
        first = pm.meas[first_v]
        # reproducción (ya validada en parte 2): confiamos pot_stored
        techo, det = techo_v1(idx, pm, dist_max)
        if techo is None:
            continue
        n += 1
        d = techo - pot_stored
        era = ("v25" if first_v == 25 else
               "fifaindex_v5_14" if first_v <= 14 else
               "v15_20_sinpot" if first_v <= 20 and not first.get("pot") else
               "con_pot_primera")
        por_era[era]["n"] += 1
        vec, dvec = vecino_fwd_pot(pm)
        compl = carrera_completa(idx, pm)
        if first.get("pot"):
            controles["con_pot_primera"]["n"] += 1
            if d != 0:
                controles["con_pot_primera"]["cambian"] += 1
        elif vec is None:
            controles["sin_vecino"]["n"] += 1
            if d != 0:
                controles["sin_vecino"]["cambian"] += 1
        elif compl and dvec is not None and dvec <= dist_max:
            controles["completa_cerca"]["n"] += 1
            if d != 0:
                controles["completa_cerca"]["cambian"] += 1
        elif not compl and dvec is not None and dvec > dist_max:
            controles["censurada_lejos"]["n"] += 1
            if d != 0:
                controles["censurada_lejos"]["cambian"] += 1
        if d != 0:
            por_era[era]["cambian"] += 1
            por_era[era]["suma"] += d
            cambios.append({"qid": qid, "nombre": name, "first_v": first_v, "era": era,
                            "edad_first": first.get("age"), "ovr_first": first.get("ovr"),
                            "techo_hoy": pot_stored, "techo_v1": techo, "diff": d,
                            "dist_vecino": dvec, "pot_vecino": vec})
        # diagnóstico FIFA Index completo: techo vs pico realizado
        if first_v <= 14 and compl:
            peak_real = max((x["ovr"] for x in pm.meas.values() if x.get("ovr")), default=None)
            if peak_real is not None:
                diag_fifaindex.append({
                    "nombre": name, "first_v": first_v, "edad_first": first.get("age"),
                    "ovr_first": first.get("ovr"), "techo_hoy": pot_stored,
                    "pico_realizado": peak_real, "gap": peak_real - pot_stored,
                })
    era_out = {}
    for k, v in sorted(por_era.items()):
        era_out[k] = {"juveniles": v["n"], "cambian": v["cambian"],
                      "diff_media": round(v["suma"] / v["cambian"], 2) if v["cambian"] else 0}
    # distribución del gap pico_realizado - techo en FIFA Index completo
    gaps = [x["gap"] for x in diag_fifaindex]
    dist_gap = {
        "n": len(gaps),
        "gap_medio": round(sum(gaps) / len(gaps), 2) if gaps else 0,
        "negativo_o_cero": sum(1 for g in gaps if g <= 0),
        "1a3": sum(1 for g in gaps if 1 <= g <= 3),
        "4a6": sum(1 for g in gaps if 4 <= g <= 6),
        "7a10": sum(1 for g in gaps if 7 <= g <= 10),
        "mas10": sum(1 for g in gaps if g > 10),
    }
    return {
        "qids": n, "total_que_cambian": len(cambios),
        "por_era": era_out, "controles": controles,
        "top_subidas": sorted(cambios, key=lambda x: -x["diff"])[:20],
        "cambios": sorted(cambios, key=lambda x: -x["diff"]),
        "diag_fifaindex_gap": dist_gap,
        "diag_fifaindex_top_infravalorados": sorted(diag_fifaindex, key=lambda x: -x["gap"])[:15],
    }




def parte3(cambios):
    by_qid = {c["qid"]: c for c in cambios}
    tot_youth = 0
    por_era_pack = defaultdict(lambda: {"n": 0, "suma": 0, "sube6plus": 0})
    ejemplos = []
    first_v25_en_packs = {}
    n_packs = 0
    for path in sorted(SEASONS_DIR.glob("*.json")):
        try:
            pack = json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            continue
        n_packs += 1
        label = pack.get("season_label") or ""
        try:
            year = int(label[:4])
        except (ValueError, IndexError):
            continue
        for club in pack.get("clubs", []):
            for y in club.get("youth") or []:
                tot_youth += 1
                qid = y.get("qid")
                c = by_qid.get(qid)
                if c is not None:
                    era = ("2000-2003" if year <= 2003 else
                           "2004-2013" if year <= 2013 else
                           "2014-2022" if year <= 2022 else
                           "2023-2025" if year <= 2025 else "2026+")
                    por_era_pack[era]["n"] += 1
                    por_era_pack[era]["suma"] += c["diff"]
                    if c["diff"] >= 6:
                        por_era_pack[era]["sube6plus"] += 1
                    ejemplos.append({
                        "pack": path.name, "club": club.get("club_wikipedia_title"),
                        "jugador": y.get("name"), "edad": y.get("age_in_season"),
                        "pot_hoy": y.get("potential"), "pot_r2": c["techo_r2"],
                        "diff": c["diff"], "first_v": c["first_v"],
                    })
                # materialidad first-v25: ¿entra en canteras de packs?
                # (se rellena fuera con el índice; aquí solo marcamos qids)
    era_out = {}
    for k, v in sorted(por_era_pack.items()):
        era_out[k] = {"entradas_que_cambian": v["n"],
                      "diff_media": round(v["suma"] / v["n"], 2) if v["n"] else 0,
                      "suben6plus": v["sube6plus"]}
    return {
        "packs_escaneados": n_packs, "entradas_youth_totales": tot_youth,
        "entradas_que_cambian": len(ejemplos),
        "por_era_pack": era_out,
        "reconocibles": sorted((e for e in ejemplos if e["diff"] >= 6),
                               key=lambda x: -x["diff"])[:25],
    }


def materialidad_v25(idx):
    """De los jugadores first-v25 del índice: cuántos aparecen en la cantera
    servida de los packs y en qué temporadas."""
    # qids presentes en la cantera de algún pack, con sus temporadas
    en_packs = defaultdict(list)
    for path in sorted(SEASONS_DIR.glob("*.json")):
        try:
            pack = json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            continue
        label = pack.get("season_label") or ""
        for club in pack.get("clubs", []):
            for y in club.get("youth") or []:
                if y.get("qid"):
                    en_packs[y["qid"]].append(label)
    # mapa pid -> first-v25
    first25 = []
    for pm in idx.players.values():
        if pm.meas and min(pm.meas) == 25:
            first25.append(pm)
    # cruzar por match de nombre/dob contra la cantera: la cantera guarda qid
    # de openfootballbase, no pid — hay que pasar por el intake. Cargamos el
    # intake para mapear qid -> (name, dob) y de ahí al pid.
    intake = json.loads(INTAKE.read_text(encoding="utf-8"))
    qid_info = {}
    for label, clubs in intake.items():
        for club, players in clubs.items():
            for p in players:
                qid_info.setdefault(p["qid"], (p["name"], p.get("birth_date")))
    pid_first25 = {pm.pid: pm for pm in first25}
    n_match = 0
    temporadas = defaultdict(int)
    for qid, (name, dob) in qid_info.items():
        pm, _m = idx.match(name, dob)
        if pm is None or pm.pid not in pid_first25:
            continue
        if min(pm.meas) != 25:
            continue
        if qid in en_packs:
            n_match += 1
            for lab in set(en_packs[qid]):
                temporadas[lab] += 1
    return {
        "first_v25_en_indice": len(first25),
        "first_v25_en_cantera_packs": n_match,
        "por_temporada": dict(sorted(temporadas.items())),
    }


def main():
    print("cargando índice sofifa…")
    idx = sofifa_import.load_index()
    print(f"índice: {len(idx.players)} jugadores")

    print("parte 1: validación hide-and-estimate del techo de cantera…")
    p1 = parte1(idx)
    print("parte 1b: validación de la regla final acotada (censura+distancia)…")
    p1b = parte1b(idx)
    print("parte 2: impacto de la unión incondicional en youth_intake.json…")
    p2 = parte2(idx)
    print("parte 2b: impacto de la regla final V1 + diagnóstico FIFA Index…")
    p2b = parte2b(idx)
    print("parte 3: impacto en los packs servidos (regla final V1)…")
    p3 = parte3([{**c, "techo_r2": c["techo_v1"]} for c in (p2b.get("cambios") or [])])
    print("materialidad: first-v25 en canteras de packs…")
    mat = materialidad_v25(idx)

    out = {"parte1_validacion": p1, "parte1b_validacion_final": p1b,
           "parte2_intake_union_incondicional": {k: v for k, v in p2.items() if k != "todos_los_cambios"},
           "parte2b_intake_regla_final": {k: v for k, v in p2b.items() if k != "cambios"},
           "parte3_packs": p3, "materialidad_v25": mat}
    # los cambios completos van aparte para no inflar el JSON principal.
    # OJO: la unión incondicional RECHAZADA solo deja el top de espejismos
    # como evidencia (los agregados están en el JSON principal); el listado
    # completo es regenerable re-ejecutando esta sonda. La regla final sí
    # va entera: la consume verificar_cantera_i8.py.
    (HERE / "medir_cantera_vecinos_cambios.json").write_text(
        json.dumps({"union_incondicional_r2_top30": sorted(
                        (p2.get("todos_los_cambios") or []), key=lambda x: -x["diff"])[:30],
                    "regla_final_v1": p2b.get("cambios") or []}, ensure_ascii=False, indent=1), encoding="utf-8")
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")

    print("\n== PARTE 1 — validación (error estimador - pot real ocultado) ==")
    print(f"población: {p1['poblacion']} primeras mediciones con pot ({p1['con_vecino']} con vecino fwd)")
    for est in ("R0", "R1", "R2"):
        e = p1["estimadores"][est]
        g = e["global"]
        print(f"  {est}: MAE {g['mae']:5.2f} sesgo {g['sesgo']:+5.2f} (n={g['n']})")
        print(f"     por distancia: " + " ".join(
            f"{k}:{v['mae']:.1f}/{v['sesgo']:+.1f}(n{v['n']})" for k, v in sorted(e["por_distancia"].items())))
        print(f"     por edad:      " + " ".join(
            f"{k}:{v['mae']:.1f}/{v['sesgo']:+.1f}" for k, v in sorted(e["por_edad"].items())))
        print(f"     por compl:     " + " ".join(
            f"{k}:{v['mae']:.1f}/{v['sesgo']:+.1f}" for k, v in sorted(e["por_completitud"].items())))
    print("  cruce distancia x completitud (pregunta FIFA Index):")
    for k, v in sorted(p1["cruce_distancia_completitud"].items()):
        print(f"    {k}: " + " ".join(f"{est} MAE {r['mae']:.2f} sesgo {r['sesgo']:+.2f} (n{r['n']})"
                                      for est, r in sorted(v.items())))
    print("  diagnóstico pico realizado - pot EA (carreras completas):")
    for t, r in sorted(p1["diag_pico_realizado_menos_pot_ea"].items()):
        print(f"    {t}: media {r['sesgo']:+.2f} mae {r['mae']:.2f} (n{r['n']})")

    print("\n== PARTE 1b — validación de la regla FINAL (V0 producción / V1 final /")
    print("   V2 sin cap distancia / V3 sin gate censura) ==")
    for k in sorted(p1b["variantes"]):
        v = p1b["variantes"][k]
        g = v["global"]
        print(f"  {k}: MAE {g['mae']:5.2f} sesgo {g['sesgo']:+5.2f} — unión muerde en {v['union_muerde_en']}")
        print(f"     por distancia: " + " ".join(
            f"{kk}:{vv['mae']:.1f}/{vv['sesgo']:+.1f}" for kk, vv in sorted(v["por_distancia"].items())))
        print(f"     por edad:      " + " ".join(
            f"{kk}:{vv['mae']:.1f}/{vv['sesgo']:+.1f}" for kk, vv in sorted(v["por_edad"].items())))

    print("\n== PARTE 2 — impacto en youth_intake.json (unión incondicional, RECHAZADA) ==")
    r = p2.get("reproduccion", {})
    print(f"  reproducción del techo actual: {r.get('divergencias')}/{r.get('total')} divergencias (debe ser 0)")
    print(f"  qids sofifa en intake: {p2.get('qids_sofifa_en_intake')}; cambian con R2: {p2.get('total_que_cambian')}")
    for era, v in (p2.get("por_era_primera_medicion") or {}).items():
        print(f"    {era}: {v['cambian']}/{v['juveniles']} cambian, diff media {v['diff_media']:+.2f}")
    c = p2.get("controles", {})
    print(f"  control con-pot-primera: {c.get('con_pot_primera',{}).get('cambian')}/{c.get('con_pot_primera',{}).get('n')} cambian (debe ser 0)")
    print(f"  control sin-vecino: {c.get('sin_vecino',{}).get('cambian')}/{c.get('sin_vecino',{}).get('n')} cambian (debe ser 0)")
    print(f"  techo 95 alcanzado en {c.get('clamp_95')} casos; suelo 62 en {c.get('clamp_62')}")
    print("  top subidas v25:")
    for x in (p2.get("cambios_v25") or [])[:10]:
        print(f"    {x['nombre'][:28]:28s} first v{x['first_v']} edad {x['edad_first']} ovr {x['ovr_first']} "
              f"techo {x['techo_hoy']} -> {x['techo_r2']} (vecino {x['pot_vecino']} a dist {x['dist_vecino']})")
    print("  top subidas FIFA Index:")
    for x in (p2.get("cambios_fifaindex") or [])[:8]:
        print(f"    {x['nombre'][:28]:28s} first v{x['first_v']} edad {x['edad_first']} ovr {x['ovr_first']} "
              f"techo {x['techo_hoy']} -> {x['techo_r2']} (vecino {x['pot_vecino']} a dist {x['dist_vecino']}) completa:{x['carrera_completa']}")

    print("\n== PARTE 2b — impacto de la REGLA FINAL V1 en youth_intake.json ==")
    print(f"  qids: {p2b['qids']}; cambian con V1: {p2b['total_que_cambian']}")
    for era, v in sorted((p2b.get("por_era") or {}).items()):
        print(f"    {era}: {v['cambian']}/{v['juveniles']} cambian, diff media {v['diff_media']:+.2f}")
    cf = p2b.get("controles", {})
    for cname in ("con_pot_primera", "sin_vecino", "completa_cerca", "censurada_lejos"):
        cc = cf.get(cname, {})
        print(f"  control {cname}: {cc.get('cambian')}/{cc.get('n')} cambian (debe ser 0)")
    print("  top subidas V1:")
    for x in (p2b.get("top_subidas") or [])[:12]:
        print(f"    {x['nombre'][:28]:28s} first v{x['first_v']} edad {x['edad_first']} ovr {x['ovr_first']} "
              f"techo {x['techo_hoy']} -> {x['techo_v1']} (vecino {x['pot_vecino']} a dist {x['dist_vecino']})")
    dg = p2b.get("diag_fifaindex_gap", {})
    print(f"  diagnóstico FIFA Index completo (pico realizado - techo actual): n={dg.get('n')} "
          f"gap medio {dg.get('gap_medio'):+.2f} | <=0: {dg.get('negativo_o_cero')} 1-3: {dg.get('1a3')} "
          f"4-6: {dg.get('4a6')} 7-10: {dg.get('7a10')} >10: {dg.get('mas10')}")
    print("  top infravalorados FIFA Index (pico realizado muy por encima del techo):")
    for x in (p2b.get("diag_fifaindex_top_infravalorados") or [])[:8]:
        print(f"    {x['nombre'][:28]:28s} first v{x['first_v']} edad {x['edad_first']} ovr {x['ovr_first']} "
              f"techo {x['techo_hoy']} vs pico real {x['pico_realizado']} (gap +{x['gap']})")

    print("\n== PARTE 3 — impacto en packs servidos (regla final V1) ==")
    print(f"  entradas youth: {p3['entradas_youth_totales']}; cambian: {p3['entradas_que_cambian']}")
    for era, v in sorted(p3["por_era_pack"].items()):
        print(f"    {era}: {v['entradas_que_cambian']} entradas, diff media {v['diff_media']:+.2f}, +6 o más: {v['suben6plus']}")
    print("  reconocibles (subida >= 6):")
    for e in p3["reconocibles"][:15]:
        print(f"    {e['pack'][:24]:24s} {e['jugador'][:26]:26s} edad {e['edad']} pot {e['pot_hoy']} -> {e['pot_r2']}")

    print("\n== MATERIALIDAD first-v25 ==")
    print(f"  first-v25 en índice: {mat['first_v25_en_indice']}; en cantera de packs: {mat['first_v25_en_cantera_packs']}")
    print(f"  por temporada: {json.dumps(mat['por_temporada'])}")


if __name__ == "__main__":
    main()
