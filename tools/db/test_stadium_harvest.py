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

    total = len(rechazos) + len(aceptaciones)
    if fallos:
        print(f"BATERÍA {total - len(fallos)}/{total} — FALLOS:")
        for f in fallos:
            print("  -", f)
        return 1
    print(f"BATERÍA {total}/{total} OK — endurecimiento intacto y recall correcto")
    return 0


if __name__ == "__main__":
    sys.exit(main())
