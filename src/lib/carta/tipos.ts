import type { LetterFontSize, PaperSize } from "@/lib/membrete";

export type PaperMode = "marfil" | "blanco";

export type LetterFields = {
  ciudad: string;
  /** AAAA-MM-DD */
  fecha: string;
  destinatario: string;
  asunto: string;
  firma: string;
  cargo: string;
};

/** Colores de la hoja y sombra, leídos de los tokens de la app (globals.css). */
export type SheetTokens = {
  paper: string;
  paperWhite: string;
  paperGold: string;
  paperInk: string;
  paperMuted: string;
  shadow: string;
};

export type LetterDocumentInput = {
  /** HTML ya sanitizado del cuerpo. Vacío = estado vacío. */
  bodyHtml: string;
  fields: LetterFields;
  size: PaperSize;
  paper: PaperMode;
  fontSize: LetterFontSize;
  /** Origen desde el que se cargan los SVG y Paged.js (p. ej. http://localhost:3000). */
  assetBase: string;
  tokens: SheetTokens;
  /** Identifica el render para descartar mensajes viejos del iframe. */
  renderId: number;
};

/** Mensajes que el documento envía a la app. */
export type LetterMessage =
  | { source: "carta"; id: number; type: "ready"; pages: number }
  | { source: "carta"; id: number; type: "page"; current: number; scroll: number }
  | { source: "carta"; id: number; type: "foco"; activo: boolean };

/** Mensajes que la app envía al documento. */
export type HostMessage =
  | { type: "zoom"; value: number }
  | { type: "scroll"; ratio: number }
  | { type: "print" };
