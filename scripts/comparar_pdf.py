"""Compara cada PDF exportado con las capturas de la vista previa (300 dpi).

Uso: python scripts/comparar_pdf.py docs/fase-4/salidas
Para cada <caso>.pdf busca <caso>-vista-pN.png y reporta:
  - páginas del PDF frente a páginas de la vista previa,
  - % de píxeles distintos por página (umbral 40/255 por canal),
  - si el PDF es vectorial: imágenes incrustadas y fuentes.
Guarda <caso>-diff-pN.png (rojo = distinto). Requiere pymupdf, numpy y pillow.
"""
import sys
from pathlib import Path

import numpy as np
import pymupdf as fitz
from PIL import Image

DPI = 300
UMBRAL = 40


def main() -> None:
    carpeta = Path(sys.argv[1])
    for pdf_ruta in sorted(carpeta.glob("*.pdf")):
        caso = pdf_ruta.stem
        doc = fitz.open(pdf_ruta)
        vistas = sorted(carpeta.glob(f"{caso}-vista-p*.png"), key=lambda p: int(p.stem.rsplit("p", 1)[1]))
        imagenes = sum(len(p.get_images()) for p in doc)
        fuentes = sorted({f[3].split("+")[-1] for p in doc for f in p.get_fonts()})
        print(f"\n{caso}: PDF {len(doc)} pág · vista {len(vistas)} pág · imágenes {imagenes} · fuentes {', '.join(fuentes)}")
        for i, vista in enumerate(vistas):
            if i >= len(doc):
                print(f"  p{i + 1}: falta en el PDF")
                continue
            pix = doc[i].get_pixmap(dpi=DPI, alpha=False)
            a = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, 3).astype(np.int16)
            b = np.asarray(Image.open(vista).convert("RGB")).astype(np.int16)
            h, w = min(a.shape[0], b.shape[0]), min(a.shape[1], b.shape[1])
            a, b = a[:h, :w], b[:h, :w]
            distinto = (np.abs(a - b).max(axis=2) > UMBRAL)
            pct = distinto.mean() * 100
            print(f"  p{i + 1}: {pct:.3f} % píxeles distintos · media {np.abs(a - b).mean():.2f}/255 · tamaño PDF {pix.width}×{pix.height} vista {b.shape[1]}×{b.shape[0]}")
            mapa = (b * 0.35 + 165).astype(np.uint8)
            mapa[distinto] = [220, 30, 30]
            Image.fromarray(mapa).save(carpeta / f"{caso}-diff-p{i + 1}.png")


if __name__ == "__main__":
    main()
