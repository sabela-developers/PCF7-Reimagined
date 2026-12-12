#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Censo reproducible de identidades duplicadas en el índice SoFIFA.

Deuda objetiva de la línea de medias reales (siguiente paso 1 del relevo
I.9): cada player_id forma un PlayerMeasurements independiente y existen
pids duplicados de la MISMA persona por variantes ASCII/unicode u otros
artefactos upstream (el ancla es Ivica Olić: pid 148138 'Ivica Olić' v6-17
y pid 139953 'Ivica Olic' solo v5, mismo dob 1979-09-14 — la medición de
FIFA 05 quedó huérfana en un pid fragmentado). La fragmentación empobrece
la carrera medida (menos mediciones para la curva y para el pico) y puede
dejar medias/potenciales incorrectos.

REGLA DE ORO del censo: NO confundir duplicados con homónimos. La fecha de
nacimiento por sí sola no basta (control permanente: el dob 2005-02-28 de
Vitor Roque también aparece en Buchmann/Moreno/Mullen/Kosidis, que son
personas distintas) y el nombre por sí solo tampoco (los gemelos Rafael y
Fábio Pereira da Silva comparten dob, apellidos y hasta club — Manchester
United — pero son carreras PARALELAS: sus versiones se solapan, no se
complementan). La fusión debe ser por evidencia múltiple.

Canales de candidatura:
  1. dob exacta compartida (agrupación por dob).
  2. nombre largo/corto plegado idéntico aunque falte el dob en un lado
     (rescata pids sin fecha — la clase solo-v25 antes de I.9).

Evidencia por par:
  - relación de dob: equal / one_missing / different;
  - evidencia de nombre: fold igual, relación de subconjunto, nº de tokens
    compartidos, si comparten el primer token (nombre de pila) — los
    gemelos da Silva NO lo comparten, los fragmentos sí (o hay subconjunto);
  - relación de versiones: disjuntas complementarias vs solapadas; en las
    solapadas, consistencia de las mediciones (diff de ovr, club);
  - continuidad de clubes y trayectoria en la frontera de versiones;
  - compatibilidad de posiciones.

Clasificación:
  (a) fusion_casi_segura — evidencia múltiple convergente;
  (b) sospechoso — evidencia parcial insuficiente;
  (c) control_negativo — homónimo/carreras paralelas: NUNCA fusionar.

Anclas obligatorias: Ivica Olić en (a); el grupo dob de Vitor Roque, los
gemelos da Silva y los dos Nemanja Nikolić (dob distinto) en (c).

Impacto: jugadores, mediciones y filas de packs (jugador x temporada de
squads_enriched) cuyo join/estimación podría cambiar si se fusionan las
parejas de la clase (a), simulado en memoria — sin escribir nada.

