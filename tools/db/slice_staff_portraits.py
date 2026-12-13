# -*- coding: utf-8 -*-
"""slice_staff_portraits.py — trocea las láminas de retratos de staff que el
usuario genera (drops en Descargas, originales preservados en
artifacts/media/staff-src/) en retratos individuales publicados en
public/media/staff/<clave>/<nn>.webp.

Técnica: NADA de retículas asumidas — las láminas de IA tienen dimensiones y
parrillas irregulares (psicologo es 5×6, juveniles 6×4, estado_forma lleva
rótulo integrado). Se etiquetan componentes conexas del canal alfa erosionado
(los bustos no se tocan entre sí; las letras finas del rótulo mueren en la
erosión) y cada caja se recorta con margen, se normaliza en altura y se monta
en lienzo cuadrado transparente de 256×256.

Salida:
  public/media/staff/<clave>/<nn>.webp   — retratos en orden de lectura
  artifacts/media/staff-contact/<clave>.png — hoja de contacto NUMERADA para
      el etiquetado visual de género que alimenta staffface.js
  artifacts/media/staff-manifest.json — recuento por lámina (verificación)

Idempotente: regenera todo el directorio de salida en cada pasada.
"""
import json
import os
import shutil
import sys

import numpy as np
import scipy.ndimage as ndi
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'artifacts', 'media', 'staff-src')
OUT = os.path.join(ROOT, 'public', 'media', 'staff')
CONTACT = os.path.join(ROOT, 'artifacts', 'media', 'staff-contact')

# archivo fuente -> clave de lámina (la que usa el manifiesto de staffface.js)
SHEETS = {
    'secretario_tecnico_transparent.webp': 'secretario',
    'ojeador_transparent.webp': 'ojeador',
    'juveniles_transparent.webp': 'juveniles',
    'psicologo_transparent.webp': 'psicologo',
    'porteros_transparent.webp': 'porteros',
    'pase_transparent.webp': 'pase',
    'tiro_transparent.webp': 'tiro',
    'remate_transparent.webp': 'remate',
    'fisioterapeuta_v2_transparent.webp': 'fisio',
    'estado_forma_v2_transparent.webp': 'forma',
}

CANVAS = 256
FILL = 0.9          # altura del busto respecto al lienzo
BOTTOM_MARGIN = 6   # px de aire bajo los hombros
MARGIN = 0          # sin margen: la erosión ya recorta el filo semitransparente
                    # y expandir invade al vecino de la fila de arriba (líneas)
MIN_AREA = 3000     # px^2 en la máscara erosionada — las letras no llegan

# Láminas cuyos bustos SE TOCAN en el alfa original (batas blancas del fisio:
# los hombros conectan y la componente conexa funde caras). Se trocean por
# retícula verificada visualmente y se reencuadra por bbox dentro de la celda.
GRIDS = {
    'fisio': (6, 5),  # 1920×1280 en celdas de 320×256 — verificado en contacto
}


def grid_boxes(im, cols, rows):
    """Una caja por celda de la retícula, reencuadrada al alfa de dentro."""
    W, H = im.size
    cw, ch = W // cols, H // rows
    a = np.array(im)[:, :, 3]
    out = []
    for r in range(rows):
        for c in range(cols):
            x0, y0 = c * cw, r * ch
            sub = a[y0:y0 + ch, x0:x0 + cw]
            ys, xs = np.where(sub > 10)
            if not len(xs):
                continue
            out.append([x0 + int(xs.min()), y0 + int(ys.min()),
                        x0 + int(xs.max()) + 1, y0 + int(ys.max()) + 1])
    return out


