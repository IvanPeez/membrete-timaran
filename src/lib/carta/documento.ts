/**
 * Arma el documento HTML completo de la carta. Es la única fuente para la vista
 * previa (iframe), la impresión y el PDF: los tres usan este mismo HTML y CSS.
 *
 * - @page fija el tamaño y los márgenes del cuerpo medidos en la fase 0.
 * - Paged.js pagina el contenido; cada .pagedjs_page lleva la hoja V2 de fondo.
 * - Un script mínimo reporta páginas y scroll a la app y aplica el zoom.
 * - Una CSP con nonce deja correr solo el script propio y Paged.js: aunque el
 *   cuerpo trajera un <script> o un onclick que escapara al sanitizado, no se
 *   ejecutaría (ni en la vista previa ni en el Chromium del servidor).
 */
import { fechaLarga, nombreArchivo } from "@/lib/fecha";
import { LETTER_FONT_PT, LETTER_LINE_HEIGHT, MEMBRETE } from "@/lib/membrete";
import type { LetterDocumentInput, LetterFields } from "./tipos";

export const PLACEHOLDER = "Sube un archivo o empieza a escribir.";

const escapar = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** La hoja está vacía si no hay cuerpo ni datos escritos por el usuario. */
export function estaVacia(bodyHtml: string, f: LetterFields): boolean {
  return !bodyHtml.trim() && !f.destinatario.trim() && !f.asunto.trim() && !f.firma.trim() && !f.cargo.trim();
}

function encabezado(f: LetterFields): string {
  const partes: string[] = [];
  const fecha = fechaLarga(f.fecha);
  const lugarFecha = [f.ciudad.trim(), fecha].filter(Boolean).join(", ");
  if (lugarFecha) partes.push(`<p class="carta-fecha">${escapar(lugarFecha)}</p>`);
  if (f.destinatario.trim()) partes.push(`<p class="carta-destinatario">${escapar(f.destinatario.trim())}</p>`);
  if (f.asunto.trim()) {
    partes.push(`<p class="carta-asunto"><strong>Asunto:</strong> ${escapar(f.asunto.trim())}</p>`);
  }
  return partes.length ? `<header class="carta-encabezado">${partes.join("")}</header>` : "";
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
  --paper-white: ${t.paperWhite};
  --paper-gold: ${t.paperGold};
  --paper-ink: ${t.paperInk};
  --paper-muted: ${t.paperMuted};
}
body {
  margin: 0;
  font-family: Arial, Helvetica, sans-serif;
  font-size: ${LETTER_FONT_PT[input.fontSize]}pt;
  line-height: ${LETTER_LINE_HEIGHT};
  color: var(--paper-ink);
  font-kerning: normal;
}
p { margin: 0 0 0.75em; orphans: 2; widows: 2; }
h1, h2, h3, h4 { font-weight: bold; line-height: 1.25; margin: 1.2em 0 0.5em; break-after: avoid; }
h1 { font-size: 1.3em; } h2 { font-size: 1.15em; } h3, h4 { font-size: 1em; }
:is(h1, h2, h3, h4):first-child { margin-top: 0; }
ul, ol { margin: 0 0 0.75em; padding-left: 1.4em; }
li { margin: 0 0 0.25em; }
a { color: inherit; }
table { width: 100%; border-collapse: collapse; margin: 0 0 1em; font-size: 0.92em; }
th, td { border: 0.5pt solid var(--paper-gold); padding: 3pt 5pt; text-align: left; vertical-align: top; }
th { font-weight: bold; }
tr { break-inside: avoid; }
img { max-width: 100%; height: auto; }
.carta-encabezado { margin-bottom: 1.5em; }
.carta-fecha { margin-bottom: 2em; }
.carta-destinatario { white-space: pre-line; margin-bottom: 1.5em; }
.carta-firma { margin-top: 3.5em; break-inside: avoid; }
.carta-firma p { margin: 0; }
.carta-firma-nombre { font-weight: bold; padding-top: 4pt; border-top: 0.5pt solid var(--paper-ink); display: inline-block; min-width: 45%; }
.carta-firma-cargo { color: var(--paper-muted); }
.carta-vacia { color: var(--paper-muted); }
`;
}

/** Fondo de cada página (pantalla e impresión). Paged.js no lo procesa. */
function cssHoja(input: LetterDocumentInput): string {
  const m = MEMBRETE[input.size];
  const svg = input.paper === "blanco" ? m.svg.replace(".svg", "-blanco.svg") : m.svg;
  return `
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.pagedjs_page {
  background: ${input.paper === "blanco" ? "var(--paper-white)" : "var(--paper)"} url("${input.assetBase}${svg}") 0 0 / 100% 100% no-repeat;
}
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
    "font-src data:",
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
</head>
<body>${contenido}</body>
</html>`;
}
