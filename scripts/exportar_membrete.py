"""Fase 0: exporta la hoja membrete V2 a public/membrete/ y mide el área útil.

Ejecuta crear_membrete_v2.py sin modificar su lógica de dibujo; solo redirige
la carpeta de salida para no tocar los archivos originales.

Uso:  python scripts/exportar_membrete.py "<ruta a crear_membrete_v2.py>"
      node scripts/rasterizar-membrete.mjs   (PNG de 300 dpi, con Chromium)
Requiere PyMuPDF (pip install pymupdf).
"""
from pathlib import Path
import json
import re
import sys
import tempfile

import pymupdf as fitz

PROYECTO = Path(__file__).resolve().parent.parent
DESTINO = PROYECTO / "public" / "membrete"
REVISION = PROYECTO / "docs" / "fase-0"
DPI = 300
MARGEN_DER = 48   # mismo margen que usa el logo (lx = w - 48 - lw)
MARGEN_INF = 80   # 712 pt en Carta = 792 - 80
CUERPO_X = 200
CUERPO_Y = 160

FORMATOS = {
    "carta": ("Timaran-Membrete-v2-Carta", 612, 792),
    "a4": ("Timaran-Membrete-v2-A4", 595.276, 841.89),
}


def generar(script: Path, salida: Path) -> None:
    fuente = script.read_text(encoding="utf-8")
    original = "OUT=ROOT/'output'"
    if original not in fuente:
        sys.exit("No encontré la línea OUT=ROOT/'output' en el script; revisa la versión.")
    fuente = fuente.replace(original, f"OUT=Path(r'{salida}')")
    contexto = {"__file__": str(script), "__name__": "__membrete_v2__"}
    exec(compile(fuente, str(script), "exec"), contexto)


def estilos_en_linea(svg: str) -> str:
    """MuPDF ignora las reglas <style> del logo (.st0/.st1) y lo pinta negro.

    Solo para rasterizar, se copian esas reglas como atributos. El SVG que se
    publica en public/ no cambia: los navegadores sí aplican las clases.
    """
    m = re.search(r"<style>(.*?)</style>", svg, re.S)
    if not m:
        return svg
    for clase, cuerpo in re.findall(r"\.([\w-]+)\s*\{([^}]*)\}", m.group(1)):
        attrs = " ".join(
            f'{k.strip()}="{v.strip()}"'
            for k, v in (d.split(":", 1) for d in cuerpo.split(";") if ":" in d)
        )
        svg = svg.replace(f'class="{clase}"', attrs)
    return svg