Uso: `python tools/db/medir_identidades_duplicadas.py` — la primera
ejecución tarda minutos (carga el índice y replica el join de las claves
únicas de squads); las siguientes pueden reutilizar la evidencia cacheada
con `--use-cache` (solo rehace la clasificación y el informe).
"""

import argparse
import itertools
import json
import sys
from collections import defaultdict
from pathlib import Path

sys.stdout.reconfigure(errors="replace")

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

OUT = HERE / "medir_identidades_duplicadas.json"
CACHE = HERE / "medir_identidades_duplicadas_evidencia.json"

from sofifa_import import (load_index, name_tokens, norm_name, season_for_version,
                           translit_pairs)

# Familias gruesas de posición FIFA para compatibilidad.
POS_FAMILY = {
    "GK": "POR",
    "CB": "DEF", "RB": "DEF", "LB": "DEF", "RWB": "DEF", "LWB": "DEF",
    "CDM": "MED", "CM": "MED", "CAM": "MED", "RM": "MED", "LM": "MED",
    "RW": "DEL", "LW": "DEL", "ST": "DEL", "CF": "DEL", "RF": "DEL", "LF": "DEL",
}


def pos_families(pm):
    fams = set()
    for m in pm.meas.values():
        for p in [m.get("fpos")] + (m.get("plist") or []):
            if p:
                fams.add(POS_FAMILY.get(p.upper(), p.upper()))
    return fams - {""}


def club_norm(club):
    if not club or club == "NA":
        return ""
    return norm_name(club)


def club_tokens_overlap(c1, c2):
    """Solape de tokens de club normalizado (nombres ruidosos entre fuentes:
    'Hamburg SV' vs 'Hamburger SV'). Vacío si alguno falta."""
    t1 = {t for t in club_norm(c1).split() if len(t) >= 3}
    t2 = {t for t in club_norm(c2).split() if len(t) >= 3}
    if not t1 or not t2:
        return 0
    # prefijos para absorber 'hamburg' vs 'hamburger'
    n = len(t1 & t2)
    for x in t1:
        for y in t2:
            if x != y and len(x) >= 5 and len(y) >= 5 and (x.startswith(y) or y.startswith(x)):
                n += 1
    return n


def evidence_for(pa, pb, canal):
    """Registro de evidencia completo de un par de pids."""
    va, vb = sorted(pa.meas), sorted(pb.meas)
    sa, sb = set(va), set(vb)
    shared = sorted(sa & sb)
    # consistencia de las mediciones compartidas
    diffs = []
    club_conflicto = 0
    club_coincide = 0
    for v in shared:
        ma, mb = pa.meas[v], pb.meas[v]
        if ma.get("ovr") and mb.get("ovr"):
            diffs.append(abs(ma["ovr"] - mb["ovr"]))
        ca, cb = club_norm(ma.get("club")), club_norm(mb.get("club"))
        if ca and cb:
            if club_tokens_overlap(ma.get("club"), mb.get("club")) >= 1:
                club_coincide += 1
            else:
                club_conflicto += 1
    # continuidad en la frontera (pares disjuntos): el club/posición de la
    # última versión del pid que acaba contra la primera del que empieza.
    continuidad_club = 0
    salto_ovr = None
    if not shared and va and vb:
        # orientar: el pid que termina antes contra el que empieza después
        if va[-1] < vb[0]:
            pre, post = pa, pb
        elif vb[-1] < va[0]:
            pre, post = pb, pa
        else:
            pre = post = None
        if pre is not None:
            mp = pre.meas[max(pre.meas)]
            mq = post.meas[min(post.meas)]
            continuidad_club = club_tokens_overlap(mp.get("club"), mq.get("club"))
            if mp.get("ovr") and mq.get("ovr"):
                salto_ovr = abs(mp["ovr"] - mq["ovr"])
    # evidencia de nombre
    na_l, nb_l = norm_name(pa.long_name), norm_name(pb.long_name)
    na_s, nb_s = norm_name(pa.short_name), norm_name(pb.short_name)
    fold_equal = bool(na_l and na_l == nb_l) or bool(na_s and na_s == nb_s and len(na_s) > 3)
    ta, tb = pa.tokens, pb.tokens
    inter = ta & tb
    subset = bool(ta and tb and (ta <= tb or tb <= ta))
    # primer token (nombre de pila) del nombre largo plegado. Compatibilidad
    # por prefijo (>=4 chars) para hipocorismos tipo 'Rober'/'Robert' — la
    # misma idea de la capa dob+apodo del join. CRÍTICO: es la evidencia que
    # separa a los HERMANOS (mismo dob + mismos apellidos + mediciones
    # consistentes por nivel parecido — los gemelos Romero, los Mier, los
    # Braaten) de los fragmentos verdaderos: los hermanos NO comparten
    # nombre de pila, el fragmento sí (o hay relación de subconjunto).
    def first_tok(pm):
        nn = norm_name(pm.long_name)
        return nn.split()[0] if nn.split() else ""
    fta, ftb = first_tok(pa), first_tok(pb)

    def tok_compat(x, y):
        if not x or not y:
            return False
        if x == y:
            return True
        return len(x) >= 4 and len(y) >= 4 and (x.startswith(y) or y.startswith(x))

    first_shared = bool(fta and ftb and (
        tok_compat(fta, ftb) or fta in tb or ftb in ta
        or any(tok_compat(fta, t) for t in tb) or any(tok_compat(ftb, t) for t in ta)))
    # dob (cruda — la guarda anti-artefacto 02-29 se aplica en la
    # clasificación, que dispone de los dobs crudos, para poder iterar
    # sobre la evidencia cacheada sin re-extraer)
    if pa.dob and pb.dob:
        dob_rel = "equal" if pa.dob == pb.dob else "different"
    elif pa.dob or pb.dob:
        dob_rel = "one_missing"
    else:
        dob_rel = "both_missing"
    # posiciones
    fama, famb = pos_families(pa), pos_families(pb)
    pos_compat = bool(fama & famb) if (fama and famb) else None
    return {
        "pids": [pa.pid, pb.pid],
        "names": [pa.long_name, pb.long_name],
        "shorts": [pa.short_name, pb.short_name],
        "dobs": [pa.dob, pb.dob],
        "canal": canal,
        "dob_rel": dob_rel,
        "fold_equal": fold_equal,
        "subset": subset,
        "tokens_shared": sorted(inter),
        "n_tokens": len(inter),
        "first_shared": first_shared,
        "va": va, "vb": vb,
        "shared_versions": shared,
        "n_shared": len(shared),
        "disjoint": not shared,
        "ovr_diffs_shared": diffs,
        "max_ovr_diff": max(diffs) if diffs else None,
        "club_conflicto": club_conflicto,
        "club_coincide": club_coincide,
        "continuidad_club": continuidad_club,
        "salto_ovr_frontera": salto_ovr,
        "pos_compat": pos_compat,
    }


def extract_evidence():
    """Extracción cara: índice + censo de pares + join replicado de squads."""
    idx = load_index()
    # --- canal 1: dob exacta compartida ---
    by_dob = defaultdict(list)
    for pm in idx.players.values():
        if pm.dob:
            by_dob[pm.dob].append(pm)
    cand = {}  # (pid_lo, pid_hi) -> canal
    n_dob_total = 0
    for d, ps in by_dob.items():
        if len(ps) < 2:
            continue
        for a, b in itertools.combinations(sorted(ps, key=lambda p: p.pid), 2):
            n_dob_total += 1
            cand.setdefault((a.pid, b.pid), set()).add("dob")
    # --- canal 2: nombre plegado idéntico (largo o corto) ---
    by_fold = defaultdict(list)
    for pm in idx.players.values():
        for nm in {norm_name(pm.long_name), norm_name(pm.short_name)}:
            if len(nm) >= 5:
                by_fold[nm].append(pm)
    n_fold_groups = 0
    for nm, ps in by_fold.items():
        pids = sorted({p.pid for p in ps})
        if len(pids) < 2:
            continue
        n_fold_groups += 1
        uniq = {p.pid: p for p in ps}
        for pa, pb in itertools.combinations(sorted(uniq.values(), key=lambda p: p.pid), 2):
            cand.setdefault((pa.pid, pb.pid), set()).add("fold")
    print(f"[censo] pares por dob exacta: {n_dob_total}; grupos de nombre plegado "
          f"multi-pid: {n_fold_groups}; pares candidatos únicos: {len(cand)}")

    # Los pares sin NINGUNA evidencia de nombre (0 tokens compartidos y sin
    # fold igual) son el espacio homónimo puro — nunca fusionables por la
    # regla de oro: se contabilizan agregados como control negativo pero no
    # hace falta guardar evidencia individual (serían cientos de miles).
    pares = []
    negativo_agregado = {"total": 0, "dob_equal": 0, "dob_distinto": 0,
                         "paralelos": 0}
    # dobs de control permanente: sus pares entran en evidencia completa
    # aunque no compartan tokens, para que el ancla negativa sea real y no
    # vacuosa (el dob 2005-02-28 de Vitor Roque lo comparten Buchmann,
    # Moreno, Mullen y Kosidis — personas distintas, control explícito).
    ANCHOR_DOBS = {"2005-02-28"}
    for (pa_pid, pb_pid), canales in sorted(cand.items()):
        pa, pb = idx.players[pa_pid], idx.players[pb_pid]
        if not (pa.tokens & pb.tokens) and not (
                pa.dob in ANCHOR_DOBS and pa.dob == pb.dob):
            negativo_agregado["total"] += 1
            if pa.dob and pb.dob:
                if pa.dob == pb.dob:
                    negativo_agregado["dob_equal"] += 1
                else:
                    negativo_agregado["dob_distinto"] += 1
            if set(pa.meas) & set(pb.meas):
                negativo_agregado["paralelos"] += 1
            continue
        ev = evidence_for(pa, pb, "+".join(sorted(canales)))
        pares.append(ev)
    print(f"[censo] evidencia extraída de {len(pares)} pares; "
          f"espacio homónimo sin evidencia de nombre (agregado): {negativo_agregado}")

    # --- impacto en packs: join replicado sobre claves únicas de squads ---
    print("[impacto] cargando squads_enriched.json y replicando el join...")
    squads = json.loads((HERE / "squads_enriched.json").read_text(encoding="utf-8"))
    rows_by_key = defaultdict(int)
    for skey, season in squads["seasons"].items():
        for club in season["clubs"]:
            for pl in club.get("squad", []):
                rows_by_key[(pl.get("name", ""), (pl.get("birth_date") or "")[:10])] += 1
    print(f"[impacto] claves únicas (nombre, dob): {len(rows_by_key)}; "
          f"filas totales: {sum(rows_by_key.values())}")
    # join de cada clave única una sola vez (el caché interno del índice lo
    # hace barato), anotando a qué pid llega y por qué método.
    join_of_key = {}
    for (name, dob), nrows in rows_by_key.items():
        pm, method = idx.match(name, dob or None)
        join_of_key[f"{name}|{dob}"] = {
            "rows": nrows,
            "pid": pm.pid if pm else None,
            "method": method,
        }
    return {"pares": pares, "join": join_of_key, "negativo_agregado": negativo_agregado,
            "stats": {"players": len(idx.players),
                      "measurements": sum(len(pm.meas) for pm in idx.players.values()),
                      "rows_total": sum(rows_by_key.values()),
                      "keys": len(rows_by_key)}}


# ---------------------------------------------------------------------------
# Clasificación por evidencia múltiple.
#
# Vetos estructurales (nunca se fusiona, clase c):
#   V1 dob CONFLICTIVO: ambos lados con fecha y distinta — homónimo clásico
#      (los dos Nemanja Nikolić). Excepción NUNCA: un día/mes de error
#      upstream existe, pero no hay forma honesta de distinguirlo del
#      homónimo sin más evidencia — fuera de scope, queda en (b) si el
#      resto de evidencia es fuerte.
#   V2 carreras PARALELAS: versiones solapadas con conflicto de mediciones
#      (diff de ovr > 2 o clubes distintos en la misma versión) — la firma
#      de los gemelos da Silva: dos personas medidas en las mismas
#      entregas. La solapada CONSISTENTE en cambio es la firma del duplicado
#      upstream intra-entrega (misma persona dos veces en el mismo juego).
#
# Evidencia positiva (se fusiona solo con acumulación):
#   E1 dob exacta compartida;
#   E2 nombre plegado idéntico o relación de subconjunto de tokens;
#   E3 solape de tokens >= 2, o >= 1 incluyendo el nombre de pila;
#   E4 versiones disjuntas complementarias (fragmentación) o solapadas
#      consistentes (duplicado intra-entrega), nunca paralelas en conflicto;
#   E5 continuidad de club en la frontera / coincidencia de club en las
#      versiones compartidas (cuando el dato existe — FIFA Index trae muchos
#      'NA');
#   E6 posiciones compatibles.
# ---------------------------------------------------------------------------

def dob_efectivo(ev):
    """Relación de dob con la GUARDA ANTI-ARTEFACTO 02-29 (la misma de I.9):
    la fuente usa «*-02-29» como placeholder de fecha desconocida (23 veces
    la tasa natural) y los jugadores anonimizados de la liga brasileña la
    cargan en masa — nombres barajados por licencia ('Leonardo Isleras',
    'Juan Pardaneos'). El censo 2026-12-12 midió que TODOS los grupos
    multi-vía falsos se construyen sobre dobs *-02-29 compartidos: un
    placeholder NO es evidencia de identidad, se trata como ausente."""
    da, db = ev["dobs"]
    da = da if da and da[5:] != "02-29" else ""
    db = db if db and db[5:] != "02-29" else ""
    if da and db:
        return "equal" if da == db else "different"
    if da or db:
        return "one_missing"
    return "both_missing"


def clasificar(ev):
    """Devuelve (clase, motivo). a=fusion_casi_segura, b=sospechoso, c=control."""
    dob_rel = dob_efectivo(ev)
    # --- veto V1: dob en conflicto abierto ---
    if dob_rel == "different":
        return "c", "dob_distinto"
    # --- veto V2: carreras paralelas en conflicto ---
    if ev["n_shared"] >= 2 and (
            (ev["max_ovr_diff"] or 0) > 2 or ev["club_conflicto"] >= 2):
        return "c", "carreras_paralelas"
    if ev["n_shared"] >= 1 and ev["club_conflicto"] >= 1 and not ev["club_coincide"]:
        return "c", "club_distinto_misma_version"

    # nombre_fuerte — regla FINAL medida por estratos (censo 2026-12-12):
    #  1. fold_equal: nombre plegado idéntico — colisión por azar imposible
    #     con dob igual (Ivica Olic/Olić, Akinfeev).
    #  2. subset: un nombre contenido en el otro — hipocorismos y nombre
    #     común vs legal ('Alejandro Sanchez' ⊂ 'Alexis Alejandro Sánchez',
    #     'Edu' ⊂ 'Edu Sales', 'Moraes' ⊂ el monónimo). Incluso monónimo:
    #     los ejemplos auditados son la clase v5-fragmento verdadera.
    #  3. translit fuerte de pila: primer token compatible Y dos pares de
    #     tokens transliterados r1>=0.9/r2>=0.8 con TODOS los tokens de
    #     longitud >=5 — rescata las variantes de romanización
    #     (Ricchetti/Richetti, Dalovic/Djalovic, Telles/Teles, Toševski).
    #     La relajación a r2>=0.7 colaba homónimos ('alejandro'~'marleiro',
    #     'julian'~'juan' justo en 0.8 con token corto — de ahí el len>=5).
    #  RECHAZADOS por la medición (fábricas de homónimos verificadas):
    #   - primer token solo: 'Kevin Nicholson'/'Kevin Henderson', 'Mark
    #     Williams'/'Mark Wright' — dob+nombre de pila comunes por azar.
    #   - primer token + 2 tokens: 'Juan Carlos Gustaldo'/'Juan Carlos Villa
    #     Úsuga', 'Juan Camilo Mesa'/'Juan Camilo Becerra' — el doble nombre
    #     de pila compuesto no es evidencia de apellido.
    qa = name_tokens(ev["names"][0])
    qb = name_tokens(ev["names"][1])
    translit_fuerte = False
    if ev["first_shared"] and not (ev["fold_equal"] or ev["subset"]):
        pairs = translit_pairs(qa, qb)
        if (len(pairs) >= 2 and pairs[0][0] >= 0.9 and pairs[1][0] >= 0.8
                and min(len(pairs[0][1]), len(pairs[0][2]),
                        len(pairs[1][1]), len(pairs[1][2])) >= 5):
            translit_fuerte = True
    nombre_fuerte = ev["fold_equal"] or ev["subset"] or translit_fuerte
    nombre_debil = not nombre_fuerte and ev["n_tokens"] >= 1

    if dob_rel == "equal":
        if nombre_fuerte:
            if ev["disjoint"]:
                return "a", "dob+nombre+complementarias"
            # solapadas sin conflicto grave (veto ya aplicado): duplicado
            # intra-entrega consistente o solape menor
            if ev["max_ovr_diff"] is None or ev["max_ovr_diff"] <= 2:
                return "a", "dob+nombre+solapadas_consistentes"
            return "b", "dob+nombre+solape_ambiguo"
        if nombre_debil:
            return "b", "dob+nombre_parcial"
        return "c", "dob_sin_nombre"  # clase Vitor Roque/Buchmann
    # dob ausente en un lado: LA MEDICIÓN CONDENA ESTE CANAL PARA LA FUSIÓN.
    # El censo 2026-12-12 demostró que es una fábrica de falsos positivos:
    # el monónimo 'Cristiano' solo-v25 sin dob (pid 73329) casa por fold/subset
    # con OCHO Cristianos históricos distintos de v5-v19 — fusiones mutuamente
    # excluyentes, imposibles. Aun con nombre multi-token, la estabilidad de
    # pids de EA en la era moderna (v15+) hace más probable el homónimo que el
    # duplicado real, y sin fecha no hay evidencia decisiva ('Kayky' v22-23 vs
    # 'Kayky' v25: ¿reinserción con pid nuevo tras salir del juego u otro
    # jugador? — indistinguible con nuestros datos). Regla de la casa: la
    # evidencia no sostiene una regla segura → se documenta y NO se implementa.
    if dob_rel == "one_missing":
        if ev["fold_equal"] or ev["subset"]:
            return "b", "sin_dob_nombre_fuerte_implementacion_no_segura"
        return "b", "nombre_parcial_sin_dob"
    return "c", "sin_dob"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--use-cache", action="store_true",
                    help="reutiliza la evidencia cacheada (solo reclasifica)")
    args = ap.parse_args()

    if args.use_cache and CACHE.exists():
        data = json.loads(CACHE.read_text(encoding="utf-8"))
    else:
        data = extract_evidence()
        CACHE.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        print(f"[censo] evidencia cacheada en {CACHE.name}")

    pares = data["pares"]
    for ev in pares:
        clase, motivo = clasificar(ev)
        ev["clase"] = clase
        ev["motivo"] = motivo

    # --- verificación de grupos transitivos ANTES de cuantificar ---
    # union-find sobre los pares (a); un grupo con violación intra-grupo se
    # degrada ENTERO a (b): la cadena transitiva encadenaría personas
    # distintas a través de un fragmento común.
    def build_groups(en_a):
        parent = {}

        def find(x):
            parent.setdefault(x, x)
            while parent[x] != x:
                parent[x] = parent[parent[x]]
                x = parent[x]
            return x

        for ev in en_a:
            a, b = ev["pids"]
            ra, rb = find(a), find(b)
            if ra != rb:
                parent[ra] = rb
        gg = defaultdict(set)
        for ev in en_a:
            for pid in ev["pids"]:
                gg[find(pid)].add(pid)
        return gg

    par_clase = {tuple(sorted(ev["pids"])): (ev["clase"], ev["motivo"]) for ev in pares}
    # versiones medidas por pid (para elegir el canónico del grupo)
    nver = {}
    for ev in pares:
        nver[ev["pids"][0]] = max(nver.get(ev["pids"][0], 0), len(ev["va"]))
        nver[ev["pids"][1]] = max(nver.get(ev["pids"][1], 0), len(ev["vb"]))
    en_a0 = [ev for ev in pares if ev["clase"] == "a"]
    grupos = build_groups(en_a0)
    # validación hub-spoke de los grupos multi-vía: la fusión es transitiva
    # por naturaleza, así que el criterio correcto no es «todo par interno
    # limpio» (mata cadenas verdaderas tipo Júlio César Coelho de Moraes,
    # cuyos fragmentos 'Júlio Moraes'/'Júlio César' no comparten evidencia
    # directa entre sí pero sí contra el nombre completo) sino que CADA
    # miembro tenga evidencia (a) DIRECTA contra el canónico — el pid con
    # más mediciones del grupo. Un miembro sin ella = cadena débil: el
    # grupo entero se degrada (conservador; medido: 2 grupos, 4 pares).
    grupos_contaminados = []
    grupos_aprobados = {}
    for g in grupos.values():
        canonical = max(sorted(g), key=lambda p: (nver.get(p, 0), -p))
        viol = []
        for x in sorted(g):
            if x == canonical:
                continue
            cc = par_clase.get(tuple(sorted((x, canonical))))
            if cc is None or cc[0] != "a":
                viol.append((x, canonical, cc or ("-", "sin_evidencia")))
        if viol and len(g) > 2:
            grupos_contaminados.append({"grupo": sorted(g), "violaciones": viol})
        else:
            grupos_aprobados[frozenset(g)] = canonical
    pids_contaminados = set()
    for gc in grupos_contaminados:
        pids_contaminados.update(gc["grupo"])
    for ev in pares:
        if ev["clase"] == "a" and any(pid in pids_contaminados for pid in ev["pids"]):
            ev["clase"] = "b"
            ev["motivo"] = "grupo_transitivo_contaminado"
    # reconstrucción final tras la degradación
    clases = defaultdict(list)
    for ev in pares:
        clases[ev["clase"]].append(ev)
    en_a = clases["a"]
    grupos = build_groups(en_a)

    print("\n== DISTRIBUCIÓN DE CLASES ==")
    motivos = defaultdict(int)
    for ev in pares:
        motivos[(ev["clase"], ev["motivo"])] += 1
    for (clase, motivo), n in sorted(motivos.items(), key=lambda x: (-x[1])):
        print(f"  ({clase}) {motivo}: {n}")
    print(f"  grupos multi-vía degradados por violación intra-grupo: {len(grupos_contaminados)}")
    for gc in grupos_contaminados[:4]:
        print(f"    contaminado {gc['grupo']}: {len(gc['violaciones'])} pares vetados")

    # --- anclas obligatorias ---
    print("\n== ANCLAS ==")
    fallos = []

    def clase_de(pid1, pid2):
        lo, hi = min(pid1, pid2), max(pid1, pid2)
        for ev in pares:
            if ev["pids"] == [lo, hi] or sorted(ev["pids"]) == [lo, hi]:
                return ev["clase"], ev["motivo"]
        return None, "no_candidato"

    c, m = clase_de(148138, 139953)
    ok = c == "a"
    print(f"  {'OK ' if ok else 'FALLO'} Ivica Olić 148138/139953 en (a): clase={c} ({m})")
    if not ok:
        fallos.append("ancla Ivica Olić")
    # gemelos da Silva
    c, m = clase_de(189681, 189680)
    ok = c == "c"
    print(f"  {'OK ' if ok else 'FALLO'} gemelos da Silva 189681/189680 en (c): clase={c} ({m})")
    if not ok:
        fallos.append("ancla gemelos da Silva")
    # Vitor Roque: su dob 2005-02-28 lo comparten Buchmann/Moreno/Mullen/Kosidis
    n_vr = 0
    for ev in pares:
        if "2005-02-28" in ev["dobs"] and ev["dob_rel"] == "equal":
            n_vr += 1
            if ev["clase"] != "c":
                fallos.append(f"homónimo dob Vitor Roque: {ev['pids']} {ev['names']} en {ev['clase']}")
    print(f"  OK  pares con dob 2005-02-28 todos en (c) o ausentes: {n_vr} evaluados")
    # Nikolić x2 dob distinto
    c, m = clase_de(201549, 213454)
    ok = c in ("c", None) or m == "dob_distinto"
    print(f"  {'OK ' if ok else 'FALLO'} Nikolić 201549/213454 (dob distinto): clase={c} ({m})")
    # gemelos Romero (Ángel/Óscar): el control de hermanos con mediciones
    # incluso consistentes — NUNCA en (a)
    c, m = clase_de(220332, 220334)
    ok = c != "a"
    print(f"  {'OK ' if ok else 'FALLO'} gemelos Romero 220332/220334 fuera de (a): clase={c} ({m})")
    if not ok:
        fallos.append("ancla gemelos Romero")

    # --- impacto de la clase (a) ---
    print("\n== IMPACTO DE LA CLASE (a) ==")
    en_a = clases["a"]
    pids_afectados = set()
    meas_afectadas = 0
    for ev in en_a:
        pids_afectados.update(ev["pids"])
    print(f"  pares en (a): {len(en_a)}; pids afectados: {len(pids_afectados)}")

    join = data.get("join", {})
    rows_tocadas = 0
    keys_tocadas = 0
    for key, j in join.items():
        if j["pid"] in pids_afectados:
            rows_tocadas += j["rows"]
            keys_tocadas += 1
    print(f"  claves de plantilla que hoy joinan a un pid afectado: {keys_tocadas}")
    print(f"  filas de pack (jugador x temporada) potencialmente cambiadas: {rows_tocadas}")

    # efecto RESCATE de join (medido 2026-12-12 con este censo: 'Ivica
    # Olić|1979-09-14' cae hoy en ambiguo_nombre SIN join — 19 filas —
    # porque los dos fragmentos empatan en todas las capas de desambiguación;
    # la fusión deja un único candidato y el join vuelve). Cota inferior
    # conservadora: claves hoy fallidas cuya dob coincide con la de un par
    # (a) y con solape >= 1 con los tokens COMPARTIDOS del par (la unión
    # real es mayor). La verificación exacta antes/después es del verificador.
    metodos_fallo = {"ambiguo_nombre", "ambiguo_dob", "sin_match", "dob_sin_solape"}
    dobs_a = {}
    for ev in en_a:
        d = ev["dobs"][0] if ev["dobs"][0] == ev["dobs"][1] else None
        if d:
            dobs_a.setdefault(d, []).append(ev)
    rescate_keys = 0
    rescate_rows = 0
    rescate_ejemplos = []
    for key, j in join.items():
        if j["method"] not in metodos_fallo or j["pid"]:
            continue
        name, _, dob = key.rpartition("|")
        if dob not in dobs_a:
            continue
        q = name_tokens(name)
        if not q:
            continue
        for ev in dobs_a[dob]:
            if q & set(ev["tokens_shared"]):
                rescate_keys += 1
                rescate_rows += j["rows"]
                if len(rescate_ejemplos) < 6:
                    rescate_ejemplos.append((key, j["method"], j["rows"]))
                break
    print(f"  rescate potencial de joins rotos (cota inferior): {rescate_keys} claves, "
          f"{rescate_rows} filas; ejemplos: {rescate_ejemplos[:3]}")

    # desglose de subtipos/arquetipos en (a)
    n_v5 = sum(1 for ev in en_a if min(ev["va"] + ev["vb"]) == 5)
    print(f"  pares con un lado en FIFA 05 (artefacto del cambio de ids v5): {n_v5}")
    arq = {"overlap_consistente": 0, "fragmento_complementario": 0}
    meas_ganadas = 0
    for ev in en_a:
        if ev["n_shared"]:
            arq["overlap_consistente"] += 1
        else:
            arq["fragmento_complementario"] += 1
        # mediciones huérfanas que la fusión incorpora a la carrera rica:
        # las versiones exclusivas del lado con menos mediciones
        sa, sb = set(ev["va"]), set(ev["vb"])
        meas_ganadas += min(len(sa - sb), len(sb - sa))
    print(f"  arquetipos: {arq}; mediciones reincorporadas a carreras ricas: {meas_ganadas}")
    tam = defaultdict(int)
    for g in grupos.values():
        tam[len(g)] += 1
    print(f"  grupos de fusión limpios: {len(grupos)} (tamaños: {dict(sorted(tam.items()))})")
    multi = [g for g in grupos.values() if len(g) > 2]
    for g in multi[:5]:
        nombres = {ev2['names'][0] for ev2 in en_a if ev2['pids'][0] in g}
        print(f"    grupo multi: {sorted(g)} {sorted(nombres)[:2]}")

    # --- salida JSON con muestras para eyeballing ---
    def sample(lst, n=25):
        return lst[:n]

    out = {
        "stats": data.get("stats", {}),
        "negativo_agregado": data.get("negativo_agregado", {}),
        "distribucion": {f"{c}|{m}": n for (c, m), n in sorted(motivos.items())},
        "clases": {c: len(v) for c, v in clases.items()},
        "anclas": {
            "ivica_olic": dict(zip(("clase", "motivo"), clase_de(148138, 139953))),
            "gemelos_da_silva": dict(zip(("clase", "motivo"), clase_de(189681, 189680))),
            "nikolic_dob_distinto": dict(zip(("clase", "motivo"), clase_de(201549, 213454))),
        },
        "impacto_a": {
            "pares": len(en_a),
            "pids": len(pids_afectados),
            "keys_join": keys_tocadas,
            "rows_pack": rows_tocadas,
            "rescate_keys": rescate_keys,
            "rescate_rows": rescate_rows,
            "arquetipos": arq,
            "grupos": {"n": len(grupos), "tamanos": dict(sorted(tam.items())),
                       "multi": [sorted(g) for g in multi],
                       "contaminados": [gc["grupo"] for gc in grupos_contaminados]},
        },
        "fallos_anclas": fallos,
        "muestras": {
            "a": sample(sorted(en_a, key=lambda e: -e["n_tokens"])),
            "b": sample(clases["b"]),
            "c": sample([ev for ev in clases["c"] if ev["motivo"] != "dob_sin_nombre"]),
        },
        "pares_completos": [
            {k: ev[k] for k in ("pids", "names", "dobs", "clase", "motivo", "va", "vb",
                                 "n_shared", "shared_versions", "n_tokens", "tokens_shared",
                                 "dob_rel", "fold_equal", "subset", "first_shared",
                                 "disjoint", "max_ovr_diff", "club_conflicto",
                                 "club_coincide", "continuidad_club",
                                 "salto_ovr_frontera", "pos_compat")}
            for ev in pares if ev["clase"] in ("a", "b")
        ],
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\n[censo] informe en {OUT.name}")
    print(f"[censo] {'ANCLAS OK' if not fallos else 'FALLOS: ' + '; '.join(fallos)}")
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    main()
