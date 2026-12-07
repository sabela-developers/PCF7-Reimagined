#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Publica las fotos de jugadores cosechadas en artifacts/media/jugadores
hacia public/media/jugadores (servidas por el juego) y escribe indice.json
con el conjunto de qids que tienen foto, para que el frontend no genere
404s buscando las que no existen. Incremental: solo copia lo que falta."""
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
SRC = ROOT / "artifacts" / "media" / "jugadores"
DST = ROOT / "public" / "media" / "jugadores"


def main() -> int:
    if not SRC.is_dir():
        print("[export_player_photos] sin fuente", SRC)
        return 1
    DST.mkdir(parents=True, exist_ok=True)
    qids = sorted(p.stem for p in SRC.glob("Q*.webp"))
    copiadas = 0
    for q in qids:
        src = SRC / (q + ".webp")
        dst = DST / (q + ".webp")
        if not dst.exists() or dst.stat().st_size != src.stat().st_size:
            shutil.copy2(src, dst)
            copiadas += 1
    idx = {"v": 1, "total": len(qids), "qids": qids}
    (DST / "indice.json").write_text(json.dumps(idx, ensure_ascii=False), encoding="utf-8")
    print(f"[export_player_photos] {len(qids)} fotos publicadas ({copiadas} nuevas) -> {DST}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
