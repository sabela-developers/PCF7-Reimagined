#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Verificador del slice I.11 (fusión de identidades duplicadas).

Compara el índice de producción actual contra el estado pre-I.11,
reconstruido en memoria desactivando la fusión con la variable de entorno
PCF_NO_DUPMERGE=1 (misma filosofía que verificar_solidespoke_i9.py — sin
baseline binaria no versionada):

  1. Volumen exacto contra la predicción del censo
     (medir_identidades_duplicadas.json): grupos y pids absorbidos.
  2. CONTROL NEGATIVO DE NO-FUSIÓN: los gemelos da Silva (Rafael 189681 /
     Fábio 189680) y los gemelos Romero (Ángel 220332 / Óscar 220334)
     conservan sus dos pids con las carreras intactas; Vitor Roque
     (276589) intacto. Los jugadores fuera de los grupos quedan bit a bit.
  3. Ancla positiva: el pid 139953 ('Ivica Olic' ASCII) ya no existe y el
     canónico 148138 tiene la medición de FIFA 05 (ovr 74) incorporada con
     la carrera completa v5-v17 sin huecos.
  4. Conservación exacta por grupo: cada medición del índice post es
     idéntica a una de las fuentes pre del mismo grupo (jamás valores
     inventados); las únicas pérdidas son los conflictos intra-versión
     resueltos; nada fuera de los grupos cambia.
  5. Rescate del join: 'Ivica Olić' dob 1979-09-14 joina al canónico
     (pre-I.11 caía en ambiguo_nombre — 19 filas de pack a heurística);
     los gemelos da Silva siguen joinando a sus pids correctos y
     DISTINTOS (la fusión no se llevó a nadie por delante); Vitor Roque
     sigue en su pid.
  6. Barrido completo de claves reales de plantilla (la validación honesta
     de «la cobertura no sube a costa de falsos positivos»): ninguna clave
     migra a un pid ajeno a su propio grupo ni pierde el join.

