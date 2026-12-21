/**
 * Medidas de la hoja membrete V2 (fase 0, aprobadas). Fuente: crear_membrete_v2.py
 * y docs/fase-0/medidas.json. Todo en puntos tipográficos (1 pt = 1/72 in).
 */
export const PT_TO_PX = 96 / 72;

/** Márgenes del cuerpo, iguales en Carta y A4 (el script usa posiciones absolutas). */
const BODY_MARGINS_PT = { top: 160, right: 48, bottom: 80, left: 200 } as const;

export const MEMBRETE = {
  carta: {
    label: "Carta",
    widthPt: 612,
    heightPt: 792,
    svg: "/membrete/v2-carta.svg",
    png: "/membrete/v2-carta@300.png",
    body: BODY_MARGINS_PT,
  },
  a4: {
    label: "A4",
    widthPt: 595.276,
    heightPt: 841.89,
    svg: "/membrete/v2-a4.svg",
    png: "/membrete/v2-a4@300.png",
    body: BODY_MARGINS_PT,
  },
} as const;

export type PaperSize = keyof typeof MEMBRETE;
export const PAPER_SIZES = Object.keys(MEMBRETE) as PaperSize[];

/** Tamaño del cuerpo de la carta en pt (brief: Arial 10.5–11 pt, interlineado 1.45). */
export const LETTER_FONT_PT = { s: 10, m: 10.5, l: 11 } as const;
export type LetterFontSize = keyof typeof LETTER_FONT_PT;
export const LETTER_LINE_HEIGHT = 1.45;
