#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Medición del join SoFIFA: cascada actual vs reordenada (sonda de diseño).

Contexto: `_match_impl` devuelve `ambiguo_nombre` de forma TERMINAL cuando el
nombre normalizado casa con varios jugadores FIFA (o el subconjunto de tokens
no es único) — y eso aborta la cascada ANTES de las capas por fecha
(dob_cercano, dob+translit), que existen precisamente para desambiguar con la
fecha de nacimiento. Casos reales medidos en el inventario 2026-12-12:
Ronaldo (Inter/Parma/Madrid), Adriano (Parma), Zé Roberto, Cafu, Luis Muriel
(Atalanta, dob con error de día en la fuente FIFA) caen hoy a heurística.

Esta sonda NO toca el pipeline: replica la cascada exacta y una variante
reordenada, y las compara sobre todos los jugadores únicos de
squads_enriched.json. Mide:

A. INVARIANTE: ningún jugador que une hoy puede cambiar de pid ni perder el
   join con la variante (debe ser 0 violaciones).
B. Rescates: jugadores que hoy fallan y la variante une, por capa.
C. Variante estricta del rescate dob_cercano en la vía de ambigüedad:
   exigir solape >= 2 tokens o consulta monónima — porque con nombres
   compuestos un solape de 1 token suele ser nombre de pila compartido
   ('André Luiz' -> 'André Gumprecht', 'Paul Robinson' -> 'Paul O'Grady',
   falsos positivos reales observados).
D. Validación por CLUB de los rescates: para cada rescate se comprueba si
   alguna medición del pid asignado lleva un club compatible con el club
   real de la plantilla en esa era (evidencia independiente de la verdad).
E. Estado actual de dob_cercano: cuántos joins de hoy vendrían con solape 1
   en nombre compuesto (para decidir si endurecer la capa en general).