def medir(pagina: fitz.Page) -> dict:
    """Cajas reales de cada bloque de texto y de los trazos (logo y sello)."""
    textos = []
    for bloque in pagina.get_text("dict")["blocks"]:
        for linea in bloque.get("lines", []):
            contenido = "".join(s["text"] for s in linea["spans"]).strip()
            if contenido:
                textos.append({"texto": contenido, "bbox": [round(v, 2) for v in linea["bbox"]]})
    trazos = [d["rect"] for d in pagina.get_drawings()]
    w, h = pagina.rect.width, pagina.rect.height
    # El fondo es un rect de página completa; se excluye.
    trazos = [r for r in trazos if not (r.width >= w - 1 and r.height >= h - 1)]
    # get_drawings ignora el clipPath del logo: se recorta a su caja visible
    # (lx = w - 48 - 88, ly = 49, 88 × 63.6 pt en crear_membrete_v2.py).
    clip_logo = fitz.Rect(w - 48 - 88, 49, w - 48, 49 + 63.6)
    logo = [r & clip_logo for r in trazos if r.x0 > w / 2 and r.y1 < 140]
    logo = [r for r in logo if not r.is_empty]
    sello = [r for r in trazos if r.y0 > h - 80 and r.x1 < 100]

    def union(rs):
        if not rs:
            return None
        u = fitz.Rect(rs[0])
        for r in rs[1:]:
            u |= r
        return [round(u.x0, 2), round(u.y0, 2), round(u.x1, 2), round(u.y1, 2)]

    columna = [t["bbox"] for t in textos if t["bbox"][0] < 100 and t["bbox"][1] > 150]
    return {
        "logo": union(logo),
        "sello": union(sello),
        "columna_contacto": union([fitz.Rect(b) for b in columna]),
        "textos": textos,
    }


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    script = Path(sys.argv[1]).resolve()
    DESTINO.mkdir(parents=True, exist_ok=True)
    REVISION.mkdir(parents=True, exist_ok=True)
    reporte = {}

    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        generar(script, tmp)
        for clave, (nombre, w, h) in FORMATOS.items():
            svg = (tmp / f"{nombre}.svg").read_text(encoding="utf-8")
            (DESTINO / f"v2-{clave}.svg").write_text(svg, encoding="utf-8")

            fuente = fitz.open(stream=estilos_en_linea(svg).encode("utf-8"), filetype="svg")
            doc = fitz.open("pdf", fuente.convert_to_pdf())
            pagina = doc[0]
            # Los PNG de 300 dpi NO salen de aquí: MuPDF ignora el letter-spacing
            # y las clases CSS del logo. Se generan con Chromium en
            # scripts/rasterizar-membrete.mjs (mismo motor que la vista previa).

            # Variante "papel blanco": el mismo SVG sin el rectángulo marfil de
            # fondo (nada se redibuja).
            fondo = re.search(r'<rect width="[^"]+" height="[^"]+" fill="#FEFCF8"/>\n?', svg)
            if not fondo:
                sys.exit("No encontré el rectángulo de fondo marfil en el SVG.")
            svg_blanco = svg.replace(fondo.group(0), "", 1)
            (DESTINO / f"v2-{clave}-blanco.svg").write_text(svg_blanco, encoding="utf-8")

            area = fitz.Rect(CUERPO_X, CUERPO_Y, w - MARGEN_DER, h - MARGEN_INF)
            medidas = medir(pagina)
            medidas.update({
                "pagina_pt": [w, h],
                "area_cuerpo_pt": {
                    "x0": area.x0, "y0": area.y0, "x1": round(area.x1, 2), "y1": round(area.y1, 2),
                    "ancho": round(area.width, 2), "alto": round(area.height, 2),
                    "margenes_css": {
                        "top": CUERPO_Y, "right": MARGEN_DER,
                        "bottom": MARGEN_INF, "left": CUERPO_X,
                    },
                },
            })
            reporte[clave] = medidas

            # Vista de revisión: área útil en rojo y elementos fijos en azul.
            pagina.draw_rect(area, color=(0.85, 0.1, 0.1), width=0.8, dashes="[3 2] 0")
            for k in ("logo", "sello", "columna_contacto"):
                if medidas[k]:
                    pagina.draw_rect(fitz.Rect(medidas[k]), color=(0.1, 0.35, 0.85), width=0.5)
            pagina.insert_text((area.x0 + 6, area.y0 + 14),
                               f"Área útil {area.width:.0f} × {area.height:.0f} pt",
                               fontsize=8, color=(0.85, 0.1, 0.1))
            pagina.get_pixmap(dpi=110, alpha=False).save(REVISION / f"revision-{clave}.png")
            doc.close()

    (REVISION / "medidas.json").write_text(json.dumps(reporte, indent=2, ensure_ascii=False),
                                           encoding="utf-8")
    for clave, m in reporte.items():
        a = m["area_cuerpo_pt"]
        print(f"{clave}: página {m['pagina_pt']} pt")
        print(f"  logo {m['logo']} · sello {m['sello']} · contacto {m['columna_contacto']}")
        print(f"  cuerpo x {a['x0']}–{a['x1']} · y {a['y0']}–{a['y1']} ({a['ancho']} × {a['alto']} pt)")


if __name__ == "__main__":
    main()
