#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Sonda de medición solidespoke (slice I.9 en investigación, 2026-12-12).

Mide qué aportan artifacts/fc24plus/solidespoke_fc25.csv y
solidespoke_fc25_june.csv — los dos scans de sofifa que NO se cargan en el
índice — antes de decidir el diseño del slice I.9. No modifica nada.

Preguntas de la tanda (del relevo):
  a) esquema exacto: columnas, filas, versiones (fechas de scan), si traen
     pot, dob parseable, club, y fecha de corte.
  b) si el scan de jun-2025 tiene TODAS las columnas vacías o solo los
     atributos detallados (el docstring de _load_fc25_ea dice lo segundo
     sin cuantificar).
  c) rescate potencial: cuántos de los 857 solo-FC25 sin dob lo ganarían,
     cuántos jugadores aparecen ausentes del índice actual, cuántas filas
     v25 ganarían pot si lo trae.
  d) riesgo de REGRESIÓN de medias: v25 es launch-day por diseño; las filas
     solidespoke son de fin de temporada — cuantificar el drift del ovr
     entre lanzamiento y junio para documentar la trampa explícitamente.

Salida: JSON homónimo + informe por stdout.
"""

import csv
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.stdout.reconfigure(errors="replace")

HERE = Path(__file__).resolve().parent
FC24PLUS = HERE.parent.parent / "artifacts" / "fc24plus"
SOL_JUL = FC24PLUS / "solidespoke_fc25.csv"        # scan 2024-07-08
SOL_JUN = FC24PLUS / "solidespoke_fc25_june.csv"   # scan 2025-06-03
OUT = HERE / "medir_solidespoke_out.json"

sys.path.insert(0, str(HERE))
import sofifa_import  # noqa: E402
from sofifa_import import load_index  # noqa: E402

DOB_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _int(v):
    v = (v or "").strip()
    m = re.match(r"^(\d+)$", v)
    return int(m.group(1)) if m else None


def scan_file(path: Path):
    """Inventario estructural de un scan solidespoke."""
    rows = 0
    pids = set()
    versions = Counter()
    fill = Counter()
    garbage = Counter()
    game_mentions = Counter()
    img_versions = Counter()
    per_player = {}   # pid -> row parseada (última si hay duplicados)
    dup_pids = Counter()
    cols = None
    with open(path, newline="", encoding="utf-8") as fh:
        reader = csv.DictReader(fh)
        cols = reader.fieldnames
        for row in reader:
            rows += 1
            pid = _int(row.get("player_id"))
            if pid is None:
                garbage["pid_no_parseable"] += 1
                continue
            if pid in pids:
                dup_pids[pid] += 1
            pids.add(pid)
            versions[(row.get("version") or "").strip()] += 1
            desc = row.get("description") or ""
            mg = re.search(r"In the game (FC \d+)", desc)
            if mg:
                game_mentions[mg.group(1)] += 1
            mi = re.search(r"/players/\d+/\d+/(\d+)_120\.png", row.get("image") or "")
            if mi:
                img_versions[mi.group(1)] += 1
            for key in ("dob", "overall_rating", "potential", "positions",
                        "club_name", "club_position", "full_name", "name",
                        "long_name", "value", "wage"):
                if key in row and (row.get(key) or "").strip():
                    fill[key] += 1
            # calidad de parseo de los campos clave
            if _int(row.get("overall_rating")) is None:
                garbage["ovr_no_parseable"] += 1
            if _int(row.get("potential")) is None:
                garbage["pot_no_parseable"] += 1
            if not DOB_RE.match((row.get("dob") or "").strip()):
                garbage["dob_no_parseable"] += 1
            # atributos detallados: ¿vacíos todos o no?
            det = [row.get(k) for k in ("crossing", "finishing", "dribbling",
                                        "acceleration", "composure")]
            if all(not (v or "").strip() for v in det):
                garbage["atributos_detallados_vacios"] += 1
            per_player[pid] = row
    return {
        "rows": rows, "pids": pids, "versions": versions, "fill": fill,
        "garbage": garbage, "game_mentions": game_mentions,
        "img_versions": img_versions, "per_player": per_player,
        "dup_pids": dup_pids, "cols": cols,
    }


def load_index_pre_i9():
    """Índice pre-I.9: la sonda mide lo que los scans aportaban antes de entrar.

    Sin esta reconstrucción la producción post-I.9 ya tendría pot/dob de v25
    y las poblaciones medidas dejarían de ser las del diseño.
    """
    jun_p = sofifa_import.SOL_JUNE_PATH
    jul_p = sofifa_import.SOL_JULY_PATH
    sofifa_import.SOL_JUNE_PATH = Path("__noexiste__")
    sofifa_import.SOL_JULY_PATH = Path("__noexiste__")
    try:
        return load_index(force=True)
    finally:
        sofifa_import.SOL_JUNE_PATH, sofifa_import.SOL_JULY_PATH = jun_p, jul_p


def main():
    print("[solidespoke] cargando scans...")
    jul = scan_file(SOL_JUL)
    jun = scan_file(SOL_JUN)

    print("[solidespoke] cargando índice pre-I.9 (scans desactivados)...")
    idx = load_index_pre_i9()

    out = {"archivos": {}, "poblaciones": {}, "rescates": {}, "trampas": {}}

    for tag, sc in (("jul2024", jul), ("jun2025", jun)):
        out["archivos"][tag] = {
            "rows": sc["rows"],
            "pids_distintos": len(sc["pids"]),
            "duplicados": sum(sc["dup_pids"].values()),
            "versiones": dict(sc["versions"].most_common(10)),
            "game_en_descripcion": dict(sc["game_mentions"]),
            "version_en_imagen": dict(sc["img_versions"]),
            "fill": {k: sc["fill"].get(k, 0) for k in
                     ("dob", "overall_rating", "potential", "positions",
                      "club_name", "full_name", "value")},
            "garbage": dict(sc["garbage"]),
            "n_columnas": len(sc["cols"] or []),
        }

    # ------------------------------------------------------------------
    # Poblaciones del índice de producción
    # ------------------------------------------------------------------
    pids_idx = set(idx.players)
    v25_idx = {pid for pid, pm in idx.players.items() if 25 in pm.meas}
    v24_idx = {pid for pid, pm in idx.players.items() if 24 in pm.meas}
    v26_idx = {pid for pid, pm in idx.players.items() if 26 in pm.meas}

    # solo-FC25 sin dob: medición solo en v25 y dob vacío (los 857 del relevo)
    solo25_sin_dob = {pid for pid, pm in idx.players.items()
                      if set(pm.meas) == {25} and not pm.dob}
    out["poblaciones"]["solo_v25_sin_dob"] = len(solo25_sin_dob)

    # primera medición en v25 sin pot (población de I.7/I.8)
    def first_meas_version(pm):
        return min(pm.meas) if pm.meas else None
    first25_sin_pot = {pid for pid, pm in idx.players.items()
                       if first_meas_version(pm) == 25
                       and pm.meas[25].get("pot") is None}
    out["poblaciones"]["primera_med_v25_sin_pot"] = len(first25_sin_pot)

    # hueco estructural v25: medido en v24 y/o v26 pero NO en v25
    hueco_v25 = {pid for pid in pids_idx
                 if pid not in v25_idx and (pid in v24_idx or pid in v26_idx)}
    out["poblaciones"]["hueco_v25_con_vecina"] = len(hueco_v25)

    out["poblaciones"]["v25_en_indice"] = len(v25_idx)
    out["poblaciones"]["v24_en_indice"] = len(v24_idx)
    out["poblaciones"]["v26_en_indice"] = len(v26_idx)

    # ------------------------------------------------------------------
    # Rescates
    # ------------------------------------------------------------------
    # (a) dob de los solo-v25 sin dob
    for tag, sc in (("jul2024", jul), ("jun2025", jun)):
        rescatados = sorted(pid for pid in solo25_sin_dob
                            if pid in sc["per_player"]
                            and DOB_RE.match((sc["per_player"][pid].get("dob") or "").strip()))
        out["rescates"][f"dob_solo25_desde_{tag}"] = {
            "n": len(rescatados), "ejemplos": rescatados[:10]}
    union_dob = sorted(pid for pid in solo25_sin_dob
                       if any(pid in sc["per_player"]
                              and DOB_RE.match((sc["per_player"][pid].get("dob") or "").strip())
                              for sc in (jul, jun)))
    out["rescates"]["dob_solo25_union"] = {"n": len(union_dob),
                                           "ejemplos": union_dob[:10]}

    # (b) pids ausentes del índice completo
    for tag, sc in (("jul2024", jul), ("jun2025", jun)):
        nuevos = sorted(sc["pids"] - pids_idx)
        out["rescates"][f"pids_nuevos_{tag}"] = {"n": len(nuevos),
                                                 "ejemplos": nuevos[:10]}

    # (c) pot v25 para la población I.7/I.8 desde el scan de junio
    pot_jun = {pid: _int(jun["per_player"][pid].get("potential"))
               for pid in first25_sin_pot if pid in jun["per_player"]}
    pot_jun_ok = {p: v for p, v in pot_jun.items() if v is not None}
    out["rescates"]["pot_v25_primera_med_desde_jun"] = {
        "n": len(pot_jun_ok), "de": len(first25_sin_pot),
        "ejemplos": dict(list(pot_jun_ok.items())[:10])}
    # lo mismo para TODAS las filas v25 del índice (sin pot por diseño EA launch)
    pot_all = {pid: _int(jun["per_player"][pid].get("potential"))
               for pid in v25_idx if pid in jun["per_player"]}
    pot_all_ok = {p: v for p, v in pot_all.items() if v is not None}
    out["rescates"]["pot_v25_todas_desde_jun"] = {
        "n": len(pot_all_ok), "de": len(v25_idx)}

    # (d) hueco v25: cuántos se rellenarían con el scan de junio
    relleno = sorted(pid for pid in hueco_v25 if pid in jun["pids"])
    out["rescates"]["hueco_v25_rellenable_jun"] = {"n": len(relleno),
                                                   "ejemplos": relleno[:10]}

    # ------------------------------------------------------------------
    # Trampa de diseño cuantificada: drift ovr lanzamiento -> junio
    # ------------------------------------------------------------------
    drift = []
    drift_by_age = defaultdict(list)
    pot_cmp = []   # (delta pot jun-v25 vs pot v26-launch) por pid en ambos
    for pid in sorted(v25_idx & jun["pids"]):
        ovr_launch = idx.players[pid].meas[25]["ovr"]
        ovr_june = _int(jun["per_player"][pid].get("overall_rating"))
        if ovr_launch is None or ovr_june is None:
            continue
        d = ovr_june - ovr_launch
        drift.append(d)
        age = idx.players[pid].meas[25].get("age")
        if age is not None:
            bracket = "<=21" if age <= 21 else ("22-28" if age <= 28 else "29+")
            drift_by_age[bracket].append(d)
        # comparación pot: v25-jun vs v26-launch del mismo pid
        if pid in v26_idx and idx.players[pid].meas[26].get("pot") is not None:
            pj = _int(jun["per_player"][pid].get("potential"))
            if pj is not None:
                pot_cmp.append((pj - idx.players[pid].meas[26]["pot"], pid,
                                pj, idx.players[pid].meas[26]["pot"]))

    def dist(vals):
        if not vals:
            return {}
        vals = sorted(vals)
        n = len(vals)
        return {"n": n, "media": round(sum(vals) / n, 2),
                "p10": vals[n // 10], "p50": vals[n // 2],
                "p90": vals[9 * n // 10],
                "pct_positivo": round(100 * sum(1 for v in vals if v > 0) / n, 1),
                "pct_cero": round(100 * sum(1 for v in vals if v == 0) / n, 1),
                "pct_negativo": round(100 * sum(1 for v in vals if v < 0) / n, 1)}

    out["trampas"]["drift_ovr_launch_vs_junio"] = {
        "global": dist(drift),
        "por_edad": {k: dist(v) for k, v in sorted(drift_by_age.items())},
    }
    deltas = [d for d, *_ in pot_cmp]
    out["trampas"]["pot_jun25_menos_pot_launch26"] = dist(deltas)
    out["trampas"]["pot_cmp_ejemplos"] = sorted(pot_cmp, reverse=True)[:10]

    # Vitor Roque en detalle
    vr = {}
    for tag, sc in (("jul2024", jul), ("jun2025", jun)):
        row = sc["per_player"].get(276589)
        if row:
            vr[tag] = {k: (row.get(k) or "")[:120] for k in
                       ("player_id", "version", "name", "full_name", "dob",
                        "positions", "overall_rating", "potential",
                        "club_name", "club_position", "age")}
        else:
            vr[tag] = None
    pm = idx.players.get(276589)
    vr["indice_actual"] = {
        "dob": pm.dob if pm else None,
        "meas": {v: {k: m.get(k) for k in ("ovr", "pot", "age", "club")}
                 for v, m in pm.meas.items()} if pm else None,
    }
    out["vitor_roque"] = vr

    # solape de scans entre sí
    out["solape_scans"] = {
        "jul_cap_jun": len(jul["pids"] & jun["pids"]),
        "solo_jul": len(jul["pids"] - jun["pids"]),
        "solo_jun": len(jun["pids"] - jul["pids"]),
    }

    # reconocibles de la población I.8 para el diseño: Comuzzo / Jon Martín /
    # Gonzalo García / Endrick / Yamal — qué pot traen en junio vs producción
    conocidos = {}
    for nombre in ("Endrick", "Lamine Yamal", "Comuzzo", "Jon Martín",
                   "Gonzalo García", "Arda Güler", "Vitor Roque"):
        for pid, pm in idx.players.items():
            if nombre.lower() in (pm.long_name or "").lower() and 25 in pm.meas:
                row = jun["per_player"].get(pid)
                conocidos[nombre] = {
                    "pid": pid, "long_name": pm.long_name,
                    "first_meas": min(pm.meas),
                    "pot_indice_v25": pm.meas[25].get("pot"),
                    "pot_jun": _int(row.get("potential")) if row else None,
                    "ovr_jun": _int(row.get("overall_rating")) if row else None,
                    "ovr_launch25": pm.meas[25].get("ovr"),
                    "pot_v26": pm.meas.get(26, {}).get("pot"),
                }
                break
    out["conocidos"] = conocidos

    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(out, ensure_ascii=False, indent=2)[:200])
    print(f"[solidespoke] informe completo en {OUT.name}")

    # resumen legible
    print("\n=== ARCHIVOS ===")
    for tag, a in out["archivos"].items():
        print(f"{tag}: {a['rows']} filas, {a['pids_distintos']} pids, "
              f"versiones={a['versiones']}, game={a['game_en_descripcion']}")
        print(f"  fill: {a['fill']}")
        print(f"  garbage: {a['garbage']}")
    print("\n=== POBLACIONES ===")
    for k, v in out["poblaciones"].items():
        print(f"  {k}: {v}")
    print("\n=== RESCATES ===")
    for k, v in out["rescates"].items():
        print(f"  {k}: {v if isinstance(v, int) else {kk: vv for kk, vv in v.items() if kk != 'ejemplos'}}")
    print("\n=== TRAMPA DRIFT OVR (junio - lanzamiento) ===")
    print(f"  global: {out['trampas']['drift_ovr_launch_vs_junio']['global']}")
    for k, v in out["trampas"]["drift_ovr_launch_vs_junio"]["por_edad"].items():
        print(f"  edad {k}: {v}")
    print(f"  pot jun25 - pot launch26: {out['trampas']['pot_jun25_menos_pot_launch26']}")
    print("\n=== VITOR ROQUE ===")
    print(json.dumps(vr, ensure_ascii=False, indent=2))
    print("\n=== CONOCIDOS ===")
    print(json.dumps(conocidos, ensure_ascii=False, indent=2))
    print("\n=== SOLAPE SCANS ===")
    print(out["solape_scans"])


if __name__ == "__main__":
    main()