Uso: `python tools/db/verificar_identidades_i11.py` — exit 0 si todo cuadra.
"""
import json
import os
import sys
from pathlib import Path

sys.stdout.reconfigure(errors="replace")

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from sofifa_import import load_index  # noqa: E402

failures = []


def check(cond, msg):
    print(("  OK  " if cond else " FALLO ") + msg)
    if not cond:
        failures.append(msg)


def load_sin_merge():
    os.environ["PCF_NO_DUPMERGE"] = "1"
    try:
        return load_index(force=True)
    finally:
        del os.environ["PCF_NO_DUPMERGE"]


def meas_of(idx):
    return {pid: {v: (m.get("ovr"), m.get("pot")) for v, m in pm.meas.items()}
            for pid, pm in idx.players.items()}


def main():
    print("[i11] cargando índice pre-I.11 (fusión desactivada en memoria)...")
    idx_prev = load_sin_merge()
    print("[i11] cargando índice de producción (post-I.11)...")
    idx = load_index(force=True)
    s = idx.stats

    print("[i11] 1. volumen contra la predicción del censo...")
    censo = json.loads((HERE / "medir_identidades_duplicadas.json").read_text(encoding="utf-8"))
    esperado_pares = censo["impacto_a"]["pares"]
    esperado_grupos = censo["impacto_a"]["grupos"]["n"]
    print(f"      censo: {esperado_pares} pares / {esperado_grupos} grupos; "
          f"implementación: {s.get('dup_grupos')} grupos, "
          f"{s.get('dup_pids_absorbidos')} absorbidos, "
          f"{s.get('dup_meas_conflictos')} conflictos intra-versión")
    check(s.get("dup_grupos") == esperado_grupos,
          f"grupos fusionados == predicción del censo ({esperado_grupos}): {s.get('dup_grupos')}")
    # 163 grupos de tamaño 2 absorben 1 pid; el de tamaño 3 absorbe 2 — en
    # total tantos absorbidos como pares aprobados (grafo sin ciclos)
    check(s.get("dup_pids_absorbidos") == esperado_pares,
          f"pids absorbidos == pares del censo ({esperado_pares}): {s.get('dup_pids_absorbidos')}")
    check(s.get("dup_grupos_degradados", 0) == 1,
          f"el grupo transitivo contaminado se degrada entero (1): {s.get('dup_grupos_degradados')}")
    detalle = {int(k): v for k, v in (s.get("dup_detalle") or {}).items()}
    afectados = set(detalle) | {x for v in detalle.values() for x in v}
    check(len(afectados) == censo["impacto_a"]["pids"],
          f"pids afectados == predicción del censo ({censo['impacto_a']['pids']}): {len(afectados)}")

    print("[i11] 2. control negativo de no-fusión...")
    for pid, nombre in ((189681, "Rafael da Silva"), (189680, "Fábio da Silva"),
                        (220332, "Ángel Romero"), (220334, "Óscar Romero"),
                        (276589, "Vitor Roque")):
        pm_pre, pm_post = idx_prev.players.get(pid), idx.players.get(pid)
        intacto = (pm_post is not None and pm_pre is not None
                   and pid not in afectados
                   and sorted(pm_post.meas) == sorted(pm_pre.meas)
                   and all(pm_post.meas[v].get("ovr") == pm_pre.meas[v].get("ovr")
                           for v in pm_pre.meas))
        check(intacto, f"{nombre} (pid {pid}) conserva su pid y su carrera intactos")

    print("[i11] 3. ancla positiva Ivica Olić...")
    check(139953 not in idx.players, "el pid 139953 ('Ivica Olic' ASCII) fue absorbido")
    pm = idx.players.get(148138)
    check(pm is not None and 5 in pm.meas,
          "el canónico 148138 incorpora la medición de FIFA 05")
    if pm is not None and 5 in pm.meas:
        check(pm.meas[5].get("ovr") == 74,
              f"ovr v5 del canónico == 74 (la medición huérfana real): {pm.meas[5].get('ovr')}")
        versiones = sorted(pm.meas)
        check(versiones == list(range(5, 18)),
              f"carrera Olić completa v5-v17 sin huecos: {versiones}")

    print("[i11] 4. conservación exacta y control bit a bit...")
    pre = meas_of(idx_prev)
    post = meas_of(idx)
    absorbidos = {pid for pid in pre if pid not in post}
    esperados_abs = {x for v in detalle.values() for x in v}
    check(absorbidos == esperados_abs,
          f"los pids eliminados son exactamente los absorbidos registrados ({len(absorbidos)})")
    # bit a bit fuera de los grupos
    tocados_fuera = 0
    for pid in pre:
        if pid in afectados or pid not in post:
            continue
        if post[pid] != pre[pid]:
            tocados_fuera += 1
    check(tocados_fuera == 0,
          f"ningún jugador fuera de los grupos cambió una medición ({tocados_fuera})")
    # dentro de los grupos: cada medición post es idéntica a una fuente pre
    # del propio grupo; conservación del conteo global
    inventadas = 0
    for canon, abs_list in detalle.items():
        fuentes = dict(pre.get(canon, {}))
        for a in abs_list:
            fuentes.update({f"{a}:{v}": val for v, val in pre.get(a, {}).items()})
        vals_pre = set(fuentes.values()) | set(pre.get(canon, {}).values())
        for v, val in post.get(canon, {}).items():
            if val not in vals_pre:
                inventadas += 1
    check(inventadas == 0,
          f"toda medición fusionada es idéntica a una fuente real (inventadas: {inventadas})")
    n_pre = sum(len(v) for v in pre.values())
    n_post = sum(len(v) for v in post.values())
    check(n_pre - n_post == s.get("dup_meas_conflictos"),
          f"conservación del conteo: {n_pre} - {n_post} = {n_pre - n_post} "
          f"== conflictos resueltos ({s.get('dup_meas_conflictos')}) — "
          "solo se pierde lo pisado en solapes")
    # ganancia neta de carreras: versiones en los canónicos que no tenían
    canonicos_ganancia = sum(
        len(set(post[c]) - set(pre.get(c, {}))) for c in detalle if c in post)
    check(canonicos_ganancia > 150,
          f"las carreras canónicas incorporan las mediciones huérfanas (+{canonicos_ganancia})")

    print("[i11] 5. rescate del join y no-regresión en sondas dirigidas...")
    pm_hit, method = idx.match("Ivica Olić", "1979-09-14")
    check(pm_hit is not None and pm_hit.pid == 148138,
          f"Ivica Olić 1979-09-14 joina al canónico (método {method}): "
          f"{pm_hit.pid if pm_hit else 'sin join'}")
    pm_pre_hit, method_pre = idx_prev.match("Ivica Olić", "1979-09-14")
    check(pm_pre_hit is None,
          f"pre-I.11 el mismo join fallaba (método {method_pre}) — el rescate es real")
    pm_r, _ = idx.match("Rafael Pereira da Silva", "1990-07-09")
    pm_f, _ = idx.match("Fábio Pereira da Silva", "1990-07-09")
    check(pm_r is not None and pm_r.pid == 189681 and pm_f is not None and pm_f.pid == 189680,
          "los gemelos da Silva joinan a sus pids correctos y distintos")
    pm_v, _ = idx.match("Vitor Roque", "2005-02-28")
    check(pm_v is not None and pm_v.pid == 276589,
          f"Vitor Roque joina a su pid correcto: {pm_v.pid if pm_v else 'sin join'}")

    print("[i11] 6. barrido completo de claves reales (cobertura sin falsos positivos)...")
    squads = json.loads((HERE / "squads_enriched.json").read_text(encoding="utf-8"))
    claves = {}
    for skey, season in squads["seasons"].items():
        for club in season["clubs"]:
            for pl in club.get("squad", []):
                key = (pl.get("name", ""), (pl.get("birth_date") or "")[:10])
                claves[key] = claves.get(key, 0) + 1
    print(f"      claves únicas: {len(claves)} — casando pre y post...")
    empeora, rescate, migra_grupo, raras = [], [], [], []
    grupo_de = {}
    for canon, abs_list in detalle.items():
        grupo_de[canon] = canon
        for a in abs_list:
            grupo_de[a] = canon
    for (name, dob), nrows in claves.items():
        pm1, m1 = idx_prev.match(name, dob or None)
        pm2, m2 = idx.match(name, dob or None)
        pid1 = pm1.pid if pm1 else None
        pid2 = pm2.pid if pm2 else None
        if pid1 == pid2:
            continue
        if pid1 is None and pid2 is not None:
            rescate.append((name, dob, pid2, m1, m2))
        elif pid1 is not None and pid2 is None:
            empeora.append((name, dob, pid1, m1, m2))
        elif pid1 is not None and pid2 is not None:
            if grupo_de.get(pid1) == pid2:
                migra_grupo.append((name, dob, pid1, pid2))
            else:
                raras.append((name, dob, pid1, pid2, m1, m2))
    print(f"      migraciones dentro del propio grupo: {len(migra_grupo)}; "
          f"rescates (sin join -> join): {len(rescate)}")
    for x in (empeora + raras)[:6]:
        print(f"      SOSPECHA: {x}")
    check(not empeora, f"ninguna clave pierde el join ({len(empeora)})")
    check(not raras, f"ninguna clave migra a un pid ajeno a su grupo ({len(raras)})")
    check(len(rescate) >= 40,
          f"el rescate de joins rotos muerde (>=40 claves, cota inferior "
          f"del censo 54): {len(rescate)}")
    # las claves que joinaban a un pid ABSORBIDO migran al canónico — el
    # censo predijo 53 claves sobre pids afectados contando canónicos (que
    # no migran: su pid no cambia), así que no hay cota independiente del
    # censo para el subconjunto absorbido; el invariante exigible es que
    # existan migraciones (los fragmentos tenían presencia real en packs)
    check(len(migra_grupo) > 0,
          f"las claves de los fragmentos migran al canónico: {len(migra_grupo)}")

    print(f"\n[i11] {'TODO OK' if not failures else f'{len(failures)} FALLOS'}")
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