def boxes_of(path):
    """Cajas de busto en orden de lectura (fila a fila, izquierda a derecha)."""
    im = Image.open(path).convert('RGBA')
    a = np.array(im)[:, :, 3]
    mask = a > 10
    er = ndi.binary_erosion(mask, structure=np.ones((5, 5)), iterations=2)
    lab, _n = ndi.label(er)
    objs = ndi.find_objects(lab)
    raw = []
    for i, sli in enumerate(objs):
        if sli is None:
            continue
        ys, xs = sli
        area = int((lab[sli] == i + 1).sum())
        if area < MIN_AREA:
            continue
        h = ys.stop - ys.start
        w = xs.stop - xs.start
        # los rótulos son anchos y bajos; los bustos son apaisado-vertical
        if w > h * 1.6:
            continue
        raw.append([xs.start, ys.start, xs.stop, ys.stop])
    if not raw:
        return im, []
    # orden de lectura: filas por centro vertical con tolerancia de media altura
    med_h = sorted(b[3] - b[1] for b in raw)[len(raw) // 2]
    raw.sort(key=lambda b: ((b[1] + b[3]) // 2 // max(1, med_h // 2), b[0]))
    rows = []
    for b in raw:
        cy = (b[1] + b[3]) / 2
        for row in rows:
            if abs(row['cy'] - cy) < med_h * 0.55:
                row['items'].append(b)
                row['cy'] = (row['cy'] * (len(row['items']) - 1) + cy) / len(row['items'])
                break
        else:
            rows.append({'cy': cy, 'items': [b]})
    rows.sort(key=lambda r: r['cy'])
    out = []
    for row in rows:
        out.extend(sorted(row['items'], key=lambda b: b[0]))
    return im, out


def cut(im, box):
    x0, y0, x1, y1 = box
    x0 = max(0, x0 - MARGIN); y0 = max(0, y0 - MARGIN)
    x1 = min(im.size[0], x1 + MARGIN); y1 = min(im.size[1], y1 + MARGIN)
    bust = im.crop((x0, y0, x1, y1))
    bw, bh = bust.size
    scale = (CANVAS * FILL) / bh
    if bw * scale > CANVAS * 0.98:
        scale = (CANVAS * 0.98) / bw
    nw, nh = max(1, round(bw * scale)), max(1, round(bh * scale))
    bust = bust.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new('RGBA', (CANVAS, CANVAS), (0, 0, 0, 0))
    canvas.paste(bust, ((CANVAS - nw) // 2, CANVAS - BOTTOM_MARGIN - nh), bust)
    return canvas


def main():
    os.makedirs(CONTACT, exist_ok=True)
    manifest = {}
    only = set(sys.argv[1:])
    for fname, key in sorted(SHEETS.items(), key=lambda kv: kv[1]):
        if only and key not in only:
            continue
        path = os.path.join(SRC, fname)
        if not os.path.exists(path):
            print('FALTA fuente:', fname)
            return 1
        if key in GRIDS:
            im = Image.open(path).convert('RGBA')
            boxes = grid_boxes(im, *GRIDS[key])
        else:
            im, boxes = boxes_of(path)
        dest = os.path.join(OUT, key)
        if os.path.isdir(dest):
            shutil.rmtree(dest)
        os.makedirs(dest)
        thumbs = []
        for i, box in enumerate(boxes):
            cell = cut(im, box)
            cell.save(os.path.join(dest, '%02d.webp' % i), 'WEBP', quality=82, method=4)
            thumbs.append(cell)
        # hoja de contacto numerada para el etiquetado visual de género
        per_row = 6
        rows = (len(thumbs) + per_row - 1) // per_row
        ts = 128
        sheet = Image.new('RGB', (per_row * ts, rows * ts), (42, 42, 62))
        dr = ImageDraw.Draw(sheet)
        for i, cell in enumerate(thumbs):
            x = (i % per_row) * ts
            y = (i // per_row) * ts
            t2 = cell.resize((ts, ts), Image.LANCZOS)
            sheet.paste(t2, (x, y), t2)
            dr.rectangle([x, y, x + 30, y + 16], fill=(20, 20, 30))
            dr.text((x + 3, y + 2), str(i), fill=(255, 220, 80))
        sheet.save(os.path.join(CONTACT, key + '.png'))
        manifest[key] = len(thumbs)
        print('%s: %d retratos' % (key, len(thumbs)))
    with open(os.path.join(ROOT, 'artifacts', 'media', 'staff-manifest.json'), 'w', encoding='utf-8') as fh:
        json.dump(manifest, fh, indent=1, sort_keys=True)
    total = sum(manifest.values())
    print('TOTAL: %d retratos en %d láminas' % (total, len(manifest)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
