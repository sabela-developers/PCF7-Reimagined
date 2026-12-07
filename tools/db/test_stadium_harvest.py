#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Batería OFFLINE durable del harvester de estadios endurecido
(ladrillo 2026-12-07, recreada como herramienta permanente tras el piloto
de recosecha — la original del ciclo de purga fue ad-hoc y se perdió).

Valida pick_candidate() contra los patrones reales de la auditoría de FP
(artifacts/analysis/estadios_fp_informe.md) sin red: páginas sintéticas con
los títulos literales que colaron o que deben ser aceptados. La regla de
oro del proyecto: MEJOR HUECO QUE FOTO EQUIVOCADA.

Casos de RECHAZO (deben devolver None):
  - los homónimos del piso 1 purgado (Leipzig para Salzbourg, Sfântu
    Gheorghe para Botoșani/Miercurea-Ciuc, Alger para Meridja, Rousse para
    Lubiméts) — títulos reconstruidos según el patrón documentado;
  - tivoli←Innsbruck y trud←Podolsk (literales del informe, piso 2);
  - allianz←Sydney (concierto en otra ciudad).

Casos de ACEPTACIÓN (deben devolver la página):
  - metro-anidación con ciudad propia en título (akron/zapopan);
  - rival de partido con ciudad propia en título (costières/bastia);
  - los dos casos clave del piloto de recosecha: fotos VERDADERAS de
    Salzbourg (exónimo plegado salzbourg/salzburg) y Miercurea-Ciuc.

