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
import { fechaLarga } from "@/lib/fecha";
import { LETTER_FONT_PT, LETTER_LINE_HEIGHT, MEMBRETE, PT_TO_PX } from "@/lib/membrete";

type Bloque = Paragraph | Table;
type Marcas = { bold?: boolean; italics?: boolean; underline?: boolean; strike?: boolean; link?: string };

const tw = (pt: number) => Math.round(pt * 20); // twips
const hex = (c: string) => c.replace("#", "").toUpperCase();

function crearContexto(p: PeticionCarta) {
  const m = MEMBRETE[p.size];
  const pt: number = LETTER_FONT_PT[p.fontSize];
  const em = (n: number, base: number = pt) => tw(n * base);
  const linea = (base: number = pt, alto: number = LETTER_LINE_HEIGHT) => ({ line: tw(base * alto), lineRule: LineRuleType.AT_LEAST });
  return {
    p,
    pt,
    em,
    linea,
    anchoCuerpo: tw(m.widthPt - m.body.left - m.body.right),
    oro: hex(p.tokens.paperGold),
    tinta: hex(p.tokens.paperInk),
    tenue: hex(p.tokens.paperMuted),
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
    spacing: { after: ctx.em(0.75), ...ctx.linea() },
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
        spacing: { after: ctx.em(ultimo ? 0.75 : 0.25), ...ctx.linea() },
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

// ---------- Encabezado y firma de la carta ----------

function encabezado(ctx: Ctx): Paragraph[] {
  const f = ctx.p.fields;
  const out: { children: ParagraphChild[]; despues: number }[] = [];
  const lugarFecha = [f.ciudad.trim(), f.fecha ? fechaLarga(f.fecha) : ""].filter(Boolean).join(", ");
  if (lugarFecha) out.push({ children: [new TextRun(lugarFecha)], despues: 2 });
  if (f.destinatario.trim()) {
    const lineas = f.destinatario.trim().split(/\r?\n/);
    out.push({ children: lineas.map((l, i) => new TextRun({ text: l, break: i ? 1 : 0 })), despues: 1.5 });
  }
  if (f.asunto.trim()) {
    out.push({ children: [new TextRun({ text: "Asunto:", bold: true }), new TextRun(` ${f.asunto.trim()}`)], despues: 0.75 });
  }
  // El bloque entero lleva 1.5em debajo (en CSS el margen del último se funde con él).
  return out.map(
    (b, i) =>
      new Paragraph({
        children: b.children,
        spacing: { after: ctx.em(i === out.length - 1 ? Math.max(b.despues, 1.5) : b.despues), ...ctx.linea() },
      }),
  );
}

function firma(ctx: Ctx): Paragraph[] {
  const f = ctx.p.fields;
  if (!f.firma.trim() && !f.cargo.trim()) return [];
  const out: Paragraph[] = [];
  const antes = ctx.em(3.5);
  if (f.firma.trim()) {
    out.push(
      new Paragraph({
        children: [new TextRun({ text: f.firma.trim(), bold: true })],
        // Línea de firma: borde superior a lo ancho del 45 % del cuerpo.
        border: { top: { style: BorderStyle.SINGLE, size: 4, color: ctx.tinta, space: 4 } },
        indent: { right: Math.round(ctx.anchoCuerpo * 0.55) },
        spacing: { before: antes, after: 0, ...ctx.linea() },
        keepNext: true,
        keepLines: true,
      }),
    );
  }
  if (f.cargo.trim()) {
    out.push(
      new Paragraph({
        children: [new TextRun({ text: f.cargo.trim(), color: ctx.tenue })],
        spacing: { before: f.firma.trim() ? 0 : antes, after: 0, ...ctx.linea() },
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
  const png = p.paper === "blanco" ? m.png.replace("@300", "-blanco@300") : m.png;
  const imagen = await readFile(join(process.cwd(), "public", png));

  const cuerpo = parse(p.bodyHtml.replace(/<(img|script|style)\b[^>]*>/gi, ""), { comment: false });
  const hijos: Bloque[] = [...encabezado(ctx), ...bloques(cuerpo.childNodes, ctx), ...firma(ctx)];
  if (!hijos.length) hijos.push(new Paragraph({ children: [] }));

  const doc = new Document({
    creator: "Membrete Timarán",
    title: p.fields.asunto.trim() || "Carta",
    styles: {
      default: {
        document: {
          run: { font: "Arial", size: Math.round(ctx.pt * 2), color: ctx.tinta },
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
        run: { font: "Arial", bold: true, size: Math.round(ctx.pt * escala * 2), color: ctx.tinta },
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
              top: tw(m.body.top),
              right: tw(m.body.right),
              bottom: tw(m.body.bottom),
              left: tw(m.body.left),
              header: tw(18),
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
                    altText: { name: "Membrete", title: "Membrete V2", description: "Hoja membrete Distribuciones Timarán" },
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
            ],
          }),
        },
        children: hijos,
      },
    ],
  });
  return Packer.toBuffer(doc);
}
