# -*- coding: utf-8 -*-
"""Verificación end-to-end del slice I.8 (techo de cantera con evidencia vecina).

Compara las entradas `youth` de TODOS los packs servidos contra la baseline
pre-regeneración (tools/db/_baseline_youth_preregen.json) y exige:

  1. Todo cambio de potencial pertenece a los 674 qids predichos por la sonda
     (medir_cantera_vecinos_cambios.json / regla_final_v1) y su valor nuevo
     es exactamente el techo predicho.
  2. Anclas reconocibles: Comuzzo 71->86 (ITA-SA-2021-22, Fiorentina),
     Jon Martín 72->84 y Gonzalo García Q118869601 73->82 (ESP-LL-2021-22).
  3. Controles negativos: ningún `heuristica` por encima de 80; ningún pot
     fuera de [60, 95]; ningún cambio en qids no predichos.
  4. Efectos de composición (altas/bajas por el corte top-12) se cuentan y
     se listan: deben ser pocos y todos de qids predichos o desplazados.

OJO: `_baseline_youth_preregen.json` es una captura única pre-regeneración
del slice (datos generados, no se trackea en git) — este verificador es el
instrumento de evidencia de ESE diff concreto; la regresión permanente de
la regla vive en las aserciones de `tools/visual/smoke-2024.mjs`.

Uso: python tools/db/verificar_cantera_i8.py
Exit 0 = verificado; exit 1 = divergencias.
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
SEASONS = ROOT / "public" / "data" / "seasons"

sys.stdout.reconfigure(encoding="utf-8", errors="replace")


def escanear_packs():
    """qid -> {pack: (pot, source)} y detalles por entrada."""
    actual = {}
    detalle = {}
    heur_mal = []
    rango_mal = []
    for pf in sorted(SEASONS.glob("*.json")):
        pack = json.loads(pf.read_text(encoding="utf-8"))
        for club in pack.get("clubs", []):
            ctitulo = club.get("club_wikipedia_title") or ""
            for y in club.get("youth") or []:
                qid = y.get("qid")
                if not qid:
                    continue
                pot = y.get("potential")
                src = y.get("potential_source")
                actual.setdefault(qid, {})[pf.stem] = pot
                detalle[(qid, pf.stem)] = (pot, src, ctitulo, y.get("name"))
                if src == "heuristica" and pot and pot > 80:
                    heur_mal.append((pf.stem, ctitulo, y.get("name"), pot))
                if pot and not (60 <= pot <= 95):
                    rango_mal.append((pf.stem, ctitulo, y.get("name"), pot))
    return actual, detalle, heur_mal, rango_mal


def main():
    blpath = HERE / "_baseline_youth_preregen.json"
    if not blpath.exists():
        print("[i8] baseline pre-regen ausente (artefacto único del slice, no trackeado): nada que verificar")
        return 0
    baseline = json.loads(blpath.read_text(encoding="utf-8"))
    cambios = json.loads((HERE / "medir_cantera_vecinos_cambios.json").read_text(encoding="utf-8"))
    v1 = {c["qid"]: c for c in cambios["regla_final_v1"]}

    actual, detalle, heur_mal, rango_mal = escanear_packs()
    print("[i8] packs escaneados: %d qids / %d entradas youth" % (
        len(actual), sum(len(v) for v in actual.values())))

    fallos = []

    # --- controles globales
    if heur_mal:
        fallos.append("heuristica >80: %d casos (ej %s)" % (len(heur_mal), heur_mal[:3]))
    if rango_mal:
        fallos.append("pot fuera de [60,95]: %d casos (ej %s)" % (len(rango_mal), rango_mal[:3]))

    # --- diff entrada a entrada
    cambiadas = []        # (qid, pack, viejo, nuevo)
    inesperadas = []      # cambios en qids NO predichos
    valor_malo = []       # cambio de qid predicho pero a valor distinto del predicho
    for qid, packs in actual.items():
        for pk, pot in packs.items():
            viejo = baseline.get(qid, {}).get(pk)
            if viejo is None or viejo == pot:
                continue
            if qid not in v1:
                inesperadas.append((qid, pk, viejo, pot))
            elif pot != v1[qid]["techo_v1"]:
                valor_malo.append((qid, pk, viejo, pot, v1[qid]["techo_v1"]))
            else:
                cambiadas.append((qid, pk, viejo, pot))

    print("[i8] entradas cambiadas correctas: %d" % len(cambiadas))
    if inesperadas:
        fallos.append("cambios en qids NO predichos: %d (ej %s)" % (len(inesperadas), inesperadas[:5]))
    if valor_malo:
        fallos.append("valor distinto del predicho: %d (ej %s)" % (len(valor_malo), valor_malo[:5]))

    # --- cobertura: qids predichos que realmente aparecen cambiados en packs
    qids_cambiados = {q for q, _, _, _ in cambiadas}
    en_packs_pre = {q for q in v1 if q in baseline}
    print("[i8] qids predichos presentes en baseline servida: %d | cambiados de verdad: %d"
          % (len(en_packs_pre), len(qids_cambiados)))
    no_cambiaron = sorted(en_packs_pre - qids_cambiados)
    if no_cambiaron:
        # legítimo si el jugador cayó del corte top-12 en TODOS sus packs (desplazado)
        aun_presentes = [q for q in no_cambiaron if q in actual]
        if aun_presentes:
            fallos.append("qids predichos aún presentes sin cambiar: %d (ej %s)"
                          % (len(aun_presentes), aun_presentes[:5]))
        else:
            print("[i8] %d qids predichos ya no aparecen en packs (desplazados del top-12): ok composicional"
                  % len(no_cambiaron))

    # --- composición: altas y bajas netas
    altas = sorted(q for q in actual if q not in baseline)
    bajas = sorted(q for q in baseline if q not in actual)
    print("[i8] composición: %d qids nuevos en cantera, %d desaparecidos" % (len(altas), len(bajas)))
    for q in altas[:8]:
        ej = next(iter(detalle[(q, pk)] for pk in actual[q]))
        print("   alta: %-22s %-12s pot %s (%s)" % (ej[3], q, list(actual[q].values())[0], ej[2][:24]))
    for q in bajas[:8]:
        print("   baja: %-40s (antes pot %s)" % (q, list(baseline[q].values())[0]))

    # --- anclas reconocibles
    def ancla(qid, pack, nombre, esperado_min, esperado_max):
        pot = actual.get(qid, {}).get(pack)
        if pot is None:
            fallos.append("ANCLA AUSENTE: %s en %s" % (nombre, pack))
            print("   [ancla] %-18s %s: AUSENTE ✗" % (nombre, pack))
        elif not (esperado_min <= pot <= esperado_max):
            fallos.append("ANCLA %s %s pot %d fuera de [%d,%d]" % (nombre, pack, pot, esperado_min, esperado_max))
            print("   [ancla] %-18s %s: pot %d ✗" % (nombre, pack, pot))
        else:
            print("   [ancla] %-18s %s: pot %d ✓" % (nombre, pack, pot))

    # localizar qids de las anclas por nombre en los packs actuales
    def qid_de(nombre_frag, pack, club_frag):
        pf = SEASONS / (pack + ".json")
        pdata = json.loads(pf.read_text(encoding="utf-8"))
        for club in pdata.get("clubs", []):
            if club_frag not in (club.get("club_wikipedia_title") or ""):
                continue
            for y in club.get("youth") or []:
                if nombre_frag in (y.get("name") or ""):
                    return y.get("qid"), y.get("potential"), y.get("name")
        return None, None, None

    q, p, n = qid_de("Comuzzo", "ITA-SA-2021-22", "Fiorentina")
    print("[i8] Comuzzo Fiorentina 21/22:", q, n, "pot", p)
    if q:
        ancla(q, "ITA-SA-2021-22", "Comuzzo", 84, 88)
    else:
        fallos.append("Comuzzo no encontrado en Fiorentina ITA-SA-2021-22")

    q, p, n = qid_de("Jon Martín", "ESP-LL-2021-22", "Real Sociedad")
    print("[i8] Jon Martín R.Sociedad 21/22:", q, n, "pot", p)
    if q:
        ancla(q, "ESP-LL-2021-22", "Jon Martín", 82, 86)
    else:
        fallos.append("Jon Martín no encontrado en Real Sociedad ESP-LL-2021-22")

    q, p, n = qid_de("Gonzalo García", "ESP-LL-2021-22", "Real Madrid")
    print("[i8] Gonzalo García R.Madrid 21/22:", q, n, "pot", p)
    if q != "Q118869601":
        fallos.append("Gonzalo García qid inesperado: %s (esperado Q118869601)" % q)
    elif q:
        ancla(q, "ESP-LL-2021-22", "Gonzalo García", 80, 84)

    # Yarek como evidencia informativa
    q, p, n = qid_de("Yarek", "ESP-LL-2021-22", "Valencia")
    print("[i8] evidencia Yarek Valencia 21/22:", q, n, "pot", p)

    # --- veredicto
    print()
    if fallos:
        print("[i8] ✗ DIVERGENCIAS:")
        for f in fallos:
            print("   -", f)
        return 1
    print("[i8] ✓ VERIFICADO: todos los cambios son exactamente los predichos por la sonda")
    return 0


if __name__ == "__main__":
    sys.exit(main())
