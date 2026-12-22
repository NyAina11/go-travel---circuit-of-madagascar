#!/usr/bin/env python3
"""Prépare les photos du site dans images/, en WebP.

Pour chaque photo : 800, 1400 et 2400 px de large (nom-largeur.webp), et une
version portrait 900 x 1600 pour les téléphones (nom-portrait.webp), cadrée sur
le sujet grâce à FOCUS. Une photo présente dans retouches/ remplace l'original.

Usage : python3 scripts/optimize-images.py [nom ...]   (nécessite Pillow)
"""
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "images"
WIDTHS = (800, 1400, 2400)
SKIP = {"4-3", "1-8-detail"}  # collage remplacé par 4-3a, b et c ; détail de l'ouverture, copié tel quel
# Position horizontale du sujet, de 0 (gauche) à 1 (droite)
FOCUS = {
    "1-1": .74, "1-2": .33, "1-4": .62, "1-5": .55, "1-6": .42, "1-7": .4, "1-8": .565, "1-9": .2,
    "2-1": .4, "2-2": .6, "2-3": .3, "2-5": .32, "2-6": .55, "2-8": .6,
    "3-2": .48, "3-3": .3, "3-4": .33, "3-5": .35, "3-6": .47, "3-7": .3, "3-9": .65,
    "4-1": .3, "4-2": .22, "4-4": .45, "4-7": .6, "4-8": .58,
    "5-1": .4, "5-2": .55, "5-4": .85, "5-5": .72, "5-6": .2, "5-7": .6, "5-8": .45,
}


def convert(path):
    name = path.stem
    im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    fx = FOCUS.get(name, .5)
    widths = [w for w in WIDTHS if w <= im.width]
    for w in widths:
        im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(
            OUT / f"{name}-{w}.webp", quality=74 if w > 1400 else 78, method=5)
    portrait = im.width / im.height < 3
    if portrait:
        cw = im.height * 9 / 16
        x = min(max(im.width * fx - cw / 2, 0), im.width - cw)
        im.crop((round(x), 0, round(x + cw), im.height)).resize((900, 1600), Image.LANCZOS).save(
            OUT / f"{name}-portrait.webp", quality=74, method=5)
    return name, {"w": widths, "ratio": [im.width, im.height], "fx": fx, "portrait": portrait}


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    files = {}
    for folder in ("originals", "retouches"):
        for p in (ROOT / folder).iterdir():
            if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp", ".avif"} and p.stem not in SKIP:
                files[p.stem] = p
    wanted = sys.argv[1:] or sorted(files)
    with ProcessPoolExecutor() as pool:
        print(json.dumps(dict(pool.map(convert, [files[n] for n in wanted])), indent=1))
