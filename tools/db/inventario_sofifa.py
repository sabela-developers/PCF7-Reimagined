#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Inventario medido del estado SoFIFA (sonda offline, NO toca el pipeline).

Responde con datos, no con el roadmap, a cuatro preguntas:

A. Cobertura real por era en los packs SERVIDOS (public/data/seasons/*.json):
   cuántos jugadores llevan media directa ('sofifa'), extrapolada
   ('sofifa_curva') o heurística, por tramo de temporada y big5/resto.

B. Error honesto de la extrapolación por curva, medido por HOLDOUT: se oculta
   una medición real de la era densa (FIFA 15-23, escala moderna consistente)
   y se re-estima con la lógica exacta del pipeline (estimate multi-medición);
   MAE/sesgo por distancia a la medición restante más cercana, campo y
   porteros separados. Es la mejor medida disponible del error de
   'sofifa_curva' en las eras sin cobertura (2000/01-2003/04, 2026/27).

C. Muestra de jugadores reconocibles por era con sus valores en el pack
   servido, incluidos casos límite documentados (maduradores tempranos,
   porteros veteranos, extrapolación hacia atrás larga).

D. Riesgos concretos contados: distancia de extrapolación en packs pre-2004,
   potential ausente en FC 25 (conservadurismo medido contra el potential
   real de FC 26 del MISMO jugador), residuo sin dob de FC 25, deriva de la
   extrapolación 2026/27 y cobertura en ligas pobres.

E. Higiene del pipeline: deriva de composición entre squads_enriched.json
   (entrada, regenerada el 2026-12-09) y los packs servidos (generados con
   el players_attributes.json del 2026-12-07) en una muestra de ligas.

Salida: resumen legible por stdout + JSON completo en
tools/db/inventario_sofifa.json. Uso:

    python tools/db/inventario_sofifa.py
"""

import json
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
SEASONS_DIR = ROOT / "public" / "data" / "seasons"
SQUADS = HERE / "squads_enriched.json"
OUT = HERE / "inventario_sofifa.json"

sys.path.insert(0, str(HERE))
import sofifa_import  # noqa: E402

BIG5 = {"ESP", "ENG", "ITA", "DEU", "FRA"}


def era(year: int) -> str:
    if year <= 2003:
        return "2000-2003"
    if year <= 2013:
        return "2004-2013"
    if year <= 2022:
        return "2014-2022"
    if year <= 2025:
        return "2023-2025"
    return "2026"


def parte_a():
    """Cobertura por era en los packs servidos."""
    cov = defaultdict(lambda: defaultdict(int))   # (era, big5/resto) -> src -> n
    media_by_src = defaultdict(list)              # (era, src) -> medias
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
            m = path.stem.split("-")
            try:
                year = int(m[-2] if len(m[-1]) == 2 else m[-1])
            except ValueError:
                continue
        country = path.stem.split("-")[0]
        grp = "big5" if country in BIG5 else "resto"
        e = era(year)
        for club in pack.get("clubs", []):
            for pl in club.get("squad", []):
                src = (pl.get("pcf") or {}).get("attributes_source") or "?"
                cov[(e, grp)][src] += 1
                cov[(e, "total")][src] += 1
                media_by_src[(e, src)].append((pl.get("pcf") or {}).get("media"))
    out = {}
    for k in sorted(cov):
        tot = sum(cov[k].values())
        out[f"{k[0]}|{k[1]}"] = {
            "total": tot,
            **{s: cov[k].get(s, 0) for s in ("sofifa", "sofifa_curva", "heuristica")},
            "pct_sofifa": round(100 * cov[k].get("sofifa", 0) / tot, 1) if tot else 0,
            "pct_curva": round(100 * cov[k].get("sofifa_curva", 0) / tot, 1) if tot else 0,
            "pct_heur": round(100 * cov[k].get("heuristica", 0) / tot, 1) if tot else 0,
        }
    # cola alta de heurísticos por era (el contrato exige <= 80)
    cola = {}
    for (e, src), meds in sorted(media_by_src.items()):
        vals = sorted((m for m in meds if m), reverse=True)
        if vals and src == "heuristica":
            cola[e] = {"max_heur": vals[0], "p95_heur": vals[int(len(vals) * 0.05)],
                       "n": len(vals)}
    return {"packs": n_packs, "cobertura": out, "cola_heuristica": cola}


def parte_b(idx):
    """Holdout del error de extrapolación en la era densa FIFA 15-23."""
    # muestra determinista: jugadores con >=4 mediciones en 15-23
    cands = []
    for pid in sorted(idx.players):
        pm = idx.players[pid]
        vs = [v for v in pm.meas if 15 <= v <= 23]
        if len(vs) >= 4 and pm.dob:
            cands.append(pm)
    cands = cands[:: max(1, len(cands) // 2500)][:2500]
    errs = defaultdict(list)   # (dist_bucket, gk?) -> [error = est - real]
    n_est = n_skip = 0
    for pm in cands:
        gk = pm.is_gk()
        orig = dict(pm.meas)
        for v in sorted(orig):
            if not (15 <= v <= 23):
                continue
            mv = orig[v]
            age = mv.get("age") or idx._age_at(pm.dob, sofifa_import.season_for_version(v))
            if age is None or not mv.get("ovr"):
                continue
            pm.meas = {k2: m2 for k2, m2 in orig.items() if k2 != v}
            try:
                est = idx.estimate(pm, sofifa_import.season_for_version(v), age)
            finally:
                pm.meas = orig
            if est is None or est["kind"] != "curva":
                n_skip += 1
                continue
            rest = [k2 for k2 in orig if k2 != v]
            dist = min(abs(k2 - v) for k2 in rest)
            bucket = dist if dist <= 4 else 5
            errs[(bucket, gk)].append(est["overall"] - mv["ovr"])
            n_est += 1
    out = {}
    for (d, gk), es in sorted(errs.items()):
        mae = sum(abs(x) for x in es) / len(es)
        bias = sum(es) / len(es)
        out[f"dist{d}|{'gk' if gk else 'campo'}"] = {
            "n": len(es), "mae": round(mae, 2), "sesgo": round(bias, 2),
            "p90_abs": round(sorted(abs(x) for x in es)[int(len(es) * 0.9)], 1),
        }
    return {"estimaciones": n_est, "saltadas": n_skip, "error_por_distancia": out}


def _busca(pack, needle):
    n = needle.lower()
    hits = []
    for club in pack.get("clubs", []):
        for pl in club.get("squad", []):
            if n in pl["name"].lower():
                hits.append((club.get("club_name") or club.get("club_wikipedia_title"), pl))
    return hits


def _carga(fname):
    path = SEASONS_DIR / fname
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def parte_c():
    """Jugadores reconocibles por era, leídos del pack servido."""
    casos = []
    objetivos = [
        ("ESP-LL-2000-01.json", "2000/01", ["Raúl", "Figo", "Casillas", "Roberto Carlos",
                                            "Makélélé", "Owen", "Zidane"]),
        ("ITA-SA-2000-01.json", "2000/01", ["Buffon", "Batistuta", "Totti", "Maldini", "Ronaldo"]),
        ("ESP-LL-2010-11.json", "2010/11", ["Messi", "Cristiano", "Xavi", "Iniesta", "Casillas"]),
        ("ESP-LL-2018-19.json", "2018/19", ["Messi", "Buffon"]),
        ("ESP-LL-2024-25.json", "2024/25", ["Mbappé", "Yamal", "Bellingham", "Vinícius", "Courtois"]),
    ]
    for fname, lab, names in objetivos:
        pack = _carga(fname)
        if pack is None:
            casos.append({"pack": fname, "error": "no existe"})
            continue
        for nm in names:
            hits = _busca(pack, nm)
            for club, pl in hits[:2]:
                pcf = pl["pcf"]
                casos.append({
                    "pack": lab, "jugador": pl["name"], "club": club,
                    "edad": pl.get("age_in_season"), "media": pcf["media"],
                    "pot": pcf.get("potencial_max"), "src": pcf.get("attributes_source"),
                })
    # PL/La Liga 2026/27: top 10 medias de un pack big5 para medir deriva
    top26 = []
    for fname in ("ESP-LL-2026-27.json", "ENG-PL-2026-27.json"):
        pack = _carga(fname)
        if pack is None:
            continue
        rows = []
        for club in pack.get("clubs", []):
            for pl in club.get("squad", []):
                rows.append((pl["pcf"]["media"], pl["name"], pl.get("age_in_season"),
                             pl["pcf"].get("attributes_source")))
        rows.sort(reverse=True)
        top26.append({"pack": fname, "top10": rows[:10]})
    return {"jugadores": casos, "top_2026": top26}


def parte_d(idx):
    """Riesgos contados: distancias, potential FC25, dob residual, deriva 2026."""
    out = {}

    # --- D1: distancia de extrapolación en packs pre-2004 -------------------
    dist_hist = defaultdict(int)
    peores = []
    n_curva = n_match_fail = 0
    for fname in ("ESP-LL-2000-01.json", "ITA-SA-2000-01.json", "ENG-PL-2000-01.json"):
        pack = _carga(fname)
        if pack is None:
            continue
        year = int(pack["season_label"][:4])
        vt = sofifa_import.version_for_season(year)
        for club in pack.get("clubs", []):
            for pl in club.get("squad", []):
                if pl["pcf"].get("attributes_source") != "sofifa_curva":
                    continue
                n_curva += 1
                pm, _m = idx.match(pl["name"], pl.get("birth_date"))
                if pm is None or not pm.meas:
                    n_match_fail += 1
                    continue
                d = min(abs(v - vt) for v in pm.meas)
                dist_hist[min(d, 8)] += 1
                if d >= 5:
                    peores.append({"pack": fname, "jugador": pl["name"],
                                   "media": pl["pcf"]["media"], "dist": d,
                                   "edad": pl.get("age_in_season")})
    out["distancias_pre2004"] = {
        "curva_total": n_curva, "sin_rematch": n_match_fail,
        "histograma_distancia": {str(k): dist_hist[k] for k in sorted(dist_hist)},
        "ejemplos_dist5plus": sorted(peores, key=lambda x: -x["media"])[:12],
    }

    # --- D2: potential ausente en FC 25 (conservadurismo medido) ------------
    n25_sin_pot = n25_total = 0
    comps = []
    for pm in idx.players.values():
        m25 = pm.meas.get(25)
        if m25 is None:
            continue
        n25_total += 1
        if not m25.get("pot"):
            n25_sin_pot += 1
        m26 = pm.meas.get(26)
        if m25.get("pot") is None and m26 and m26.get("pot"):
            # lo que el pipeline asigna como potential para 2024/25 (directa v25):
            age = m25.get("age")
            if age is not None and age <= 23:
                peak = max((x["ovr"] for x in pm.meas.values() if x.get("ovr")),
                           default=m25["ovr"])
                pot_asignado = max(m25["ovr"], peak)
            else:
                pot_asignado = max(m25["ovr"], m25["ovr"])
            comps.append({"pid": pm.pid, "nombre": pm.short_name or pm.long_name,
                          "edad25": age, "ovr25": m25["ovr"],
                          "pot_asignado": pot_asignado, "pot_real_fc26": m26["pot"]})
    diffs = [c["pot_real_fc26"] - c["pot_asignado"] for c in comps]
    out["fc25_potential"] = {
        "mediciones_v25": n25_total, "sin_potential": n25_sin_pot,
        "comparables_con_fc26": len(comps),
        "diff_media_real_menos_asignado": round(sum(diffs) / len(diffs), 2) if diffs else None,
        "ejemplos_mayor_deficit": sorted(comps, key=lambda x: x["pot_real_fc26"] - x["pot_asignado"],
                                         reverse=True)[:8],
    }

    # --- D3: residuo sin dob (solo existen en FC 25) -------------------------
    solo25 = [pm for pm in idx.players.values()
              if set(pm.meas) == {25} and not pm.dob]
    out["residuo_solo_fc25_sin_dob"] = {
        "n": len(solo25),
        "ejemplos": [pm.short_name or pm.long_name for pm in solo25[:10]],
    }

    # --- D4: deriva de la extrapolación 2026/27 (distancia 1 desde FC 26) ---
    deriva = []
    pack = _carga("ESP-LL-2026-27.json")
    if pack is not None:
        for club in pack.get("clubs", []):
            for pl in club.get("squad", []):
                if pl["pcf"].get("attributes_source") != "sofifa_curva":
                    continue
                pm, _m = idx.match(pl["name"], pl.get("birth_date"))
                if pm is None or 26 not in pm.meas:
                    continue
                deriva.append({"jugador": pl["name"], "media_pack": pl["pcf"]["media"],
                               "ovr_fc26": pm.meas[26]["ovr"],
                               "diff": pl["pcf"]["media"] - pm.meas[26]["ovr"],
                               "edad": pl.get("age_in_season")})
    if deriva:
        ds = [d["diff"] for d in deriva]
        out["deriva_2026"] = {
            "n": len(deriva),
            "diff_media": round(sum(ds) / len(ds), 2),
            "max_subida": sorted(deriva, key=lambda x: -x["diff"])[:6],
            "max_bajada": sorted(deriva, key=lambda x: x["diff"])[:6],
        }

    # --- D5: ligas pobres en cobertura (muestra) -----------------------------
    pobres = []
    for fname in ("AGO-L1-2018-19.json", "ALB-L1-2014-15.json", "AND-L1-2018-19.json"):
        pack = _carga(fname)
        if pack is None:
            continue
        tot = hit = 0
        maxh = 0
        for club in pack.get("clubs", []):
            for pl in club.get("squad", []):
                tot += 1
                src = pl["pcf"].get("attributes_source")
                if src != "heuristica":
                    hit += 1
                else:
                    maxh = max(maxh, pl["pcf"]["media"])
        pobres.append({"pack": fname, "jugadores": tot, "con_fifa": hit,
                       "max_heuristica": maxh})
    out["ligas_pobres"] = pobres
    return out


def parte_e():
    """Deriva de composición squads_enriched (9 dic) vs packs servidos."""
    if not SQUADS.exists():
        return {"error": "squads_enriched.json no existe"}
    squads = json.loads(SQUADS.read_text(encoding="utf-8"))
    out = []
    for key, fname in (("ESP-LL|2000-01", "ESP-LL-2000-01.json"),
                       ("ESP-LL|2024-25", "ESP-LL-2024-25.json"),
                       ("ITA-SA|2000-01", "ITA-SA-2000-01.json")):
        season = squads["seasons"].get(key)
        pack = _carga(fname)
        if season is None or pack is None:
            out.append({"liga": key, "error": "ausente en una de las dos fuentes"})
            continue
        enr = {}
        for club in season["clubs"]:
            enr[club["club_wikipedia_title"]] = {p["name"] for p in club["squad"]}
        diffs = []
        for club in pack.get("clubs", []):
            t = club["club_wikipedia_title"]
            pk = {p["name"] for p in club["squad"]}
            if t not in enr:
                diffs.append({"club": t, "error": "no está en enriched"})
                continue
            solo_pack = pk - enr[t]
            solo_enr = enr[t] - pk
            if solo_pack or solo_enr:
                diffs.append({"club": t, "solo_en_pack": sorted(solo_pack)[:4],
                              "solo_en_enriched": sorted(solo_enr)[:4],
                              "n_diff": len(solo_pack) + len(solo_enr)})
        out.append({"liga": key, "clubes_con_deriva": len(diffs), "detalle": diffs[:6]})
    return {"muestra": out}


def main():
    sys.stdout.reconfigure(errors="replace")
    print("[inventario] cargando índice SoFIFA...")
    idx = sofifa_import.load_index()
    print(f"[inventario] índice: {idx.stats['players']} jugadores, "
          f"{idx.stats['measurements']} mediciones")

    print("[inventario] A: cobertura por era en packs servidos...")
    a = parte_a()
    print("[inventario] B: holdout de extrapolación (puede tardar 1-2 min)...")
    b = parte_b(idx)
    print("[inventario] C: jugadores reconocibles...")
    c = parte_c()
    print("[inventario] D: riesgos contados...")
    d = parte_d(idx)
    print("[inventario] E: higiene pipeline...")
    e = parte_e()

    inv = {"a_cobertura": a, "b_holdout": b, "c_muestras": c, "d_riesgos": d, "e_higiene": e}
    OUT.write_text(json.dumps(inv, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"[inventario] JSON completo -> {OUT}")

    print("\n===== A. COBERTURA POR ERA (packs servidos) =====")
    print(f"{'era':<10} {'grupo':<7} {'total':>6} {'sofifa':>7} {'curva':>7} {'heur':>7} {'%dir':>5} {'%cur':>5} {'%heu':>5}")
    for k, v in sorted(a["cobertura"].items()):
        e, grp = k.split("|")
        if grp != "total":
            continue
        print(f"{e:<10} {grp:<7} {v['total']:>6} {v.get('sofifa',0):>7} {v.get('sofifa_curva',0):>7} "
              f"{v.get('heuristica',0):>7} {v['pct_sofifa']:>4}% {v['pct_curva']:>4}% {v['pct_heur']:>4}%")
    print("\n-- split big5/resto (% directa / % curva / % heurística) --")
    for k, v in sorted(a["cobertura"].items()):
        e, grp = k.split("|")
        if grp == "total":
            continue
        print(f"{e:<10} {grp:<7} n={v['total']:>6}  {v['pct_sofifa']:>4}% / {v['pct_curva']:>4}% / {v['pct_heur']:>4}%")
    print("\n-- cola heurística por era (contrato: max <= 80) --")
    for e, v in sorted(a["cola_heuristica"].items()):
        print(f"  {e}: max={v['max_heur']} p95={v['p95_heur']} n={v['n']}")

    print("\n===== B. ERROR DE EXTRAPOLACIÓN (holdout era densa FIFA 15-23) =====")
    print(f"estimaciones: {b['estimaciones']} (saltadas: {b['saltadas']})")
    for k, v in sorted(b["error_por_distancia"].items()):
        print(f"  {k:<14} n={v['n']:>5}  MAE={v['mae']:>4}  sesgo={v['sesgo']:>5}  p90abs={v['p90_abs']:>4}")

    print("\n===== C. JUGADORES RECONOCIBLES (pack servido) =====")
    for c2 in c["jugadores"]:
        if "error" in c2:
            print(f"  {c2['pack']}: {c2['error']}")
        else:
            print(f"  {c2['pack']:<8} {c2['jugador']:<28} {str(c2['club'])[:24]:<24} "
                  f"edad={c2['edad']} media={c2['media']} pot={c2['pot']} src={c2['src']}")
    for t in c["top_2026"]:
        print(f"\n  top medias {t['pack']}:")
        for media, nm, edad, src in t["top10"]:
            print(f"    {media} {nm} (edad {edad}, {src})")

    print("\n===== D. RIESGOS =====")
    d1 = d["distancias_pre2004"]
    print(f"distancias pre-2004: {d1['curva_total']} curva, histograma {d1['histograma_distancia']}, sin rematch {d1['sin_rematch']}")
    for x in d1["ejemplos_dist5plus"][:6]:
        print(f"  dist>={x['dist']}: {x['jugador']} media={x['media']} edad={x['edad']} ({x['pack']})")
    d2 = d["fc25_potential"]
    print(f"FC25: {d2['sin_potential']}/{d2['mediciones_v25']} mediciones sin potential; "
          f"diff real(FC26)-asignado media = {d2['diff_media_real_menos_asignado']} en {d2['comparables_con_fc26']} comparables")
    for x in d2["ejemplos_mayor_deficit"][:5]:
        print(f"  {x['nombre']}: asignado {x['pot_asignado']} vs real FC26 {x['pot_real_fc26']} (ovr25 {x['ovr25']}, edad {x['edad25']})")
    d3 = d["residuo_solo_fc25_sin_dob"]
    print(f"residuo solo-FC25 sin dob: {d3['n']} — ejemplos: {', '.join(d3['ejemplos'][:6])}")
    if "deriva_2026" in d:
        d4 = d["deriva_2026"]
        print(f"deriva 2026/27 vs FC26: n={d4['n']} diff media {d4['diff_media']}")
        print("  mayores subidas:")
        for x in d4["max_subida"][:4]:
            print(f"    +{x['diff']} {x['jugador']} pack={x['media_pack']} fc26={x['ovr_fc26']} edad={x['edad']}")
        print("  mayores bajadas:")
        for x in d4["max_bajada"][:4]:
            print(f"    {x['diff']} {x['jugador']} pack={x['media_pack']} fc26={x['ovr_fc26']} edad={x['edad']}")
    for p in d["ligas_pobres"]:
        print(f"liga pobre {p['pack']}: {p['con_fifa']}/{p['jugadores']} con FIFA, max heurística {p['max_heuristica']}")

    print("\n===== E. HIGIENE PIPELINE =====")
    for m in e.get("muestra", []):
        print(f"  {m.get('liga')}: clubes con deriva = {m.get('clubes_con_deriva', '?')}")
        for dt in (m.get("detalle") or [])[:3]:
            print(f"    {dt}")


if __name__ == "__main__":
    main()
