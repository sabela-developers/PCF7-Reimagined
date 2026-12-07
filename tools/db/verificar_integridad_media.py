#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Verificación de integridad del patrimonio gráfico (una pasada, offline).

- Jugadores (artifacts/media/jugadores): muestra aleatoria de 30 + TODAS las
  menores de 1 KB (sospechosas de truncado). El harvester de jugadores escribe
  directo sin tmp+rename: un shard muerto a mitad de escritura deja un fichero
  corrupto que la reanudación daría por bueno (existe y pesa >100 bytes).
- Entrenadores (public/media/entrenadores): muestra de 10 como control (ese
  harvester sí usa tmp+rename).

Criterio: Image.open + img.load() sin excepción. NO borra nada por sí solo:
imprime el listado de corruptas para decisión. --borrar elimina las corruptas
detectadas (solo si el patrón es claro; el shard las recosecha solo).
"""

import json
import random
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent.parent
random.seed(123)


def check(path: Path) -> str | None:
    try:
        img = Image.open(path)
        img.load()
        return None
    except Exception as e:
        return f"{type(e).__name__}: {str(e)[:100]}"


def scan_dir(directorio: Path, n_muestra: int, umbral_pequenas: int | None):
    files = sorted(directorio.glob("*.webp"))
    if not files:
        return {"directorio": str(directorio), "error": "vacío o inexistente"}
    if umbral_pequenas is not None:
        pequenas = [f for f in files if f.stat().st_size < umbral_pequenas]
    else:
        pequenas = []
    resto = [f for f in files if f not in pequenas]
    muestra = random.sample(resto, min(n_muestra, len(resto)))
    candidatas = list(pequenas) + muestra
    malas = []
    for f in candidatas:
        err = check(f)
        if err:
            malas.append({"file": f.name, "bytes": f.stat().st_size, "error": err})
    return {
        "directorio": str(directorio),
        "total": len(files),
        "pequenas_bajo_umbral": len(pequenas),
        "muestra_aleatoria": len(muestra),
        "verificadas": len(candidatas),
        "corruptas": malas,
    }


def main():
    borrar = "--borrar" in sys.argv
    res = {
        "jugadores": scan_dir(ROOT / "artifacts" / "media" / "jugadores", 30, 1024),
        "entrenadores": scan_dir(ROOT / "public" / "media" / "entrenadores", 10, None),
    }
    print(json.dumps(res, ensure_ascii=False, indent=2))
    if borrar:
        for seccion in res.values():
            for m in seccion.get("corruptas", []):
                p = Path(seccion["directorio"]) / m["file"]
                p.unlink()
                print(f"BORRADA: {p}")


if __name__ == "__main__":
    main()
