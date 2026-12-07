#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Lógica GEOGRÁFICA compartida de estadios (ladrillo 2026-12-07).

Factoriza lo que antes vivía duplicado/a riesgo de divergir entre
harvest_stadiums.py (decide qué foto DESCARGAR) y audit_estadios.py
(audita lo ya descargado). La regla de oro del proyecto es "mejor hueco
que foto equivocada": ambas herramientas deben juzgar la evidencia
geográfica de un título de Commons EXACTAMENTE igual.

Contenido:
  - Normalización y tokens: norm, STOPWORDS, sig_tokens, sig_text_tokens.
  - Posiciones de evidencia de un título: stem_of, evidence_positions,
    match_context_tokens (contexto de partido: lo que sigue a ' vs '
    es el equipo visitante, no el lugar).
  - Exónimos: same_city_variant pliega variantes de la propia ciudad por
    esqueleto consonántico (Valence/Valencia, Le Caire/Cairo) — los packs
    usan exónimos franceses y Commons los endónimos locales/ingleses.
  - city_in_title: ¿el título menciona la ciudad propia (o su exónimo)?
  - UniversoGeo: universo empírico de ciudades (packs + tabla club
    upstream de OpenFootballBase), centroides para metro-anidación
    (<50 km = misma área metropolitana, NO es falso positivo) y homonimia
    empírica de nombres de estadio (mismo conjunto de tokens
    significativos en varias ciudades).

Sin E/S de red: solo lee packs locales y parquet upstream opcional.
"""

import re
import unicodedata
from collections import defaultdict
from pathlib import Path


def norm(s: str) -> str:
    s = unicodedata.normalize("NFD", (s or "").lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return "".join(c if c.isalnum() else " " for c in s)


STOPWORDS = {
    "estadio", "stadium", "stadion", "stade", "estádio", "de", "del", "el",
    "la", "los", "las", "the", "municipal", "municipale", "nuevo", "nueva",
    "new", "campo", "camp", "de", "of", "en", "arena", "parque", "park",
}


def sig_tokens(name: str) -> list[str]:
    """Tokens significativos del nombre: lo que debe aparecer en el título
    del fichero para aceptarlo. Con 'Camp Nou' sobra 'nou' (camp es stopword);
    con 'Estadio de San Mamés' mandan 'san' + 'mames'."""
    toks = [t for t in norm(name).split() if len(t) > 1]
    sig = [t for t in toks if t not in STOPWORDS]
    return sig or toks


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
# las STOPWORDS del harvester (municipal/estadio/arena...) tampoco pueden
# ser evidencia de ciudad: forman parte del nombre, no del lugar
VOCAB |= STOPWORDS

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
    (santos→snts ≠ santa→snt).

    Endurecimiento 2026-12-07 (pieza 3 del ladrillo de recosecha): la 'y'
    cuenta como vocal (yekaterinburg/iekaterinbourg→ktrnbrg, kyiv/kiev→kv)
    y las consonantes geminadas colapsan (tbilisi/tbilissi→tbls): las
    romanizaciones francesas doblan consonantes y usan 'y' semivocálica
    donde el inglés no — sin esto el plegado no reconocía la PROPIA ciudad
    en fotos correctas demostradas y la pieza 2 las habría rechazado.
    Controles negativos verificados offline: lyon/lens y santos/santa
    siguen sin plegar."""
    t = "".join(c for c in t if c not in "aeiouy")
    return re.sub(r"(.)\1+", r"\1", t)


