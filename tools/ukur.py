"""Mengukur warna & geometri dari JPG prototype (acuan desain).

Pemakaian:
    python tools/ukur.py probe <gambar> x,y x,y ...
    python tools/ukur.py baris <gambar> <y> [x0] [x1]
    python tools/ukur.py kolom <gambar> <x> [y0] [y1]
"""

import sys
from PIL import Image


def hexwarna(px):
    return "#%02x%02x%02x" % px[:3]


def beda(a, b, ambang=10):
    return max(abs(a[0] - b[0]), abs(a[1] - b[1]), abs(a[2] - b[2])) > ambang


def jalur(gambar):
    return Image.open(gambar).convert("RGB")


def probe(gambar, titik):
    im = jalur(gambar)
    for t in titik:
        x, y = (int(v) for v in t.split(","))
        print(f"  ({x},{y}) = {hexwarna(im.getpixel((x, y)))}")


def baris(gambar, y, x0=0, x1=None):
    im = jalur(gambar)
    lebar = im.size[0]
    x1 = lebar if x1 is None else int(x1)
    sebelum = im.getpixel((int(x0), int(y)))
    print(f"  y={y} mulai {hexwarna(sebelum)}")
    for x in range(int(x0) + 1, x1):
        kini = im.getpixel((x, int(y)))
        if beda(sebelum, kini):
            print(f"    x={x} -> {hexwarna(kini)}")
            sebelum = kini


def kolom(gambar, x, y0=0, y1=None):
    im = jalur(gambar)
    tinggi = im.size[1]
    y1 = tinggi if y1 is None else int(y1)
    sebelum = im.getpixel((int(x), int(y0)))
    print(f"  x={x} mulai {hexwarna(sebelum)}")
    for y in range(int(y0) + 1, y1):
        kini = im.getpixel((int(x), y))
        if beda(sebelum, kini):
            print(f"    y={y} -> {hexwarna(kini)}")
            sebelum = kini


if __name__ == "__main__":
    mode = sys.argv[1]
    gambar = sys.argv[2]
    if mode == "probe":
        probe(gambar, sys.argv[3:])
    elif mode == "baris":
        baris(gambar, sys.argv[3], *sys.argv[4:])
    elif mode == "kolom":
        kolom(gambar, sys.argv[3], *sys.argv[4:])
