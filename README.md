# Membrete Timarán

Herramienta interna para redactar cartas sobre la hoja membrete final (`carta editable final.ai`). Lineamientos en `PROJECT_BRIEF.md` y reglas en `CLAUDE.md`.

```bash
npm run dev     # http://localhost:3000
npm run lint
npm run build
```

## Estructura
```
public/membrete/       Hoja final: SVG Carta/A4 y PNG 300 dpi
public/fonts/jost/     Jost para la vista previa y el PDF (el Word usa los TTF de src/fonts/jost)
public/vendor/         Paged.js y el worker de pdf.js, copiados desde node_modules (predev/prebuild, no se versionan)
scripts/               exportar_membrete.py (SVG y medidas), rasterizar-membrete.mjs (PNG con Chromium),
                       capturar-hoja.mjs + comparar_hoja.py (prueba de fidelidad), copiar-vendor.mjs,
                       crear-fixtures.mjs + probar-importacion.mjs (importación),
                       probar-exportacion.mjs + comparar_pdf.py (PDF y Word frente a la vista previa)
fixtures/              Documentos de prueba: corto, largo y tabla en DOCX, PDF y TXT
docs/fase-0 … fase-5/  Medidas aprobadas, fidelidad, importación, exportación, pulido y capturas
src/app/               Layout, página y estilos globales (tokens en globals.css)
src/app/api/pdf, docx/ POST con los datos de la carta → PDF (Chromium + Paged.js) o Word
src/middleware.ts      Contraseña (Basic Auth) si existen MEMBRETE_USUARIO y MEMBRETE_CLAVE
src/components/
  AppShell.tsx         Estado de la pantalla, documento activo y layout de dos columnas
  editor/              BodyEditor (TipTap) con barra de formato
  brand/               Logo horizontal (trazados originales, color por currentColor)
  layout/              Barra superior
  panel/               Secciones 01–04 del panel izquierdo
  preview/             Vista previa y <Letterhead> (iframe con Paged.js, zoom, crossfade)
  ui/                  Botón, campo, control segmentado y aviso inferior
src/lib/               membrete.ts (medidas de la hoja), fecha.ts (hora de Cali, nombre de archivo)
src/lib/carta/         documento.ts (HTML único de la carta), sanitizar.ts, tipos.ts, muestras.ts (solo dev)
src/lib/import/        DOCX (mammoth), PDF (pdf.js) y TXT → HTML limpio, en el navegador
src/lib/servidor/      Chromium (Edge en local, @sparticuz/chromium en Vercel), PDF y DOCX
src/fonts/             Clash Grotesk 300/400/500 y JetBrains Mono 400 (woff2, locales)
```

Para probar la importación con la app corriendo: `node scripts/crear-fixtures.mjs` y `node scripts/probar-importacion.mjs`. Para la exportación: `node scripts/probar-exportacion.mjs` y `python scripts/comparar_pdf.py docs/fase-4/salidas`.

El PDF se genera en local con el Edge del equipo. Para usar otro navegador: `CHROMIUM_CHANNEL=chrome` o `CHROMIUM_PATH=<ruta>`.

Para regenerar la hoja: `pip install pymupdf`, `python scripts/exportar_membrete.py "carta editable final.ai"` y `node scripts/rasterizar-membrete.mjs` (usa el Edge del equipo).

Muestras en desarrollo: `/?muestra=corta|larga|tabla`. Para compilar sin pisar el `.next` del servidor de desarrollo: `NEXT_DIST_DIR=.next-build npm run build`.
