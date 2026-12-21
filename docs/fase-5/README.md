# Fase 5: Pulido

Revisión con Impeccable (auditoría), Emil (motion), Taste (dirección visual y reflujo) y Humanizer (copy). Cierra con el checklist de la sección 8 del brief.

## Cambios

**Accesibilidad**
- `h1` oculto en la barra superior ("Membrete: cartas sobre la hoja V2"). El título de "02 — Datos de la carta" ahora es un `h2`, como las otras secciones; antes era texto suelto dentro del `<summary>`.
- **Foco en la vista previa:** al llegar con Tab, la vista previa muestra un anillo dorado. El iframe no recibe `:focus` en la app, porque el foco vive dentro de su documento, así que el iframe avisa por `postMessage` y el anillo se dibuja en el contenedor.
- **Contador de páginas:** "Página 3 / 4" cambiaba con cada scroll y el lector de pantalla lo anunciaba sin parar. Ahora solo se anuncia el total ("La carta tiene 3 páginas").
- **Aviso inferior:** las regiones `status` y `alert` están siempre montadas, así que el lector anuncia el texto cuando cambia. Antes se cambiaba el `role` del mismo elemento, que no siempre se anuncia.
- **Área táctil:** el encabezado plegable de la sección 02 pasó de 28 a 44 px de alto.
- **Texto agrandado al 200 %:** la barra superior y los controles segmentados (zoom, tamaño, papel) bajan de línea en vez de desbordar a lo ancho.
- **Párrafos:** `text-wrap: pretty` evita una palabra sola en la última línea.

**Motion (revisión de Emil)**
- La línea de progreso es movimiento constante: ahora usa curva lineal en vez de ease-out.
- Los botones de la barra del editor responden al pulsar (escala 0.97, 100 ms).
- El aviso inferior sale más rápido de lo que entra (150 ms frente a 200 ms).
- **Entrada inicial en CSS en vez de GSAP.** Mantiene el efecto del brief: fundido y subida de 8 px, 0.5 s con la curva power3.out y 60 ms de escalonado. Con GSAP, el contenido quedaba oculto hasta que cargaba y corría el JavaScript; en un móvil lento eso llevaba el LCP a 3.2 s, por encima del límite de 2.5 s del brief. En CSS arranca con el primer pintado. GSAP sigue instalado pero ya no se usa; se puede desinstalar si no hace falta para otra cosa.
- Si la animación no llega a correr, la regla CSS no oculta nada de antemano, así que el contenido nunca queda invisible.

**Rendimiento**
- El editor (TipTap) se descarga cuando hay un documento que editar, no al abrir la app. Mientras carga, un marcador de la misma altura evita saltos.
- JS inicial de la página: de 318 KB a 147 KB.

**Copy (Humanizer)**
- "DOCX · PDF · TXT — máx. 10 MB" → "DOCX · PDF · TXT · hasta 10 MB".
- "El documento tenía imágenes. No se pasan a la carta." → "Las imágenes del documento no se pasan a la carta."
- "…(parece escaneado). Por ahora solo se leen PDF con texto." → "…; parece escaneado. Solo se pueden leer PDF con texto." Se quitó "por ahora" porque el OCR no está en el plan.
- El resto del copy ya estaba en tono sobrio y no cambió.

**Archivos .doc (Word 97-2003)**
- Se leen en el navegador con `src/lib/import/doc.ts`. `cfb` abre el contenedor y el resto sigue la especificación [MS-DOC]: tabla de piezas, propiedades de párrafo y carácter, y listas.
- Se conserva lo mismo que con un DOCX: párrafos, títulos (estilos Título 1 a 3), negrita, cursiva, listas de viñetas o numeradas y tablas. Las imágenes se descartan con aviso.
- Si el `.doc` está protegido con contraseña, la app lo dice con un mensaje propio. Si el archivo está dañado, sale el error general.
- Probado con un `.doc` real que trae Windows y con un archivo dañado. Falta probarlo con documentos que tengan títulos, listas y tablas, porque en este equipo no hay ninguno.

**Protección**
- `src/middleware.ts` pide usuario y contraseña (Basic Auth) en toda la app y en las API, pero solo si existen `MEMBRETE_USUARIO` y `MEMBRETE_CLAVE`. En local, sin esas variables, abre directo.
- Probado en el build de producción: sin clave da 401, con clave equivocada 401, la API sin clave 401 y con clave 200.

## Checklist de la sección 8

| Punto | Estado | Evidencia |
|---|---|---|
| LCP < 2.5 s | ✅ | Build de producción: 1.1 s en escritorio y 1.2–1.6 s en móvil con CPU 4× y 4G lenta (el perfil de Lighthouse). CLS 0–0.0005. |
| mammoth, pdf.js y Paged.js con import dinámico | ✅ | mammoth y pdf.js se cargan al subir un archivo de su tipo, y Paged.js dentro del iframe. TipTap también se carga después. |
| Worker de pdf.js en `public/` | ✅ | `public/vendor/pdf.worker.min.mjs`, copiado en predev/prebuild. |
| Contraste AA | ✅ | Texto 17.4:1, apagado 5.7:1, dorado 8.8:1 y texto sobre dorado 8.8:1 (sobre el fondo de la app). |
| Foco visible en dorado | ✅ | Todos los controles, incluida la vista previa. |
| Todo con teclado, incluida la carga | ✅ | Recorrido completo con Tab. En la zona de carga, Enter abre el selector. |
| Etiquetas aria en la vista previa | ✅ | La sección se llama "Vista previa", el iframe tiene título y el total de páginas se anuncia. |
| Archivos en el navegador; el servidor no guarda | ✅ | Importación en el cliente. Las API reciben solo el HTML limpio, responden y no escriben nada. |
| DOMPurify antes de renderizar y de enviar | ✅ | `sanitizarCuerpo` en la vista previa y en la exportación. En el servidor, además, CSP con nonce, Chromium sin red y limpieza de etiquetas. |
| Contraseña y `noindex` | ✅ | Middleware de Basic Auth (o Password Protection de Vercel) y `robots: noindex, nofollow`. |
| Fidelidad PDF = vista previa (3 documentos) | ✅ | Mismas páginas y mismos cortes de línea en 5 casos (fase 4, repetido en esta fase). |

## Revisiones

- **Impeccable:** el detector solo marcó una palabra sola en la última línea de un párrafo (corregido).
  - En la auditoría manual salieron el `h1` faltante, el `h2` de la sección 02, el foco de la vista previa, los anuncios del contador y el aviso, y el peso inicial de TipTap. Todo quedó corregido.
  - Dos patrones que la skill desaconseja se mantienen porque el brief los pide: la numeración "01 —" y las etiquetas en mayúsculas.
- **Taste (`look.mjs` en 1440, 1024, 768, 390 y 320 px):** encontró el área táctil del encabezado plegable y el desborde con texto al 200 % en la barra superior y en el zoom. Tras los cambios, la última pasada no reporta nada.
- **Emil:** todo el motion usa solo `transform` y `opacity`, con la curva ease-out propia y menos de 300 ms salvo la entrada (0.5 s, que fija el brief). No hay animación en acciones de teclado y se respeta `prefers-reduced-motion`.
- **Pruebas repetidas tras los cambios:** importación (9 archivos), exportación (5 casos), impresión, consola sin errores y recorrido con teclado.
