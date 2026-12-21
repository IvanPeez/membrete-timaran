# Fase 4: Exportación

Imprimir, descargar PDF y descargar Word desde la sección 04.

## Cómo funciona

- **Un solo HTML.** La vista previa, la impresión y el PDF salen de `buildLetterDocument` (`src/lib/carta/documento.ts`) con el mismo CSS y la misma paginación de Paged.js.
- **Imprimir:** llama a `print()` dentro del iframe de la vista previa. Si el texto se acaba de escribir y la hoja todavía no se actualiza, espera a que termine de paginar antes de abrir el diálogo. El título del documento es el nombre de archivo, así "Guardar como PDF" propone `Timaran_<asunto>_<fecha>.pdf`. Respeta la opción de papel elegida en Formato (marfil o blanco).
- **`POST /api/pdf`:** el servidor abre el mismo documento en Chromium y lo guarda con `page.pdf()`, que es el mismo motor de impresión del navegador. En local usa el Edge del equipo y en Vercel `@sparticuz/chromium`.
- **`POST /api/docx`:** genera el Word con la librería `docx`. El membrete va en el encabezado como PNG de 300 dpi anclado a la página, detrás del texto y sin ajuste. Así se repite en cada página y el cuerpo sigue siendo texto editable. Los márgenes, la letra Arial, el interlineado, los espacios entre párrafos, las listas, las tablas con borde dorado y la línea de firma copian el CSS de la carta. Los títulos usan los estilos Título 1–3 de Word, con la letra y el color de la carta.
- **Cuerpo de la petición:** el mismo para las dos rutas. Incluye el HTML sanitizado del editor, los datos de la carta, el tamaño, el papel, la letra y los colores de la hoja. Se valida con zod (`src/lib/carta/peticion.ts`). El servidor no guarda nada.
- **Al terminar:** un aviso inferior con check ("PDF descargado"), que dura 2.5 s. Los errores se quedan 6 s.

## Seguridad del HTML en el servidor

El HTML llega del navegador, así que el servidor no lo trata como confiable:

1. **CSP con nonce en el documento.** Solo corren el script propio y Paged.js. Un `<script>` o un `onerror` en el cuerpo no se ejecuta. La CSP también protege la vista previa.
2. **Chromium sin red.** La página se sirve desde un origen ficticio (`https://membrete.local`). El documento, Paged.js y los SVG se entregan desde disco, y cualquier otra petición se corta.
3. **Limpieza adicional.** Se quitan `<script>`, `<img>`, `<iframe>` y etiquetas similares, que el editor nunca produce.

Lo probé enviando un `<script>` y un `<img onerror>` directo a la API: no se ejecutaron.

## Resultados (`node scripts/probar-exportacion.mjs` + `python scripts/comparar_pdf.py`)

| Caso | Páginas vista / PDF | Imágenes en el PDF | Píxeles distintos | Tiempo PDF |
|---|---|---|---|---|
| Corta · Carta · marfil | 1 / 1 | 0 | 1.2 % | 2.9 s |
| Larga · Carta · marfil | 3 / 3 | 0 | 1.1–2.1 % | 2.8 s |
| Tabla · Carta · marfil | 1 / 1 | 0 | 1.8 % | 2.8 s |
| Tabla · A4 · blanco | 1 / 1 | 0 | 1.4 % | 2.8 s |
| Larga · A4 · marfil | 3 / 3 | 0 | 1.2–3.4 % | 2.8 s |

- **PDF vectorial.** No tiene ninguna imagen: el membrete queda como trazos y texto. Las fuentes (ArialMT y Arial-BoldMT) van incrustadas como subconjunto y el texto se puede seleccionar. Pesa de 60 a 100 KB.
- **Mismos cortes de línea y de página** que la vista previa en los cinco casos.
- **La diferencia de píxeles viene del dibujo de las letras.** La pantalla las dibuja con hinting y el PDF se rasteriza con MuPDF, así que difieren los bordes. Busqué un desplazamiento sistemático y no lo hay: el mejor ajuste es de 1 px, en direcciones opuestas según el caso, y casi no cambia el número. Ver `diff-detalle.png`.
- **Ejemplos para revisar:** `muestra-larga-carta.pdf` y `muestra-tabla-carta.docx`. Las salidas completas se regeneran en `salidas/` (ignorada en git).

## Word: qué se verificó y qué falta

- **Estructura revisada:**
  - El XML está bien formado.
  - La página mide 12240 × 15840 twips (Carta) y los márgenes son 160/48/80/200 pt, igual que el `@page`.
  - La imagen mide exactamente la página (7772400 × 10058400 EMU), está anclada a la página en 0,0 y tiene `behindDoc="1"`.
  - mammoth vuelve a leer el archivo sin avisos y con todo el texto.
- **Pendiente:** en este equipo no hay Word ni LibreOffice. El criterio de salida dice "abre bien en Word 2016+ con el membrete detrás", así que eso falta revisarlo a mano. Un visor HTML (docx-preview) no sirve para comprobarlo porque no ubica bien las imágenes ancladas a la página.
- **Cortes de página:** Word calcula sus propios cortes. Con las mismas medidas deberían coincidir con la vista previa, pero puede haber diferencias de una línea.

## Para el despliegue (fase 7)

- **Fuente en Vercel:** Vercel no trae Arial. Hay que agregar Arimo (con las mismas medidas que Arial) como respaldo en el CSS de la carta, o el PDF del servidor paginaría distinto.
- **Archivos de la función:** `next.config.ts` ya incluye en la función los SVG, los PNG y Paged.js (`outputFileTracingIncludes`), y deja `playwright-core` y `@sparticuz/chromium` como paquetes externos.
- **Duración:** `maxDuration` de `/api/pdf` es de 30 s. En local tarda unos 3 s; el primer PDF tarda unos 5 s porque abre el navegador.
