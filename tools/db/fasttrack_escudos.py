"""Fast-track de escudos para los clubes de La Liga 2026/27 (los que el
usuario ve nada mas abrir la base de datos). El cosechador general sigue
su cola en paralelo; esto adelanta solo los visibles primero.
Descarga el logo de Commons via Special:FilePath (redirige al thumb en
cache, menos agresivo que el original), convierte a webp 128px q90 con
alfa y deposita en el almacen + public, y regenera el indice."""
import json
import sys
import time
import urllib.parse
import urllib.request
from io import BytesIO
from pathlib import Path

import duckdb
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
ALMACEN = ROOT / "artifacts" / "media" / "escudos"
PUBLICO = ROOT / "public" / "media" / "escudos"
UA = {"User-Agent": "PCF7-Reimagined/1.0 (proyecto personal; contacto local)"}


def logos_fuente(qids):
    con = duckdb.connect()
    pat = (ROOT / "artifacts" / "openfootballbase" / "club" / "*.parquet").as_posix()
    rows = con.execute(
        f"SELECT wikidata_qid, logo_commons_url FROM read_parquet('{pat}', union_by_name=true)"
        " WHERE wikidata_qid IN (" + ",".join(f"'{q}'" for q in qids) + ")"
    ).fetchall()
    return {q: u for q, u in rows if u}


def bajar(url, destino):
    """Descarga el logo a 256px (Special:FilePath redirige al thumb) y lo
    guarda como webp 128px con alfa."""
    nombre = url.rsplit("/", 1)[-1]
    thumb = f"https://commons.wikimedia.org/wiki/Special:FilePath/{nombre}?width=256"
    req = urllib.request.Request(thumb, headers=UA)
    with urllib.request.urlopen(req, timeout=30) as r:
        datos = r.read()
    img = Image.open(BytesIO(datos)).convert("RGBA")
    img.thumbnail((128, 128), Image.LANCZOS)
    img.save(destino, "WEBP", quality=90)
    return destino.stat().st_size


def main():
    pack = json.load(open(ROOT / "public" / "data" / "seasons" / "ESP-LL-2026-27.json", encoding="utf-8"))
    qids = [c["club_qid"] for c in pack.get("clubs", []) if c.get("club_qid")]
    # + la segunda division del pack si existe
    for c in pack.get("segunda", []) or []:
        if c.get("club_qid"):
            qids.append(c["club_qid"])
    qids = sorted(set(qids))
    faltan = [q for q in qids if not (ALMACEN / f"{q}.webp").exists()]
    print(f"clubes en pack: {len(qids)} | faltan escudo: {len(faltan)}", flush=True)
    if not faltan:
        return
    fuente = logos_fuente(faltan)
    ok, fallos = 0, 0
    for q in faltan:
        url = fuente.get(q)
        if not url:
            print(f"  {q}: sin logo en la fuente", flush=True)
            fallos += 1
            continue
        for intento in range(4):
            try:
                size = bajar(url, ALMACEN / f"{q}.webp")
                print(f"  {q}: ok ({size}B)", flush=True)
                ok += 1
                break
            except Exception as e:
                espera = 6 * (intento + 1)
                print(f"  {q}: intento {intento} fallo ({str(e)[:60]}), espera {espera}s", flush=True)
                time.sleep(espera)
        else:
            fallos += 1
        time.sleep(2.5)
    print(f"[fasttrack] {ok} nuevos, {fallos} fallos — regenerando indice", flush=True)
    # republicar con el exportador oficial (incremental)
    import subprocess
    subprocess.run([sys.executable, str(HERE / "export_escudos.py")], cwd=ROOT, check=False)


if __name__ == "__main__":
    main()
