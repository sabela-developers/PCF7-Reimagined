#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Inyecta en los SeasonPacks la POSICIÓN FINAL de cada club en la temporada
ANTERIOR de su liga (clave `pp`). El frontend la usa para ordenar los clubes
de la Base de datos como pidió el usuario: campeón primero, luego segundo…
Los recién ascendidos no llevan `pp` (su posición en segunda NO vale).

Fuente primaria: football-data.co.uk — CSVs públicos con TODOS los resultados
de las grandes ligas europeas desde 1993/94. Se descargan una sola vez a
artifacts/positions/fd_csv/ (reanudable, ritmo educado ~1 req/s) y la
clasificación final se calcula de los resultados con el desempate propio de
cada liga:
  - ESP/ITA/PRT/TUR/GRC: cara a cara (mini-liga entre empatados: puntos,
    luego diferencia de goles del cara a cara), luego DG general y GF.
  - ENG/DEU/FRA/NLD/BEL/SCO: diferencia de goles general, luego GF.

Límites conocidos (documentados en AGENTS.md):
  - Deducciones de puntos administrativas no se reflejan (Calciopoli 06/07…).
  - Ligas con playoff final (Bélgica desde 2009/10, Grecia algunos años):
    la tabla cruda de todos los partidos puede desviarse de la oficial en
    puestos medios. Es cosmético (solo ordena la lista de clubes).
  - Ligas sin cobertura en football-data (UKR, CZE, HRV, SRB…): sin `pp`.

El join de nombres football-data ('Ath Bilbao', 'La Coruna'…) con nuestros
clubes usa el índice de nombres de la tabla club de OpenFootballBase
(wikipedia_title/name_en/name_fr/name_local + club_name del pack) más una
tabla de alias manual curada aquí abajo (FD_ALIAS). Informe de cobertura:
artifacts/positions/positions_report.json.

