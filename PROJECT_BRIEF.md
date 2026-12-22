# Membrete Timarán (app interna): brief del proyecto

> Estado: **solo planeación**. No se ha creado el proyecto ni se ha desplegado nada a producción.

## 1. Resumen
- **Qué es:** una web app de uso interno de Distribuciones Timarán para redactar comunicados y cartas sobre la hoja membrete oficial.
- **Flujo principal:** el usuario sube un Word, PDF o TXT (o escribe desde cero), ve al instante la vista previa paginada sobre la plantilla membreteada y puede **imprimir**, **descargar PDF** o **descargar Word**.
- **Público:** personal administrativo y comercial de la empresa. Trabaja en escritorio (Windows, Chrome o Edge). Puede usarse en móvil, pero no es la prioridad. `[supuesto]`
- **CTA principal:** "Descargar PDF". Secundarias: "Imprimir" y "Descargar Word".
- **Plantilla activa:** diseño final del 21 de diciembre de 2026 (`carta editable final.ai` y `example.jpg`). Donde este brief diga V2, vale el diseño final: medidas en `docs/diseno-final/README.md`. Ya no hay papel marfil.

## 2. Alcance y funcionalidades
**MVP**
1. **Carga de archivos** por arrastrar y soltar o con selector: `.docx`, `.pdf` (con texto seleccionable) y `.txt`. Límite de 10 MB. `[supuesto]`
2. **Extracción de contenido** conservando párrafos, títulos, negritas, cursivas, listas y tablas simples. Del PDF se extrae solo el texto y se descarta su diseño original.
3. **Editor ligero** (TipTap) para corregir el texto ya cargado o redactar uno nuevo. Incluye campos opcionales: ciudad y fecha (fecha de hoy por defecto), destinatario, asunto y firma. `[supuesto]`
4. **Vista previa WYSIWYG** con paginación real en Carta o A4, a elegir. Carta va por defecto. `[supuesto]`
5. **Imprimir:** `window.print()` con `@page` exacto. Opción "Papel blanco", que quita el fondo marfil para imprimir sobre papel normal. `[supuesto]`
6. **Descargar PDF** vectorial, con texto seleccionable y fuentes incrustadas.
7. **Descargar Word (.docx)** con el membrete en el encabezado (imagen de página completa detrás del texto), para que el cuerpo siga siendo editable en Word.
8. **Nombre del archivo** automático: `Timaran_[asunto o comunicado]_[AAAA-MM-DD]`.

**Fuera del MVP (fase posterior)**
- Selector de plantillas (V1, V3, editorial) desde una configuración.
- Historial local de documentos recientes (IndexedDB).
- OCR para PDF escaneados (Tesseract.js).
- Login con Google Workspace o Microsoft, si la app sale de la red interna.

## 3. Stack técnico
| Tecnología | Uso | Por qué |
|---|---|---|
| **Next.js 15 (App Router) + TypeScript** | App y rutas API | Necesitamos un endpoint de servidor que genere el PDF con Chromium. Una sola base de código para la UI y la API. |
| **Tailwind CSS v4** con tokens en `@theme` | Estilos de la interfaz | Tokens centralizados y rapidez de desarrollo. |
| **mammoth** | DOCX → HTML semántico | Conserva la estructura del documento sin arrastrar los estilos de Word. |
| **pdfjs-dist** | PDF → texto por párrafos | Funciona en el cliente y es estable. |
| **TipTap** | Editor de texto enriquecido | Tiene una salida HTML limpia que alimenta la vista previa, el PDF y el DOCX. |
| **Paged.js** | Paginación de la vista previa y de la impresión | Simula páginas Carta y A4 reales con márgenes fijos. |
| **playwright-core + @sparticuz/chromium** | `POST /api/pdf`: HTML → PDF | Produce un PDF vectorial idéntico a la vista previa. |
| **docx (npm)** | `POST /api/docx`: genera el Word | El membrete va en el encabezado como imagen detrás del texto, así que el cuerpo queda editable. |
| **GSAP** (+ ScrollTrigger solo si hace falta) | Microinteracciones | Sigue la configuración base del usuario. Para una app no se usa Lenis: el scroll se queda nativo. |
| **Vercel** | Hosting | Las funciones serverless soportan Chromium. Protección con Vercel Password o con Basic Auth en el middleware. |
| **zod** | Validación de las entradas de la API | Seguridad básica. |

**Fuente de verdad del membrete:** el SVG que genera `crear_membrete_v2.py` (Carta 612×792 pt y A4 595.28×841.89 pt). Se exporta una vez a `public/membrete/v2-carta.svg`, `v2-a4.svg` y a PNG de 300 dpi (`v2-carta@300.png`, `v2-a4@300.png`) para el DOCX. La app **no** redibuja el membrete en CSS: siempre usa estos archivos.

## 4. Lineamientos visuales
La interfaz toma la línea gráfica de timaran.co (oscura, dorada y editorial) y la maquetación de Sunroom (grid amplio, filas de metadatos, tarjetas sobrias, secciones numeradas). La hoja de la vista previa siempre conserva los colores de la plantilla V2.

