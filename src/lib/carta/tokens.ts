import type { SheetTokens } from "./tipos";

/** Colores de la hoja, leídos de los tokens de globals.css (solo en el navegador). */
export function leerTokens(): SheetTokens {
  const css = getComputedStyle(document.documentElement);
  const v = (n: string) => css.getPropertyValue(n).trim();
  return {
    paper: v("--paper"),
    paperWhite: v("--paper-white"),
    paperGold: v("--paper-gold"),
    paperInk: v("--paper-ink"),
    paperMuted: v("--paper-muted"),
    shadow: v("--sheet-shadow"),
  };
}
