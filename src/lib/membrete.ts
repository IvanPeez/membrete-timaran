/**
 * Medidas de la hoja membrete final. Fuentes: "carta editable final.ai" (las dos
 * mesas de trabajo) y example.jpg (posición y tamaño de los textos). Todo en
 * puntos tipográficos (1 pt = 1/72 in).
 */
export const PT_TO_PX = 96 / 72;

/** 1 cm en puntos. */
const CM = 28.3465;

/**
 * Aire entre el texto y la línea del pie: 4 cm de margen inferior dejan 5.6 mm en
 * Carta y 6.8 mm en A4. Los datos del pie quedan dentro de los 2–3 cm de la GTC 185.
 */
const INFERIOR = 4 * CM;

export const MEMBRETE = {
  carta: {
    label: "Carta",
    widthPt: 612,
    heightPt: 792,
    svg: "/membrete/carta.svg",
    png: "/membrete/carta@300.png",
    body: { top: 155, right: 83.5, bottom: INFERIOR, left: 180.5 },
  },
  // En la mesa A4 todo está 8.4 pt a la izquierda y 14.9 pt más arriba; la
  // columna de texto conserva los 348 pt de ancho.
  a4: {
    label: "A4",
    widthPt: 595.276,
    heightPt: 841.89,
    svg: "/membrete/a4.svg",
    png: "/membrete/a4@300.png",
    body: { top: 140.1, right: 75.2, bottom: INFERIOR, left: 172.1 },
  },
} as const;

export type PaperSize = keyof typeof MEMBRETE;
export const PAPER_SIZES = Object.keys(MEMBRETE) as PaperSize[];

/** Tamaño del cuerpo en pt. M es el del diseño: Jost 9 con interlineado de 10.8. */
export const LETTER_FONT_PT = { s: 8.5, m: 9, l: 10 } as const;
export type LetterFontSize = keyof typeof LETTER_FONT_PT;
export const LETTER_LINE_HEIGHT = 1.2;

/**
 * Textos fijos del diseño (no cambian con el tamaño de letra): fecha y asunto en
 * la columna lateral, destinatario y firma. `tracking` va en em.
 */
export const ROTULOS = {
  fecha: { pt: 7, tracking: 0.2 },
  asunto: { pt: 8, tracking: 0.2 },
  destinatario: { pt: 8, tracking: 0.2 },
  firma: { pt: 8, tracking: 0.075 },
  /**
   * Columna lateral, medida desde el borde izquierdo del cuerpo. El asunto se
   * parte en líneas a 2 cm del borde de la hoja (`margen`); solo una palabra que
   * no quepa entera se extiende hasta `anchoMax`.
   */
  lateral: { margen: 2 * CM, anchoMax: 117, separacion: 35.3, bajada: 0.4, entreFechaYAsunto: 7 },
  /** Del destinatario al primer párrafo. */
  tras: 19.3,
  /** Línea de firma: ancho y aire por encima para firmar. */
  lineaFirma: { ancho: 179, antes: 74, despues: 3.2 },
} as const;

/** Ancho del asunto en la columna lateral. */
export const anchoAsunto = (size: PaperSize) => MEMBRETE[size].body.left - ROTULOS.lateral.separacion - ROTULOS.lateral.margen;
