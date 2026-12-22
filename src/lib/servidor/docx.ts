/**
 * HTML de la carta → DOCX editable. El membrete va en el encabezado como imagen
 * de página completa detrás del texto (PNG de 300 dpi), así que se repite en
 * cada página y el cuerpo queda como texto normal de Word.
 *
 * Márgenes, letra, interlineado y espacios replican el CSS de documento.ts para
 * que la carta pagine lo más parecido posible a la vista previa. Word calcula
 * sus propios cortes, así que puede haber diferencias menores de una línea.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Header,
  HeadingLevel,
  HorizontalPositionRelativeFrom,
  ImageRun,
  LevelFormat,
  LineRuleType,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  TextWrappingType,
  VerticalPositionRelativeFrom,
  WidthType,
  type IParagraphOptions,
  type IRunOptions,
  type ParagraphChild,
} from "docx";
import { HTMLElement, NodeType, parse, type Node } from "node-html-parser";
import type { PeticionCarta } from "@/lib/carta/peticion";
import { fechaCorta } from "@/lib/fecha";
import { LETTER_FONT_PT, LETTER_LINE_HEIGHT, MEMBRETE, PT_TO_PX, ROTULOS, anchoAsunto } from "@/lib/membrete";

type Bloque = Paragraph | Table;
type Marcas = { bold?: boolean; italics?: boolean; underline?: boolean; strike?: boolean; link?: string };

/** Jost va incrustada en el archivo, así que no hace falta tenerla instalada. */
const LETRA = "Jost";
const LETRA_FINA = "Jost Light";
const fuente = (cara: string) => readFile(join(process.cwd(), "src", "fonts", "jost", `Jost-${cara}.ttf`));

const tw = (pt: number) => Math.round(pt * 20); // twips
/** Word pide 6 dígitos y el CSS minificado puede traer 3 (#000). */
const hex = (c: string) => {
  const h = c.replace("#", "").toUpperCase();
  return h.length < 6 ? [...h.slice(0, 3)].map((d) => d + d).join("") : h.slice(0, 6);
};

function crearContexto(p: PeticionCarta) {
  const m = MEMBRETE[p.size];
  const pt: number = LETTER_FONT_PT[p.fontSize];
  const em = (n: number, base: number = pt) => tw(n * base);
  // Exacto: la altura natural de Jost (1.445) es mayor que el interlineado del diseño.
  const linea = (base: number = pt, alto: number = LETTER_LINE_HEIGHT) => ({ line: tw(base * alto), lineRule: LineRuleType.EXACT });
  return {
    p,
    pt,
    em,
    linea,
    anchoCuerpo: tw(m.widthPt - m.body.left - m.body.right),
    oro: hex(p.tokens.paperGold),
    tinta: hex(p.tokens.paperInk),
    instanciaOl: 0,
  };
}
type Ctx = ReturnType<typeof crearContexto>;

// ---------- Texto en línea ----------

function runs(nodos: Node[], marcas: Marcas, ctx: Ctx, extra: IRunOptions = {}): ParagraphChild[] {
  const out: ParagraphChild[] = [];
  for (const n of nodos) {
    if (n.nodeType === NodeType.TEXT_NODE) {
      const text = n.text.replace(/\s+/g, " ");
      if (!text) continue;
      const run = new TextRun({
        text,
        bold: marcas.bold,
        italics: marcas.italics,
        underline: marcas.underline || marcas.link ? {} : undefined,
        strike: marcas.strike,
        ...extra,
      });
      out.push(marcas.link ? new ExternalHyperlink({ link: marcas.link, children: [run] }) : run);
      continue;
    }
    if (!(n instanceof HTMLElement)) continue;
    const tag = n.tagName.toLowerCase();
    if (tag === "br") {
      out.push(new TextRun({ break: 1, ...extra }));
      continue;
    }
    const m = { ...marcas };
    if (tag === "strong" || tag === "b") m.bold = true;
    if (tag === "em" || tag === "i") m.italics = true;
    if (tag === "u") m.underline = true;
    if (tag === "s" || tag === "strike" || tag === "del") m.strike = true;
    if (tag === "a") {
      const href = n.getAttribute("href") ?? "";
      if (/^(https?:|mailto:)/i.test(href)) m.link = href;
    }
    out.push(...runs(n.childNodes, m, ctx, extra));
  }
  return out;
}

