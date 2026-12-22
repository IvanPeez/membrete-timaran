/**
 * Arma el documento HTML completo de la carta. Es la única fuente para la vista
 * previa (iframe), la impresión y el PDF: los tres usan este mismo HTML y CSS.
 *
 * - @page fija el tamaño y los márgenes del cuerpo (src/lib/membrete.ts).
 * - Paged.js pagina el contenido; cada .pagedjs_page lleva la hoja de fondo y la
 *   columna lateral con la fecha y el asunto.
 * - Un script mínimo reporta páginas y scroll a la app y aplica el zoom.
 * - Una CSP con nonce deja correr solo el script propio y Paged.js: aunque el
 *   cuerpo trajera un <script> o un onclick que escapara al sanitizado, no se
 *   ejecutaría (ni en la vista previa ni en el Chromium del servidor).
 */
import { fechaCorta, nombreArchivo } from "@/lib/fecha";
import { LETTER_FONT_PT, LETTER_LINE_HEIGHT, MEMBRETE, ROTULOS, anchoAsunto } from "@/lib/membrete";
import type { LetterDocumentInput, LetterFields } from "./tipos";

export const PLACEHOLDER = "Sube un archivo o empieza a escribir.";

const escapar = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** La hoja está vacía si no hay cuerpo ni datos escritos por el usuario. */
export function estaVacia(bodyHtml: string, f: LetterFields): boolean {
  return !bodyHtml.trim() && !f.destinatario.trim() && !f.asunto.trim() && !f.firma.trim() && !f.cargo.trim();
}

/** Primera línea en negrita y mayúsculas; las demás (empresa, ciudad) como texto normal. */
function encabezado(f: LetterFields): string {
  const [nombre, ...resto] = f.destinatario.trim().split(/\r?\n/);
  if (!nombre) return "";
  return (
    `<header class="carta-encabezado"><p class="carta-destinatario">${escapar(nombre)}</p>` +
    (resto.length ? `<p class="carta-destinatario-resto">${resto.map(escapar).join("<br>")}</p>` : "") +
    `</header>`
  );
}

/** Fecha y asunto junto a la línea dorada. El script los repite en cada página. */
function lateral(f: LetterFields): string {
  const fecha = fechaCorta(f.fecha);
  return (
    (fecha ? `<p class="lateral-fecha">${escapar(fecha)}</p>` : "") +
    (f.asunto.trim() ? `<p class="lateral-asunto">${escapar(f.asunto.trim())}</p>` : "")
  );
}

function firma(f: LetterFields): string {
  if (!f.firma.trim() && !f.cargo.trim()) return "";
  return (
    `<footer class="carta-firma">` +
    (f.firma.trim() ? `<p class="carta-firma-nombre">${escapar(f.firma.trim())}</p>` : "") +
    (f.cargo.trim() ? `<p class="carta-firma-cargo">${escapar(f.cargo.trim())}</p>` : "") +
    `</footer>`
  );
}