### Paleta
| Token | Hex | Uso |
|---|---|---|
| `--color-bg` | `#0A0A0A` | Fondo de la app |
| `--color-surface` | `#141414` | Paneles, tarjetas, barra lateral |
| `--color-border` | `rgba(242,240,235,.12)` | Divisores de 1 px |
| `--color-fg` | `#F2F0EB` | Texto principal |
| `--color-fg-soft` | `rgba(242,240,235,.72)` | Texto secundario |
| `--color-muted` | `#8C8A85` | Metadatos, etiquetas, ayudas |
| `--color-primary` | `#C9A961` | Dorado: CTA, foco, acentos, números de sección |
| `--color-primary-soft` | `#E6D3A3` | Hover del CTA, estados activos |
| `--color-success` | `#25D366` | Solo para confirmaciones puntuales |
| **Hoja** `--paper` | `#FFFFFF` | Fondo de la hoja en la vista previa |
| **Hoja** `--paper-gold` | `#C9A961` | Logo, líneas y sello (viene del SVG) |
| **Hoja** `--paper-ink` | `#000000` | Texto del cuerpo de la carta |
| **Hoja** `--paper-muted` | `#767676` | Texto fantasma de la hoja vacía |

Contraste: el dorado `#C9A961` sobre `#0A0A0A` cumple AA para texto grande y para la UI. Para texto pequeño sobre fondo oscuro se usa `--color-fg` o `--color-fg-soft`.

### Tipografía
- **Interfaz (display y body):** **Clash Grotesk**, la misma de timaran.co (Fontshare, gratis). Se sirve en local con `next/font/local` en los pesos 300, 400 y 500.
  - Títulos en peso 300, con tracking negativo (≈ −0.03em).
  - Etiquetas en MAYÚSCULAS, 11–12 px, tracking +0.12em, color dorado o muted.
- **Mono (metadatos, tamaño de archivo, número de páginas):** JetBrains Mono a 12 px. `[supuesto]`
- **Cuerpo de la carta (dentro de la hoja):** Jost a 9 pt con interlineado de 1.2, justificado, como en `example.jpg`.
- **Escala fluida de la interfaz:**
  `--text-xs: 0.75rem` · `--text-sm: 0.875rem` · `--text-base: 1rem` · `--text-lg: clamp(1.125rem, 1rem + .4vw, 1.375rem)` · `--text-xl: clamp(1.5rem, 1.2rem + 1vw, 2rem)` · `--text-display: clamp(2.5rem, 1.6rem + 3vw, 4rem)`

### Espaciado y grid
- Escala de 4 px: 4, 8, 12, 16, 24, 32, 48, 64, 96.
- Ancho máximo de 1440 px. Layout de **dos columnas al estilo Sunroom**:
  - Izquierda, de 380 a 440 px: carga, campos y acciones.
  - Derecha, flexible: vista previa de la hoja sobre un "escritorio" `#141414`, centrada, con sombra suave y zoom (ajustar, 100 %, 125 %).
- Breakpoints: `sm 640` · `md 768` · `lg 1024` (dos columnas desde aquí) · `xl 1280`. Por debajo de `lg`, el panel queda arriba y la vista previa abajo.
- Radios: botones en pastilla (`9999px`) como en timaran.co; paneles de 2–4 px, casi rectos.

### Área de texto en la hoja V2 `[supuesto, validar contra el PDF]`
- La columna izquierda de contacto ocupa x 48–170 pt hasta y ≈ 360 pt. El logo y el NIT están arriba a la derecha hasta y ≈ 130 pt. El sello está abajo a la izquierda (y = h − 53).
- **Página 1 (Carta):** cuerpo de x 200 a 564 pt, de y 160 a 712 pt.
- **Páginas siguientes:** el mismo membrete, pero el cuerpo vuelve a empezar en y 160. Las páginas 2 en adelante podrían usar una variante sin la columna de contacto. `[supuesto, decidir en fase 2]`
- Para A4 se escalan las mismas proporciones.

### Tono visual
- **Sí:** elegante, sobrio, editorial, lujoso y discreto. Mucho espacio negativo, líneas de 1 px y numeración de secciones (`01 —`).
- **No:** gradientes llamativos, sombras pesadas, iconos de colores, emojis, glassmorphism, tarjetas con mucho radio ni animaciones que estorben al trabajo.

## 5. Referencias
| URL | Qué se toma |
|---|---|
| https://www.timaran.co/ | Paleta negra y dorada, Clash Grotesk ligera con tracking negativo, etiquetas en mayúsculas espaciadas, CTA en pastilla dorada, numeración `01 —` y contadores. |
| https://sunroomtemplate.framer.website/ | Maquetación: fila de metadatos arriba (estado, ubicación, hora), layout de dos columnas, tarjetas sobrias con metadatos y etiquetas, filas tipo tabla (periodo · rol · descripción) para los documentos recientes, ritmo vertical amplio y una intro corta bajo cada título. |
| Carpeta `membrete hoja/` | Plantilla V2 (`crear_membrete_v2.py`), logos SVG y datos de contacto. Es la fuente de verdad de la hoja. |