function textoPlano(nodos: Node[]): string {
  return nodos.map((n) => n.text).join("").replace(/\s+/g, " ").trim();
}

// ---------- Bloques ----------

const INLINE = new Set(["strong", "b", "em", "i", "u", "s", "strike", "del", "a", "span", "br", "code", "sub", "sup", "mark"]);

function bloques(nodos: Node[], ctx: Ctx, nivelLista = 0): Bloque[] {
  const out: Bloque[] = [];
  let suelto: Node[] = []; // texto/inline fuera de un <p>
  const vaciarSuelto = () => {
    if (suelto.length && textoPlano(suelto)) out.push(parrafo(suelto, ctx));
    suelto = [];
  };

  nodos.forEach((n, i) => {
    if (n.nodeType === NodeType.TEXT_NODE || (n instanceof HTMLElement && INLINE.has(n.tagName.toLowerCase()))) {
      suelto.push(n);
      return;
    }
    vaciarSuelto();
    if (!(n instanceof HTMLElement)) return;
    const tag = n.tagName.toLowerCase();
    const primero = !out.length && i === nodos.findIndex((x) => x instanceof HTMLElement);

    if (tag === "p" || tag === "div") out.push(parrafo(n.childNodes, ctx));
    else if (/^h[1-6]$/.test(tag)) out.push(titulo(n, Number(tag[1]), ctx, primero));
    else if (tag === "ul" || tag === "ol") out.push(...lista(n, tag === "ol", ctx, nivelLista));
    else if (tag === "table") out.push(...tabla(n, ctx));
    else if (tag === "blockquote") {
      for (const b of bloques(n.childNodes, ctx, nivelLista)) out.push(b);
    } else out.push(...bloques(n.childNodes, ctx, nivelLista));
  });
  vaciarSuelto();
  return out;
}

function parrafo(nodos: Node[], ctx: Ctx, opciones: Partial<IParagraphOptions> = {}): Paragraph {
  return new Paragraph({
    children: runs(nodos, {}, ctx),
    alignment: AlignmentType.JUSTIFIED,
    spacing: { after: ctx.em(LETTER_LINE_HEIGHT), ...ctx.linea() },
    widowControl: true,
    ...opciones,
  });
}

function titulo(el: HTMLElement, nivel: number, ctx: Ctx, primero: boolean): Paragraph {
  const escala = nivel === 1 ? 1.3 : nivel === 2 ? 1.15 : 1;
  const pt = ctx.pt * escala;
  return new Paragraph({
    heading: nivel === 1 ? HeadingLevel.HEADING_1 : nivel === 2 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3,
    children: runs(el.childNodes, { bold: true }, ctx, { size: Math.round(pt * 2) }),
    spacing: { before: primero ? 0 : ctx.em(1.2, pt), after: ctx.em(0.5, pt), ...ctx.linea(pt, 1.25) },
    keepNext: true,
    keepLines: true,
  });
}

