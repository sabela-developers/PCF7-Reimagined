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

Ubicacion: tools/db/audit_estadios.py (herramienta durable versionada).
Salida:
  artifacts/analysis/estadios_fp_detalle.json
  artifacts/analysis/estadios_fp_informe.md
"""

import json
import re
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

norm = hs.norm

VOCAB = set("""
file jpg jpeg png webp panorama panoramic pano view vista interior exterior
aerial air night day noche match game partido fans ultras crowd tribune tribuna
entrance gate puerta main stand grada gradas pitch field cesped hierba
lawn ground new neu neue nueva nuevo old alt viejo vella west east north
south ost nord sud westen este oeste football futbol fussball calcio
soccer club fc sc ac cf cd ud afc ssc as ss us bc fk sk nk ogc msk cska
sport sports sporting sportpark sportcomplex sportanlage complex complexo
centre center centrum centrale central nacional national nation olympic
olympia olimpico olympique olympiastadion olimpiyskiy arena stadion stadium
stadio stade estadio stadionul stadiwm stadyumu stadyum stadionu
stadions giornata eroffnung inauguration final finale cup copa
del rey champions league uefa euro wm wc world cup gegen versus vs x v
during before after zwischen between hosting playing performing performs
concert show tour women woman screen true bei bei der the and und avec
pour for zur zum im in am an ao au aus al el il lo gli la le les von vom
van ten ter op het den der dem das ein eine une los en de des di du anno
year jahr mens frauen saison season abril avril january february march
april may june july august september october november december enero
febrero marzo mayo junio julio agosto septiembre octubre noviembre diciembre
januar februar marz mai juni juli oktober dezember sept mai
street road avenue lane drive boulevard under reconstruction construction
entree entrance entre geograph google commons wikipedia photo photograph
bild image img autor autorretrato sombra desde mural wall partido
""".split())
# las STOPWORDS del propio harvester (municipal/estadio/arena...) tampoco
# pueden ser evidencia de ciudad: forman parte del nombre, no del lugar
VOCAB |= hs.STOPWORDS

# países y regiones frecuentes en sufijos de Commons: contexto, no ciudad
COUNTRIES = set("""
mexico argentina brazil brasil espana spain spanien france frankreich italy
italia italien germany deutschland alemania england portugal chile peru
colombia uruguay paraguay bolivia ecuador venezuela usa canada japan japon
korea china russia russland ukraine poland polen romania rumanien hungary
ungarn serbia serbien croatia kroatien greece griechenland turkey turkei
sweden schweden norway norwegen denmark danemark finland finnland austria
osterreich switzerland schweiz suisse belgium belgien belgique netherlands
niederlande holland scotland schottland wales ireland irland czech tschechien
slovakia slowakei slovenia slowenien bulgaria bulgarien albania albanien
cyprus zypern malta iceland island estonia estland latvia lettland lithuania
litauen belarus moldova moldawien georgia georgien armenia armenien
azerbaijan kazakhstan israel egypt agypten morocco marokko algeria algerien
tunisia tunesien nigeria ghana senegal cameroon kamerun mali guinea congo
ethiopia kenya uganda tanzania zambia zimbabwe angola mozambique australia
australien zealand indonesia malaysia thailand vietnam india indien pakistan
iran iraq saudi arabia arabien qatar bahrain kuwait oman jordan jordanien
lebanon libanon syria syrien uzbekistan kyrgyzstan tajikistan turkmenistan
afghanistan bangladesh myanmar philippines singapore taiwan mongolia
honduras guatemala salvador nicaragua costa panama jamaica haiti cuba
dominican republica dominicana trinidad barbados bahamas guyana suriname
belize luxembourg luxemburg liechtenstein monaco andorra marino gibraltar
kosovo montenegro bosnia herzegovina macedonia mazedonien makedonien
jalisco catalunya bavaria bayern saxony sachsen brittany bretagne sicily
sizilien lombardy lombardia tuscany toscana andalusia andalucia galicia
""".split())

# marcadores de contexto de partido/evento: lo que sigue suele ser el equipo
# visitante, la competición o el espectáculo — no evidencia geográfica
MATCH_MARKERS = (" vs ", " v ", " x ", " gegen ", " contre ", " between ",
                 " ultras ", " fans ", " playing ", " hosting ", " performing ",
                 " during ", " match ", " partido ", " spiel ", " incontro ",
                 " begegnung ")


def sig_text_tokens(text: str) -> list[str]:
    return [t for t in norm(text).split() if len(t) > 2 and t not in VOCAB and not t.isdigit()]


def stem_of(title: str) -> str:
    """'File:X Y.jpg' -> 'X Y' sin extensión ni prefijo File:."""
    t = re.sub(r"^File:", "", title or "")
    return re.sub(r"\.(jpe?g|png|webp|gif|tif{1,2})$", "", t, flags=re.I)


def evidence_positions(stem: str) -> set[str]:
    """Tokens en posición de evidencia geográfica del título original:
    dentro de paréntesis, tras coma, o cola final del nombre de fichero.
    La cola se calcula sobre los tokens YA filtrados (sin dígitos ni
    vocabulario): en 'Red Bull Arena Leipzig (1 von 1)' la evidencia es
    'leipzig', no la numeración."""
    out = set()
    for m in re.finditer(r"\(([^)]*)\)", stem):
        out.update(sig_text_tokens(m.group(1)))
    for m in re.finditer(r",([^,\(\)]+)", stem):
        out.update(sig_text_tokens(m.group(1)))
    tail = sig_text_tokens(stem)[-3:]
    out.update(tail)
    return out


def match_context_tokens(stem: str) -> set[str]:
    """Tokens de contexto de partido: todo lo posterior a un marcador y el
    token inmediatamente anterior ('Borussia Dortmund vs Athletic Bilbao':
    tanto dortmund como bilbao son equipos, no el lugar)."""
    low = " " + norm(stem) + " "
    out = set()
    for mk in MATCH_MARKERS:
        i = low.find(mk)
        if i >= 0:
            before = low[:i].split()
            if before:
                out.add(before[-1])
            rest = low[i + len(mk):]
            for t in rest.split():
                if len(t) > 2 and t not in VOCAB and not t.isdigit():
                    out.add(t)
    return out


def _cskeleton(t: str) -> str:
    """Esqueleto consonántico: los exónimos conservan consonantes y varían
    vocales/finales (valencia/valence→vlnc, cairo/caire→cr, petersburg/
    petersbourg→ptrsbrg) mientras que ciudades distintas divergen
    (santos→snts ≠ santa→snt)."""
    return "".join(c for c in t if c not in "aeiou")


def same_city_variant(tok: str, own_toks: set[str]) -> bool:
    """¿'tok' es una variante exónima del nombre de la propia ciudad? Los
    packs usan exónimos franceses (Valence, Saint-Pétersbourg, Le Caire) y
    Commons los endónimos ingleses/locales (Valencia, Saint Petersburg,
    Cairo). Sin esto la propia ciudad se marca ajena."""
    for ct in own_toks:
        st, sc = _cskeleton(tok), _cskeleton(ct)
        if len(st) >= 3 and st == sc:
            return True
        # esqueletos de 2 consonantes solo pliegan palabras largas (cairo/
        # caire sí; lyon/lens no — ciudades distintas de verdad)
        if len(st) == 2 and st == sc and len(tok) >= 5 and len(ct) >= 5:
            return True
        if len(tok) >= 5 and len(ct) >= 5 and (tok in ct or ct in tok):
            return True
    return False


def load_entries() -> dict[str, dict]:
    out = {}
    for line in (ROOT / "public" / "media" / "estadios" / "licencias.jsonl").read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        d = json.loads(line)
        out[d["file"]] = d
    return out


def main() -> None:
    entries = load_entries()
    stadiums = hs.load_stadiums()  # {'name|city': {name, city, slug, refs}}

    # universo de tokens de ciudad con frecuencia (cuántas ciudades lo usan).
    # Base 1: ciudades de los packs. Base 2: ciudades de la tabla club de
    # OpenFootballBase (miles de clubes de todo el mundo) — sin ella no se
    # detectan Ryazan/Petrozavodsk/Sydney, ciudades sin club jugable en packs.
    # Los tokens solo-upstream exigen len>=5 para no importar ruido de
    # palabras comunes que coinciden con pueblos remotos.
    tokfreq = defaultdict(set)
    for info in stadiums.values():
        cn = norm(info["city"])
        for t in cn.split():
            if len(t) > 3:
                tokfreq[t].add(cn)
    try:
        import duckdb
        con = duckdb.connect()
        g = (ROOT / "artifacts" / "openfootballbase" / "club" / "*.parquet").as_posix()
        for (cty,) in con.execute(
                f"SELECT DISTINCT city FROM read_parquet('{g}', union_by_name=true) WHERE city IS NOT NULL").fetchall():
            for t in norm(cty or "").split():
                if len(t) >= 5:
                    tokfreq[t].add(norm(cty))
    except Exception as exc:
        print(f"[aviso] sin universo upstream de ciudades: {exc}", flush=True)
    generic_city_toks = {t for t, cs in tokfreq.items() if len(cs) >= 3}

    # centroides por ciudad (media de lon/lat de sus clubes upstream): la
    # geo-anidación (Zapopan⊂Guadalajara, Belém⊂Lisboa, Aston⊂Birmingham) es
    # la clase de ruido dominante — una foto del estadio correcto en la misma
    # área metropolitana NO es un falso positivo.
    city_centroid: dict[str, tuple[float, float]] = {}
    try:
        rows = con.execute(f"""
            SELECT city, AVG(lon), AVG(lat) FROM read_parquet('{g}', union_by_name=true)
            WHERE city IS NOT NULL AND lon IS NOT NULL AND lat IS NOT NULL
            GROUP BY city
        """).fetchall()
        for cty, lon, lat in rows:
            if lon is not None and lat is not None:
                city_centroid[norm(cty)] = (float(lon), float(lat))
    except Exception as exc:
        print(f"[aviso] sin centroides upstream: {exc}", flush=True)

    def centroid_of(ncity: str):
        """centroide de una ciudad normalizada, con plegado de exónimos."""
        if ncity in city_centroid:
            return city_centroid[ncity]
        for c in city_centroid:
            if c and ncity and (c in ncity or ncity in c) and len(c) >= 5:
                return city_centroid[c]
            tokens_c = c.split()
            if any(same_city_variant(t, set(ncity.split())) for t in tokens_c if len(t) > 3):
                return city_centroid[c]
        return None

    def haversine_km(a, b) -> float:
        from math import radians, sin, cos, asin, sqrt
        lon1, lat1 = radians(a[0]), radians(a[1])
        lon2, lat2 = radians(b[0]), radians(b[1])
        h = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lon2 - lon1) / 2) ** 2
        return 2 * 6371 * asin(sqrt(h))

    def metro_nested(ncity: str, foreign_tok: str) -> bool:
        """¿la ciudad ajena está a <50km de la propia? Entonces es la misma
        área metropolitana y la foto muy probablemente es correcta."""
        c1 = centroid_of(ncity)
        if not c1:
            return False
        for cand in tokfreq.get(foreign_tok, ()):
            if ncity == cand or ncity in cand or cand in ncity:
                continue
            c2 = centroid_of(cand)
            if c2 and haversine_km(c1, c2) < 50:
                return True
        return False

    def is_city_token(t: str) -> bool:
        return t in tokfreq and t not in generic_city_toks and t not in COUNTRIES

    # homonimia exacta: conjunto de sig tokens compartido entre ciudades
    byset = defaultdict(set)
    for info in stadiums.values():
        key = frozenset(hs.sig_tokens(info["name"]))
        byset[key].add(norm(info["city"]))
    homonymous_sets = {k for k, cs in byset.items() if len(cs) > 1}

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
        title_low = norm(stem)

        ttoks = set(title_low.split())
        city_hit = any((t in ttoks or t in title_low) for t in own_city_toks) if own_city_toks else False
        if not city_hit and own_city_toks:
            # variantes exónimas: 'valencia' en el título verifica a 'Valence'
            city_hit = any(same_city_variant(t, own_city_toks) for t in ttoks if len(t) > 3)

        name_toks = set(hs.sig_tokens(name))
        pos_toks = evidence_positions(stem)
        match_toks = match_context_tokens(stem)

        unexplained = [t for t in title_toks
                       if t not in name_toks and t not in own_city_toks
                       and t not in COUNTRIES
                       and not any(t in ct or ct in t for ct in own_city_toks)]

        def foreign_ok(t: str) -> bool:
            if not is_city_token(t):
                return False
            if same_city_variant(t, own_city_toks):
                return False
            return not any(ncity == c or ncity in c or c in ncity for c in tokfreq.get(t, ()))

        foreign_pos = sorted({t for t in pos_toks
                              if foreign_ok(t) and t not in match_toks and t not in name_toks})
        foreign_any = sorted({t for t in unexplained if foreign_ok(t)})
        # geo-anidación: la ciudad ajena está en la misma área metropolitana
        # (<50km) — la foto es del estadio correcto con otra granularidad
        metro = sorted({t for t in set(foreign_pos) | set(foreign_any) if metro_nested(ncity, t)})
        foreign_pos = [t for t in foreign_pos if t not in metro]
        foreign_any = [t for t in foreign_any if t not in metro]

        same = bytitle.get(title) or []
        dup_cities_all = sorted({norm(x.get("city") or "") for x in same} - {ncity}) if len(same) > 1 else []
        # dup dentro de la misma área metropolitana: mismo estadio físico
        # compartido legítimamente (johanneshov/stockholm, umm salal/doha)
        def cities_near(ca: str, cb: str) -> bool:
            x, y = centroid_of(ca), centroid_of(cb)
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

        homonimo = frozenset(hs.sig_tokens(name)) in homonymous_sets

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
    L.append("## Propuesta de purga (NO ejecutada)")
    L.append("")
    L.append("Criterio exigido por el plan: falso positivo PROBADO, no sospecha. Propuesta")
    L.append("en tres pisos, cada uno más conservador:")
    L.append("")
    L.append("1. **Purgar ya (FP probado por doble evidencia independiente)**: entradas con")
    L.append("   ciudad ajena posicional Y dup entre ciudades u homónimo exacto a la vez —")
    L.append("   en esta pasada: gradski/rousse (vía dup), red-bull-arena/leipzig, ambos")
    L.append("   stadionul-municipal/sfantu-gheorghe, stade-20-aout/alger. La foto afirma")
    L.append("   ser de otra ciudad concreta y el estadio tiene homónimos: no hay lectura")
    L.append("   inocente. Ojo: gradski__lubimets quedó degradado por coords upstream")
    L.append("   ruidosas pero es del mismo grupo (título 'Gradski Stadium Rousse').")
    L.append("2. **Revisar a ojo antes de purgar**: el resto de FP_CONFIRMADO, descartando")
    L.append("   las clases de ruido documentadas arriba (personas/clubes/regiones).")
    L.append("3. **SOSPECHOSO_ALTO (" + str(len(alto)) + ")**: no purgar a ciegas — incluye tanto")
    L.append("   masacres evidentes (central-stadium ×3 con una ILUSTRACIÓN de Yeda,")
    L.append("   spartak-stadium ×3 con foto de Ryazan, yunost ×2 con Petrozavodsk) como")
    L.append("   comparticiones legítimas del mismo estadio físico. Cada uno exige mirar")
    L.append("   la ficha de Commons. Alimenta el endurecimiento del harvester, abajo.")
    L.append("")
    L.append(f"Total candidatos piso 1+2: {len(fp)} ficheros. La purga sería: borrar el")
    L.append("webp de public/media/estadios y anotar 'nombre|ciudad' en estadios_miss.json")
    L.append("para no re-cosechar la misma evidencia — NO re-cosechar en el mismo ciclo.")
    L.append("")
    L.append("**Endurecimiento del harvester propuesto** (harvest_stadiums.py):")
    L.append("- exigir ciudad en el título (o variante exónima) cuando el nombre del")
    L.append("  estadio es homónimo empírico en el universo (mismo conjunto de tokens en")
    L.append("  varias ciudades): el fallback sin ciudad solo vale para nombres únicos;")
    L.append("- rechazar títulos con ciudad ajena del universo en posición de evidencia")
    L.append("  (paréntesis/coma/cola) salvo metro-anidación <50 km;")
    L.append("- BAD_TITLE += 'illustration' y 'signage' (colaron la maqueta de Yeda y el")
    L.append("  cartel de obras de Brisbane).")
    L.append("")
    L.append("Generado por tools/db/audit_estadios.py — solo lectura.")
    (ROOT / "artifacts" / "analysis" / "estadios_fp_informe.md").write_text("\n".join(L) + "\n", encoding="utf-8")

    print(f"auditadas={len(detalle)} " + " ".join(f"{v}={counts.get(v,0)}" for v in
          ("FP_CONFIRMADO", "SOSPECHOSO_ALTO", "SOSPECHOSO", "VERIFICADO", "SIN_SEÑAL", "SIN_CIUDAD")))


if __name__ == "__main__":
    main()