Uso: python tools/db/test_stadium_harvest.py
"""

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import stadium_geo
import harvest_stadiums as hs


def page(title: str, width: int = 1200) -> dict:
    return {"title": title, "index": 1,
            "imageinfo": [{"mime": "image/jpeg", "width": width, "url": "https://x"}]}


def main() -> int:
    stadiums = hs.load_stadiums()
    uni = stadium_geo.UniversoGeo(HERE.parent.parent, stadiums, avisar=None)

    rechazos = [
        # (nombre estadio, ciudad pack, título Commons que colaría sin endurecer)
        ("Tivoli", "Aix-la-Chapelle", "File:Innsbruck - Tivoli Stadion1.jpg"),
        ("Trud Stadium", "Tomsk", "File:Podolsk stadion trud 2005.jpg"),
        ("Red Bull Arena", "Salzbourg", "File:Red Bull Arena Leipzig (1 von 1).jpg"),
        ("Red Bull Arena", "Salzbourg", "File:Red Bull arena, Leipzig von oben Zentralstadion.jpg"),
        ("Stadionul Municipal", "Botoșani", "File:Stadionul Municipal (Sfântu Gheorghe).jpg"),
        ("Stadionul Municipal", "Miercurea-Ciuc", "File:Stadionul Municipal (Sfântu Gheorghe).jpg"),
        ("Stade 20 Août 1955", "Meridja", "File:Stade du 20 Août 1955 (Alger).jpg"),
        ("Gradski Stadium", "Lubiméts", "File:Gradski Stadium (Rousse).jpg"),
        ("Allianz Stadion", "Vienne", "File:Elton John at Allianz Stadium, Sydney.jpg"),
        # títulos de partido sin palabra-recinto: documentación del evento
        # (tifos/acción), no vista del estadio — coló una coreografía de
        # ultras como 'foto' del Red Bull Arena de Salzbourg (2026-12-07)
        ("Red Bull Arena", "Salzbourg",
         "File:FC Red Bull Salzburg gegen Wolfsberger AC (2. März 2019) 11.jpg"),
        ("Red Bull Arena", "Salzbourg",
         "File:FC Red Bull Salzburg gegen SC Wiener Neustadt (5. Oktober 2014) 01.jpg"),
        # los 5 interurbanos ex-soviéticos literales de la recosecha
        # (2026-12-07, pieza 2: nombre todo-genérico exige ciudad propia —
        # la ciudad ajena va en CABECERA o tras 'in', donde la regla de
        # evidencia no mira, y esas ciudades no están en el universo)
        ("Trud Stadium", "Tomsk", "File:Serpukhov Trud Stadium North-West Side.jpg"),
        ("Shakhtyor Stadium", "Karaganda", "File:Shakhtyor Stadium in Partizansk.JPG"),
        ("Torpedo Stadium", "Jodzina", "File:Torpedo stadium (Mytistchi).webp"),
        ("Dynamo Stadium", "Makhatchkala", "File:Poltava Dynamo Stadium Volleyball court.webp"),
        ("Druzhba Stadium", "Dobritch", "File:Haisyn Druzhba Stadium 3.jpg"),
        # el literal de la lista negra que la pieza 2 caza por sí sola:
        # las reglas geo crecieron y el agujero dejó de existir (éxito,
        # no regresión — el caso vivía en la sección lista_negra esperando
        # que las reglas NO lo cazaran; la pieza 2 lo gradúa a rechazo)
        ("Trud Stadium", "Tomsk", "File:Trud stadium Serpukhov.jpg"),
        # pieza 1 de recosecha: proximidad geograph sin recinto — los dos
        # únicos 'footpath' de la colección (1059), ambos FP demostrados
        ("Victoria Park", "Dingwall",
         "File:Footpath by Victoria Park, Dingwall - geograph.org.uk - 5548268.jpg"),
        ("MKM Stadium", "Kingston upon Hull",
         "File:MKM Stadium Eastern Footpath Railbridge View, Kingston upon Hull Mar26.jpg"),
    ]
    aceptaciones = [
        # metro-anidación con ciudad propia en el título
        ("Estadio Akron", "Guadalajara",
         "File:Estadio Akron, Zapopan (Guadalajara), Jalisco, Mexico.png"),
        # rival de partido en el título, pero ciudad propia presente
        ("stade des Costières", "Nîmes",
         "File:Nimes Olympique - SC Bastia (Ligue 2) au Stade des Costières.jpg"),
        # pilotos de recosecha: la foto VERDADERA con la ciudad en el título
        ("Red Bull Arena", "Salzbourg", "File:Red Bull Arena(Salzburg).jpg"),
        ("Stadionul Municipal", "Miercurea-Ciuc",
         "File:Stadionul Municipal (Miercurea Ciuc).jpg"),
        # vista pre-partido con el recinto mencionado: NO es documentación
        # del evento aunque el título cite el partido — se acepta
        ("Camp Nou", "Barcelone",
         "File:Camp nou before F.C. Barcelona - Real Madrid league match of 2012.JPG"),
        # piezas 2+3 de recosecha (2026-12-07): 'dinamo' es nombre
        # ex-soviético todo-genérico y exige ciudad — pero la foto VERDADERA
        # la lleva y debe entrar: el plegado de exónimos colapsa geminadas
        # (tbilisi/tbilissi) — sin la pieza 3 la pieza 2 habría rechazado
        # esta foto correcta demostrada
        ("Dinamo Arena", "Tbilissi", "File:Dinamo Stadium, Tbilisi.jpg"),
        # control negativo de autodesambiguados: 'coast' no es genérico
        # ex-soviético → la pieza 2 NO aplica y el fallback sin ciudad
        # sigue valiendo aunque el nombre empiece por 'central'
        ("Central Coast Stadium", "Gosford", "File:Centralcoast stadium (cropped).jpg"),
        # idem con ciudad propia en el nombre: 'yekaterinburg' autodesambigüa
        # y el plegado y/yekaterinburg reconoce además la ciudad en el título
        ("Central Stadium Yekaterinburg", "Iekaterinbourg",
         "File:Central Stadium, Yekaterinburg (August 2022) - 2.jpg"),
    ]

    # FP del piso 2 de recosecha que las reglas geo NO pueden cazar solas
    # (agujeros estructurales documentados en ROADMAP 2026-12-07):
    #   - el título no menciona ninguna ciudad (Mandala krida: el recinto
    #     verdadero es el Mandala Krida de Yogyakarta, no el Mandala de
    #     Jayapura — y ya se purgó una vez y se recosechó intacto);
    #   - la ciudad ajena no existe en el universo (Serpukhov no tiene club
    #     en packs ni upstream: no hay token que reconocer);
    #   - el nombre del estadio ES una ciudad ajena (Tivoli es un pueblo de
    #     Italia con la Villa Adriana: el token forma parte del nombre y la
    #     regla excluye los tokens del propio nombre de la evidencia).
    # Solo los caza la LISTA NEGRA de pares que escribe purge_estadios.py.
    lista_negra = [
        ("Stadion Mandala", "Jayapura", "File:Mandala krida stadium (Unsplash).jpg"),
        # 'Trud stadium Serpukhov' vivía aquí: la pieza 2 de recosecha
        # (2026-12-07) lo graduó a rechazo por regla — el nombre es todo
        # genérico ex-soviético y el título no menciona Tomsk; está en la
        # sección de rechazos como éxito del endurecimiento
        ("Tivoli", "Aix-la-Chapelle",
         "File:The Stadium Garden, Hadrian's Villa, Tivoli (37427189094).jpg"),
    ]

    fallos = []
    for name, city, title in rechazos:
        tokens = hs.sig_tokens(name)
        hit = hs.pick_candidate([page(title)], tokens, name, city, uni)
        if hit is not None:
            fallos.append(f"RECHAZO NO APLICADO: {name} ({city}) aceptó {title!r}")
    for name, city, title in aceptaciones:
        tokens = hs.sig_tokens(name)
        hit = hs.pick_candidate([page(title)], tokens, name, city, uni)
        if hit is None:
            fallos.append(f"ACEPTACIÓN PERDIDA: {name} ({city}) rechazó {title!r}")

    # lista negra: primero se demuestra el agujero (sin lista negra el título
    # PASA la validación — por eso hace falta la lista) y luego el tapón
    for name, city, title in lista_negra:
        tokens = hs.sig_tokens(name)
        hs._FP_CACHE = {}
        hit_sin = hs.pick_candidate([page(title)], tokens, name, city, uni)
        if hit_sin is None:
            fallos.append(f"AGUJERO NO DEMOSTRADO: {name} ({city}) ya rechaza {title!r} "
                          "sin lista negra — las reglas geo crecieron, revisar si la "
                          "lista sigue haciendo falta para este caso")
        hs._FP_CACHE = {f"{name}|{city}": [title]}
        hit_con = hs.pick_candidate([page(title)], tokens, name, city, uni)
        if hit_con is not None:
            fallos.append(f"LISTA NEGRA NO APLICADA: {name} ({city}) aceptó {title!r} vetado")
        # el veto es POR PAR: con la misma lista negra cargada, el mismo
        # título sigue siendo aceptable para otro estadio homónimo
        hit_otro = hs.pick_candidate([page(title)], tokens, name, "Ciudad Ajena Inexistente", uni)
        if hit_otro is None:
            fallos.append(f"VETO DE PAR ROTO: {title!r} vetado también para otra ciudad")
    hs._FP_CACHE = None  # recarga perezosa real en usos posteriores

    total = len(rechazos) + len(aceptaciones) + len(lista_negra)
    if fallos:
        print(f"BATERÍA {total - len(fallos)}/{total} — FALLOS:")
        for f in fallos:
            print("  -", f)
        return 1
    print(f"BATERÍA {total}/{total} OK — endurecimiento intacto y recall correcto")
    return 0


if __name__ == "__main__":
    sys.exit(main())