# Nombres de estadio fabricados en serie en el espacio ex-soviético: hay un
# Trud/Dinamo/Torpedo/Shakhtyor en decenas de ciudades de la ex-URSS y la
# foto de Commons puede ser de CUALQUIERA de ellos. Endurecimiento
# 2026-12-07 (pieza 2 del ladrillo de recosecha): cuando TODOS los tokens
# significativos del nombre son de esta clase, el nombre no lleva NADA de
# autodesambiguación y el título debe mencionar la ciudad propia SIEMPRE —
# la evidencia es sistemática: 5 FP interurbanos demostrados en la clase
# (Serpukhov/Partizansk/Mytishchi/Poltava/Haisyn), n=5 de 28 fotos (18%),
# con la ciudad ajena en cabecera donde la regla de evidencia no mira.
# Coste aceptado: las fotos sin ciudad de estos nombres pasan a miss —
# inverificables por construcción. Los autodesambiguados no entran por
# construcción: 'Kostanay Central Stadium' lleva 'kostanay', 'Central
# Coast Stadium' lleva 'coast' — no son ⊆ del conjunto.
EXSOVIET_GENERIC = {
    "trud", "central", "lokomotiv", "lokomotive", "dynamo", "dinamo",
    "zvezda", "avanhard", "avangard", "spartak", "neftchi", "metallurg",
    "metallurgist", "shakhtar", "shakhtyor", "zenit", "zenith", "torpedo",
    "saturn", "druzhba", "start", "olimp", "olimpik",
}


def sin_autodesambiguacion(name: str) -> bool:
    """¿el nombre no lleva NADA propio, solo tokens ex-soviéticos de serie?
    ('Trud Stadium' -> ['trud'] ⊆ genéricos: sí; 'Central Coast Stadium'
    -> ['central','coast'] con 'coast' fuera: no — autodesambiguado)."""
    sig = sig_tokens(name)
    return all(t in EXSOVIET_GENERIC for t in sig)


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


def city_in_title(title: str, city: str) -> bool:
    """¿el título de Commons menciona la ciudad propia (directo o exónimo)?
    Extraído tal cual de la auditoría v3: token exacto, subcadena en el
    título normalizado, o variante exónima de algún token del título."""
    ncity = norm(city)
    own_city_toks = {t for t in ncity.split() if len(t) > 3}
    if not own_city_toks:
        return False
    title_low = norm(stem_of(title))  # stem_of es idempotente en stems pelados
    ttoks = set(title_low.split())
    hit = any((t in ttoks or t in title_low) for t in own_city_toks)
    if not hit:
        hit = any(same_city_variant(t, own_city_toks) for t in ttoks if len(t) > 3)
    return hit


def haversine_km(a, b) -> float:
    from math import radians, sin, cos, asin, sqrt
    lon1, lat1 = radians(a[0]), radians(a[1])
    lon2, lat2 = radians(b[0]), radians(b[1])
    h = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lon2 - lon1) / 2) ** 2
    return 2 * 6371 * asin(sqrt(h))


