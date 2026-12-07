#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Auditoría de FALSOS POSITIVOS de fotos de estadios — v2 (ladrillo 2026-12-07).

Contexto: tools/db/harvest_stadiums.py acepta candidatos cuyo título no
menciona la ciudad (fallback de pick_candidate). Eso cruza estadios
homónimos — caso probado: 'Stadionul Orășenesc' de Bălți y de Rîbnița
llevan AMBOS la foto del Orășenesc de Mioveni (Rumanía). Este script NO
descarga nada ni purga nada: recorre public/media/estadios/licencias.jsonl,
calcula señales offline y emite un informe para triage humano.

Lecciones de la v1 (ruidoso, precisión ~50% en el tier alto):
  - Los títulos de Commons de fotos de partido nombran al EQUIPO VISITANTE
    ('Palestino v Deportes Copiapó', 'vs Krasnodar', 'MŠK Žilina'): un token
    de ciudad ajena en mitad del título NO es evidencia de lugar.
  - Los tokens genéricos del universo de ciudades (city/saint/santa/cruz/...)
    no discriminan nada: fuera por frecuencia empírica (>=3 ciudades).
  - Los países en sufijos tipo ', Jalisco, Mexico.png' son contexto, no
    evidencia de ciudad errada.
  - La homonimia manda por CONJUNTO EXACTO de tokens significativos:
    'Camp Nou' comparte 'nou' con otros pero no es homónimo; 'Red Bull
    Arena' Leipzig/Salzbourg o 'Hristo Botev' en 3 ciudades búlgaras sí.

Señales v2 por entrada:
  - city_hit:    token de la ciudad propia en el título -> verificado.
  - foreign_pos: token de ciudad AJENA en posición de evidencia geográfica
                 (entre paréntesis, tras coma, o al final del nombre de
                 fichero) y fuera de contexto de partido -> FP fuerte.
  - foreign_any: token de ciudad ajena en cualquier posición (débil).
  - dup:         mismo commons_title en ciudades distintas.
  - homonimo:    el conjunto exacto de tokens del nombre se da en otras
                 ciudades del universo (rasgo del estadio, no de la foto).

Veredictos:
  FP_CONFIRMADO    foreign_pos, o dup donde el título lleva en posición de
                   evidencia la ciudad de otro de los que comparten.
  SOSPECHOSO_ALTO  sin city_hit y (homónimo exacto o dup ciego), o
                   foreign_any sin posición clara pero con nombre homónimo.
  SOSPECHOSO       sin city_hit y foreign_any débil, o tokens propios sin
                   explicar (personas, eventos) para revisión a ojo.
  VERIFICADO       city_hit.
  SIN_SEÑAL        nombre único sin ciudad en título (fallback razonable).
  SIN_CIUDAD       el pack no trae ciudad: no auditable por esta vía.

2026-12-07 (tarde): toda la lógica geo vive en stadium_geo.py, compartida
con el harvester endurecido — lo que la auditoría marca FP es exactamente
lo que el harvester ya no admite. Este script es solo composición de
señales y redacción del informe.

Ubicacion: tools/db/audit_estadios.py (herramienta durable versionada).
Salida:
  artifacts/analysis/estadios_fp_detalle.json
  artifacts/analysis/estadios_fp_informe.md
