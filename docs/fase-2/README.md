# Fase 2: Hoja y vista previa (pendiente de aprobación)

## Cómo funciona
- `src/lib/carta/documento.ts` arma **un solo documento HTML** con el contenido, los `@page` y Paged.js. Ese mismo HTML alimenta la vista previa y servirá para imprimir y generar el PDF en la fase 4.
- `@page` usa las medidas aprobadas en la fase 0: los márgenes son 160 · 48 · 80 · 200 pt en Carta y en A4.
- Cada página paginada (`.pagedjs_page`) lleva de fondo el SVG V2 original, sin redibujar. Con papel blanco se usa `v2-*-blanco.svg`, que es el mismo SVG sin el rectángulo marfil.
- Todas las páginas llevan el membrete completo. Siguen el mismo diseño y el cuerpo vuelve a empezar en y = 160 pt. No hay variante "de continuación" porque el script V2 no la define. Hacerla implicaría cambiar la fuente de verdad.
- `<Letterhead>` muestra el documento en un iframe para aislar el CSS de Paged.js del de la app. Alterna dos iframes para hacer un crossfade de 150 ms (100 ms con movimiento reducido). Conserva el scroll y aplica el zoom sin volver a paginar.
- Zoom: **Ajustar** hace que la página quepa entera; **100 %** equivale a 1 pt = 4/3 px; **125 %**.
- El contador `Página n / N` sigue el scroll.

## Fidelidad (criterio de salida)
Captura de la hoja vacía a 300 dpi con Edge, comparada contra el SVG V2 rasterizado con el mismo motor:

| | Píxeles distintos (> 40/255) | Diferencia media |
|---|---|---|
| Carta | 0.31 % | 0.27 / 255 |
| A4 | 0.18 % | 0.19 / 255 |

- Las diferencias son solo antialiasing de bordes, con un desfase de medio píxel (0.12 pt) por el centrado.
- Ningún elemento cambia de lugar ni de forma. Mapas en `diff-carta.png` y `diff-a4.png`.
- El área del cuerpo medida en el DOM coincide con la fase 0 con un error de 0.01 pt: Carta x 200–564 · y 160–712; A4 x 200–547.28 · y 160–761.89.

## Hallazgo: los PDF originales no muestran el diseño completo del SVG
Los PDF de `membrete hoja/output/` se generaron con PyMuPDF, que ignora dos cosas del SVG:
1. el **letter-spacing** de las etiquetas ("INSUMOS PARA", "DISTRIBUCIONES", "TIMARAN", NIT), y
2. las **clases CSS del logo**, por eso el logo sale negro en vez de dorado.

El navegador sí respeta el SVG. Por eso la vista previa (y el PDF de la fase 4, que sale de Chromium) muestra las etiquetas con tracking y el logo dorado, como define `crear_membrete_v2.py`.

Los PNG de 300 dpi para el Word ahora salen de Chromium (`scripts/rasterizar-membrete.mjs`) para que coincidan con la vista previa. Carta 2550×3300 y A4 2480×3508, con metadato de 300 dpi.

## Pruebas
- Muestras solo en desarrollo: `/?muestra=corta`, `/?muestra=larga` (3 páginas) y `/?muestra=tabla`. Capturas en `muestras.png` y `capturas/`.
- Volver a medir: `node scripts/capturar-hoja.mjs docs/fase-2/capturas carta vacia` y luego `python scripts/comparar_hoja.py <captura> public/membrete/v2-carta@300.png <diff.png>`.

## Para fases siguientes
- **Fase 3:** la edición en línea sobre la hoja paginada no es viable, porque Paged.js vuelve a cortar todo con cada tecla. Propuesta: el editor TipTap en el panel o en un drawer, con la vista previa actualizándose con un debounce de unos 300 ms.
- **Fase 4:** en Vercel (Linux) no hay Arial. Se necesita una fuente con métricas compatibles (Arimo o Liberation Sans) para que el PDF del servidor pagine igual que la vista previa en Windows.