class UniversoGeo:
    """Universo empírico de ciudades para juzgar evidencia geográfica.

    - tokfreq: token de ciudad -> conjunto de ciudades (norm) que lo usan.
      Base 1: ciudades de los packs. Base 2: ciudades de la tabla club de
      OpenFootballBase (sin ella no se detectan Ryazan/Petrozavodsk/Sydney,
      ciudades sin club jugable en packs). Los tokens solo-upstream exigen
      len>=5 para no importar ruido de palabras comunes.
    - generic_city_toks: tokens usados por >=3 ciudades (city/saint/santa):
      no discriminan nada, fuera.
    - city_centroid: media lon/lat de los clubes upstream por ciudad —
      la metro-anidación (Zapopan⊂Guadalajara) es la clase de ruido
      dominante: una foto del estadio correcto en la misma área NO es FP.
    - homonymous_sets: conjuntos de sig-tokens de nombre compartidos por
      varias ciudades de los packs (homonimia empírica).

    Degrada en silencio controlado si falta duckdb o los parquet upstream:
    el universo queda solo-packs y la metro-anidación se desactiva.
    """

    def __init__(self, root: Path, stadiums: dict, avisar=print):
        self.tokfreq: dict[str, set] = defaultdict(set)
        for info in stadiums.values():
            cn = norm(info["city"])
            for t in cn.split():
                if len(t) > 3:
                    self.tokfreq[t].add(cn)
        self.city_centroid: dict[str, tuple[float, float]] = {}
        g = (Path(root) / "artifacts" / "openfootballbase" / "club" / "*.parquet").as_posix()
        try:
            import duckdb
            con = duckdb.connect()
            for (cty,) in con.execute(
                    f"SELECT DISTINCT city FROM read_parquet('{g}', union_by_name=true) WHERE city IS NOT NULL").fetchall():
                for t in norm(cty or "").split():
                    if len(t) >= 5:
                        self.tokfreq[t].add(norm(cty))
            rows = con.execute(f"""
                SELECT city, AVG(lon), AVG(lat) FROM read_parquet('{g}', union_by_name=true)
                WHERE city IS NOT NULL AND lon IS NOT NULL AND lat IS NOT NULL
                GROUP BY city
            """).fetchall()
            for cty, lon, lat in rows:
                if lon is not None and lat is not None:
                    self.city_centroid[norm(cty)] = (float(lon), float(lat))
            con.close()
        except Exception as exc:
            if avisar:
                avisar(f"[aviso] universo upstream degradado (solo packs): {exc}")
        self.generic_city_toks = {t for t, cs in self.tokfreq.items() if len(cs) >= 3}

        byset = defaultdict(set)
        for info in stadiums.values():
            key = frozenset(sig_tokens(info["name"]))
            byset[key].add(norm(info["city"]))
        self.homonymous_sets = {k for k, cs in byset.items() if len(cs) > 1}

    def es_homonimo(self, name: str) -> bool:
        """¿el nombre del estadio se da con el mismo conjunto de tokens
        significativos en varias ciudades de los packs? ('Red Bull Arena'
        Leipzig/Salzbourg, 'Mladost' en tres ciudades serbias)."""
        return frozenset(sig_tokens(name)) in self.homonymous_sets

    def centroid_of(self, ncity: str):
        """centroide de una ciudad normalizada, con plegado de exónimos."""
        if ncity in self.city_centroid:
            return self.city_centroid[ncity]
        for c in self.city_centroid:
            if c and ncity and (c in ncity or ncity in c) and len(c) >= 5:
                return self.city_centroid[c]
            tokens_c = c.split()
            if any(same_city_variant(t, set(ncity.split())) for t in tokens_c if len(t) > 3):
                return self.city_centroid[c]
        return None

    def metro_nested(self, ncity: str, foreign_tok: str) -> bool:
        """¿la ciudad ajena está a <50km de la propia? Entonces es la misma
        área metropolitana y la foto muy probablemente es correcta."""
        c1 = self.centroid_of(ncity)
        if not c1:
            return False
        for cand in self.tokfreq.get(foreign_tok, ()):
            if ncity == cand or ncity in cand or cand in ncity:
                continue
            c2 = self.centroid_of(cand)
            if c2 and haversine_km(c1, c2) < 50:
                return True
        return False

    def is_city_token(self, t: str) -> bool:
        return t in self.tokfreq and t not in self.generic_city_toks and t not in COUNTRIES

    def foreign_ok(self, t: str, own_city_toks: set[str], ncity: str) -> bool:
        """¿'t' es evidencia de ciudad AJENA de verdad? Debe ser token de
        ciudad del universo, no variante exónima de la propia y no mera
        contención de nombres ('santa-fe' dentro de 'santa')."""
        if not self.is_city_token(t):
            return False
        if same_city_variant(t, own_city_toks):
            return False
        return not any(ncity == c or ncity in c or c in ncity for c in self.tokfreq.get(t, ()))

    def foreign_en_evidencia(self, title: str, name: str, city: str) -> list[str]:
        """Ciudades ajenas del universo en POSICIÓN DE EVIDENCIA del título
        (paréntesis/coma/cola), fuera de contexto de partido, que no sean
        tokens del propio nombre ni metro-anidación de la ciudad propia.
        Es la regla de rechazo del harvester endurecido: si devuelve algo,
        el candidato afirma ser de otra ciudad — fuera."""
        ncity = norm(city)
        own_city_toks = {t for t in ncity.split() if len(t) > 3}
        stem = stem_of(title)
        pos_toks = evidence_positions(stem)
        match_toks = match_context_tokens(stem)
        name_toks = set(sig_tokens(name))
        out = {t for t in pos_toks
               if self.foreign_ok(t, own_city_toks, ncity)
               and t not in match_toks and t not in name_toks}
        return sorted(t for t in out if not self.metro_nested(ncity, t))
