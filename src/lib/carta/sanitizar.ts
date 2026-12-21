import DOMPurify from "dompurify";

/** Etiquetas que la carta conserva (brief §2: párrafos, títulos, énfasis, listas y tablas). */
const ALLOWED_TAGS = [
  "p", "br", "h1", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s", "sub", "sup",
  "ul", "ol", "li", "blockquote", "a", "span",
  "table", "thead", "tbody", "tfoot", "tr", "th", "td", "img", "hr",
];
const ALLOWED_ATTR = ["href", "src", "alt", "colspan", "rowspan"];

/** Limpia el HTML del cuerpo. Solo en el navegador (DOMPurify necesita el DOM). */
export function sanitizarCuerpo(html: string): string {
  if (!html.trim() || typeof window === "undefined") return "";
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|data:image\/(?:png|jpe?g|gif|webp);)/i,
  });
}
