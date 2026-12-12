#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Medición de las capas dob del join SoFIFA — evidencia de diseño (sonda).

Descubrimiento del inventario 2026-12-12: la capa `dob_cercano` produce hoy
1343 joins y 1337 llegan con solape de UN solo token en nombre compuesto.
La muestra manual es un desastre de falsos positivos por nombre de pila
compartido y mismo año-mes de nacimiento:
  'Christian Möckel' -> 'Christian Panucci'   (distinta persona)
  'Marco Bode'       -> 'Marco Antonio Ruíz'  (Bode se retiró en 2002:
                                               NI ESTÁ en FIFA05+, FP seguro)
  'Igor Korneev'     -> 'Igor Protti'
Causa estructural: a dob_cercano solo llegan jugadores cuyo nombre NO existe
en el índice — población enriquecida en ausentes reales (retirados pre-2004/05
o ligas no cubiertas), donde cualquier homónimo de pila nacido el mismo mes
es un acierto único aparente.

Esta sonda valida la sospecha con evidencia independiente — el CLUB: para
cada join por capas dob se mira si alguna medición del pid asignado en la
ventana ±2 años de la temporada de la plantilla lleva un club que comparte
tokens con el club real. Los aciertos verdaderos deberían confirmar casi
siempre; los falsos positivos, casi nunca (no es perfecto: traspasos y
errores de club en la fuente lo ensucian un poco — se interpreta como cota).

Variantes medidas:
  V0 actual: cascada tal cual (copia exacta del _match_impl anterior).
  V1 reordenada: `ambiguo_nombre` no termina la cascada si hay dob —
     las capas dob deciden al final.
  V2 estricta: V1 + dob_cercano exige consulta monónima o solape >= 2 tokens.
  V3 translit: V2 + en dob_cercano el solape débil de 1 token se acepta si
     el candidato supera la prueba de transliteración de dos pares (misma
     regla que dob+translit) — rescata Levchenko/Hleb/griegos y rechaza
     correctamente los homónimos de pila e incluso hermanos (Archil ~/>
     Shota Arveladze, porque 'archil' no empareja con 'shota').

DECISIÓN IMPLEMENTADA (2026-12-12): V3 + unescape de entidades HTML en la
carga de las fuentes, en sofifa_import.py. Verificación sobre la cascada
real post-implementación: 40310 unen / 18170 fallan (baseline V0: 41491 /
16989), dob_cercano 155 joins (antes 1343), dob+translit 91. Casos:
Ronaldo/Adriano/Cafu/Edu/Muriel unen por dob_cercano endurecido; los FP de
la muestra (Möckel, Bode, Korneev, Bermúdez, Groth, Paul Robinson) caen a
sin_match/ambiguo correctamente; John O'Brien une tras el unescape.
Control hermanos documentado: Archil y Shota Arveladze son GEMELOS (misma
dob exacta) — la capa dob exacta con solape de apellido los confunde si el
otro no está en el índice; límite patológico preexistente fuera del slice.

Salida stdout + tools/db/medir_join_dobcapas.json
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
OUT = HERE / "medir_join_dobcapas.json"


def cascada(idx, name, birth_date, reorder: bool, strict: bool, translit_cercano: bool = False):
    """Copia exacta de _match_impl con dos conmutadores:
    - reorder: los fallos `ambiguo_nombre` no son terminales si hay dob.
    - strict: dob_cercano exige mononimio o solape >= 2 (siempre, no solo en
      la vía de ambigüedad — la población expuesta hoy ya demostró ser
      mayoritariamente falsa con solape 1 débil).
    Devuelve (pm|None, metodo).
    """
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
        if not reorder or not birth_date:
            return None, "ambiguo_nombre"
        ambiguo = True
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
                if not reorder or not birth_date:
                    return None, "ambiguo_nombre"
                ambiguo = True
    # dob_cercano: mismo año-mes, solape único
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
                pm, ntok = best[0][1], best[0][0]
                if not strict or len(q) <= 1 or ntok >= 2:
                    return pm, "dob_cercano"
                if translit_cercano:
                    pairs = sofifa_import.translit_pairs(q, pm.tokens)
                    if (len(pairs) >= 2 and pairs[0][0] >= sofifa_import.TRANSLIT_THR1
                            and pairs[1][0] >= sofifa_import.TRANSLIT_THR2):
                        return pm, "dob_cercano"
                    # rechazado: la cascada sigue a dob+translit de fecha exacta
                    pass
                else:
                    return None, "dob_cercano_debil_rechazado"
    # dob+translit
    if birth_date:
        cands = [idx.players[pid] for pid in idx.by_dob.get(birth_date[:10], [])]
        if cands:
            hits = []
            for pm in cands:
                pairs = sofifa_import.translit_pairs(q, pm.tokens)
                if (len(pairs) >= 2 and pairs[0][0] >= sofifa_import.TRANSLIT_THR1
                        and pairs[1][0] >= sofifa_import.TRANSLIT_THR2):
                    hits.append(pm)
            if len(hits) == 1:
                return hits[0], "dob+translit"
    return None, "ambiguo_nombre" if ambiguo else (motivo_dob or "sin_match")


