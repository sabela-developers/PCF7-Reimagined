#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Medición del coste real de subir la calidad webp (q82 -> q95/lossless).

Metodología (todo en directorio temporal, NO toca el árbol real):
  A) Muestra de 50 webp q82 ya cosechadas: tamaño medio y distribución.
  B) Re-codificación de esas webp (límite inferior: la cuantización q82 ya
     eliminó detalle, así q95/lossless sobre ellas salen MÁS pequeñas que
     desde el original — cota inferior del coste real).
  C) Descarga fresca de unos pocos ORIGINALES de Wikimedia (URLs ya
     registradas en licencias_s*.jsonl) y codificación q82/q95/lossless
     tras el mismo resize a 256px: coste real verdadero. Son ~6 peticiones
     extra, despreciables para Wikimedia.
  D) Sonda de escudos: 4 logos reales, q90 (actual) vs lossless (lo que pide
     el ROADMAP). Los escudos AÚN NO se han cosechado: decidir ahora no
     cuesta recosecha.

Salida: JSON en stdout + artifacts/media/calidad_q95_datos.json
"""

import io
import json
import random
import sys
import tempfile
import time
from pathlib import Path

try:
    import requests
except ImportError:
    sys.exit("falta requests")
try:
    from PIL import Image
except ImportError:
    sys.exit("falta Pillow")

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
MEDIA = ROOT / "artifacts" / "media"
UA = {"User-Agent": "PCF7-Reimagined/1.0 (proyecto personal educativo; contacto: usuario local)"}
random.seed(42)


def pct(values, p):
    if not values:
        return 0
    s = sorted(values)
    idx = min(len(s) - 1, int(len(s) * p))
    return s[idx]


def encode_variants(img, dest_dir, tag):
    """Codifica la imagen PIL a q82/q95/lossless y devuelve bytes por variante."""
    out = {}
    for name, kwargs in (
        ("q82", {"quality": 82}),
        ("q95", {"quality": 95}),
        ("lossless", {"lossless": True}),
    ):
        buf = io.BytesIO()
        img.save(buf, "WEBP", **kwargs)
        out[name] = buf.getbuffer().nbytes
    return out


def main():
    report = {}

    # ---------- A) estado del árbol ----------
    files = sorted(MEDIA.glob("jugadores/*.webp"))
    sizes_all = [f.stat().st_size for f in files]
    report["arbol"] = {
        "n_webp": len(files),
        "bytes_total": sum(sizes_all),
        "media": sum(sizes_all) / max(1, len(sizes_all)),
        "p50": pct(sizes_all, 0.5),
        "p90": pct(sizes_all, 0.9),
        "max": max(sizes_all) if sizes_all else 0,
    }

    # ---------- B) re-codificación de webp existentes (cota inferior) ----------
    muestra = random.sample(files, min(50, len(files)))
    reenc = {"q82": [], "q95": [], "lossless": []}
    for f in muestra:
        try:
            img = Image.open(f)
            img.load()
            img = img.convert("RGB")
            v = encode_variants(img, None, f.stem)
            for k in reenc:
                reenc[k].append(v[k])
        except Exception:
            pass
    report["recodificacion_desde_q82"] = {
        "n": len(reenc["q82"]),
        "nota": "cota INFERIOR del coste real (entrada ya cuantizada a q82)",
        "media_q82": sum(reenc["q82"]) / max(1, len(reenc["q82"])),
        "media_q95": sum(reenc["q95"]) / max(1, len(reenc["q95"])),
        "media_lossless": sum(reenc["lossless"]) / max(1, len(reenc["lossless"])),
    }

    # ---------- C) originales frescos de Wikimedia ----------
    entradas = []
    for lic in sorted(MEDIA.glob("licencias_s*.jsonl")):
        for line in lic.read_text(encoding="utf-8").splitlines():
            try:
                d = json.loads(line)
            except Exception:
                continue
            if d.get("file", "").startswith("jugadores/") and d.get("source"):
                entradas.append(d)
    random.shuffle(entradas)
    probe = entradas[:6]
    orig_rows = []
    with tempfile.TemporaryDirectory() as tmp:
        for d in probe:
            try:
                r = requests.get(d["source"], headers=UA, timeout=30)
                if r.status_code != 200 or len(r.content) < 200:
                    orig_rows.append({"file": d["file"], "error": f"http {r.status_code}"})
                    continue
                img = Image.open(io.BytesIO(r.content))
                img.load()
                w0, h0 = img.size
                if max(img.size) > 256:
                    img.thumbnail((256, 256), Image.LANCZOS)
                img = img.convert("RGB")
                v = encode_variants(img, tmp, d["file"])
                actual = (MEDIA / d["file"]).stat().st_size if (MEDIA / d["file"]).exists() else 0
                orig_rows.append({
                    "file": d["file"],
                    "px_orig": f"{w0}x{h0}",
                    "bytes_orig_descargado": len(r.content),
                    "bytes_webp_actual_en_disco": actual,
                    **{f"bytes_{k}": v[k] for k in v},
                })
                time.sleep(1.5)  # educado con Wikimedia
            except Exception as e:
                orig_rows.append({"file": d.get("file", "?"), "error": str(e)[:120]})
    ok_rows = [r for r in orig_rows if "bytes_q82" in r]
    report["originales_wikimedia"] = {
        "n": len(ok_rows),
        "detalle": orig_rows,
        "media_q82": sum(r["bytes_q82"] for r in ok_rows) / max(1, len(ok_rows)),
        "media_q95": sum(r["bytes_q95"] for r in ok_rows) / max(1, len(ok_rows)),
        "media_lossless": sum(r["bytes_lossless"] for r in ok_rows) / max(1, len(ok_rows)),
    }

    # ---------- D) sonda de escudos (q90 actual vs lossless ROADMAP) ----------
    escudos_rows = []
    try:
        import duckdb
        data_dir = ROOT / "artifacts" / "openfootballbase"
        con = duckdb.connect()
        pat = (data_dir / "club" / "*.parquet").as_posix()
        rows = con.execute(f"""
            SELECT wikidata_qid, logo_commons_url FROM read_parquet('{pat}', union_by_name=true)
            WHERE logo_commons_url IS NOT NULL LIMIT 60
        """).fetchall()
        random.shuffle(rows)
        picked = rows[:4]
        with tempfile.TemporaryDirectory() as tmp:
            for qid, url in picked:
                try:
                    r = requests.get(url, headers=UA, timeout=30)
                    if r.status_code != 200 or len(r.content) < 100:
                        escudos_rows.append({"qid": qid, "error": f"http {r.status_code}"})
                        continue
                    img = Image.open(io.BytesIO(r.content))
                    img.load()
                    if max(img.size) > 128:
                        img.thumbnail((128, 128), Image.LANCZOS)
                    bufs = {}
                    for name, kwargs in (("q90", {"quality": 90}), ("lossless", {"lossless": True})):
                        buf = io.BytesIO()
                        img.save(buf, "WEBP", **kwargs)
                        bufs[name] = buf.getbuffer().nbytes
                    escudos_rows.append({"qid": qid, "bytes_q90": bufs["q90"], "bytes_lossless": bufs["lossless"]})
                    time.sleep(1.5)
                except Exception as e:
                    escudos_rows.append({"qid": qid, "error": str(e)[:120]})
    except Exception as e:
        escudos_rows.append({"error": f"sonda no disponible: {str(e)[:150]}"})
    ok_e = [r for r in escudos_rows if "bytes_q90" in r]
    report["escudos"] = {
        "n": len(ok_e),
        "detalle": escudos_rows,
        "media_q90": sum(r["bytes_q90"] for r in ok_e) / max(1, len(ok_e)),
        "media_lossless": sum(r["bytes_lossless"] for r in ok_e) / max(1, len(ok_e)),
    }

    out = ROOT / "artifacts" / "media" / "calidad_q95_datos.json"
    out.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