function lista(el: HTMLElement, ordenada: boolean, ctx: Ctx, nivel: number): Bloque[] {
  const out: Bloque[] = [];
  const instancia = ordenada ? ++ctx.instanciaOl : 0;
  const items = el.childNodes.filter((n): n is HTMLElement => n instanceof HTMLElement && n.tagName === "LI");
  items.forEach((li, idx) => {
    const ultimo = idx === items.length - 1 && nivel === 0;
    // El texto del ítem (incluido el de sus <p>) va en un párrafo numerado;
    // las sublistas, debajo con un nivel más.
    const propios = li.childNodes.filter((n) => !(n instanceof HTMLElement && /^(UL|OL)$/.test(n.tagName)));
    const enLinea = propios.flatMap((n) => (n instanceof HTMLElement && n.tagName === "P" ? [...n.childNodes, ...(n.nextElementSibling?.tagName === "P" ? [parse("<br>")] : [])] : [n]));
    out.push(
      new Paragraph({
        children: runs(enLinea, {}, ctx),
        numbering: { reference: ordenada ? "numeros" : "vinetas", level: Math.min(nivel, 3), ...(ordenada ? { instance: instancia } : {}) },
        alignment: AlignmentType.JUSTIFIED,
        spacing: { after: ctx.em(ultimo ? LETTER_LINE_HEIGHT : 0.25), ...ctx.linea() },
      }),
    );
    for (const sub of li.childNodes) {
      if (sub instanceof HTMLElement && /^(UL|OL)$/.test(sub.tagName)) out.push(...lista(sub, sub.tagName === "OL", ctx, nivel + 1));
    }
  });
  return out;
}

function tabla(el: HTMLElement, ctx: Ctx): Bloque[] {
  const filas = el.querySelectorAll("tr");
  if (!filas.length) return [];
  const columnas = Math.max(...filas.map((f) => f.childNodes.filter((c) => c instanceof HTMLElement && /^(TD|TH)$/.test(c.tagName)).length));
  const ancho = Math.floor(ctx.anchoCuerpo / columnas);
  const pt = ctx.pt * 0.92;
  const borde = { style: BorderStyle.SINGLE, size: 4, color: ctx.oro };

  const t = new Table({
    width: { size: ancho * columnas, type: WidthType.DXA },
    columnWidths: Array(columnas).fill(ancho),
    borders: { top: borde, bottom: borde, left: borde, right: borde, insideHorizontal: borde, insideVertical: borde },
    rows: filas.map((f, i) => {
      const celdas = f.childNodes.filter((c): c is HTMLElement => c instanceof HTMLElement && /^(TD|TH)$/.test(c.tagName));
      const cabecera = celdas.length > 0 && celdas.every((c) => c.tagName === "TH");
      return new TableRow({
        tableHeader: cabecera && i === 0,
        cantSplit: true,
        children: celdas.map(
          (c) =>
            new TableCell({
              width: { size: ancho, type: WidthType.DXA },
              margins: { top: tw(3), bottom: tw(3), left: tw(5), right: tw(5) },
              children: celdaBloques(c, ctx, pt, c.tagName === "TH"),
            }),
        ),
      });
    }),
  });
  // En el CSS la tabla tiene 1em de margen inferior; Word lo hace con un párrafo.
  return [t, new Paragraph({ children: [], spacing: { after: 0, line: ctx.em(1), lineRule: LineRuleType.EXACT } })];
}

function celdaBloques(c: HTMLElement, ctx: Ctx, pt: number, negrita: boolean): Paragraph[] {
  const partes = c.childNodes.some((n) => n instanceof HTMLElement && n.tagName === "P")
    ? c.childNodes.filter((n): n is HTMLElement => n instanceof HTMLElement && n.tagName === "P").map((pEl) => pEl.childNodes)
    : [c.childNodes];
  return partes.map(
    (nodos) =>
      new Paragraph({
        children: runs(nodos, { bold: negrita }, ctx, { size: Math.round(pt * 2) }),
        spacing: { after: 0, ...ctx.linea(pt) },
      }),
  );
}

// ---------- Rótulos de la carta: destinatario, columna lateral y firma ----------

/** Rótulo en mayúsculas y con espaciado entre letras (en Word va en twips). */
function rotulo(text: string, estilo: { pt: number; tracking: number }, extra: IRunOptions = {}): TextRun {
  return new TextRun({ text, size: estilo.pt * 2, allCaps: true, characterSpacing: tw(estilo.pt * estilo.tracking), ...extra });
}