Salida: stdout + tools/db/medir_join_ambiguo.json
"""

import json
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import sofifa_import
from sofifa_import import norm_name, name_tokens

SQUADS = HERE / "squads_enriched.json"
OUT = HERE / "medir_join_ambiguo.json"


def match_reordenado(idx, name, birth_date):
    """Copia exacta de _match_impl con UNA diferencia: los dos retornos
    terminales `ambiguo_nombre` se convierten en no terminales cuando hay
    fecha de nacimiento — la cascada sigue a las capas dob, que son las que
    desambiguán. Al final se conserva el motivo de fallo más informativo."""
    motivo_dob = None
    ambiguo = False
    if birth_date:
        cands = [idx.players[pid] for pid in idx.by_dob.get(birth_date[:10], [])]
        if cands:
            scored = sorted(((idx.compatible(pm, name), pm) for pm in cands),
                            key=lambda x: -x[0])
            best, s = scored[0][1], scored[0][0]
            if s >= 1 and (len(scored) == 1 or scored[1][0] < s):
                return best, "dob+nombre"
            q = name_tokens(name)
            if s == 0 and len(q) == 1:
                tok = next(iter(q))
                if len(tok) >= 4:
                    pref = [pm for _s, pm in scored
                            if any(t != tok and (t.startswith(tok) or tok.startswith(t))
                                   for t in pm.tokens)]
                    if len(pref) == 1:
                        return pref[0], "dob+apodo"
            motivo_dob = "dob_sin_solape" if s == 0 else "ambiguo_dob"

    nn = norm_name(name)
    pids = idx.by_norm.get(nn, [])
    if len(pids) == 1:
        pm = idx.players[pids[0]]
        if not birth_date or not pm.dob or pm.dob == birth_date[:10]:
            return pm, "nombre_exacto"
        return pm, "nombre_exacto_dobdistinta"
    if len(pids) > 1:
        ambiguo = True  # <-- la diferencia: no retorna, sigue en cascada
    if not ambiguo or True:
        q = name_tokens(name)
        if len(q) >= 2:
            sets = [idx.by_token.get(t, set()) for t in q]
            if all(sets):
                common = set.intersection(*sets)
                sub = [idx.players[pid] for pid in common
                       if q <= idx.players[pid].tokens]
                if len(sub) == 1:
                    pm = sub[0]
                    if not birth_date or not pm.dob or pm.dob == birth_date[:10]:
                        return pm, "nombre_subset"
                    return pm, "nombre_subset_dobdistinta"
                if len(sub) > 1:
                    ambiguo = True
    # dob_cercano (idéntico al original)
    hit_cercano = None
    ntok_cercano = 0
    if birth_date and len(birth_date) >= 7:
        try:
            ym = (int(birth_date[0:4]), int(birth_date[5:7]))
        except ValueError:
            ym = None
        if ym:
            cands = [idx.players[pid] for pid in idx.by_ym.get(ym, [])]
            scored = sorted(((idx.compatible(pm, name), pm) for pm in cands),
                            key=lambda x: -x[0])
            best = [x for x in scored if x[0] >= 1]
            if best and best[0][0] >= 1 and (len(best) == 1 or best[1][0] < best[0][0]):
                hit_cercano = best[0][1]
                ntok_cercano = best[0][0]
    # dob+translit (idéntico al original)
    hit_translit = None
    if birth_date:
        cands = [idx.players[pid] for pid in idx.by_dob.get(birth_date[:10], [])]
        if cands:
            q = name_tokens(name)
            hits = []
            for pm in cands:
                pairs = sofifa_import.translit_pairs(q, pm.tokens)
                if (len(pairs) >= 2 and pairs[0][0] >= sofifa_import.TRANSLIT_THR1
                        and pairs[1][0] >= sofifa_import.TRANSLIT_THR2):
                    hits.append(pm)
            if len(hits) == 1:
                hit_translit = hits[0]
    # La vía de ambigüedad exige evidencia fuerte en dob_cercano: solape >= 2
    # o consulta efectivamente monónima (un token — el solape 1 ya es lo
    # máximo demostrable). Es la única diferencia de criterio respecto a la
    # capa original: los recién expuestos por la reordenación son nombres
    # PRESENTES pero ambiguos, donde un solape de 1 token suele ser nombre de
    # pila compartido (falsos positivos medidos).
    q = name_tokens(name)
    fuerte = ntok_cercano >= 2 or len(q) <= 1
    if hit_translit is not None:
        return hit_translit, "dob+translit"
    if hit_cercano is not None and (fuerte or not ambiguo):
        return hit_cercano, "dob_cercano" + ("" if ambiguo else "_directo")
    if hit_cercano is not None and ambiguo and not fuerte:
        return None, "ambiguo_nombre_fp1"  # rescate débil rechazado (contado)
    return None, "ambiguo_nombre" if ambiguo else (motivo_dob or "sin_match")


def clubes_meas(pm):
    out = {}
    for v, m in pm.meas.items():
        c = (m.get("club") or "").strip()
        if c:
            out[v] = c.lower()
    return out


def club_compatible(pm, club_wiki: str) -> bool | None:
    """¿Alguna medición del pid tiene un club compatible con el de la
    plantilla? Compara tokens del nombre de club. None si no hay evidencia."""
    if not pm:
        return None
    ours = {t for t in norm_name(club_wiki).split() if len(t) >= 4}
    if not ours:
        return None
    for v, c in clubes_meas(pm).items():
        theirs = {t for t in norm_name(c).split() if len(t) >= 4}
        if ours & theirs:
            return True
    return False


def main():
    sys.stdout.reconfigure(errors="replace")
    idx = sofifa_import.load_index()
    squads = json.loads(SQUADS.read_text(encoding="utf-8"))
    seen = {}
    for key, season in squads["seasons"].items():
        year = int(season["season_label"][:4])
        for club in season["clubs"]:
            for p in club["squad"]:
                k = (norm_name(p.get("name", "")), (p.get("birth_date") or "")[:10])
                if k not in seen:
                    seen[k] = {"name": p.get("name", ""), "dob": p.get("birth_date"),
                               "club": club["club_wikipedia_title"], "year": year,
                               "league": key}
    print(f"[medir] jugadores únicos: {len(seen)}")

    n_hoy_ok = n_hoy_fail = 0
    violaciones = []
    rescates = []
    fp1 = []
    metodos_hoy = defaultdict(int)
    for k, info in seen.items():
        name, dob = info["name"], info["dob"]
        pm0, m0 = idx.match(name, dob)
        metodos_hoy[m0] += 1
        pm1, m1 = match_reordenado(idx, name, dob)
        if pm0 is not None:
            n_hoy_ok += 1
            if pm1 is None or pm1.pid != pm0.pid:
                violaciones.append((name, dob, m0, m1,
                                    pm0.pid, pm1.pid if pm1 else None))
        else:
            n_hoy_fail += 1
            if pm1 is not None and m1 in ("dob_cercano", "dob+translit"):
                ntok = len(name_tokens(name) & pm1.tokens)
                rescates.append({
                    "name": name, "dob": (dob or "")[:10], "capa": m1,
                    "fifa_name": pm1.long_name or pm1.short_name,
                    "pid": pm1.pid, "ntok": ntok,
                    "dob_fifa": pm1.dob,
                    "club": info["club"], "year": info["year"], "league": info["league"],
                    "club_compat": club_compatible(pm1, info["club"]),
                    "versions": sorted(pm1.meas)[:4],
                })
            elif m1 == "ambiguo_nombre_fp1":
                fp1.append({"name": name, "dob": (dob or "")[:10],
                            "club": info["club"], "year": info["year"]})

    res = {
        "unicos": len(seen),
        "hoy_ok": n_hoy_ok, "hoy_fail": n_hoy_fail,
        "violaciones_invariante": len(violaciones),
        "rescates": len(rescates),
        "rescates_capa": dict(sorted(((m, sum(1 for r in rescates if r["capa"] == m))
                                      for m in {r["capa"] for r in rescates}), key=lambda x: -x[1])),
        "rescates_club_compat": {
            "true": sum(1 for r in rescates if r["club_compat"] is True),
            "false": sum(1 for r in rescates if r["club_compat"] is False),
            "sin_evidencia": sum(1 for r in rescates if r["club_compat"] is None),
        },
        "fp1_rechazados": len(fp1),
        "metodos_hoy": dict(sorted(metodos_hoy.items(), key=lambda x: -x[1])),
    }
    detalle = {"resumen": res, "rescates": rescates, "fp1_muestra": fp1[:20],
               "violaciones": violaciones[:10]}
    OUT.write_text(json.dumps(detalle, ensure_ascii=False, indent=1), encoding="utf-8")

    print(f"[medir] unen hoy: {n_hoy_ok}, fallan hoy: {n_hoy_fail}")
    print(f"[medir] A. violaciones del invariante: {len(violaciones)} (debe ser 0)")
    print(f"[medir] B. rescates por la reordenación: {len(rescates)} "
          f"por capa {res['rescates_capa']}")
    cc = res["rescates_club_compat"]
    print(f"[medir] D. club compatible: sí {cc['true']}, no {cc['false']}, sin evidencia {cc['sin_evidencia']}")
    print(f"[medir] C. rescates débiles de 1 token rechazados (regla estricta): {len(fp1)}")
    print("\nmuestra de rescates:")
    for r in rescates[:30]:
        print(f"  {r['name']:<24} {r['dob']} -> {r['fifa_name'][:30]:<30} ntok={r['ntok']} "
              f"clubcompat={r['club_compat']} club={r['club'][:22]} ({r['year']}) v{r['versions']}")
    print("\nmuestra de FP de 1 token rechazados por la regla estricta:")
    for f in fp1[:10]:
        print(f"  {f['name']:<24} {f['dob']} club={f['club'][:24]} ({f['year']})")
    print(f"\n[medir] JSON -> {OUT}")


if __name__ == "__main__":
    main()