def club_compatible_en_ventana(pm, club_wiki: str, year: int, win: int = 2) -> bool | None:
    """¿Alguna medición del pid en la ventana ±win de la temporada lleva un
    club que comparte tokens con el club real? None si no hay mediciones en
    ventana ni datos de club."""
    ours = {t for t in norm_name(club_wiki).split() if len(t) >= 4}
    if not ours or pm is None:
        return None
    saw = False
    for v, m in pm.meas.items():
        season = sofifa_import.season_for_version(v)
        if abs(season - year) > win:
            continue
        c = (m.get("club") or "").strip()
        if not c:
            continue
        saw = True
        theirs = {t for t in norm_name(c).split() if len(t) >= 4}
        if ours & theirs:
            return True
    return False if saw else None


def main():
    sys.stdout.reconfigure(errors="replace")
    idx = sofifa_import.load_index()
    squads = json.loads(SQUADS.read_text(encoding="utf-8"))
    seen = {}
    rows_ctx = defaultdict(list)   # (nn, dob) -> [(league, year, club)]
    for key, season in squads["seasons"].items():
        year = int(season["season_label"][:4])
        for club in season["clubs"]:
            for p in club["squad"]:
                k = (norm_name(p.get("name", "")), (p.get("birth_date") or "")[:10])
                if k not in seen:
                    seen[k] = {"name": p.get("name", ""), "dob": p.get("birth_date")}
                rows_ctx[k].append((key, year, club["club_wikipedia_title"]))
    print(f"[sonda] jugadores únicos: {len(seen)}")

    # ---- pasada principal: V0/V1/V2 sobre todos los únicos ----------------
    res_v = {v: defaultdict(int) for v in ("V0", "V1", "V2", "V3")}
    cambios = defaultdict(list)   # tipo de transición -> [(name,dob,m0,m1)]
    for k, info in seen.items():
        name, dob = info["name"], info["dob"]
        pm0, m0 = cascada(idx, name, dob, reorder=False, strict=False)
        pm1, m1 = cascada(idx, name, dob, reorder=True, strict=False)
        pm2, m2 = cascada(idx, name, dob, reorder=True, strict=True)
        pm3, m3 = cascada(idx, name, dob, reorder=True, strict=True, translit_cercano=True)
        for tag, pmx, mx in (("V0", pm0, m0), ("V1", pm1, m1), ("V2", pm2, m2), ("V3", pm3, m3)):
            res_v[tag]["ok" if pmx else "fail"] += 1
            res_v[tag][mx] += 1
        pid0 = pm0.pid if pm0 else None
        pid1 = pm1.pid if pm1 else None
        pid2 = pm2.pid if pm2 else None
        pid3 = pm3.pid if pm3 else None
        # transición principal: V0 (vieja) -> V3 (implementada)
        if pid0 and pid3 == pid0:
            continue
        trans = ("sale" if pid0 and not pid3 else
                 "entra" if not pid0 and pid3 else
                 "cambia" if pid0 and pid3 and pid0 != pid3 else None)
        if trans:
            cambios[trans].append({
                "name": name, "dob": (dob or "")[:10], "m0": m0, "m1": m1, "m2": m2, "m3": m3,
                "pid0": pid0, "pid1": pid1, "pid2": pid2, "pid3": pid3,
                "fifa0": (idx.players[pid0].long_name or idx.players[pid0].short_name) if pid0 else None,
                "fifa2": (idx.players[pid3].long_name or idx.players[pid3].short_name) if pid3 else None,
                "ctx": rows_ctx[k][:3], "n_rows": len(rows_ctx[k]),
            })

    print("\n== resumen por variante ==")
    for tag in ("V0", "V1", "V2", "V3"):
        print(f"  {tag}: unen {res_v[tag]['ok']}, fallan {res_v[tag]['fail']} "
              f"| dob_cercano {res_v[tag].get('dob_cercano', 0)}, translit {res_v[tag].get('dob+translit', 0)}")
    print("\n== transiciones V0 -> V3 (variante implementada) ==")
    for trans, lst in sorted(cambios.items()):
        rows = sum(x["n_rows"] for x in lst)
        print(f"  {trans}: {len(lst)} jugadores únicos, ~{rows} filas jugador×temporada")

    # ---- validación por club de los dob_cercano de V0 ----------------------
    print("\n== validación por club (ventana ±2) de los dob_cercano actuales V0 ==")
    val = defaultdict(lambda: [0, 0, 0])   # clase -> [true, false, sin_evidencia]
    ejemplos_fp = []
    for k, info in seen.items():
        name, dob = info["name"], info["dob"]
        pm0, m0 = cascada(idx, name, dob, reorder=False, strict=False)
        if m0 != "dob_cercano" or pm0 is None:
            continue
        q = name_tokens(name)
        ov = len(q & pm0.tokens)
        clase = ("mononimo" if len(q) <= 1 else
                 "compuesto_ov1" if ov == 1 else "compuesto_ov2plus")
        league, year, club = rows_ctx[k][0]
        cc = club_compatible_en_ventana(pm0, club, year)
        val[clase][0 if cc is True else 1 if cc is False else 2] += 1
        if cc is False and len(ejemplos_fp) < 40:
            ejemplos_fp.append({"name": name, "dob": (dob or "")[:10],
                                "fifa": pm0.long_name or pm0.short_name,
                                "club_real": club, "year": year, "clase": clase})
    for clase, (t, f, n) in sorted(val.items()):
        tot = t + f
        pct = round(100 * t / tot, 1) if tot else 0
        print(f"  {clase:<16} n={t+f+n:>4}: club sí {t}, no {f}, sin evidencia {n} "
              f"| confirmación {pct}% de los evaluables")

    # ---- misma validación para los rescates nuevos de V3 (entran) ----------
    print("\n== validación de los RESCATES de V3 (entran) ==")
    val2 = [0, 0, 0]
    for x in cambios.get("entra", []):
        pid = x["pid3"]
        pm = idx.players[pid]
        league, year, club = x["ctx"][0]
        cc = club_compatible_en_ventana(pm, club, year)
        val2[0 if cc is True else 1 if cc is False else 2] += 1
    print(f"  entran: club sí {val2[0]}, no {val2[1]}, sin evidencia {val2[2]}")

    out = {
        "resumen_variantes": {t: dict(res_v[t]) for t in res_v},
        "transiciones": {k2: len(v2) for k2, v2 in cambios.items()},
        "validacion_v0_dobcercano": {c: v3 for c, v3 in val.items()},
        "validacion_rescates_v3": val2,
        "cambios_detalle": {k2: v2[:60] for k2, v2 in cambios.items()},
        "ejemplos_fp_v0": ejemplos_fp,
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\n[sonda] JSON -> {OUT}")

    print("\n== muestra de transiciones ==")
    for trans in ("sale", "entra", "cambia"):
        lst = cambios.get(trans, [])
        print(f"-- {trans} ({len(lst)}) --")
        for x in lst[:15]:
            print(f"  {x['name']:<22} {x['dob']:<10} V0:{x['m0']}/{x['fifa0']!s:<22.22} -> "
                  f"V3:{x['m3']}/{x['fifa2']!s:<22.22} rows={x['n_rows']} club={x['ctx'][0][2][:20]} ({x['ctx'][0][1]})")


if __name__ == "__main__":
    main()