function encabezado(ctx: Ctx): Paragraph[] {
  const [nombre, ...resto] = ctx.p.fields.destinatario.trim().split(/\r?\n/);
  if (!nombre) return [];
  const e = ROTULOS.destinatario;
  const tras = tw(ROTULOS.tras);
  return [
    new Paragraph({
      children: [rotulo(nombre, e, { bold: true })],
      spacing: { after: resto.length ? tw(2) : tras, ...ctx.linea(e.pt) },
      keepNext: true,
    }),
    ...(resto.length
      ? [new Paragraph({ children: resto.map((l, i) => new TextRun({ text: l, break: i ? 1 : 0 })), spacing: { after: tras, ...ctx.linea() }, keepNext: true })]
      : []),
  ];
}

/** Fecha y asunto junto a la línea dorada. Van en el encabezado: se repiten en cada página. */
function lateral(ctx: Ctx): Paragraph[] {
  const f = ctx.p.fields;
  const l = ROTULOS.lateral;
  const sangria = (ancho: number) => ({ left: -tw(l.separacion + ancho), right: ctx.anchoCuerpo + tw(l.separacion) });
  // Una mayúscula de Jost Bold con su espaciado mide hasta 0.95 em de media.
  const palabraMasLarga = Math.max(...f.asunto.trim().split(/\s+/).map((p) => p.length)) * ROTULOS.asunto.pt * 0.95;
  const normal = anchoAsunto(ctx.p.size);
  const fecha = fechaCorta(f.fecha);
  const out: Paragraph[] = [];
  if (fecha) {
    out.push(
      new Paragraph({
        children: [rotulo(fecha, ROTULOS.fecha, { color: ctx.oro })],
        alignment: AlignmentType.RIGHT,
        indent: sangria(l.anchoMax),
        spacing: { after: tw(l.entreFechaYAsunto), ...ctx.linea(ROTULOS.fecha.pt) },
      }),
    );
  }
  if (f.asunto.trim()) {
    out.push(
      new Paragraph({
        children: [rotulo(f.asunto.trim(), ROTULOS.asunto, { color: ctx.oro, bold: true })],
        alignment: AlignmentType.RIGHT,
        indent: sangria(palabraMasLarga > normal ? l.anchoMax : normal),
        spacing: { after: 0, ...ctx.linea(ROTULOS.asunto.pt) },
      }),
    );
  }
  return out;
}

function firma(ctx: Ctx): Paragraph[] {
  const f = ctx.p.fields;
  const nombre = f.firma.trim();
  const cargo = f.cargo.trim();
  if (!nombre && !cargo) return [];
  const e = ROTULOS.firma;
  const l = ROTULOS.lineaFirma;
  // El primer renglón lleva la línea dorada como borde superior.
  const conLinea = {
    border: { top: { style: BorderStyle.SINGLE, size: 6, color: ctx.oro, space: Math.round(l.despues) } },
    indent: { right: ctx.anchoCuerpo - tw(l.ancho) },
  };
  const out: Paragraph[] = [];
  if (nombre) {
    out.push(
      new Paragraph({
        children: [rotulo(nombre, e, { bold: true, color: ctx.oro })],
        ...conLinea,
        spacing: { before: tw(l.antes), after: 0, ...ctx.linea(e.pt) },
        keepNext: !!cargo,
        keepLines: true,
      }),
    );
  }
  if (cargo) {
    out.push(
      new Paragraph({
        children: [rotulo(cargo, e, { font: LETRA_FINA, color: ctx.oro })],
        ...(nombre ? {} : conLinea),
        spacing: { before: nombre ? 0 : tw(l.antes), after: 0, ...ctx.linea(e.pt) },
      }),
    );
  }
  return out;
}

// ---------- Documento ----------

