# Fase 3 — Importación y editor

Subir DOCX, PDF o TXT (o redactar desde cero), convertirlo en HTML limpio y editarlo con TipTap. La vista previa se actualiza sola.

## Flujo

```
archivo ─▶ src/lib/import (en el navegador) ─▶ HTML ─▶ DOMPurify ─▶ TipTap ─(300 ms)─▶ vista previa
```

- **Nada sale del equipo.** mammoth y pdf.js corren en el navegador y se cargan solo al subir un archivo de su tipo.
- **DOCX (mammoth):** conserva títulos (estilos Título/Heading en español e inglés), párrafos, negrita, cursiva, subrayado, listas y tablas. Descarta fuentes, colores e imágenes, y avisa si había imágenes.
- **PDF (pdf.js):** se toma solo el texto. Las líneas se rearman por posición y los párrafos se separan por el espacio vertical. La letra más grande que el cuerpo pasa a título, las líneas sangradas o con viñeta a lista, y las líneas con columnas separadas por huecos a tabla. Siempre muestra un aviso para revisar el resultado en el editor.
- **TXT:** una línea en blanco separa párrafos. Las líneas con `-`, `*` o `•` forman listas, y los bloques con tabulaciones (como al copiar de Excel) forman tablas. Si el archivo no es UTF-8 se lee como Windows-1252.
- **Editor:** TipTap con StarterKit y tablas. La barra tiene negrita, cursiva, subrayado, título, viñetas, lista numerada, deshacer y rehacer. La vista previa se actualiza 300 ms después de la última tecla, porque Paged.js vuelve a paginar todo.

## Errores controlados

| Caso | Mensaje |
|---|---|
| `.doc` antiguo | Pide guardarlo como .docx |
| Otro formato | "Usa un archivo DOCX, PDF o TXT" |
| Más de 10 MB | Pide uno más liviano |
| PDF escaneado | Explica que por ahora solo se leen PDF con texto |
| Archivo vacío | "El archivo no tiene texto para pasar a la carta" |
| Dañado o con contraseña | Mensaje genérico; el detalle queda en la consola |

Antes de reemplazar o quitar un texto que ya está en la carta, la app pide confirmación.

## Resultados (`node scripts/probar-importacion.mjs`)

Los archivos de prueba de `fixtures/` se generan con `scripts/crear-fixtures.mjs` y usan texto de ejemplo.

| Archivo | Párrafos | Títulos | Ítems de lista | Tabla | Páginas |
|---|---|---|---|---|---|
| corto.docx / .pdf / .txt | 4 / 4 / 4 | — | — | — | 1 |
| largo.docx / .pdf / .txt | 22 / 22 / 26 | 4 / 4 / 0 | 3 / 3 / 3 | — | 3 |
| tabla.docx / .pdf / .txt | 4 / 4 / 4 | — | — | 6 filas en los tres | 1 |

- El TXT no tiene marcas de título, así que los cuatro títulos quedan como párrafos (22 + 4 = 26). Se pueden marcar como título en el editor.
- Las negritas y cursivas solo llegan desde DOCX. Del PDF y del TXT llega texto plano.
- Escribir en el editor actualiza la hoja en unos 340 ms (300 ms de espera más la paginación).
- Las capturas de las 9 vistas previas están en esta carpeta.

## Decisiones

- **El editor va en el panel, no sobre la hoja.** Editar directamente sobre la salida de Paged.js obligaría a volver a paginar con cada tecla y movería el cursor de lugar.
- **Las imágenes quedan fuera.** Una carta con membrete casi nunca las lleva, y omitirlas evita que el PDF crezca y que se desborde el área útil.
- **Las tablas del PDF solo se detectan si son sencillas** (filas con las mismas columnas). Una tabla con celdas combinadas llega como párrafos.