"""

import json
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / "tools" / "db"))

import importlib.util
spec = importlib.util.spec_from_file_location("hs", ROOT / "tools" / "db" / "harvest_stadiums.py")
hs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hs)

import stadium_geo
from stadium_geo import (
    norm, sig_text_tokens, stem_of, evidence_positions, match_context_tokens,
    same_city_variant, city_in_title, haversine_km, COUNTRIES,
)


def load_entries() -> dict[str, dict]:
    out = {}
    lic = ROOT / "public" / "media" / "estadios" / "licencias.jsonl"
    for line in lic.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        d = json.loads(line)
        # solo entradas cuyo fichero existe de verdad: las purgas borran el
        # webp y la línea de atribución, pero si quedara una línea huérfana
        # (purga manual a medias) no debe auditar lo que ya no está
        if (ROOT / "public" / "media" / d["file"]).exists():
            out[d["file"]] = d
    return out


def main() -> None:
    entries = load_entries()
    stadiums = hs.load_stadiums()  # {'name|city': {name, city, slug, refs}}
    uni = stadium_geo.UniversoGeo(ROOT, stadiums)

    # duplicados de commons_title entre ciudades
    bytitle = defaultdict(list)
    for d in entries.values():
        bytitle[d.get("commons_title") or ""].append(d)

    detalle = {}
    for f, d in sorted(entries.items()):
        title = d.get("commons_title") or ""
        name = d.get("stadium") or ""
        city = d.get("city") or ""
        ncity = norm(city)
        own_city_toks = {t for t in ncity.split() if len(t) > 3}
        stem = stem_of(title)
        title_toks = sig_text_tokens(stem)

        city_hit = city_in_title(title, city)

        name_toks = set(hs.sig_tokens(name))
        pos_toks = evidence_positions(stem)
        match_toks = match_context_tokens(stem)

        unexplained = [t for t in title_toks
                       if t not in name_toks and t not in own_city_toks
                       and t not in COUNTRIES
                       and not any(t in ct or ct in t for ct in own_city_toks)]

        foreign_pos = sorted({t for t in pos_toks
                              if uni.foreign_ok(t, own_city_toks, ncity)
                              and t not in match_toks and t not in name_toks})
        foreign_any = sorted({t for t in unexplained
                              if uni.foreign_ok(t, own_city_toks, ncity)})
        # geo-anidación: la ciudad ajena está en la misma área metropolitana
        # (<50km) — la foto es del estadio correcto con otra granularidad
        metro = sorted({t for t in set(foreign_pos) | set(foreign_any) if uni.metro_nested(ncity, t)})
        foreign_pos = [t for t in foreign_pos if t not in metro]
        foreign_any = [t for t in foreign_any if t not in metro]

        same = bytitle.get(title) or []
        dup_cities_all = sorted({norm(x.get("city") or "") for x in same} - {ncity}) if len(same) > 1 else []
        # dup dentro de la misma área metropolitana: mismo estadio físico
        # compartido legítimamente (johanneshov/stockholm, umm salal/doha)
        def cities_near(ca: str, cb: str) -> bool:
            x, y = uni.centroid_of(ca), uni.centroid_of(cb)
            return bool(x and y and haversine_km(x, y) < 50)

        dup_cities = [dc for dc in dup_cities_all if not (dc and cities_near(ncity, dc))]
        dup_owner = ""
        if dup_cities:
            for x in same:
                xc = norm(x.get("city") or "")
                xtoks = {t for t in xc.split() if len(t) > 3}
                if xc and xc != ncity and any(t in pos_toks for t in xtoks):
                    dup_owner = (x.get("city") or "")
                    break

        homonimo = uni.es_homonimo(name)

        detalle[f] = {
            "stadium": name, "city": city, "commons_title": title,
            "city_hit": bool(city_hit), "foreign_pos": foreign_pos,
            "foreign_any": foreign_any, "foreign_metro": metro,
            "unexplained": sorted(unexplained),
            "dup_cities": sorted(dup_cities), "dup_owner": dup_owner,
            "homonimo": bool(homonimo), "name_tokens": sorted(name_toks),
        }

    for f, d in detalle.items():
        if not d["city"].strip():
            d["verdict"] = "SIN_CIUDAD"
        elif d["foreign_pos"] or d["dup_owner"]:
            d["verdict"] = "FP_CONFIRMADO"
        elif d["city_hit"]:
            d["verdict"] = "VERIFICADO"
        elif d["dup_cities"] or (d["homonimo"] and d["foreign_any"]):
            d["verdict"] = "SOSPECHOSO_ALTO"
        elif d["homonimo"]:
            d["verdict"] = "SOSPECHOSO_ALTO"
        elif d["foreign_any"] or [t for t in d["unexplained"] if len(t) > 3]:
            d["verdict"] = "SOSPECHOSO"
        else:
            d["verdict"] = "SIN_SEÑAL"

    counts = defaultdict(int)
    for d in detalle.values():
        counts[d["verdict"]] += 1

    (ROOT / "artifacts" / "analysis" / "estadios_fp_detalle.json").write_text(
        json.dumps(detalle, ensure_ascii=False, indent=1), encoding="utf-8")

    L = []
    L.append("# Auditoría de falsos positivos — fotos de estadios (v3)")
    L.append("")
    L.append(f"Entradas auditadas: {len(detalle)} (licencias.jsonl deduplicado por fichero)")
    L.append("")
    L.append("## Resumen por veredicto")
    L.append("")
    for v in ("FP_CONFIRMADO", "SOSPECHOSO_ALTO", "SOSPECHOSO", "VERIFICADO", "SIN_SEÑAL", "SIN_CIUDAD"):
        L.append(f"- **{v}**: {counts.get(v, 0)}")
    L.append("")
    L.append("Criterio v3: FP_CONFIRMADO exige ciudad ajena del universo (packs + tabla")
    L.append("club upstream) EN POSICIÓN DE EVIDENCIA geográfica (paréntesis, tras coma o")
    L.append("cola del nombre de fichero) y fuera de contexto de partido. Se pliegan las")
    L.append("variantes exónimas de la propia ciudad (Valence/Valencia, Le Caire/Cairo)")
    L.append("por esqueleto consonántico, y se suprime la geo-anidación: ciudades a <50 km")
    L.append("(centroides lon/lat de clubes upstream) son la misma área metropolitana —")
    L.append("Zapopan⊂Guadalajara, Belém⊂Lisboa — y la foto es correcta.")
    L.append("")
    L.append("## Clases de ruido conocidas (leer antes de purgar)")
    L.append("")
    L.append("Aun con los filtros, FP_CONFIRMADO arrastra falsas alarmas reconocibles:")
    L.append("- **Personas**: fotógrafos/arquitectos en el título que coinciden con pueblos")
    L.append("  remotos (moura=Souto de Moura arquitecto, pennington/thomas/reyes fotógrafos,")
    L.append("  barry=Commodore Barry Bridge, papa=visita del Papa).")
    L.append("- **Clubes**: el nombre del club forma parte del título y es homónimo de ciudad")
    L.append("  (palace=Crystal Palace, union/colón=clubes de Santa Fe, bastia/zilina/madrid")
    L.append("  como rivales de partido).")
    L.append("- **Coordenadas upstream ruidosas**: la supresión metro usa centroides de clubes;")
    L.append("  ciudades homónimas en países distintos se fusionan en el GROUP BY (Guadalajara")
    L.append("  MX/ES) y algún club trae coords de otra ciudad (el de Lubimets tiene las de")
    L.append("  Ruse: gradski-stadium__lubimets quedó solo SOSPECHOSO_ALTO siendo FP real —")
    L.append("  la distancia calculada fue 0 km por dato upstream erróneo).")
    L.append("- **Regiones como ciudad**: el pack a veces pone la provincia/estado (Carinthie)")
    L.append("  y Commons la ciudad real (Klagenfurt) — no es FP.")
    L.append("La lista FP_CONFIRMADO es PUNTO DE PARTIDA de triage, no veredicto automático.")
    L.append("Precisión estimada a ojo en esta pasada: ~13-15 FP reales de 30.")
    L.append("")

    def listado(verdict):
        rows = [(f, d) for f, d in sorted(detalle.items()) if d["verdict"] == verdict]
        if not rows:
            return
        L.append(f"## {verdict} ({len(rows)})")
        L.append("")
        for f, d in rows:
            motivo = []
            if d["foreign_pos"]:
                motivo.append("ciudad ajena en posición de evidencia: " + ",".join(d["foreign_pos"]))
            if d["dup_owner"]:
                motivo.append(f"dup cuyo título es de {d['dup_owner']}")
            if d["dup_cities"] and not d["dup_owner"]:
                motivo.append("dup con " + "/".join(d["dup_cities"]))
            if d["homonimo"]:
                motivo.append("homónimo (" + ",".join(d["name_tokens"]) + ")")
            if verdict in ("SOSPECHOSO", "SOSPECHOSO_ALTO") and d["foreign_any"] and not d["foreign_pos"]:
                motivo.append("tokens de ciudad ajena débiles: " + ",".join(d["foreign_any"]))
            extra = " — " + "; ".join(motivo) if motivo else ""
            L.append(f"- `{f}` — {d['stadium']} ({d['city']}) ← {d['commons_title']}{extra}")
        L.append("")

    listado("FP_CONFIRMADO")
    listado("SOSPECHOSO_ALTO")
    listado("SOSPECHOSO")

    fp = sorted(f for f, d in detalle.items() if d["verdict"] == "FP_CONFIRMADO")
    alto = sorted(f for f, d in detalle.items() if d["verdict"] == "SOSPECHOSO_ALTO")
    L.append("## Purga por pisos — piso 1 EJECUTADO 2026-12-07")
    L.append("")
    L.append("Criterio exigido por el plan: falso positivo PROBADO, no sospecha.")
    L.append("")
    L.append("**Piso 1 ya ejecutado** con tools/db/purge_estadios.py: se borraron los 5 FP")
    L.append("probados por doble evidencia (gradski__lubimets←rousse, red-bull-arena__")
    L.append("salzbourg←leipzig, stadionul-municipal__botosani y __miercurea-ciuc←sfântu")
    L.append("gheorghe, stade-20-aout-1955__meridja←alger), con su línea de licencias y")
    L.append("anotación en la caché negativa. Ya no aparecen en este informe.")
    L.append("")
    L.append("Pisos pendientes, cada uno más conservador:")
    L.append("")
    L.append("2. **Revisar a ojo antes de purgar**: el resto de FP_CONFIRMADO, descartando")
    L.append("   las clases de ruido documentadas arriba (personas/clubes/regiones).")
    L.append("3. **SOSPECHOSO_ALTO (" + str(len(alto)) + ")**: no purgar a ciegas — incluye tanto")
    L.append("   masacres evidentes (central-stadium ×3 con una ILUSTRACIÓN de Yeda,")
    L.append("   spartak-stadium ×3 con foto de Ryazan, yunost ×2 con Petrozavodsk) como")
    L.append("   comparticiones legítimas del mismo estadio físico. Cada uno exige mirar")
    L.append("   la ficha de Commons.")
    L.append("")
    L.append(f"Total candidatos piso 2 (FP_CONFIRMADO restantes): {len(fp)} ficheros. La purga")
    L.append("se hace con `python tools/db/purge_estadios.py <slug...>`: borra el webp, quita")
    L.append("la línea de licencias.jsonl y anota 'nombre|ciudad' en estadios_miss.json para")
    L.append("no re-cosechar la misma evidencia. La RECOSECHA deliberada con el harvester")
    L.append("endurecido es decisión aparte: quitar la entrada del miss a mano y relanzar")
    L.append("tools/db/harvest_stadiums.py en primer plano (sin --reintentar).")
    L.append("")
    L.append("**Endurecimiento del harvester** (harvest_stadiums.py, EJECUTADO 2026-12-07):")
    L.append("- exigir ciudad en el título (o variante exónima) cuando el nombre del")
    L.append("  estadio es homónimo empírico en el universo (mismo conjunto de tokens en")
    L.append("  varias ciudades): el fallback sin ciudad solo vale para nombres únicos;")
    L.append("- rechazar títulos con ciudad ajena del universo en posición de evidencia")
    L.append("  (paréntesis/coma/cola) salvo metro-anidación <50 km;")
    L.append("- BAD_TITLE += 'illustration', 'signage' y 'maquette' (colaron la ilustración")
    L.append("  de Yeda y el cartel de obras de Brisbane).")
    L.append("- la regla de rechazo es LA MISMA que usa esta auditoría, factorizada en")
    L.append("  stadium_geo.py: lo que aquí sale FP es lo que el harvester ya no admite.")
    L.append("")
    L.append("Generado por tools/db/audit_estadios.py — solo lectura.")
    (ROOT / "artifacts" / "analysis" / "estadios_fp_informe.md").write_text("\n".join(L) + "\n", encoding="utf-8")

    print(f"auditadas={len(detalle)} " + " ".join(f"{v}={counts.get(v,0)}" for v in
          ("FP_CONFIRMADO", "SOSPECHOSO_ALTO", "SOSPECHOSO", "VERIFICADO", "SIN_SEÑAL", "SIN_CIUDAD")))


if __name__ == "__main__":
    main()