function nivelesLista(formato: "bullet" | "decimal", ctx: Ctx) {
  const simbolos = ["•", "◦", "▪", "•"];
  return [0, 1, 2, 3].map((level) => ({
    level,
    format: formato === "bullet" ? LevelFormat.BULLET : LevelFormat.DECIMAL,
    text: formato === "bullet" ? simbolos[level] : `%${level + 1}.`,
    alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: ctx.em(1.4 * (level + 1)), hanging: ctx.em(1.4) } } },
  }));
}

export async function generarDocx(p: PeticionCarta): Promise<Buffer> {
  const ctx = crearContexto(p);
  const m = MEMBRETE[p.size];
  const [imagen, regular, bold, italic, boldItalic, light] = await Promise.all([
    readFile(join(process.cwd(), "public", m.png)),
    ...["Regular", "Bold", "Italic", "BoldItalic", "Light"].map(fuente),
  ]);

  const cuerpo = parse(p.bodyHtml.replace(/<(img|script|style)\b[^>]*>/gi, ""), { comment: false });
  const hijos: Bloque[] = [...encabezado(ctx), ...bloques(cuerpo.childNodes, ctx), ...firma(ctx)];
  if (!hijos.length) hijos.push(new Paragraph({ children: [] }));

  const doc = new Document({
    creator: "Membrete Timarán",
    title: p.fields.asunto.trim() || "Carta",
    fonts: [
      { name: LETRA, data: regular, bold, italic, boldItalic },
      { name: LETRA_FINA, data: light },
    ],
    // Un salto de línea dentro de un párrafo justificado no estira la línea.
    compatibility: { doNotExpandShiftReturn: true },
    styles: {
      default: {
        document: {
          run: { font: LETRA, size: Math.round(ctx.pt * 2), color: ctx.tinta },
          paragraph: { spacing: { after: 0, ...ctx.linea() } },
        },
      },
      // Títulos con los estilos de Word (aparecen en el panel de navegación),
      // pero con la letra y el color de la carta en vez del azul por defecto.
      paragraphStyles: [1.3, 1.15, 1].map((escala, i) => ({
        id: `Heading${i + 1}`,
        name: `heading ${i + 1}`,
        basedOn: "Normal",
        next: "Normal",
        quickFormat: true,
        run: { font: LETRA, bold: true, size: Math.round(ctx.pt * escala * 2), color: ctx.tinta },
        paragraph: { keepNext: true, keepLines: true },
      })),
    },
    numbering: {
      config: [
        { reference: "vinetas", levels: nivelesLista("bullet", ctx) },
        { reference: "numeros", levels: nivelesLista("decimal", ctx) },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: tw(m.widthPt), height: tw(m.heightPt) },
            margin: {
              // Negativo = margen exacto: un asunto largo en el encabezado no empuja el cuerpo.
              top: -tw(m.body.top),
              right: tw(m.body.right),
              bottom: tw(m.body.bottom),
              left: tw(m.body.left),
              header: tw(m.body.top + ROTULOS.lateral.bajada - 1),
              footer: tw(18),
            },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                spacing: { after: 0, line: tw(1), lineRule: LineRuleType.EXACT },
                children: [
                  new ImageRun({
                    type: "png",
                    data: imagen,
                    transformation: { width: m.widthPt * PT_TO_PX, height: m.heightPt * PT_TO_PX },
                    altText: { name: "Membrete", title: "Membrete", description: "Hoja membrete Distribuciones Timarán" },
                    floating: {
                      horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: 0 },
                      verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: 0 },
                      behindDocument: true,
                      allowOverlap: true,
                      lockAnchor: true,
                      wrap: { type: TextWrappingType.NONE },
                    },
                  }),
                ],
              }),
              ...lateral(ctx),
            ],
          }),
        },
        children: hijos,
      },
    ],
  });
  return Packer.toBuffer(doc);
}
