#!/usr/bin/env python3
"""informe_huecos.py — informe de datos ausentes POR EQUIPO en una temporada.

Pensado para alimentar los scripts de recuperacion: por cada club dice
exactamente que falta (foto de estadio, nombre de estadio, escudo,
entrenador, hechos de club, y por jugador: foto, posicion fina con
evidencia, atributos reales FIFA vs heuristicos).

Uso:
  python tools/db/informe_huecos.py ESP-LL-2026-27
  python tools/db/informe_huecos.py ESP-LL-2026-27 --solo-club "Elche"
Salida: artifacts/media/informe_huecos_<pack>.json + resumen por consola.
"""

import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
IDX = ROOT / "public" / "media" / "estadios" / "indice.json"
FOTOS = ROOT / "artifacts" / "media" / "jugadores"
ESCUDOS = ROOT / "artifacts" / "media" / "escudos"


def informe(pack_id: str, solo_club: str | None = None) -> dict:
    pack = json.loads((ROOT / "public" / "data" / "seasons" / f"{pack_id}.json").read_text(encoding="utf-8"))
    idx = json.loads(IDX.read_text(encoding="utf-8")) if IDX.exists() else {"por_club": {}}
    fotos_disk = {f[:-5] for f in os.listdir(FOTOS)} if FOTOS.is_dir() else set()
    escudos_disk = {f[:-5] for f in os.listdir(ESCUDOS)} if ESCUDOS.is_dir() else set()
    escudos_disk |= {f[:-4] for f in os.listdir(ESCUDOS) if f.endswith(".svg")} if ESCUDOS.is_dir() else set()

    clubes = []
    tot = {"clubes": 0, "sin_foto_estadio": 0, "sin_nombre_estadio": 0, "sin_escudo": 0,
           "sin_entrenador": 0, "sin_fundacion": 0, "jugadores": 0, "j_sin_foto": 0,
           "j_sin_pf": 0, "j_heuristicos": 0}
    for c in pack.get("clubs", []):
        if solo_club and solo_club.lower() not in (c.get("club_name") or "").lower():
            continue
        q = c.get("club_qid") or ""
        cf = c.get("cf") or {}
        det = {
            "club": c.get("club_name"), "qid": q,
            "foto_estadio": bool(idx.get("por_club", {}).get(q)),
            "nombre_estadio": bool(c.get("stadium")),
            "estadio": c.get("stadium"),
            "escudo": q in escudos_disk,
            "entrenador": bool(c.get("ch") or c.get("coach")),
            "fundacion": bool(cf.get("fy")),
            "apodo": bool(cf.get("nick")),
            "aforo": bool(c.get("stadium_capacity")),
            "palmares": len(cf.get("t") or []),
            "jugadores": [],
        }
        tot["clubes"] += 1
        tot["sin_foto_estadio"] += 0 if det["foto_estadio"] else 1
        tot["sin_nombre_estadio"] += 0 if det["nombre_estadio"] else 1
        tot["sin_escudo"] += 0 if det["escudo"] else 1
        tot["sin_entrenador"] += 0 if det["entrenador"] else 1
        tot["sin_fundacion"] += 0 if det["fundacion"] else 1
        n_huecos_j = {"foto": 0, "pf": 0, "heuristica": 0}
        for p in c.get("squad", []):
            pq = p.get("qid") or ""
            pcf = p.get("pcf") or {}
            fuente = pcf.get("attributes_source") or ""
            jd = {
                "nombre": p.get("name"), "qid": pq,
                "foto": pq in fotos_disk,
                "pf": bool(p.get("pf")),
                "heuristico": fuente == "heuristica",
            }
            n_huecos_j["foto"] += 0 if jd["foto"] else 1
            n_huecos_j["pf"] += 0 if jd["pf"] else 1
            n_huecos_j["heuristica"] += 1 if jd["heuristico"] else 0
            tot["jugadores"] += 1
            tot["j_sin_foto"] += 0 if jd["foto"] else 1
            tot["j_sin_pf"] += 0 if jd["pf"] else 1
            tot["j_heuristicos"] += 1 if jd["heuristico"] else 0
            det["jugadores"].append(jd)
        det["huecos_jugadores"] = n_huecos_j
        clubes.append(det)

    rep = {"pack": pack_id, "resumen": tot, "clubes": clubes}
    out = ROOT / "artifacts" / "media" / f"informe_huecos_{pack_id}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding="utf-8")
    return rep


if __name__ == "__main__":
    pack_id = sys.argv[1] if len(sys.argv) > 1 else "ESP-LL-2026-27"
    solo = None
    if "--solo-club" in sys.argv:
        solo = sys.argv[sys.argv.index("--solo-club") + 1]
    rep = informe(pack_id, solo)
    r = rep["resumen"]
    print(f"pack {rep['pack']}: {r['clubes']} clubes, {r['jugadores']} jugadores")
    print(f"  sin foto estadio:   {r['sin_foto_estadio']}")
    print(f"  sin nombre estadio: {r['sin_nombre_estadio']}")
    print(f"  sin escudo:         {r['sin_escudo']}")
    print(f"  sin entrenador:     {r['sin_entrenador']}")
    print(f"  sin fundacion:      {r['sin_fundacion']}")
    print(f"  jug. sin foto:      {r['j_sin_foto']} ({100 * r['j_sin_foto'] // max(1, r['jugadores'])}%)")
    print(f"  jug. sin pf real:   {r['j_sin_pf']} ({100 * r['j_sin_pf'] // max(1, r['jugadores'])}%)")
    print(f"  jug. heuristicos:   {r['j_heuristicos']} ({100 * r['j_heuristicos'] // max(1, r['jugadores'])}%)")
    print(f"  -> artifacts/media/informe_huecos_{rep['pack']}.json")
