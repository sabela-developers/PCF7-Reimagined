#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Vigilante de publicación de medios: mientras la cosecha deja webp nuevos
en artifacts/media, republica cada INTERVALO segundos hacia public/media con
los exportadores incrementales e idempotentes (export_player_photos.py y
export_escudos.py). Sin este puente el juego no ve lo cosechado hasta que
alguien publica a mano. Pensado para correr desacoplado junto a la cosecha
(lo lanza tools/db/lanza_cosecha.cmd); se termina matando el proceso."""
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
PY = sys.executable
INTERVALO = 1800  # segundos entre republicaciones (30 min)


def republica() -> None:
    for script in ("export_player_photos.py", "export_escudos.py"):
        subprocess.run([PY, "-X", "utf8", str(HERE / script)], check=False)


def main() -> int:
    print(f"[republica] vigilante en marcha (cada {INTERVALO}s)", flush=True)
    while True:
        republica()
        time.sleep(INTERVALO)


if __name__ == "__main__":
    sys.exit(main())