Uso: python tools/db/export_positions.py [--solo ESP-LL] [--sin-descarga]
Se invoca también desde export_game.py / export_all.py (cadena de regen),
después de export_coaches.py.
"""

import csv
import difflib
import io
import json
import sys
import time
import unicodedata
from pathlib import Path

import duckdb

try:
    import requests
except ImportError:
    sys.exit("falta requests: pip install requests")

HERE = Path(__file__).resolve().parent
DATA = HERE.parent.parent / "artifacts" / "openfootballbase"
SEASONS_DIR = HERE.parent.parent / "public" / "data" / "seasons"
OUT_DIR = HERE.parent.parent / "artifacts" / "positions"
CSV_DIR = OUT_DIR / "fd_csv"
UA = {"User-Agent": "PCF7-Reimagined/1.0 (proyecto personal educativo)"}

# Competición del pack -> división de football-data.
FD_DIV = {
    "ESP-LL": "SP1", "ENG-PL": "E0", "ITA-SA": "I1", "DEU-BL": "D1",
    "FRA-L1": "F1", "NLD-ED": "N1", "BEL-PL": "B1", "PRT-PL": "P1",
    "TUR-SL": "T1", "GRC-L1": "G1", "SCO-L1": "SC0",
}

# Desempate por cara a cara (vs diferencia de goles general).
H2H_LEAGUES = {"ESP-LL", "ITA-SA", "PRT-PL", "TUR-SL", "GRC-L1"}

# Alias manual: nombre football-data -> título de Wikipedia del club.
# Curado a mano tras inspeccionar positions_report.json; solo hace falta
# donde el emparejador automático falla o duda.
FD_ALIAS = {
    # España
    "Ath Bilbao": "Athletic Bilbao", "Ath Madrid": "Atlético Madrid",
    "La Coruna": "Deportivo de La Coruña", "Espanol": "RCD Espanyol",
    "Celta": "Celta de Vigo", "Sociedad": "Real Sociedad",
    "Vallecano": "Rayo Vallecano", "Santander": "Racing de Santander",
    "Alaves": "Deportivo Alavés", "Malaga": "Málaga CF",
    "Betis": "Real Betis", "Zaragoza": "Real Zaragoza",
    "Mallorca": "RCD Mallorca", "Oviedo": "Real Oviedo",
    "Valladolid": "Real Valladolid", "Gijon": "Sporting de Gijón",
    "Hercules": "Hércules CF", "Almeria": "UD Almería",
    "Leganes": "CD Leganés", "Cadiz": "Cádiz CF", "Murcia": "Real Murcia CF",
    "Sp Gijon": "Sporting de Gijón",
    "Las Palmas": "UD Las Palmas", "Recreativo": "Recreativo de Huelva",
    "Sevilla": "Sevilla FC", "Valencia": "Valencia CF",
    "Real Madrid": "Real Madrid CF", "Barcelona": "FC Barcelona",
    "Villarreal": "Villarreal CF", "Numancia": "CD Numancia",
    "Osasuna": "CA Osasuna", "Getafe": "Getafe CF", "Levante": "Levante UD",
    "Tenerife": "CD Tenerife", "Xerez": "Xerez CD", "Granada": "Granada CF",
    "Eibar": "SD Eibar", "Huesca": "SD Huesca", "Elche": "Elche CF",
    "Girona": "Girona FC", "Albacete": "Albacete Balompié",
    # Inglaterra
    "Man United": "Manchester United F.C.", "Man City": "Manchester City F.C.",
    "Wolves": "Wolverhampton Wanderers F.C.", "Spurs": "Tottenham Hotspur F.C.",
    "Newcastle": "Newcastle United F.C.", "West Ham": "West Ham United F.C.",
    "Leeds": "Leeds United F.C.", "Leicester": "Leicester City F.C.",
    "Everton": "Everton F.C.", "Liverpool": "Liverpool F.C.",
    "Arsenal": "Arsenal F.C.", "Chelsea": "Chelsea F.C.",
    "Aston Villa": "Aston Villa F.C.", "Blackburn": "Blackburn Rovers F.C.",
    "Bolton": "Bolton Wanderers F.C.", "Charlton": "Charlton Athletic F.C.",
    "Coventry": "Coventry City F.C.", "Derby": "Derby County F.C.",
    "Ipswich": "Ipswich Town F.C.", "Middlesbrough": "Middlesbrough F.C.",
    "Southampton": "Southampton F.C.", "Sunderland": "Sunderland A.F.C.",
    "Bradford": "Bradford City A.F.C.", "Watford": "Watford F.C.",
    "Fulham": "Fulham F.C.", "Birmingham": "Birmingham City F.C.",
    "West Brom": "West Bromwich Albion F.C.", "Portsmouth": "Portsmouth F.C.",
    "Crystal Palace": "Crystal Palace F.C.", "Norwich": "Norwich City F.C.",
    "Wigan": "Wigan Athletic F.C.", "Sheffield United": "Sheffield United F.C.",
    "Reading": "Reading F.C.", "Hull": "Hull City A.F.C.",
    "Stoke": "Stoke City F.C.", "Burnley": "Burnley F.C.",
    "Blackpool": "Blackpool F.C.", "QPR": "Queens Park Rangers F.C.",
    "Swansea": "Swansea City A.F.C.", "Cardiff": "Cardiff City F.C.",
    "Bournemouth": "AFC Bournemouth", "Brighton": "Brighton & Hove Albion F.C.",
    "Huddersfield": "Huddersfield Town A.F.C.", "Brentford": "Brentford F.C.",
    "Nottingham Forest": "Nottingham Forest F.C.", "Luton": "Luton Town F.C.",
    "Milton Keynes Dons": "Milton Keynes Dons F.C.",
    "Nott'm Forest": "Nottingham Forest F.C.", "Tottenham": "Tottenham Hotspur F.C.",
    # Italia
    "Inter": "Inter Milan", "Milan": "A.C. Milan", "Juventus": "Juventus FC",
    "Roma": "A.S. Roma", "Lazio": "S.S. Lazio", "Parma": "Parma Calcio 1913",
    "Fiorentina": "ACF Fiorentina", "Udinese": "Udinese Calcio",
    "Bologna": "Bologna F.C. 1909", "Sampdoria": "U.C. Sampdoria",
    "Atalanta": "Atalanta B.C.", "Torino": "Torino F.C.",
    "Napoli": "S.S.C. Napoli", "Cagliari": "Cagliari Calcio",
    "Chievo": "A.C. ChievoVerona", "Verona": "Hellas Verona F.C.",
    "Bari": "S.S.C. Bari", "Lecce": "U.S. Lecce", "Brescia": "Brescia Calcio",
    "Perugia": "A.C. Perugia Calcio", "Vicenza": "L.R. Vicenza",
    "Piacenza": "Piacenza Calcio 1919", "Venezia": "Venezia F.C.",
    "Reggina": "Reggina 1914", "Empoli": "Empoli F.C.",
    "Livorno": "A.S. Livorno Calcio", "Catania": "Catania FC",
    "Palermo": "Palermo FC", "Genoa": "Genoa C.F.C.",
    "Siena": "Siena FC SSD", "Cesena": "Cesena FC",
    "Novara": "Novara FC", "Sassuolo": "US Sassuolo Calcio",
    "Frosinone": "Frosinone Calcio", "Crotone": "F.C. Crotone",
    "Benevento": "Benevento Calcio", "Spal": "S.P.A.L.",
    "Spezia": "Spezia Calcio", "Monza": "A.C. Monza",
    "Salernitana": "US Salernitana 1919", "Como": "Como 1907",
    "Modena": "Modena FC 2018", "Messina": "A.C.R. Messina",
    "Ascoli": "Ascoli Calcio 1898 F.C.", "Treviso": "Treviso F.B.C. 1993",
    "Ancona": "A.C. Ancona", "Ternana": "Ternana Calcio",
    # Alemania
    "Bayern Munich": "FC Bayern Munich", "Dortmund": "Borussia Dortmund",
    "Leverkusen": "Bayer 04 Leverkusen", "Schalke": "FC Schalke 04",
    "Hamburg": "Hamburger SV", "Werder Bremen": "SV Werder Bremen",
    "Wolfsburg": "VfL Wolfsburg", "Stuttgart": "VfB Stuttgart",
    "M'gladbach": "Borussia Mönchengladbach",
    "Hertha Berlin": "Hertha BSC", "Kaiserslautern": "1. FC Kaiserslautern",
    "Munich 1860": "TSV 1860 Munich", "FC Koln": "1. FC Köln",
    "Eintracht Frankfurt": "Eintracht Frankfurt", "Freiburg": "SC Freiburg",
    "Bochum": "VfL Bochum", "Hannover": "Hannover 96",
    "Nurnberg": "1. FC Nürnberg", "Mainz": "1. FSV Mainz 05",
    "Duisburg": "MSV Duisburg", "Cottbus": "FC Energie Cottbus",
    "Rostock": "FC Hansa Rostock", "Bielefeld": "Arminia Bielefeld",
    "Hoffenheim": "TSG 1899 Hoffenheim", "Karlsruhe": "Karlsruher SC",
    "Aachen": "Alemannia Aachen", "Augsburg": "FC Augsburg",
    "St Pauli": "FC St. Pauli", "Paderborn": "SC Paderborn 07",
    "Ingolstadt": "FC Ingolstadt 04", "Darmstadt": "SV Darmstadt 98",
    "RB Leipzig": "RB Leipzig", "Union Berlin": "1. FC Union Berlin",
    "Dusseldorf": "Fortuna Düsseldorf", "Braunschweig": "Eintracht Braunschweig",
    "Greuther Furth": "SpVgg Greuther Fürth", "Heidenheim": "1. FC Heidenheim", "Ein Frankfurt": "Eintracht Frankfurt",
    "Unterhaching": "SpVgg Unterhaching", "Ulm": "SSV Ulm 1846",
    "Holstein Kiel": "Holstein Kiel", "Wattenscheid": "SG Wattenscheid 09",
    # Francia
    "Paris SG": "Paris Saint-Germain FC", "Marseille": "Olympique de Marseille",
    "Lyon": "Olympique Lyonnais", "Monaco": "AS Monaco FC",
    "Bordeaux": "FC Girondins de Bordeaux", "Lens": "RC Lens",
    "Auxerre": "AJ Auxerre", "Nantes": "FC Nantes", "Rennes": "Stade Rennais FC",
    "Lille": "Lille OSC", "Nice": "OGC Nice", "Toulouse": "Toulouse FC",
    "Strasbourg": "RC Strasbourg Alsace", "Metz": "FC Metz",
    "Guingamp": "En Avant Guingamp", "Sedan": "CS Sedan Ardennes",
    "Sochaux": "FC Sochaux-Montbéliard", "Le Mans": "Le Mans FC",
    "Caen": "Stade Malherbe Caen", "Bastia": "SC Bastia",
    "Ajaccio": "AC Ajaccio", "Nancy": "AS Nancy Lorraine",
    "Valenciennes": "Valenciennes FC", "Grenoble": "Grenoble Foot 38",
    "Boulogne": "US Boulogne", "Saint-Etienne": "AS Saint-Étienne",
    "Le Havre": "Le Havre AC", "Lorient": "FC Lorient",
    "Brest": "Stade Brestois 29", "Arles": "AC Arles",
    "Evian": "Thonon Evian Grand Genève FC", "Dijon": "Dijon FCO",
    "Troyes": "ES Troyes AC", "Montpellier": "Montpellier HSC",
    "Reims": "Stade de Reims", "GFC Ajaccio": "Gazélec Ajaccio",
    "Ajaccio GFCO": "Gazélec Ajaccio", "St Etienne": "AS Saint-Étienne",
    "Angers": "Angers SCO", "Amiens": "Amiens SC", "Nimes": "Nîmes Olympique",
    "Clermont": "Clermont Foot", "Istres": "FC Istres",
    # Países Bajos
    "Ajax": "AFC Ajax", "PSV": "PSV Eindhoven", "Feyenoord": "Feyenoord",
    "AZ": "AZ Alkmaar", "Twente": "FC Twente", "Utrecht": "FC Utrecht",
    "Vitesse": "SBV Vitesse", "Heerenveen": "SC Heerenveen",
    "Groningen": "FC Groningen", "Willem II": "Willem II (football club)",
    "Roda": "Roda JC Kerkrade", "Den Bosch": "FC Den Bosch",
    "NAC Breda": "NAC Breda", "Zwolle": "PEC Zwolle",
    "Sparta Rotterdam": "Sparta Rotterdam", "NEC": "NEC Nijmegen",
    "Go Ahead Eagles": "Go Ahead Eagles", "Excelsior": "Excelsior Rotterdam",
    "Volendam": "FC Volendam", "RBC Roosendaal": "RBC Roosendaal",
    "Venlo": "VVV-Venlo", "Den Haag": "ADO Den Haag",
    "Waalwijk": "RKC Waalwijk", "Heracles": "Heracles Almelo",
    "Cambuur": "SC Cambuur", "Emmen": "FC Emmen", "Sittard": "Fortuna Sittard",
    "Almere City": "Almere City FC", "Telstar": "SC Telstar",
    "MVV": "MVV Maastricht", "Dordrecht": "FC Dordrecht",
    "Oss": "TOP Oss", "Eindhoven": "FC Eindhoven",
    "Alkmaar": "AZ Alkmaar",
    # Bélgica
    "Anderlecht": "R.S.C. Anderlecht", "St. Gilloise": "Royale Union Saint-Gilloise",
    "St Truiden": "Sint-Truidense VV", "FC Brussels": "RWDM Brussels FC",
    "Bergen": "RAEC Mons (1910)", "Mouscron-Peruwelz": "Royal Excel Mouscron", "Club Brugge": "Club Brugge KV",
    "Standard Liege": "Standard Liège", "Genk": "K.R.C. Genk",
    "Gent": "K.A.A. Gent", "Charleroi": "R. Charleroi S.C.",
    "Westerlo": "K.V.C. Westerlo", "Lokeren": "K.S.C. Lokeren Oost-Vlaanderen",
    "Mouscron": ["Royal Excelsior Mouscron", "Royal Excel Mouscron"], "Lierse": "Lierse S.K.",
    "Germinal": ["Beerschot A.C.", "Beerschot"],
    "Antwerp": "Royal Antwerp F.C.", "La Louviere": "R.A.A. Louviéroise",
    "Mechelen": "KV Mechelen", "Sint-Truiden": "Sint-Truidense V.V.",
    "Beveren": "K.S.K. Beveren", "Molenbeek": "R.W.D. Molenbeek",
    "Oostende": "K.V. Oostende", "Zulte-Waregem": "S.V. Zulte Waregem",
    "Cercle Brugge": "Cercle Brugge K.S.V.", "Roeselare": "K.S.V. Roeselare",
    "Tubize": "A.F.C. Tubize", "Kortrijk": "K.V. Kortrijk",
    "Eupen": "K.A.S. Eupen",
    # Waasland-Beveren (club real) no aparece nunca en los packs: su hueco lo
    # ocupa SK Beveren por ruido upstream (el pipeline cree que Beveren siguió
    # en primera). En el mundo del juego el slot es de SK Beveren, así que el
    # fallback es consistente con la ficción del pack.
    "Waasland-Beveren": ["Waasland-Beveren", "SK Beveren", "KSK Beveren"],
    "Beerschot VA": ["K Beerschot VA", "Beerschot"],
    "RWD Molenbeek": "R.W.D. Molenbeek",
    "Waregem": "S.V. Zulte Waregem",
    "Louvieroise": "R.A.A. Louviéroise",
    "Leuven": "Oud-Heverlee Leuven", "Lommel": "Lommel S.K.",
    "Union SG": "Royale Union Saint-Gilloise", "Seraing": "R.F.C. Seraing (1922)",
    "Beerschot": "K. Beerschot V.A.C.", "Dender": "F.C.V. Dender E.H.",
    "RAAL La Louviere": "RAAL La Louvière",
    # Portugal
    "Benfica": "S.L. Benfica", "Porto": "FC Porto", "Sp Lisbon": "Sporting CP",
    "Sp Braga": "S.C. Braga", "Guimaraes": "Vitória S.C.",
    "Boavista": "Boavista F.C.", "Maritimo": "C.S. Marítimo",
    "Belenenses": ["C.F. Os Belenenses", "B-SAD"], "Pacos Ferreira": "F.C. Paços de Ferreira",
    "Nacional": "C.D. Nacional", "Coimbra": "Associação Académica de Coimbra – O.A.F.",
    "Setubal": "Vitória F.C.", "Leiria": "U.D. Leiria",
    "Rio Ave": "Rio Ave F.C.", "Olhanense": "S.C. Olhanense",
    "Beira Mar": "S.C. Beira-Mar", "Farense": "S.C. Farense",
    "Gil Vicente": "Gil Vicente F.C.", "Moreirense": "Moreirense F.C.",
    "Academico Viseu": "Académico de Viseu F.C.", "Aves": "C.D. Aves",
    "Estrela": "C.F. Estrela da Amadora", "Est Amadora": "C.F. Estrela da Amadora",
    "AVS": "AVS Futebol SAD", "Uniao Madeira": "C.F. União", "Penafiel": "F.C. Penafiel",
    "Estoril": "G.D. Estoril Praia", "Tondela": "C.D. Tondela",
    "Feirense": "C.D. Feirense", "Chaves": "G.D. Chaves",
    "Portimonense": "Portimonense S.C.", "Santa Clara": "C.D. Santa Clara",
    "Famalicao": "F.C. Famalicão", "Casa Pia": "Casa Pia A.C.",
    "Arouca": "F.C. Arouca", "Vizela": "F.C. Vizela",
    "Alverca": "F.C. Alverca", "Campomaiorense": "S.C. Campomaiorense",
    "Salgueiros": "S.C. Salgueiros", "Varzim": "Varzim S.C.",
    "Uniao Leiria": "U.D. Leiria", "Naval": "Associação Naval 1º de Maio",
    "Trofense": "C.D. Trofense", "Leixoes": "Leixões S.C.",
    # Turquía
    "Galatasaray": "Galatasaray S.K.", "Fenerbahce": "Fenerbahçe S.K.",
    "Besiktas": "Beşiktaş J.K.", "Trabzonspor": "Trabzonspor",
    "Bursaspor": "Bursaspor", "Sivasspor": "Sivasspor",
    "Basaksehir": "İstanbul Başakşehir F.K.", "Alanyaspor": "Alanyaspor",
    "Kasimpasa": "Kasımpaşa S.K.", "Antalyaspor": "Antalyaspor",
    "Genclerbirligi": "Gençlerbirliği S.K.", "Ankaragucu": "MKE Ankaragücü",
    "Denizlispor": "Denizlispor", "Gaziantepspor": "Gaziantepspor",
    "Kayserispor": "Kayserispor", "Eskisehirspor": "Eskişehirspor",
    "Konyaspor": "Konyaspor", "Samsunspor": "Samsunspor",
    "Akhisar Belediyespor": "Akhisarspor", "Rizespor": "Çaykur Rizespor",
    "Osmanlispor": "Ankaraspor", "Karabukspor": "Karabükspor",
    "Erzurumspor": "Erzurumspor F.K.", "Goztepe": "Göztepe S.K.",
    "Yeni Malatyaspor": "Yeni Malatyaspor", "Hatayspor": "Hatayspor",
    "Altay": "Altay S.K.", "Adana Demirspor": "Adana Demirspor",
    "Umraniyespor": "Ümraniyespor", "Giresunspor": "Giresunspor",
    "Istanbulspor": "İstanbulspor", "Sariyer": "Sarıyer S.K.",
    "Diyarbakirspor": "Diyarbakırspor", "Malatyaspor": "Malatyaspor",
    "Mersin Idman Yurdu": "Mersin İdman Yurdu", "Orduspor": "Orduspor",
    "Vanspor": "Vanspor", "Erzurum BB": "Erzurumspor F.K.",
    "Bodrumspor": "Bodrum F.K.", "Eyupspor": "Eyüpspor",
    "Samsunspor ": "Samsunspor", "Karagumruk": "Fatih Karagümrük S.K.",
    "Pendikspor": "Pendikspor", "Kocaelispor": "Kocaelispor",
    "Ankaraspor": "Ankaraspor", "Manisaspor": "Manisaspor",
    "Elazigspor": "Elazığspor", "Kayseri Erciyesspor": "Kayseri Erciyesspor",
    # Gençlerbirliği OFTAŞ se renombró Hacettepe SK en 2008: mismo club,
    # football-data usa 'Oftasspor' en 2007-08 y 'Hacettepespor' en 2008-09.
    "Oftasspor": ["Hacettepe S.K.", "Hacettepe"],
    "Hacettepespor": ["Hacettepe S.K.", "Hacettepe"],
    "Sakaryaspor": "Sakaryaspor", "Caykur Rizespor": "Çaykur Rizespor",
    "A. Sebatspor": "Akçaabat Sebatspor", "Buyuksehyr": "İstanbul Başakşehir F.K.",
    # Grecia
    "Olympiakos": "Olympiacos F.C.", "Panathinaikos": "Panathinaikos F.C.",
    "AEK Athens": "AEK Athens F.C.", "PAOK": "PAOK F.C.",
    "Aris": "Aris Thessaloniki F.C.", "Xanthi": "Xanthi F.C.",
    "Iraklis": "Iraklis F.C.", "Ionikos": "Ionikos F.C.",
    "Panionios": "Panionios F.C.", "OFI Crete": "OFI Crete F.C.",
    "Egaleo": "Egaleo F.C.", "Kalamaria": "Apollon Kalamarias F.C.",
    "Atromitos": "Atromitos F.C.", "Levadiakos": "Levadiakos F.C.",
    "Larissa": "Athlitiki Enosi Larissa F.C.", "Panserraikos": "Panserraikos F.C.",
    "Ergotelis": "Ergotelis F.C.", "Asteras Tripolis": "Asteras Tripolis F.C.",
    "Kavala": "Kavala F.C.", "Kerkyra": "A.O. Kerkyra",
    "Volos": "Volos F.C.", "Veria": "Veria F.C.",
    "Giannina": "PAS Giannina F.C.", "Kalloni": "AEL Kalloni F.C.",
    "Platanias": "Platanias F.C.", "Lamia": "PAS Lamia 1964",
    "Tripolis": "Asteras Tripolis F.C.", "Panaitolikos": "Panetolikos F.C.",
    "Apollon Smyrnis": "Apollon Smyrnis F.C.", "Panetolikos": "Panetolikos F.C.",
    "Kifisia": "Kifisia FC", "AEL": "Athlitiki Enosi Larissa F.C.",
    "Chania": "Chania FC", "Ethnikos Achnas": "Ethnikos Achna FC",
    "Kerkira": "A.O. Kerkyra", "Ioannina": "PAS Giannina F.C.",
    "AEK": "AEK Athens F.C.", "Larisa": "Athlitiki Enosi Larissa F.C.",
    "OFI": "OFI Crete F.C.", "Olympiakos Volou": "Olympiacos Volos F.C.",
    "Doxa Dramas": "Doxa Drama F.C.", "Niki Volos": "Niki Volos F.C.",
    "Kallithea": "Athens Kallithea F.C.", "Kalithea": "Athens Kallithea F.C.",
    "Panahaiki": "Panachaiki F.C.", "Yiannina": "PAS Giannina F.C.",
    "Paniliakos": "Paniliakos F.C.", "Proodeytiki": "Proodeftiki F.C.",
    "Trikala": "Trikala F.C.", "Athinaikos": "Athinaikos F.C.",
    "Eth Asteras": "Ethnikos Asteras F.C.", "Ethnikos Asteras": "Ethnikos Asteras F.C.",
    "Kalamata": "Kalamata F.C.", "Chalkidona": "Chalkidona F.C.",
    "Panserraikos ": "Panserraikos F.C.",
    # Escocia
    "Celtic": "Celtic F.C.", "Rangers": "Rangers F.C.",
    "Aberdeen": "Aberdeen F.C.", "Hearts": "Heart of Midlothian F.C.",
    "Hibernian": "Hibernian F.C.", "Motherwell": "Motherwell F.C.",
    "Kilmarnock": "Kilmarnock F.C.", "Dundee United": "Dundee United F.C.",
    "Dundee": "Dundee F.C.", "St Johnstone": "St Johnstone F.C.",
    "Inverness": "Inverness Caledonian Thistle F.C.",
    "St Mirren": "St Mirren F.C.", "Ross County": "Ross County F.C.",
    "Hamilton": "Hamilton Academical F.C.", "Partick Thistle": "Partick Thistle F.C.",
    "Dunfermline": "Dunfermline Athletic F.C.", "Falkirk": "Falkirk F.C.",
    "Livingston": "Livingston F.C.", "Gretna": "Gretna F.C.",
}


def norm(s: str) -> str:
    """Normalización agresiva para emparejar nombres: minúsculas, sin
    acentos, solo alfanumérico."""
    s = unicodedata.normalize("NFD", (s or "").lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return "".join(c for c in s if c.isalnum())


def prev_label(label: str) -> str:
    """'2000-01' -> '1999-00'."""
    y0 = int(label[:4])
    return f"{y0 - 1}-{(str(y0 % 100).zfill(2))}"


def next_label(label: str) -> str:
    """'1999-00' -> '2000-01'. El formato es 'AAAA-nn' con nn=(AAAA+1)%100:
    el segundo componente de la temporada siguiente es (y0+2)%100."""
    y0 = int(label[:4])
    return f"{y0 + 1}-{(str((y0 + 2) % 100).zfill(2))}"


def fd_code(label: str) -> str:
    """'1999-00' -> '9900' (código de temporada de football-data: los dos
    últimos dígitos del año de inicio + los dos del año de cierre)."""
    y0 = int(label[:4])
    return f"{str(y0 % 100).zfill(2)}{label[5:7]}"


# ---------------------------------------------------------------- descarga

_last_req = [0.0]


def throttle() -> None:
    wait = _last_req[0] + 1.05 - time.monotonic()
    if wait > 0:
        time.sleep(wait)
    _last_req[0] = time.monotonic()


def download_csv(div: str, code: str) -> Path | None:
    """Descarga (una vez) el CSV de una temporada. Devuelve la ruta o None."""
    dest = CSV_DIR / f"{div}-{code}.csv"
    if dest.exists() and dest.stat().st_size > 500:
        return dest
    url = f"https://www.football-data.co.uk/mmz4281/{code}/{div}.csv"
    CSV_DIR.mkdir(parents=True, exist_ok=True)
    for attempt in range(3):
        throttle()
        try:
            r = requests.get(url, headers=UA, timeout=30)
        except Exception:
            r = None
        if r is not None and r.status_code == 200 and len(r.content) > 500:
            dest.write_bytes(r.content)
            return dest
        if r is not None and r.status_code == 404:
            return None
        time.sleep(3 * (attempt + 1))
    return None


# ------------------------------------------------------------- clasificación

def parse_matches(path: Path) -> list[tuple[str, str, int, int]]:
    out = []
    text = path.read_bytes().decode("latin-1")
    for row in csv.DictReader(io.StringIO(text)):
        # Los CSV antiguos de football-data (Grecia 2000-2005) usan HT/AT en
        # vez de HomeTeam/AwayTeam.
        home = (row.get("HomeTeam") or row.get("HT") or "").strip()
        away = (row.get("AwayTeam") or row.get("AT") or "").strip()
        try:
            hg, ag = int(row.get("FTHG") or ""), int(row.get("FTAG") or "")
        except ValueError:
            continue
        if home and away:
            out.append((home, away, hg, ag))
    return out


def compute_table(matches: list[tuple[str, str, int, int]], h2h: bool) -> list[dict]:
    """Tabla final: puntos 3/1/0; desempate h2h o DG según la liga."""
    teams: dict[str, dict] = {}

    def t(name: str) -> dict:
        return teams.setdefault(name, {"team": name, "pts": 0, "gf": 0, "ga": 0, "w": 0})

    for home, away, hg, ag in matches:
        th, ta = t(home), t(away)
        th["gf"] += hg; th["ga"] += ag
        ta["gf"] += ag; ta["ga"] += hg
        if hg > ag:
            th["pts"] += 3; th["w"] += 1
        elif hg < ag:
            ta["pts"] += 3; ta["w"] += 1
        else:
            th["pts"] += 1; ta["pts"] += 1

    # Mini-liga cara a cara por grupo de empatados a puntos.
    h2h_stats: dict[str, tuple[int, int]] = {}
    if h2h:
        by_pts: dict[int, list[str]] = {}
        for name, st in teams.items():
            by_pts.setdefault(st["pts"], []).append(name)
        for _pts, group in by_pts.items():
            if len(group) < 2:
                continue
            gset = set(group)
            mini = {n: [0, 0] for n in group}  # puntos h2h, dg h2h
            for home, away, hg, ag in matches:
                if home not in gset or away not in gset:
                    continue
                if hg > ag:
                    mini[home][0] += 3
                elif hg < ag:
                    mini[away][0] += 3
                else:
                    mini[home][0] += 1; mini[away][0] += 1
                mini[home][1] += hg - ag
                mini[away][1] += ag - hg
            for n in group:
                h2h_stats[n] = (mini[n][0], mini[n][1])

    def key(st: dict):
        hp, hd = h2h_stats.get(st["team"], (0, 0))
        return (st["pts"], hp, hd, st["gf"] - st["ga"], st["gf"], st["w"])

    table = sorted(teams.values(), key=key, reverse=True)
    for pos, st in enumerate(table, 1):
        st["pos"] = pos
        st["gd"] = st["gf"] - st["ga"]
    return table


# ------------------------------------------------------------------- join

def club_name_index() -> dict[str, list[tuple[str, str]]]:
    """qid -> título Wikipedia y variantes de nombre, de la tabla club de OFB."""
    con = duckdb.connect()
    g = (DATA / "club" / "*.parquet").as_posix()
    rows = con.execute(f"""
        SELECT wikidata_qid, wikipedia_title, name_en, name_fr, name_local
        FROM read_parquet('{g}', union_by_name=true)
        WHERE wikidata_qid IS NOT NULL
    """).fetchall()
    out = {}
    for qid, wt, en, fr, local in rows:
        names = {n for n in (wt, en, fr, local) if n}
        out[qid] = (wt or "", sorted(names))
    return out


def pack_clubs(comp: str, label: str) -> dict[str, dict]:
    """qid -> {title, names} de los clubes del pack de UNA temporada.

    El matcher se construye por temporada objetivo (no con la unión de todas
    las temporadas de la competición): así la ambigüedad entre entidades de
    épocas distintas que nunca coinciden en una liga (Excelsior Mouscron vs
    Excel Mouscron, Belenenses vs B-SAD, Germinal Beerschot vs Beerschot
    moderno) desaparece por construcción, y la resolución de nombres de
    football-data solo puede caer en clubes que de verdad jugaban esa
    temporada. Los clubes ausentes del pack por huecos de datos simplemente
    no se resuelven — no necesitan pp porque no están en el pack."""
    out: dict[str, dict] = {}
    path = SEASONS_DIR / f"{comp}-{label}.json"
    if not path.exists():
        return out
    pack = json.loads(path.read_text(encoding="utf-8"))
    for club in pack.get("clubs", []):
        qid = club.get("club_qid")
        if not qid:
            continue
        entry = out.setdefault(qid, {"title": club.get("club_wikipedia_title") or "", "names": set()})
        for n in (club.get("club_wikipedia_title"), club.get("club_name")):
            if n:
                entry["names"].add(n)
    return out


def build_matcher(comp: str, label: str) -> tuple[dict[str, str], dict[str, str]]:
    """Índice nombre-normalizado -> qid para los clubes del pack comp-label.

    Devuelve (norm_name -> qid, qid -> title). Las claves que normalizan igual
    para dos clubes distintos se descartan (ambigüedad)."""
    clubs = pack_clubs(comp, label)
    ofb = club_name_index()
    norm_map: dict[str, str] = {}
    ambiguous: set[str] = set()
    titles: dict[str, str] = {}
    for qid, info in clubs.items():
        titles[qid] = info["title"]
        names = set(info["names"])
        if qid in ofb:
            names.update(ofb[qid][1])
            if not titles[qid]:
                titles[qid] = ofb[qid][0]
        for n in names:
            key = norm(n)
            if not key:
                continue
            if key in norm_map and norm_map[key] != qid:
                ambiguous.add(key)
            else:
                norm_map[key] = qid
    for key in ambiguous:
        norm_map.pop(key, None)
    return norm_map, titles


def resolve_fd_names(comp: str, fd_names: list[str], norm_map: dict[str, str],
                     titles: dict[str, str]) -> tuple[dict[str, str], list[str], list[str]]:
    """fd_name -> qid. Manual primero; automático después. Devuelve también
    los nombres sin resolver y los resueltos por fuzzy (para revisión)."""
    resolved: dict[str, str] = {}
    unresolved: list[str] = []
    fuzzy_hits: list[str] = []
    keys = list(norm_map.keys())

    def unique_substring(key: str) -> str | None:
        """key contenida en un nombre de club (o al revés) UNA sola vez."""
        if len(key) < 4:
            return None
        cands = set()
        for k, qid in norm_map.items():
            if key in k or (len(k) >= 5 and k in key):
                cands.add(qid)
        return cands.pop() if len(cands) == 1 else None

    for name in sorted(fd_names):
        key = norm(name)
        # 1) alias manual: el valor (o cada candidato de la lista) se
        #    normaliza y se busca en el índice de variantes (robusto a
        #    títulos de Wikipedia renombrados). Los valores multivalor
        #    cubren identidades que cambian de entidad según la época
        #    ('Belenenses' = C.F. Os Belenenses pre-2018 pero B-SAD después;
        #    'Mouscron' = Excelsior pre-2010 pero Excel después): como el
        #    matcher es de una sola temporada y las dos entidades nunca
        #    coexisten en ella, gana el primer candidato presente.
        manual = FD_ALIAS.get(name)
        if manual:
            cands = manual if isinstance(manual, list) else [manual]
            hit = None
            for cand in cands:
                mk = norm(cand)
                hit = norm_map.get(mk) or unique_substring(mk)
                if hit:
                    break
            if hit:
                resolved[name] = hit
                continue
        # 2) exacto normalizado
        if key in norm_map:
            resolved[name] = norm_map[key]
            continue
        # 3) subcadena única ('tottenham' ⊂ 'tottenhamhotspurfc')
        qid = unique_substring(key)
        if qid:
            resolved[name] = qid
            fuzzy_hits.append(f"{name} -> {titles.get(qid, '?')} (subcadena)")
            continue
        # 4) fuzzy difflib con umbral alto
        best = difflib.get_close_matches(key, keys, n=1, cutoff=0.82)
        if best:
            resolved[name] = norm_map[best[0]]
            fuzzy_hits.append(f"{name} -> {titles.get(norm_map[best[0]], '?')}")
            continue
        unresolved.append(name)
    return resolved, unresolved, fuzzy_hits


# ------------------------------------------------------------------ orquesta

def seasons_needed() -> dict[str, set[str]]:
    """comp -> {labels de temporada cuya clasificación hace falta} (T-1 de
    cada pack existente)."""
    need: dict[str, set[str]] = {}
    for path in sorted(SEASONS_DIR.glob("*.json")):
        stem = path.stem
        comp = "-".join(stem.split("-")[:-2])
        label = "-".join(stem.split("-")[-2:])
        if comp in FD_DIV:
            need.setdefault(comp, set()).add(prev_label(label))
    return need


def build_standings_index(only_comp: str | None, skip_download: bool) -> dict:
    """(comp, label) -> {qid: pos}. Con caché en artifacts/positions."""
    index_path = OUT_DIR / "standings_index.json"
    report: dict = {"comps": {}, "unresolved": {}, "fuzzy": {}, "missing_csv": []}
    index: dict[str, dict[str, int]] = {}
    need = seasons_needed()
    for comp, labels in sorted(need.items()):
        if only_comp and comp != only_comp:
            continue
        div = FD_DIV[comp]
        for label in sorted(labels):
            # El matcher se construye contra el pack de la temporada objetivo
            # (la que recibe el pp), no contra la unión histórica: ver
            # pack_clubs.
            norm_map, titles = build_matcher(comp, next_label(label))
            code = fd_code(label)
            path = download_csv(div, code) if not skip_download else (CSV_DIR / f"{div}-{code}.csv")
            if not path or not Path(path).exists():
                report["missing_csv"].append(f"{comp} {label}")
                continue
            matches = parse_matches(Path(path))
            if len(matches) < 30:
                report["missing_csv"].append(f"{comp} {label} (solo {len(matches)} partidos)")
                continue
            table = compute_table(matches, comp in H2H_LEAGUES)
            fd_names = [st["team"] for st in table]
            resolved, unresolved, fuzzy = resolve_fd_names(comp, fd_names, norm_map, titles)
            key = f"{comp}|{label}"
            entry: dict[str, int] = {}
            used_qids: set[str] = set()
            for st in table:
                qid = resolved.get(st["team"])
                if qid and qid not in used_qids:
                    entry[qid] = st["pos"]
                    used_qids.add(qid)
            index[key] = entry
            cov = f"{len(entry)}/{len(table)}"
            report["comps"].setdefault(comp, {})[label] = cov
            if unresolved:
                report["unresolved"].setdefault(comp, {})[label] = unresolved
            if fuzzy:
                report["fuzzy"].setdefault(comp, {})[label] = fuzzy
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    index_path.write_text(json.dumps(index, ensure_ascii=False), encoding="utf-8")
    (OUT_DIR / "positions_report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    return index


def inject_all(only: Path | None = None, skip_download: bool = False,
               only_comp: str | None = None) -> tuple[int, int]:
    """Inyecta club['pp'] en los packs. Devuelve (packs tocados, clubes con pp)."""
    # Siempre se recalcula el índice: los CSV están cacheados en local y el
    # coste es de segundos; solo se descarga lo que falte (salvo --sin-descarga).
    index = build_standings_index(only_comp, skip_download)
    paths = [only] if only else sorted(SEASONS_DIR.glob("*.json"))
    packs = hits = 0
    for path in paths:
        stem = path.stem
        comp = "-".join(stem.split("-")[:-2])
        label = "-".join(stem.split("-")[-2:])
        if comp not in FD_DIV:
            continue
        if only_comp and comp != only_comp:
            continue
        standings = index.get(f"{comp}|{prev_label(label)}") or {}
        pack = json.loads(path.read_text(encoding="utf-8"))
        touched = False
        for club in pack.get("clubs", []):
            qid = club.get("club_qid")
            pos = standings.get(qid) if qid else None
            if pos:
                club["pp"] = pos
                hits += 1
                touched = True
            else:
                club.pop("pp", None)
        if touched or standings:
            path.write_text(json.dumps(pack, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
            packs += 1
    return packs, hits


def main() -> None:
    args = sys.argv[1:]
    only_comp = next((a.split("=", 1)[1] for a in args if a.startswith("--solo")), None)
    skip_download = "--sin-descarga" in args
    only = Path(args[-1]) if args and args[-1].endswith(".json") else None
    packs, hits = inject_all(only=only, skip_download=skip_download, only_comp=only_comp)
    print(f"[positions] pp inyectada en {packs} packs: {hits} clubes")


if __name__ == "__main__":
    main()
