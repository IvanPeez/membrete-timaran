# Fase 0 — Assets y área útil (pendiente de aprobación)

Generado con `scripts/exportar_membrete.py` a partir de `crear_membrete_v2.py`, sin cambiar su lógica de dibujo.

## Archivos en `public/membrete/`
| Archivo | Tamaño |
|---|---|
| `v2-carta.svg` | 612 × 792 pt (idéntico byte a byte al SVG original de `output/`) |
| `v2-a4.svg` | 595.28 × 841.89 pt (idéntico al original) |
| `v2-carta@300.png` | 2550 × 3300 px, 300 dpi |
| `v2-a4@300.png` | 2481 × 3508 px, 300 dpi |

## Elementos fijos medidos (pt, origen arriba a la izquierda)
| Elemento | Carta | A4 |
|---|---|---|
| Logo | x 476–564 · y 49–112.4 | x 459.3–547.3 · y 49–112.4 |
| NIT (base) | y 127, alineado a la derecha en x = w − 48 | igual |
| Columna de contacto | x 48–143 · y 186–354 | igual |
| Sello | x 47–61 · y 732–746 | x 47–61 · y 782–796 |

## Área útil propuesta para el cuerpo
| | Carta | A4 |
|---|---|---|
| x | 200 – 564 | 200 – 547.28 |
| y | 160 – 712 | 160 – 761.89 |
| Ancho × alto | **364 × 552 pt** | **347.28 × 601.89 pt** |
| Márgenes `@page` (arriba, derecha, abajo, izquierda) | 160 · 48 · 80 · 200 pt | 160 · 48 · 80 · 200 pt |

- El margen derecho (48 pt) coincide con el del logo y el NIT.
- La columna de contacto termina en x 143: quedan 57 pt de aire hasta el cuerpo.
- El cuerpo empieza 33 pt por debajo de la línea base del NIT.
- El sello queda fuera del área útil en ambos tamaños.

## Hallazgos
1. **A4 no es una versión escalada de Carta.** El script coloca todo en coordenadas absolutas: la columna izquierda queda igual, el logo se alinea a 48 pt del borde derecho y el sello a 53 pt del borde inferior. Por eso en A4 se conservan los **mismos márgenes en pt**, no las mismas proporciones como decía el brief.
2. **Logo negro en los PDF y PNG originales.** El color dorado del logo se define con clases CSS (`.st0` y `.st1`) dentro del SVG. Los navegadores lo muestran dorado, pero PyMuPDF ignora esas clases. Por eso `output/Timaran-Membrete-v2-*.pdf` y `Vista-previa-v2.png` tienen el logo negro. Los PNG nuevos se rasterizan con los estilos pasados a atributos y salen en dorado `#A18B6B`.
3. Según `CONTEXTO-SESION.md`, después de V2 se pidió el logo horizontal (V3) y luego la opción editorial. El brief fija V2 y aquí se usó V2.

Vistas de revisión: `revision-carta.png` y `revision-a4.png` (rojo = área útil, azul = elementos fijos). Datos completos en `medidas.json`.
