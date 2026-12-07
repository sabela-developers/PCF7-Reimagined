# -*- coding: utf-8 -*-
"""probe_ratelimit.py — termómetro del estrangulamiento de Wikimedia (429).

Utilidad offline de UNA PASADA por ciclo: toma 5 photo_url al azar de
player_profile (parquets de OpenFootballBase) y hace UNA petición cada 5
segundos con el mismo User-Agent educado del cosechador, en streaming y
cerrando sin descargar el cuerpo (el castigo es por petición, no por byte:
así medimos sin sumar presión casi nula).

Imprime tabla qid/status/retry-after/segundos y un resumen con el ratio
429/200. El resultado se anota a mano en artifacts/media/ratelimit_pulso.md:
cuando salga 5/5 200 sin 429, el castigo habrá decaído.

Uso:  python -X utf8 tools/db/probe_ratelimit.py [--n 5] [--intervalo 5]
"""

import argparse
import random
import sys
import time
from pathlib import Path

import duckdb
import requests

HERE = Path(__file__).resolve().parent
DATA = HERE / "artifacts" / "openfootballbase"
if not DATA.exists():
    DATA = HERE.parent.parent / "artifacts" / "openfootballbase"

# Mismo UA educado del cosechador: el castigo es por IP+UA, hay que medir
# con la misma identidad que sufre el estrangulamiento.
UA = {"User-Agent": "PCF7-Reimagined/1.0 (proyecto personal educativo; contacto: usuario local)"}


def sample_urls(n: int) -> list[tuple[str, str]]:
    """N (qid, photo_url) al azar de player_profile con foto."""
    pat = (DATA / "player_profile" / "*.parquet").as_posix()
    con = duckdb.connect()
    rows = con.execute(f"""
        SELECT player_qid, photo_url
        FROM read_parquet('{pat}', union_by_name=true)
        WHERE photo_url IS NOT NULL AND player_qid IS NOT NULL
        USING SAMPLE 1000
    """).fetchall()
    if len(rows) < n:
        rows = con.execute(f"""
            SELECT player_qid, photo_url
            FROM read_parquet('{pat}', union_by_name=true)
            WHERE photo_url IS NOT NULL AND player_qid IS NOT NULL
        """).fetchall()
    random.shuffle(rows)
    return rows[:n]


def probe_one(url: str) -> tuple[int, str, float]:
    """Una petición en streaming cerrada al instante: status, retry-after, segundos."""
    t0 = time.monotonic()
    try:
        r = requests.get(url, headers=UA, timeout=30, stream=True)
        status = r.status_code
        ra = r.headers.get("Retry-After", "-")
        r.close()
    except Exception as exc:  # red caída, timeout... cuenta como fallo local
        status = 0
        ra = type(exc).__name__
    return status, str(ra), time.monotonic() - t0


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=5)
    ap.add_argument("--intervalo", type=float, default=5.0)
    args = ap.parse_args()

    rows = sample_urls(args.n)
    if not rows:
        print("sin candidatos en player_profile")
        return 1

    print(f"# pulso rate-limit {time.strftime('%Y-%m-%d %H:%M:%S')} — {len(rows)} peticiones, 1 cada {args.intervalo:g}s")
    print(f"{'qid':<14} {'status':<7} {'retry-after':<12} {'segundos':<8}")
    n200 = n429 = 0
    ras = []
    for i, (qid, url) in enumerate(rows):
        if i:
            time.sleep(args.intervalo)
        status, ra, secs = probe_one(url)
        if status == 200:
            n200 += 1
        elif status == 429:
            n429 += 1
            if ra.isdigit():
                ras.append(int(ra))
        print(f"{qid:<14} {status:<7} {ra:<12} {secs:<8.2f}  {url[:80]}")

    print(f"\nresumen: 200={n200} 429={n429} otro={len(rows) - n200 - n429} de {len(rows)}")
    if ras:
        print(f"retry-after observado: min={min(ras)} max={max(ras)} media={sum(ras) / len(ras):.0f}s")
    return 0


if __name__ == "__main__":
    sys.exit(main())
