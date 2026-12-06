#!/usr/bin/env python3
"""Extrae y grada viñetas locales del PCF7 para el menú.

Entrada esperada: ISO ya extraído en ~/pcf7-work/raw/iso (no versionado).
Salida: public/pcf7-art/menu (no versionado). Requiere ffmpeg en PATH y Pillow.
"""

from __future__ import annotations

import argparse
import shutil
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_ISO = Path.home() / 'pcf7-work' / 'raw' / 'iso'
DEFAULT_OUT = ROOT / 'public' / 'pcf7-art' / 'menu'

# Segundos medidos sobre INTROPCF.MPG. La numeración visual está documentada
# por el contact sheet generado con fps=1/2 durante la exploración.
USER_ART = {
    'card-liga-manager': Path.home() / 'pcf7-work' / 'user-art' / 'liga-manager.png',
    'card-liga-promanager': Path.home() / 'pcf7-work' / 'user-art' / 'liga-promanager.png',
    'card-base-de-datos': Path.home() / 'pcf7-work' / 'user-art' / 'base-de-datos.png',
    'card-instrucciones': Path.home() / 'pcf7-work' / 'user-art' / 'instrucciones.png',
    'card-opciones': Path.home() / 'pcf7-work' / 'user-art' / 'opciones.jpg',
    'bg-stadium': Path.home() / 'pcf7-work' / 'user-art' / 'bg-stadium.jpg',
}

FRAMES = {
    'card-liga-manager': ('INTROPCF.MPG', 28, 'ball-closeup'),
    'card-liga-promanager': ('INTROPCF.MPG', 6, 'stadium-ball'),
    'card-partido-amistoso': ('INTROPCF.MPG', 32, 'ball-impact'),
    'card-base-de-datos': ('INTROPCF.MPG', 4, 'globe'),
    'card-instrucciones': ('INTROPCF.MPG', 20, 'pitch-lines'),
    'card-opciones': ('INTROPCF.MPG', 18, 'stadium-aerial'),
    'bg-stadium': ('INTROPCF.MPG', 22, 'silhouette-pitch'),
}


def run_ffmpeg(ffmpeg: str, source: Path, timestamp: int, output: Path) -> None:
    command = [
        ffmpeg,
        '-y',
        '-v', 'error',
        '-i', str(source),
        '-ss', str(timestamp),
        '-frames:v', '1',
        '-update', '1',
        str(output),
    ]
    subprocess.run(command, check=True)


def grade_card(
    source: Image.Image,
    output: Path,
    *,
    brightness: float = 0.92,
    blue_mix: float = 0.14,
    size: tuple[int, int] = (528, 432),
) -> None:
    image = source.convert('RGB')
    scale = size[0] / image.width
    image = image.resize((size[0], max(1, round(image.height * scale))), Image.Resampling.LANCZOS)
    image = image.filter(ImageFilter.GaussianBlur(radius=0.25))
    image = ImageEnhance.Color(image).enhance(1.08)
    image = ImageEnhance.Contrast(image).enhance(1.12)
    image = ImageEnhance.Brightness(image).enhance(brightness)

    blue = Image.new('RGB', image.size, (5, 13, 31))
    image = Image.blend(image, blue, blue_mix)
    image.save(output, 'JPEG', quality=86, optimize=True, progressive=True)


def grade_user_background(source: Image.Image, output: Path) -> None:
    image = source.convert('RGB')
    image = image.resize((1600, 900), Image.Resampling.LANCZOS)
    image = image.filter(ImageFilter.GaussianBlur(radius=1.15))
    image = ImageEnhance.Color(image).enhance(0.95)
    image = ImageEnhance.Contrast(image).enhance(1.04)
    image = ImageEnhance.Brightness(image).enhance(0.78)

    blue = Image.new('RGB', image.size, (3, 9, 22))
    image = Image.blend(image, blue, 0.16)
    image.save(output, 'JPEG', quality=86, optimize=True, progressive=True)


def grade_background(source: Image.Image, output: Path) -> None:
    image = source.convert('RGB')
    image = image.resize((1408, 1152), Image.Resampling.LANCZOS)
    image = image.filter(ImageFilter.GaussianBlur(radius=2.2))
    image = ImageEnhance.Color(image).enhance(0.8)
    image = ImageEnhance.Contrast(image).enhance(1.06)
    image = ImageEnhance.Brightness(image).enhance(0.48)

    blue = Image.new('RGB', image.size, (3, 9, 22))
    image = Image.blend(image, blue, 0.38)
    image.save(output, 'JPEG', quality=84, optimize=True, progressive=True)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--iso', type=Path, default=DEFAULT_ISO, help='Raíz del ISO PCF7 extraído')
    parser.add_argument('--out', type=Path, default=DEFAULT_OUT, help='Directorio de salida local')
    parser.add_argument('--ffmpeg', default=shutil.which('ffmpeg') or 'ffmpeg')
    args = parser.parse_args()

    if not args.iso.exists():
        raise SystemExit(f'No existe el ISO extraído: {args.iso}')
    args.out.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp:
        tmpdir = Path(tmp)
        for name, (video, timestamp, _label) in FRAMES.items():
            target = args.out / f'{name}.jpg'
            user_art = USER_ART.get(name)
            if user_art and user_art.exists():
                with Image.open(user_art) as image:
                    if name == 'bg-stadium':
                        grade_user_background(image, target)
                    else:
                        grade_card(image, target, brightness=0.96, blue_mix=0.08)
                print(f'{target.relative_to(ROOT)} <- {user_art}')
                continue

            source = args.iso / video
            if not source.exists():
                raise SystemExit(f'Falta {source}')
            raw = tmpdir / f'{name}.png'
            run_ffmpeg(args.ffmpeg, source, timestamp, raw)
            with Image.open(raw) as image:
                if name == 'bg-stadium':
                    grade_background(image, target)
                else:
                    grade_card(image, target)
                print(f'{target.relative_to(ROOT)} <- {video}@{timestamp}s')


if __name__ == '__main__':
    main()
