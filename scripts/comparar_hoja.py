"""Compara una captura de la vista previa (300 dpi) con una referencia.

Uso: python scripts/comparar_hoja.py <captura.png> <referencia.png|.pdf> <salida-diff.png> [--excluir x0,y0,x1,y1]
  - Una referencia .pdf se rasteriza a 300 dpi (página 1).
  - --excluir: zona en pt que se reporta aparte (p. ej. el logo, negro en el PDF original).
Requiere pymupdf, numpy y pillow.
"""
import sys
from pathlib import Path

import numpy as np
import pymupdf as fitz
from PIL import Image

DPI = 300
UMBRAL = 40  # diferencia por canal (0–255) que cuenta como píxel distinto


def cargar(ruta: Path) -> np.ndarray:
    if ruta.suffix.lower() == ".pdf":
        pix = fitz.open(ruta)[0].get_pixmap(dpi=DPI, alpha=False)
        return np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, 3).astype(np.int16)
    return np.asarray(Image.open(ruta).convert("RGB")).astype(np.int16)


def main() -> None:
    args = sys.argv[1:]
    excluir = None
    if "--excluir" in args:
        i = args.index("--excluir")
        excluir = [float(v) * DPI / 72 for v in args[i + 1].split(",")]
        del args[i : i + 2]
    captura, referencia, salida = (Path(a) for a in args)

    a, b = cargar(captura), cargar(referencia)
    print(f"captura {a.shape[1]}×{a.shape[0]} px · referencia {b.shape[1]}×{b.shape[0]} px")
    h, w = min(a.shape[0], b.shape[0]), min(a.shape[1], b.shape[1])
    if abs(a.shape[0] - b.shape[0]) > 2 or abs(a.shape[1] - b.shape[1]) > 2:
        print("  ¡tamaños distintos! se compara la zona común")
    a, b = a[:h, :w], b[:h, :w]

    diff = np.abs(a - b).max(axis=2)
    distinto = diff > UMBRAL
    mascara = np.ones_like(distinto)
    if excluir:
        x0, y0, x1, y1 = (int(round(v)) for v in excluir)
        zona = np.zeros_like(distinto)
        zona[y0:y1, x0:x1] = True
        print(f"  zona excluida: {distinto[zona].mean() * 100:.2f}% de píxeles distintos")
        mascara = ~zona

    pct = distinto[mascara].mean() * 100
    print(f"  diferencia media {diff[mascara].mean():.2f}/255 · píxeles distintos (> {UMBRAL}) {pct:.3f}%")
    ys, xs = np.nonzero(distinto & mascara)
    if len(xs):
        print(f"  caja de diferencias: x {xs.min() * 72 / DPI:.1f}–{xs.max() * 72 / DPI:.1f} pt · "
              f"y {ys.min() * 72 / DPI:.1f}–{ys.max() * 72 / DPI:.1f} pt")

    # Mapa: la captura atenuada y las diferencias en rojo.
    base = (a.astype(np.float32) * 0.35 + 255 * 0.65).astype(np.uint8)
    base[distinto] = [220, 30, 30]
    Image.fromarray(base).resize((w // 3, h // 3), Image.LANCZOS).save(salida)
    print(f"  mapa: {salida}")


if __name__ == "__main__":
    main()
