#!/usr/bin/env python3
"""Convertit originals/ en WebP redimensionnés dans images/ (nom-largeur.webp).

Usage : pip install pillow && python3 scripts/optimize-images.py
"""
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "originals", ROOT / "images"
WIDTHS = (640, 1080, 1800)
# Zones à garder (gauche, haut, droite, bas) quand l'original a une bordure à retirer
CROPS = {"4-3": (0, 0, 1333, 1012)}


def convert(path):
    im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    if path.stem in CROPS:
        im = im.crop(CROPS[path.stem])
    widths = [w for w in WIDTHS if w < im.width] or [im.width]
    if len(widths) < len(WIDTHS) and im.width > widths[-1] * 1.1:
        widths.append(im.width)
    for w in widths:
        h = round(im.height * w / im.width)
        im.resize((w, h), Image.LANCZOS).save(OUT / f"{path.stem}-{w}.webp", quality=74, method=5)
    return path.stem, {"w": widths, "ratio": [im.width, im.height]}


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    files = sorted(p for p in SRC.iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp", ".avif"})
    with ProcessPoolExecutor() as pool:
        print(json.dumps(dict(pool.map(convert, files)), indent=1))