function cssPagina(input: LetterDocumentInput): string {
  const m = MEMBRETE[input.size];
  const t = input.tokens;
  return `
@page {
  size: ${m.widthPt}pt ${m.heightPt}pt;
  margin: ${m.body.top}pt ${m.body.right}pt ${m.body.bottom}pt ${m.body.left}pt;
}
:root {
  --paper: ${t.paper};
  --paper-gold: ${t.paperGold};
  --paper-ink: ${t.paperInk};
  --paper-muted: ${t.paperMuted};
}
body {
  margin: 0;
  font-family: Jost, Arial, sans-serif;
  font-size: ${LETTER_FONT_PT[input.fontSize]}pt;
  line-height: ${LETTER_LINE_HEIGHT};
  color: var(--paper-ink);
  font-kerning: normal;
}
/*
 * Párrafos justificados y separados por una línea en blanco. Illustrator y Word
 * encogen un poco los espacios al justificar y Chromium no: el ajuste iguala los
 * cortes de línea del diseño.
 */
p, li { word-spacing: -0.025em; }
p { margin: 0 0 ${LETTER_LINE_HEIGHT}em; orphans: 2; widows: 2; text-align: justify; }
h1, h2, h3, h4 { font-weight: bold; line-height: 1.25; margin: 1.2em 0 0.5em; break-after: avoid; }
h1 { font-size: 1.3em; } h2 { font-size: 1.15em; } h3, h4 { font-size: 1em; }
:is(h1, h2, h3, h4):first-child { margin-top: 0; }
ul, ol { margin: 0 0 ${LETTER_LINE_HEIGHT}em; padding-left: 1.4em; }
li { margin: 0 0 0.25em; text-align: justify; }
li p { margin-bottom: 0; }
a { color: inherit; }
table { width: 100%; border-collapse: collapse; margin: 0 0 1em; font-size: 0.92em; }
th, td { border: 0.5pt solid var(--paper-gold); padding: 3pt 5pt; text-align: left; vertical-align: top; }
:is(th, td) p { margin: 0; text-align: left; }
th { font-weight: bold; }
tr { break-inside: avoid; }
img { max-width: 100%; height: auto; }
.carta-encabezado { margin-bottom: ${ROTULOS.tras}pt; break-after: avoid; }
.carta-encabezado p { margin: 0; text-align: left; }
.carta-destinatario {
  font-size: ${ROTULOS.destinatario.pt}pt;
  font-weight: 700;
  letter-spacing: ${ROTULOS.destinatario.tracking}em;
  text-transform: uppercase;
}
.carta-destinatario-resto { padding-top: 2pt; }
.carta-firma {
  width: ${ROTULOS.lineaFirma.ancho}pt;
  margin-top: ${ROTULOS.lineaFirma.antes}pt;
  padding-top: ${ROTULOS.lineaFirma.despues}pt;
  border-top: 0.75pt solid var(--paper-gold);
  break-inside: avoid;
  color: var(--paper-gold);
  font-size: ${ROTULOS.firma.pt}pt;
  letter-spacing: ${ROTULOS.firma.tracking}em;
  text-transform: uppercase;
}
.carta-firma p { margin: 0; text-align: left; }
.carta-firma-nombre { font-weight: 700; }
.carta-firma-cargo { font-weight: 300; }
.carta-vacia { color: var(--paper-muted); }
`;
}

/** Fuente, fondo y columna lateral de cada página. Paged.js no lo procesa. */
function cssHoja(input: LetterDocumentInput): string {
  const m = MEMBRETE[input.size];
  const l = ROTULOS.lateral;
  const cara = (archivo: string, peso: number, estilo = "normal") =>
    `@font-face { font-family: Jost; font-weight: ${peso}; font-style: ${estilo}; font-display: block; src: url("${input.assetBase}/fonts/jost/Jost-${archivo}.woff2") format("woff2"); }`;
  return `
${cara("Light", 300)}
${cara("Regular", 400)}
${cara("Italic", 400, "italic")}
${cara("Bold", 700)}
${cara("BoldItalic", 700, "italic")}
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.pagedjs_page {
  position: relative;
  background: var(--paper) url("${input.assetBase}${m.svg}") 0 0 / 100% 100% no-repeat;
}
.lateral {
  position: absolute;
  top: ${m.body.top + l.bajada}pt;
  left: ${m.body.left - l.separacion - l.anchoMax}pt;
  width: ${l.anchoMax}pt;
  color: var(--paper-gold);
  text-transform: uppercase;
  overflow-wrap: break-word;
}
/* El espaciado entre letras también va tras la última: se compensa a la derecha. */
.lateral p { margin: 0; text-align: right; }
.lateral-fecha { font-size: ${ROTULOS.fecha.pt}pt; letter-spacing: ${ROTULOS.fecha.tracking}em; }
.lateral-asunto { font-size: ${ROTULOS.asunto.pt}pt; letter-spacing: ${ROTULOS.asunto.tracking}em; font-weight: 700; }
.lateral .lateral-asunto { width: ${anchoAsunto(input.size)}pt; min-width: min-content; max-width: 100%; margin-left: auto; }
.lateral .lateral-fecha + .lateral-asunto { margin-top: ${l.entreFechaYAsunto}pt; }
`;
}

