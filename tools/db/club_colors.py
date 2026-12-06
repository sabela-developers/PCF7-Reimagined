#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Colores y patrones de camiseta para los clubes.

Curación manual de los clubes más conocidos (por fragmento de nombre en
minúsculas y sin acentos) + generación determinista por hash del resto.
Los colores son orientativos: espíritu PCF, no exactitud histórica.
"""

import re
import unicodedata

W = "#f8fafc"  # blanco
K = "#111827"  # negro
R = "#dc2626"  # rojo
DR = "#9f1239"  # rojo oscuro / granate
B = "#1d4ed8"  # azul
NB = "#1e3a8a"  # azul marino
SK = "#7dd3fc"  # celeste
G = "#16a34a"  # verde
Y = "#facc15"  # amarillo
OR = "#ea580c"  # naranja
PU = "#6d28d9"  # morado
CL = "#7f1d3a"  # clarete
GD = "#b45309"  # oro viejo

# fragmento normalizado de nombre -> (c1, c2, pattern)
CURATED = {
    # España
    "real madrid": (W, NB, "solid"),
    "barcelona": (NB, DR, "stripes"),
    "atletico de madrid": (R, W, "stripes"),
    "atlético de madrid": (R, W, "stripes"),
    "at. madrid": (R, W, "stripes"),
    "valencia": (W, K, "solid"),
    "sevilla": (W, R, "band"),
    "betis": (G, W, "stripes"),
    "real sociedad": (B, W, "stripes"),
    "athletic": (R, W, "stripes"),
    "villarreal": (Y, B, "solid"),
    "celta": (SK, W, "solid"),
    "espanyol": (B, W, "stripes"),
    "deportivo": (B, W, "stripes"),
    "zaragoza": (W, B, "solid"),
    "mallorca": (R, K, "solid"),
    "osasuna": (R, NB, "solid"),
    "getafe": (B, W, "solid"),
    "rayo vallecano": (W, R, "diagonal"),
    "valladolid": (PU, W, "stripes"),
    "malaga": (SK, W, "stripes"),
    "málaga": (SK, W, "stripes"),
    "levante": (NB, DR, "stripes"),
    "granada": (R, W, "stripes"),
    "alaves": (B, W, "stripes"),
    "alavés": (B, W, "stripes"),
    "eibar": (NB, R, "solid"),
    "leganes": (B, W, "solid"),
    "girona": (R, W, "solid"),
    "cadiz": (Y, B, "solid"),
    "cádiz": (Y, B, "solid"),
    "elche": (W, G, "band"),
    "almeria": (R, W, "stripes"),
    "tenerife": (W, B, "solid"),
    "las palmas": (Y, B, "band"),
    "racing": (W, G, "band"),
    "oviedo": (B, W, "solid"),
    "numancia": (R, NB, "solid"),
    "sporting de gijon": (R, W, "stripes"),
    # Inglaterra
    "manchester united": (R, W, "solid"),
    "manchester city": (SK, W, "solid"),
    "arsenal": (R, W, "band"),
    "liverpool": (R, W, "solid"),
    "chelsea": (B, W, "solid"),
    "tottenham": (W, NB, "solid"),
    "newcastle": (K, W, "stripes"),
    "everton": (B, W, "solid"),
    "aston villa": (CL, SK, "solid"),
    "west ham": (CL, SK, "solid"),
    "leeds": (W, B, "solid"),
    "leicester": (B, W, "solid"),
    "southampton": (R, W, "stripes"),
    "sunderland": (R, W, "stripes"),
    "blackburn": (B, W, "half"),
    "bolton": (W, NB, "solid"),
    "middlesbrough": (R, W, "solid"),
    "fulham": (W, K, "solid"),
    "wolves": (OR, K, "solid"),
    "wolverhampton": (OR, K, "solid"),
    "crystal palace": (B, R, "stripes"),
    "brighton": (B, W, "stripes"),
    "nottingham forest": (R, W, "solid"),
    "sheffield united": (R, W, "stripes"),
    "sheffield wednesday": (B, W, "stripes"),
    "west brom": (NB, W, "stripes"),
    "stoke": (R, W, "stripes"),
    "norwich": (Y, G, "solid"),
    "watford": (Y, K, "solid"),
    "bournemouth": (R, K, "stripes"),
    "burnley": (CL, SK, "solid"),
    "derby": (W, K, "solid"),
    "ipswich": (B, W, "solid"),
    "coventry": (SK, W, "solid"),
    "wimbledon": (B, Y, "solid"),
    # Italia
    "juventus": (K, W, "stripes"),
    "milan": (R, K, "stripes"),
    "inter": (B, K, "stripes"),
    "roma": (DR, OR, "solid"),
    "lazio": (SK, W, "solid"),
    "napoli": (SK, W, "solid"),
    "fiorentina": (PU, W, "solid"),
    "parma": (W, K, "band"),
    "torino": (CL, W, "solid"),
    "atalanta": (K, B, "stripes"),
    "sampdoria": (B, W, "band"),
    "udinese": (K, W, "stripes"),
    "bologna": (R, NB, "stripes"),
    "hellas": (B, Y, "stripes"),
    "sassuolo": (G, K, "stripes"),
    "genoa": (R, NB, "half"),
    "cagliari": (R, NB, "half"),
    "empoli": (B, W, "solid"),
    "lecce": (Y, R, "solid"),
    "venezia": (K, OR, "solid"),
    "perugia": (R, W, "solid"),
    "brescia": (B, W, "solid"),
    "vicenza": (R, W, "solid"),
    "piacenza": (R, W, "solid"),
    "reggina": (CL, W, "solid"),
    "como": (B, W, "solid"),
    "monza": (R, W, "solid"),
    "salernitana": (CL, W, "solid"),
    # Alemania
    "bayern": (R, W, "solid"),
    "dortmund": (Y, K, "solid"),
    "schalke": (B, W, "solid"),
    "leverkusen": (R, K, "band"),
    "wolfsburg": (G, W, "solid"),
    "gladbach": (W, G, "band"),
    "mönchengladbach": (W, G, "band"),
    "leipzig": (R, W, "solid"),
    "stuttgart": (W, R, "band"),
    "hamburg": (B, W, "solid"),
    "werder": (G, W, "solid"),
    "hertha": (B, W, "stripes"),
    "frankfurt": (K, R, "solid"),
    "eintracht": (K, R, "solid"),
    "köln": (W, R, "solid"),
    "koln": (W, R, "solid"),
    "kaiserslautern": (R, W, "solid"),
    "freiburg": (R, W, "solid"),
    "mainz": (R, W, "solid"),
    "augsburg": (R, G, "band"),
    "hoffenheim": (B, W, "solid"),
    "union berlin": (R, W, "solid"),
    "bochum": (B, W, "solid"),
    "nürnberg": (DR, W, "solid"),
    "nurnberg": (DR, W, "solid"),
    "hannover": (G, W, "solid"),
    "energie": (R, W, "solid"),
    "hansa": (B, W, "solid"),
    "duisburg": (B, W, "stripes"),
    "unterhaching": (R, B, "solid"),
    # Francia
    "paris": (NB, R, "band"),
    "psg": (NB, R, "band"),
    "marseille": (SK, W, "solid"),
    "lyon": (W, R, "band"),
    "monaco": (R, W, "diagonal"),
    "lille": (R, NB, "solid"),
    "bordeaux": (NB, W, "band"),
    "nantes": (Y, G, "solid"),
    "nice": (R, K, "stripes"),
    "rennes": (R, K, "solid"),
    "lens": (R, Y, "solid"),
    "auxerre": (W, B, "solid"),
    "toulouse": (PU, W, "solid"),
    "montpellier": (NB, OR, "solid"),
    "strasbourg": (B, W, "solid"),
    "metz": (CL, W, "solid"),
    "sedan": (R, G, "solid"),
    "troyes": (B, W, "solid"),
    "sochaux": (Y, B, "solid"),
    "bastia": (B, W, "solid"),
    "reims": (R, W, "solid"),
    # Países Bajos
    "ajax": (R, W, "band"),
    "psv": (R, W, "stripes"),
    "feyenoord": (R, W, "half"),
    "az alkmaar": (R, W, "solid"),
    "twente": (R, W, "solid"),
    "utrecht": (R, W, "half"),
    "vitesse": (Y, K, "solid"),
    "heerenveen": (SK, W, "stripes"),
    "groningen": (G, W, "solid"),
    "willem ii": (R, W, "band"),
    "roda": (Y, K, "stripes"),
    "nec": (R, K, "solid"),
    # Portugal
    "benfica": (R, W, "solid"),
    "porto": (B, W, "stripes"),
    "sporting": (G, W, "hoops"),
    "braga": (R, W, "solid"),
    "guimaraes": (W, K, "solid"),
    "guimarães": (W, K, "solid"),
    "boavista": (K, W, "hoops"),
    "belenenses": (B, W, "solid"),
    # Turquía
    "galatasaray": (R, Y, "half"),
    "fenerbahce": (Y, NB, "stripes"),
    "fenerbahçe": (Y, NB, "stripes"),
    "besiktas": (K, W, "stripes"),
    "beşiktaş": (K, W, "stripes"),
    "trabzonspor": (CL, SK, "solid"),
    # Otros grandes
    "celtic": (G, W, "hoops"),
    "rangers": (B, W, "solid"),
    "anderlecht": (PU, W, "solid"),
    "club brugge": (B, K, "stripes"),
    "genk": (B, W, "solid"),
    "standard": (R, W, "solid"),
    "olympiacos": (R, W, "stripes"),
    "panathinaikos": (G, W, "solid"),
    "aek": (Y, K, "solid"),
    "boca juniors": (NB, Y, "band"),
    "river plate": (W, R, "diagonal"),
    "flamengo": (R, K, "hoops"),
    "palmeiras": (G, W, "solid"),
    "santos": (W, K, "solid"),
    "corinthians": (W, K, "solid"),
    "sao paulo": (W, R, "band"),
    "são paulo": (W, R, "band"),
    "gremio": (SK, K, "stripes"),
    "grêmio": (SK, K, "stripes"),
    "inter miami": (K, W, "solid"),
    "la galaxy": (W, NB, "diagonal"),
}

# Paleta plausible de relleno (parejas de color de fútbol habituales).
FALLBACK = [
    (R, W, "solid"), (B, W, "solid"), (G, W, "solid"), (Y, K, "solid"),
    (R, W, "stripes"), (B, W, "stripes"), (K, W, "stripes"), (G, W, "stripes"),
    (W, R, "band"), (W, B, "band"), (R, W, "half"), (B, W, "half"),
    (SK, W, "solid"), (NB, W, "solid"), (PU, W, "solid"), (CL, SK, "solid"),
    (W, G, "solid"), (Y, G, "solid"), (OR, K, "solid"), (R, K, "solid"),
]


def normalize(name: str) -> str:
    txt = unicodedata.normalize("NFKD", (name or "").lower())
    txt = "".join(c for c in txt if not unicodedata.combining(c))
    txt = re.sub(r"[^a-z0-9ñ ]", " ", txt)
    return re.sub(r"\s+", " ", txt).strip()


def kit_for(name: str, seed: str = "") -> list:
    """Devuelve [c1, c2, pattern] para un club. Curación primero, hash después."""
    norm = normalize(name)
    best = None
    for frag, kit in CURATED.items():
        f = normalize(frag)
        if f and f in norm and (best is None or len(f) > len(best[0])):
            best = (f, kit)
    if best:
        return list(best[1])
    h = 0
    for ch in (seed or name or "x"):
        h = (h * 131 + ord(ch)) & 0x7FFFFFFF
    return list(FALLBACK[h % len(FALLBACK)])
