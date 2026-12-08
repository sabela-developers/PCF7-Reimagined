# -*- coding: utf-8 -*-
"""Recorte de fondos de trofeos con rembg (u2net): el museo exige la pieza
flotando en la penumbra — sin rectangulo de fondo. Entrada y salida:
public/media/trofeos/*.webp (in situ, idempotente con marca _alpha.ok)."""
import io
import sys
from pathlib import Path
from PIL import Image

DIR = Path('public/media/trofeos')
MARCA = DIR / '_alpha.ok'

def main():
    from rembg import remove
    files = sorted(DIR.glob('*.webp'))
    hechos = set(MARCA.read_text(encoding='utf-8').split()) if MARCA.exists() else set()
    n = 0
    for f in files:
        if f.stem in hechos:
            continue
        img = Image.open(f).convert('RGBA')
        # si ya casi no tiene fondo (alpha muy presente), no tocar
        alpha = img.getchannel('A')
        datos = list(alpha.getdata())
        transparentes = sum(1 for a in datos[::37] if a < 30)
        if transparentes / max(1, len(datos[::37])) > 0.25:
            print(f'[skip] {f.stem}: ya transparente')
        else:
            rec = remove(img)
            # recortar al contenido (bounding box del alpha) con margen
            bbox = rec.getchannel('A').getbbox()
            if bbox:
                m = 6
                bbox = (max(0, bbox[0] - m), max(0, bbox[1] - m),
                        min(rec.width, bbox[2] + m), min(rec.height, bbox[3] + m))
                rec = rec.crop(bbox)
            buf = io.BytesIO()
            rec.save(buf, 'WEBP', quality=90)
            f.write_bytes(buf.getvalue())
            print(f'[alpha] {f.stem}: recortado a transparente')
        hechos.add(f.stem)
        n += 1
    MARCA.write_text(' '.join(sorted(hechos)), encoding='utf-8')
    print(f'[alpha] listo: {n} procesados')

if __name__ == '__main__':
    main()