/** Escritorio de la vista previa: solo en pantalla. */
function cssPantalla(input: LetterDocumentInput): string {
  return `
:root { color-scheme: dark; }
html, body { background: transparent; }
body { overflow: auto; }
.pagedjs_pages {
  zoom: var(--zoom, 1);
  width: fit-content;
  margin: 0 auto;
  padding: 32px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.pagedjs_page { box-shadow: ${input.tokens.shadow}; }
`;
}

function scriptPuente(renderId: number): string {
  // Corre dentro del iframe. Habla con la app por postMessage. En el servidor
  // (página principal, sin iframe) window.__cartaPaginas avisa que terminó.
  return `
(function () {
  var ID = ${renderId};
  function post(m) { m.source = "carta"; m.id = ID; parent.postMessage(m, "*"); }
  var raf = 0;
  function reportar() {
    raf = 0;
    var pages = document.querySelectorAll(".pagedjs_page");
    var centro = innerHeight / 2, actual = 1;
    for (var i = 0; i < pages.length; i++) {
      var r = pages[i].getBoundingClientRect();
      if (r.top <= centro) actual = i + 1;
    }
    var max = document.documentElement.scrollHeight - innerHeight;
    post({ type: "page", current: actual, scroll: max > 0 ? scrollY / max : 0 });
  }
  addEventListener("scroll", function () { if (!raf) raf = requestAnimationFrame(reportar); }, { passive: true });
  // El iframe no recibe :focus en la app: avisa para que dibuje el anillo de foco.
  addEventListener("focus", function () { post({ type: "foco", activo: true }); });
  addEventListener("blur", function () { post({ type: "foco", activo: false }); });
  addEventListener("message", function (e) {
    if (e.source !== parent || !e.data) return;
    var d = e.data;
    if (d.type === "zoom") { document.documentElement.style.setProperty("--zoom", String(d.value)); reportar(); }
    if (d.type === "scroll") { var max = document.documentElement.scrollHeight - innerHeight; scrollTo(0, Math.round(d.ratio * max)); }
    if (d.type === "print") { print(); }
  });
  window.PagedConfig = {
    auto: true,
    after: function (flow) {
      // Fecha y asunto junto a la línea dorada, que está en todas las hojas. Los
      // lectores de pantalla los leen solo en la primera.
      var lateral = document.getElementById("carta-lateral");
      if (lateral && lateral.content.childElementCount) {
        document.querySelectorAll(".pagedjs_page").forEach(function (p, i) {
          var d = document.createElement("div");
          d.className = "lateral";
          if (i) d.setAttribute("aria-hidden", "true");
          d.appendChild(lateral.content.cloneNode(true));
          p.prepend(d);
        });
      }
      window.__cartaPaginas = flow && flow.total ? flow.total : document.querySelectorAll(".pagedjs_page").length;
      post({ type: "ready", pages: flow && flow.total ? flow.total : document.querySelectorAll(".pagedjs_page").length });
      reportar();
    }
  };
})();
`;
}

export function buildLetterDocument(input: LetterDocumentInput): string {
  const nonce = crypto.randomUUID().replace(/-/g, "");
  const csp = [
    "default-src 'none'",
    `script-src 'nonce-${nonce}' ${input.assetBase}/vendor/`,
    "style-src 'unsafe-inline'",
    `img-src ${input.assetBase}/membrete/ data:`,
    `font-src ${input.assetBase}/fonts/`,
  ].join("; ");
  const vacia = estaVacia(input.bodyHtml, input.fields);
  const contenido = vacia
    ? `<p class="carta-vacia">${PLACEHOLDER}</p>`
    : `${encabezado(input.fields)}<main class="carta-cuerpo">${input.bodyHtml}</main>${firma(input.fields)}`;

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<title>${escapar(nombreArchivo(input.fields.asunto))}</title>
<style>${cssPagina(input)}</style>
<style data-pagedjs-ignore>${cssHoja(input)}</style>
<style media="screen">${cssPantalla(input)}</style>
<script nonce="${nonce}">${scriptPuente(input.renderId)}</script>
<script nonce="${nonce}" src="${input.assetBase}/vendor/paged.polyfill.min.js"></script>
<template id="carta-lateral">${vacia ? "" : lateral(input.fields)}</template>
</head>
<body>${contenido}</body>
</html>`;
}