No se copian textos ni assets de Sunroom. Solo se toman sus patrones de layout.

## 6. Estructura de la app
Es una sola pantalla (`/`) con estados, más dos rutas API.

1. **Barra superior** (fila de metadatos estilo Sunroom): logo horizontal en dorado · "Membrete — Uso interno" · plantilla activa `V2 · Carta` · fecha y hora de Cali.
2. **Panel izquierdo — `01 — Documento`:** zona de carga (arrastrar y soltar con el formato aceptado en mono) o botón "Redactar desde cero".
3. **Panel izquierdo — `02 — Datos de la carta`:** ciudad y fecha, destinatario, asunto, firma y cargo. Todos son opcionales y se pueden plegar.
4. **Panel izquierdo — `03 — Formato`:** Carta o A4, papel blanco o marfil para imprimir, y tamaño de letra (S, M, L).
5. **Panel izquierdo — `04 — Exportar`:** CTA dorado "Descargar PDF" y botones secundarios "Descargar Word" e "Imprimir".
6. **Panel derecho — Vista previa:** páginas apiladas, contador `Página 1 / 2`, zoom y edición en línea (TipTap sobre la hoja) o un editor en un drawer. `[supuesto: en línea sobre la hoja]`
7. **Estado vacío:** hoja V2 en blanco con un texto fantasma "Sube un archivo o empieza a escribir".
8. **API `POST /api/pdf`:** `{html, size, paperMode}` → PDF.
9. **API `POST /api/docx`:** `{html, size, fields}` → DOCX.

## 7. Animaciones (nivel **sutil**, es una herramienta de trabajo)
| Elemento | Efecto | Detalle |
|---|---|---|
| Carga inicial | Fade y subida de 8 px del panel y la hoja, escalonados | GSAP, 0.5 s, `power3.out` |
| Zona de carga | Borde dorado y escala de 1.01 al arrastrar un archivo encima | Solo transform y opacity |
| Procesando archivo | Línea dorada de progreso indeterminado de 1 px | Sin spinners genéricos |
| Hoja nueva o actualizada | Crossfade de 150 ms al regenerar la paginación | Evita parpadeos |
| CTA | Hover a `--color-primary-soft`, press a 0.98 | Patrón de Emil Kowalski |
| Exportación lista | Toast inferior con check | 2.5 s |

Con `prefers-reduced-motion` se quitan todos los desplazamientos y quedan solo fades de 100 ms o ninguno. No se usa ScrollTrigger salvo que aparezca una necesidad real.

## 8. Rendimiento, accesibilidad y seguridad
- LCP < 2.5 s. mammoth, pdfjs y Paged.js se cargan con import dinámico solo cuando hacen falta. El worker de pdf.js va en `public/`.
- Contraste AA. Foco visible en dorado. Toda la app se puede usar con teclado, incluida la carga (Enter abre el selector). Etiquetas `aria` en la vista previa.
- **Privacidad:** los archivos se procesan en el navegador. Al servidor solo llega el HTML ya limpio para generar el PDF o el DOCX, y no se guarda nada.
- El HTML se sanitiza con DOMPurify antes de renderizarlo y de enviarlo a la API.
- La app es interna: protegida con contraseña (Vercel Password Protection o Basic Auth en el middleware) y marcada `noindex`.
- **Fidelidad:** el PDF exportado debe coincidir píxel a píxel con la vista previa. Prueba de regresión con 3 documentos de ejemplo (corto, largo de 3 páginas y con tabla).

## 9. Plan de construcción por fases
> **No ejecutar ninguna fase sin la aprobación explícita del usuario. No desplegar a producción.**

| Fase | Entregable | Criterio de salida |
|---|---|---|
| **0. Assets** | Exportar desde `crear_membrete_v2.py` los SVG y PNG de 300 dpi (Carta y A4) a `public/membrete/`. Medir y confirmar el área de texto. | El usuario aprueba las medidas del área útil. |
| **1. Setup** | Next.js + TypeScript + Tailwind, tokens, fuentes, GSAP, skills instaladas, estructura de carpetas. Todo en local. | `npm run dev` funciona y la pantalla vacía tiene el layout. |
| **2. Hoja y vista previa** | Componente `<Letterhead size>` + Paged.js + estado vacío + zoom. | La hoja V2 se ve idéntica al PDF original. |
| **3. Importación** | DOCX (mammoth), PDF (pdfjs) y TXT → HTML limpio → editor TipTap. | Los 3 documentos de prueba se ven bien. |
| **4. Exportación** | Imprimir, `/api/pdf` y `/api/docx`. | El PDF es vectorial y el DOCX abre bien en Word 2016+ con el membrete detrás. |
| **5. Pulido** | Animaciones sutiles, revisión con las skills de Emil, Impeccable y Taste, copy con Humanizer, accesibilidad. | Checklist de la sección 8 en verde. |
| **6. QA** | Pruebas en Chrome, Edge y Word; impresión real en Carta y A4. | El usuario aprueba. |
| **7. Deploy** | Vercel protegido. **Solo con la orden del usuario.** | URL interna funcionando. |
