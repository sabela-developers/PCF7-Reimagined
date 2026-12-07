#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Publica los escudos cosechados en artifacts/media/escudos hacia
public/media/escudos (servidos por el juego) y escribe indice.json con
el conjunto de qids que tienen escudo real, para que el frontend use la
foto en lugar del escudo procedural solo cuando existe. Incremental."""
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
SRC = ROOT / "artifacts" / "media" / "escudos"
DST = ROOT / "public" / "media" / "escudos"


def main() -> int:
    if not SRC.is_dir():
        print("[export_escudos] sin fuente", SRC)
        return 1
    DST.mkdir(parents=True, exist_ok=True)
    qids = sorted(p.stem for p in SRC.glob("Q*.webp"))
    copiados = 0
    for q in qids:
        src = SRC / (q + ".webp")
        dst = DST / (q + ".webp")
        if not dst.exists() or dst.stat().st_size != src.stat().st_size:
            shutil.copy2(src, dst)
            copiados += 1
    idx = {"v": 1, "total": len(qids), "qids": qids}
    (DST / "indice.json").write_text(json.dumps(idx, ensure_ascii=False), encoding="utf-8")
    print(f"[export_escudos] {len(qids)} escudos publicados ({copiados} nuevos) -> {DST}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
