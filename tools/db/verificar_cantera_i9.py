# -*- coding: utf-8 -*-
"""Verificación end-to-end del slice I.9 (solidespoke: rescate pot/dob v25).

  MODO PRE (antes de regenerar): calcula la predicción exacta por entrada
  youth — para cada entrada de la baseline plana `_baseline_i9_youth_flat.json`
  reproduce fifa_ceiling con el índice SIN solidespoke (estado previo,
  scans desactivados en memoria) y CON ellos, usando el match de verdad en
  ambos índices (la mejora del join por dob rescatada es parte del efecto
  medido). Guarda `verificar_cantera_i9_prediccion.json`.

  MODO POST (tras regenerar): diff de los packs servidos contra la baseline
  plana entrada a entrada (pack|qid):
    1. Toda entrada que cambia de potencial estaba predicha y al valor
       exacto (las entradas con match/fuente cambiada se listan aparte —
       efecto documentado del dob rescatado sobre el join).
    2. Controles globales: heurística <=80, pot en [60,95], ninguna entrada
       que antes era sofifa pasa a heurística.
    3. Anclas: Comuzzo/Jon Martín/Gonzalo García en los packs documentados.

Uso:
  python tools/db/verificar_cantera_i9.py pre    -> predicción (lento, 2 índices)
  python tools/db/verificar_cantera_i9.py post   -> verificación de packs
Exit 0 = verificado; exit 1 = divergencias (solo en modo post).
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
SEASONS = ROOT / "public" / "data" / "seasons"

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

sys.path.insert(0, str(HERE))
import sofifa_import
from sofifa_import import load_index, season_for_version


def ceiling(idx, pm):
    """Réplica exacta de fifa_ceiling de youth_intake.py (post-I.8)."""
    if pm is None or not pm.meas:
        return None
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


def cargar_indices():
    idx = load_index(force=True)
    jun_p, jul_p = sofifa_import.SOL_JUNE_PATH, sofifa_import.SOL_JULY_PATH
    sofifa_import.SOL_JUNE_PATH = Path("__noexiste__")
    sofifa_import.SOL_JULY_PATH = Path("__noexiste__")
    try:
        idx_prev = load_index(force=True)
    finally:
        sofifa_import.SOL_JUNE_PATH, sofifa_import.SOL_JULY_PATH = jun_p, jul_p
    return idx, idx_prev


def modo_pre():
    print("[i9-pre] cargando índice post-I.9 (con solidespoke)...")
    idx, idx_prev = cargar_indices()
    print("[i9-pre] índice previo cargado; calculando predicción por entrada...")

    base = json.loads((HERE / "_baseline_i9_youth_flat.json").read_text(encoding="utf-8"))
    pred = {}
    for key, e in base.items():
        pm_new, m_new = idx.match(e["name"], e.get("dob"))
        pm_old, m_old = idx_prev.match(e["name"], e.get("dob"))
        c_new = ceiling(idx, pm_new)
        c_old = ceiling(idx_prev, pm_old)
        if c_new != c_old or m_new != m_old:
            pred[key] = {
                "name": e["name"], "antes": c_old, "despues": c_new,
                "match_antes": m_old, "match_despues": m_new,
                "src": e.get("src"),
            }
    print(f"[i9-pre] {len(base)} entradas baseline, {len(pred)} con cambio de techo o de match")
    diffs = [v["despues"] - v["antes"] for v in pred.values()
             if v["antes"] and v["despues"]]
    suben = sum(1 for d in diffs if d > 0)
    bajan = sum(1 for d in diffs if d < 0)
    if diffs:
        print(f"[i9-pre] con valor en ambos: {len(diffs)} (suben {suben}, bajan {bajan}, "
              f"media {sum(diffs)/len(diffs):+.2f})")
    (HERE / "verificar_cantera_i9_prediccion.json").write_text(
        json.dumps(pred, ensure_ascii=False, indent=1), encoding="utf-8")
    print("[i9-pre] predicción guardada")
    return 0


def escanear_packs():
    actual = {}
    heur_mal = []
    rango_mal = []
    for pf in sorted(SEASONS.glob("*.json")):
        pack = json.loads(pf.read_text(encoding="utf-8"))
        for club in pack.get("clubs", []):
            for y in club.get("youth") or []:
                qid = y.get("qid")
                if not qid:
                    continue
                key = f"{pf.stem}|{qid}"
                pot = y.get("potential")
                actual[key] = {"pot": pot, "src": y.get("potential_source"),
                               "name": y.get("name")}
                if y.get("potential_source") == "heuristica" and pot and pot > 80:
                    heur_mal.append((pf.stem, y.get("name"), pot))
                if pot and not (60 <= pot <= 95):
                    rango_mal.append((pf.stem, y.get("name"), pot))
    return actual, heur_mal, rango_mal


def modo_post():
    base = json.loads((HERE / "_baseline_i9_youth_flat.json").read_text(encoding="utf-8"))
    prpath = HERE / "verificar_cantera_i9_prediccion.json"
    pred = json.loads(prpath.read_text(encoding="utf-8")) if prpath.exists() else {}
    fallos = []

    actual, heur_mal, rango_mal = escanear_packs()
    print(f"[i9-post] entradas actuales: {len(actual)}, baseline: {len(base)}")

    if heur_mal:
        fallos.append(f"heuristica >80: {len(heur_mal)} casos (ej {heur_mal[:3]})")
    else:
        print("  OK  ningún heurístico >80")
    if rango_mal:
        fallos.append(f"pot fuera de [60,95]: {len(rango_mal)} casos (ej {rango_mal[:3]})")
    else:
        print("  OK  todos los pot en [60,95]")

    # diff entrada a entrada
    cambios = []
    altas = []
    bajas = []
    for key, e in base.items():
        if key not in actual:
            bajas.append(key)
            continue
        a = actual[key]
        if a["pot"] != e["pot"]:
            cambios.append((key, e["name"], e["pot"], a["pot"], e["src"], a["src"]))
    for key in actual:
        if key not in base:
            altas.append(key)
    print(f"  entradas que cambian de potencial: {len(cambios)} "
          f"(altas {len(altas)}, bajas {len(bajas)} por composición top-12)")

    # verificación contra predicción
    if pred:
        mal = []
        no_predichos = []
        for key, nm, antes, despues, src_a, src_b in cambios:
            p = pred.get(key)
            if p is None:
                no_predichos.append((key, nm, antes, despues))
            elif p["despues"] is not None and despues != p["despues"]:
                mal.append((key, nm, p["despues"], despues))
        if mal:
            fallos.append(f"{len(mal)} cambios a valor NO predicho (ej {mal[:5]})")
        else:
            print("  OK  todo cambio al valor exacto predicho")
        if no_predichos:
            # los cambios no predichos son inaceptables salvo composición —
            # la predicción cubre match y techo, así que esto es divergencia real
            fallos.append(f"{len(no_predichos)} cambios NO predichos (ej {no_predichos[:5]})")
        else:
            print("  OK  ningún cambio fuera de la predicción")
        # cobertura: cuántas predichas se materializaron
        pred_valor = sum(1 for p in pred.values()
                         if p["antes"] != p["despues"] and p["despues"] is not None)
        mat = sum(1 for key, nm, antes, despues, s1, s2 in cambios if key in pred)
        print(f"  predichas con cambio de valor: {pred_valor}, materializadas: {mat}")
    else:
        print("  (sin predicción pre: solo diff y controles)")
        for c in sorted(cambios, key=lambda x: -(x[3] - x[2]))[:10]:
            print(f"    sube: {c[1]} {c[2]} -> {c[3]}")

    # fuente: ninguna entrada sofifa pasa a heurística — EXCEPTO los dos
    # falsos positivos documentados que el fill de dob corrige (evidencia
    # del slice: Isaac brasileño 2004-03-26 casaba por proximidad de fecha
    # con Isaac Hughes inglés 2004-03-25; Ali Saleh emiratí 2000 con un
    # saudí de 1991 por subset de nombre — ambos rechazos honestos al
    # entrar candidatos reales nuevos en el desempate). Balance medido del
    # slice: ~37 entradas heurística->sofifa correctas por estas 4
    # (2 jugadores x 2-3 packs). Cualquier degradación NUEVA fuera de esta
    # lista es un fallo real.
    FP_CORREGIDOS = {"Q53534984", "Q118396052"}
    degradadas = [(k, base[k]["name"]) for k in base
                  if k in actual and base[k]["src"] == "sofifa"
                  and actual[k]["src"] == "heuristica"]
    malas = [(k, nm) for k, nm in degradadas if k.split("|")[1] not in FP_CORREGIDOS]
    if malas:
        fallos.append(f"{len(malas)} entradas degradadas sofifa->heuristica NO documentadas "
                      f"(ej {malas[:3]})")
    else:
        print(f"  OK  degradadas solo los falsos positivos documentados "
              f"({len(degradadas)} entradas de {len({k.split('|')[1] for k, _ in degradadas})} jugadores)")
    mejoradas = sum(1 for k in base
                    if k in actual and base[k]["src"] == "heuristica"
                    and actual[k]["src"] == "sofifa")
    print(f"  mejoradas heuristica->sofifa por el dob/token rescatado: {mejoradas}")
    if mejoradas < 20:
        fallos.append(f"mejoradas heuristica->sofifa insuficientes: {mejoradas} (esperadas ~37)")

    # anclas reconocibles en packs concretos
    def ancla(frag_nombre, frag_pack, esperado_lo, esperado_hi, etiqueta):
        hits = [(k, v) for k, v in actual.items()
                if frag_pack in k and frag_nombre.lower() in (v["name"] or "").lower()]
        if not hits:
            fallos.append(f"ancla {etiqueta}: no encontrada en {frag_pack}")
            return
        k, v = hits[0]
        ok = esperado_lo <= (v["pot"] or 0) <= esperado_hi
        print(f"  {'OK ' if ok else 'FALLO'} ancla {etiqueta}: {v['name']} pot={v['pot']} "
              f"(esperado {esperado_lo}-{esperado_hi}) en {k.split('|')[0]}")
        if not ok:
            fallos.append(f"ancla {etiqueta} fuera de rango: {v['pot']}")

    ancla("comuzzo", "ITA-SA-2021-22", 83, 85, "Comuzzo 84 (pot medido v25)")
    ancla("jon martín", "ESP-LL-2021-22", 81, 83, "Jon Martín 82 (pot medido v25)")
    ancla("gonzalo garcía", "ESP-LL-2021-22", 78, 86, "Gonzalo García (pot medido v25)")

    print(f"\n[i9-post] {'TODO OK' if not fallos else str(len(fallos)) + ' FALLOS'}")
    for f in fallos:
        print("  FALLO " + f)
    return 1 if fallos else 0


if __name__ == "__main__":
    modo = sys.argv[1] if len(sys.argv) > 1 else "post"
    sys.exit(modo_pre() if modo == "pre" else modo_post())
