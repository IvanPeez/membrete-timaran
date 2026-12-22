"""Exporta las mesas de trabajo del diseño final a public/membrete/ y las letras Jost.

Fuente de verdad: "carta editable final.ai" (Illustrator, compatible con PDF):
mesa 1 = Carta, mesa 2 = A4. No se redibuja nada: MuPDF convierte cada mesa a
SVG con los textos en curvas.

El archivo está en CMYK. MuPDF lo pasa a RGB con otro perfil que Illustrator,
así que se fijan los dos tonos medidos en example.jpg.

Uso:  python scripts/exportar_membrete.py ["carta editable final.ai"] [carpeta con Jost-*.ttf]
      node scripts/rasterizar-membrete.mjs   (PNG de 300 dpi para Word)
Requiere pymupdf, fonttools y brotli.
"""
from pathlib import Path
import re
import shutil
import sys

import pymupdf
from fontTools.ttLib import TTFont

RAIZ = Path(__file__).resolve().parent.parent
DESTINO = RAIZ / "public" / "membrete"
MESAS = {"carta": (612, 792), "a4": (595.276, 841.89)}

ORO = "#c9a961"
MARCA_DE_AGUA = "#f4f4f4"
CARAS = ["Light", "Regular", "Italic", "Bold", "BoldItalic"]


def a_rgb(hexa: str) -> tuple[int, ...]:
    return tuple(int(hexa[i : i + 2], 16) for i in (1, 3, 5))


def corregir_color(m: re.Match) -> str:
    r, g, b = a_rgb(m.group(0))
    if r - b > 40:  # dorado
        return ORO
    if 232 <= min(r, g, b) and max(r, g, b) < 250:  # laurel y frascos
        return MARCA_DE_AGUA
    return m.group(0)


GLIFO = re.compile(r'<use data-text="(.)" xlink:href="(#\w+)" transform="matrix\(8,0,0,-8,([\d.]+),([\d.]+)\)"[^>]*/>')


def corregir_lema(svg: str) -> str:
    """El .ai dice "HECHO PARA BANDECIR"; el lema es "BENDECIR" (confirmado).

    Cambia la A por la E de la misma fuente. "NDECIR" no se mueve, para conservar
    la distancia a la barra dorada; lo anterior se corre lo que la E es más
    angosta. Si el .ai ya viene corregido, no hace nada.
    """
    glifos = list(GLIFO.finditer(svg))
    texto = "".join(g[1] for g in glifos)
    i = texto.find("BANDECIR")
    if i < 0:
        if "BENDECIR" not in texto:
            sys.exit(f"No encontré el lema en el SVG: {texto!r}")
        return svg
    x = [float(g[3]) for g in glifos]
    e = next(k for k, g in enumerate(glifos) if g[1] == "E")
    ancho_e = x[e + 1] - x[e]
    ancho_b = (0.558 + 0.2) * 8  # avance de la B más el espaciado; B-E no lleva kerning
    x_e = x[i + 2] - ancho_e
    corrimiento = x_e - ancho_b - x[i]
    for k in range(i + 1, -1, -1):  # de atrás hacia adelante: no mueve los índices
        g = glifos[k]
        nuevo = g[0]
        if k == i + 1:
            nuevo = nuevo.replace('data-text="A"', 'data-text="E"').replace(g[2] + '"', glifos[e][2] + '"').replace(g[3], f"{x_e:.4f}")
        else:
            nuevo = nuevo.replace(g[3], f"{x[k] + corrimiento:.4f}")
        svg = svg[: g.start()] + nuevo + svg[g.end() :]
    return svg


def main() -> None:
    ai = Path(sys.argv[1]) if len(sys.argv) > 1 else RAIZ / "carta editable final.ai"
    doc = pymupdf.open(ai, filetype="pdf")
    DESTINO.mkdir(parents=True, exist_ok=True)
    for pagina, (nombre, (w, h)) in zip(doc, MESAS.items(), strict=True):
        if abs(pagina.rect.width - w) > 0.1 or abs(pagina.rect.height - h) > 0.1:
            sys.exit(f"La mesa {nombre} mide {pagina.rect}, se esperaba {w}×{h} pt.")
        svg = re.sub(r"#[0-9a-fA-F]{6}\b", corregir_color, pagina.get_svg_image(text_as_path=True))
        svg = corregir_lema(svg)
        (DESTINO / f"{nombre}.svg").write_text(svg, encoding="utf-8")
        print(f"{nombre}.svg", len(svg) // 1024, "KB", sorted(set(re.findall(r"#[0-9a-fA-F]{6}\b", svg))))

    if len(sys.argv) > 2:
        origen = Path(sys.argv[2])
        ttf = RAIZ / "src" / "fonts" / "jost"  # se incrustan en el Word
        web = RAIZ / "public" / "fonts" / "jost"  # vista previa y PDF
        ttf.mkdir(parents=True, exist_ok=True)
        web.mkdir(parents=True, exist_ok=True)
        for cara in CARAS:
            shutil.copyfile(origen / f"Jost-{cara}.ttf", ttf / f"Jost-{cara}.ttf")
            f = TTFont(origen / f"Jost-{cara}.ttf")
            f.flavor = "woff2"
            f.save(web / f"Jost-{cara}.woff2")


if __name__ == "__main__":
    main()
