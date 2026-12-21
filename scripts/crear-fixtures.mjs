// Genera los documentos de prueba (brief §8): corto, largo (≈3 páginas en la
// hoja) y con tabla, en DOCX, PDF y TXT, dentro de fixtures/. Texto de ejemplo.
// Uso: node scripts/crear-fixtures.mjs   (el PDF usa el Edge del equipo)
import { mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  AlignmentType, Document, HeadingLevel, LevelFormat, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType,
} from "docx";
import { chromium } from "playwright-core";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures");
mkdirSync(dir, { recursive: true });

const P = [
  "Por medio de la presente les compartimos la información solicitada sobre el portafolio de insumos para perfumería fina. Este texto es de ejemplo y sirve para revisar la composición de la hoja.",
  "Los pedidos se despachan desde Cali a todo el país. El tiempo de entrega depende de la ciudad de destino y de la disponibilidad de cada referencia en bodega al momento de confirmar la orden.",
  "Cada referencia se entrega con su ficha técnica y la hoja de seguridad correspondiente. Si necesitan documentación adicional para un proceso de compra, pueden solicitarla con la cotización.",
  "Las condiciones comerciales se acuerdan según el volumen y la frecuencia de compra. Para clientes nuevos se pide la documentación de registro habitual antes del primer despacho.",
  "Quedamos atentos a sus comentarios y a cualquier ajuste que consideren necesario en la propuesta. Con gusto programamos una visita o una llamada para revisar los detalles.",
];
const VINETAS = ["Fichas técnicas por referencia.", "Hojas de seguridad actualizadas.", "Muestras bajo solicitud."];
const FILAS = [
  ["Referencia", "Descripción", "Unidades", "Estado"],
  ["Referencia A", "Frasco 30 ml", "120", "Disponible"],
  ["Referencia B", "Frasco 50 ml", "80", "Disponible"],
  ["Referencia C", "Atomizador", "200", "Bajo pedido"],
  ["Referencia D", "Tapa metálica", "150", "Disponible"],
  ["Referencia E", "Caja de presentación", "60", "Bajo pedido"],
];
const SECCIONES = ["Contexto", "Alcance", "Condiciones", "Siguientes pasos"];

// Modelo neutro: lista de bloques que cada formato traduce a su manera.
const docs = {
  corto: [["p", "Cordial saludo."], ["p", P[0], { negrita: "portafolio de insumos" }], ["p", P[1]], ["p", "Atentamente,"]],
  largo: [
    ["p", "Cordial saludo."],
    ...SECCIONES.flatMap((t, i) => [
      ["h", `${i + 1}. ${t}`],
      ...P.map((p) => ["p", p]),
      ...(i === 1 ? [["ul", VINETAS]] : []),
    ]),
    ["p", "Atentamente,"],
  ],
  tabla: [["p", "Cordial saludo."], ["p", P[0]], ["table", FILAS], ["p", P[3], { cursiva: "documentación de registro" }], ["p", "Atentamente,"]],
};

// ---------- DOCX ----------
function runs(texto, opts = {}) {
  const marca = opts.negrita ?? opts.cursiva;
  if (!marca || !texto.includes(marca)) return [new TextRun(texto)];
  const [antes, despues] = texto.split(marca);
  return [new TextRun(antes), new TextRun({ text: marca, bold: !!opts.negrita, italics: !!opts.cursiva }), new TextRun(despues)];
}
function aDocx(bloques) {
  const hijos = bloques.flatMap(([tipo, contenido, opts]) => {
    if (tipo === "p") return [new Paragraph({ children: runs(contenido, opts), spacing: { after: 160 } })];
    if (tipo === "h") return [new Paragraph({ text: contenido, heading: HeadingLevel.HEADING_2 })];
    if (tipo === "ul") return contenido.map((t) => new Paragraph({ text: t, numbering: { reference: "vinetas", level: 0 } }));
    if (tipo === "table") {
      return [
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: contenido.map(
            (fila, i) =>
              new TableRow({
                children: fila.map(
                  (c) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: c, bold: i === 0 })] })] }),
                ),
              }),
          ),
        }),
      ];
    }
    return [];
  });
  return new Document({
    numbering: {
      config: [{ reference: "vinetas", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT }] }],
    },
    styles: { default: { document: { run: { font: "Calibri", size: 22 } } } },
    sections: [{ children: hijos }],
  });
}

// ---------- TXT ----------
function aTxt(bloques) {
  return bloques
    .map(([tipo, c]) => {
      if (tipo === "ul") return c.map((t) => `- ${t}`).join("\n");
      if (tipo === "table") return c.map((f) => f.join("\t")).join("\n");
      return c;
    })
    .join("\n\n");
}

// ---------- HTML para el PDF ----------
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
function aHtml(bloques) {
  const cuerpo = bloques
    .map(([tipo, c, opts]) => {
      if (tipo === "p") {
        const marca = opts?.negrita ?? opts?.cursiva;
        const tag = opts?.negrita ? "strong" : "em";
        return `<p>${marca ? esc(c).replace(marca, `<${tag}>${marca}</${tag}>`) : esc(c)}</p>`;
      }
      if (tipo === "h") return `<h2>${esc(c)}</h2>`;
      if (tipo === "ul") return `<ul>${c.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;
      if (tipo === "table") {
        return `<table>${c.map((f, i) => `<tr>${f.map((x) => (i ? `<td>${esc(x)}</td>` : `<th>${esc(x)}</th>`)).join("")}</tr>`).join("")}</table>`;
      }
      return "";
    })
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    @page { size: A4; margin: 25mm 22mm; }
    body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; line-height: 1.4; }
    h2 { font-size: 14pt; margin: 18pt 0 6pt; }
    table { border-collapse: collapse; width: 100%; } td, th { border: 0.5pt solid #999; padding: 3pt 5pt; text-align: left; }
  </style></head><body>${cuerpo}</body></html>`;
}

const browser = await chromium.launch({ channel: process.env.CANAL ?? "msedge" });
const page = await browser.newPage();
for (const [nombre, bloques] of Object.entries(docs)) {
  writeFileSync(join(dir, `${nombre}.docx`), await Packer.toBuffer(aDocx(bloques)));
  writeFileSync(join(dir, `${nombre}.txt`), aTxt(bloques), "utf8");
  await page.setContent(aHtml(bloques));
  writeFileSync(join(dir, `${nombre}.pdf`), await page.pdf({ preferCSSPageSize: true }));
  console.log(`fixtures/${nombre}.{docx,pdf,txt}`);
}
await browser.close();
