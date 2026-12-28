/**
 * PDF → texto por párrafos con pdf.js. Se descarta el diseño original: se
 * reconstruyen líneas por posición y se agrupan en párrafos según el espacio
 * vertical. Las líneas con letra bastante más grande que el cuerpo pasan a h2.
 * Los huecos horizontales grandes dentro de una línea se marcan con tabulación;
 * varias líneas seguidas con las mismas columnas forman una tabla simple.
 */
type Linea = { texto: string; y: number; alto: number; x: number; fin: number };

const escapar = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function mediana(valores: number[]): number {
  if (!valores.length) return 0;
  const v = [...valores].sort((a, b) => a - b);
  return v[Math.floor(v.length / 2)];
}

const VINETA = /^[•·▪◦‣–-]\s+/;

export class PdfSinTexto extends Error {}

export async function pdfAHtml(buffer: ArrayBuffer): Promise<{ html: string; avisos: string[] }> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/vendor/pdf.worker.min.mjs`;
  const tarea = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const doc = await tarea.promise;

  const bloques: string[] = [];
  let hayTexto = false;

  for (let n = 1; n <= doc.numPages; n++) {
    const pagina = await doc.getPage(n);
    const contenido = await pagina.getTextContent();

    // 1. Items → líneas (pdf.js marca el fin de línea con hasEOL).
    const lineas: Linea[] = [];
    let actual: Linea | null = null;
    for (const item of contenido.items) {
      if (!("str" in item)) continue;
      const [, , , d, x, y] = item.transform as number[];
      const alto = Math.abs(d) || item.height;
      if (!actual) actual = { texto: "", y, alto, x, fin: x };
      // Un salto grande de y sin hasEOL también abre línea nueva.
      if (Math.abs(y - actual.y) > alto * 0.6 && actual.texto) {
        lineas.push(actual);
        actual = { texto: "", y, alto, x, fin: x };
      }
      if (item.str.trim()) {
        // Hueco ancho entre fragmentos de la misma línea = otra columna.
        if (actual.texto.trim() && x - actual.fin > alto * 1.8) actual.texto += "\t";
        actual.fin = x + item.width;
      }
      actual.texto += item.str;
      actual.alto = Math.max(actual.alto, alto);
      if (item.hasEOL) {
        lineas.push(actual);
        actual = null;
      }
    }
    if (actual?.texto) lineas.push(actual);

    const utiles = lineas
      .map((l) => ({
        ...l,
        texto: l.texto
          .split("\t")
          .map((c) => c.replace(/\s+/g, " ").trim())
          .filter(Boolean)
          .join("\t"),
      }))
      .filter((l) => l.texto);
    if (!utiles.length) continue;
    hayTexto = true;

    // 2. Líneas → bloques. El interlineado normal es el salto vertical más
    //    chico entre líneas de texto (sin contar filas de tabla).
    const altoCuerpo = mediana(utiles.map((l) => l.alto));
    const pasos: number[] = [];
    for (let i = 1; i < utiles.length; i++) {
      const [a, b] = [utiles[i - 1], utiles[i]];
      if (a.texto.includes("\t") || b.texto.includes("\t")) continue;
      if (a.y - b.y > altoCuerpo * 0.8) pasos.push(a.y - b.y);
    }
    const paso = pasos.length ? Math.min(...pasos) : altoCuerpo * 1.2;
    // Margen izquierdo habitual y borde derecho del texto.
    const izquierda = mediana(utiles.filter((l) => !l.texto.includes("\t")).map((l) => Math.round(l.x)));
    const derecha = Math.max(...utiles.map((l) => l.fin));
    const llena = (l: Linea) => l.fin > izquierda + (derecha - izquierda) * 0.85;

    let parrafo: string[] = [];
    let esTitulo = false;
    let filas: string[][] = [];
    let items: string[][] = [];

    const unir = (partes: string[]) =>
      partes.reduce((acc, l) => (acc.endsWith("-") ? acc.slice(0, -1) + l : acc ? `${acc} ${l}` : l), "").trim();

    const cerrarTabla = () => {
      if (!filas.length) return;
      if (filas.length === 1) bloques.push(`<p>${escapar(filas[0].join(" "))}</p>`);
      else {
        const [cab, ...resto] = filas;
        bloques.push(
          `<table><thead><tr>${cab.map((c) => `<th>${escapar(c)}</th>`).join("")}</tr></thead><tbody>` +
            resto.map((f) => `<tr>${f.map((c) => `<td>${escapar(c)}</td>`).join("")}</tr>`).join("") +
            `</tbody></table>`,
        );
      }
      filas = [];
    };
    const cerrarLista = () => {
      if (!items.length) return;
      bloques.push(`<ul>${items.map((it) => `<li>${escapar(unir(it).replace(VINETA, ""))}</li>`).join("")}</ul>`);
      items = [];
    };
    const cerrar = () => {
      if (!parrafo.length) return;
      const texto = unir(parrafo);
      bloques.push(esTitulo ? `<h2>${escapar(texto)}</h2>` : `<p>${escapar(texto)}</p>`);
      parrafo = [];
    };

    utiles.forEach((linea, i) => {
      const anterior = utiles[i - 1];

      // Tabla: línea con columnas.
      if (linea.texto.includes("\t")) {
        cerrar();
        cerrarLista();
        const celdas = linea.texto.split("\t");
        if (filas.length && filas[0].length !== celdas.length) cerrarTabla();
        filas.push(celdas);
        return;
      }
      cerrarTabla();

      const titulo = linea.alto > altoCuerpo * 1.25;
      const separacion = anterior ? anterior.y - linea.y : 0;
      const salto = !anterior || separacion > paso * 1.45 || separacion < 0;

      // Lista: viñeta como texto, o línea sangrada (las viñetas dibujadas como
      // gráfico no llegan al texto). Un ítem nuevo empieza si la línea anterior
      // no llegó al margen derecho.
      const conVineta = VINETA.test(linea.texto);
      const sangrada = !titulo && linea.x > izquierda + altoCuerpo * 1.5;
      if (conVineta || sangrada) {
        cerrar();
        const continua = items.length && !conVineta && anterior && llena(anterior) && !salto;
        if (continua) items[items.length - 1].push(linea.texto);
        else items.push([linea.texto]);
        return;
      }
      cerrarLista();

      if (salto || titulo !== esTitulo) {
        cerrar();
        esTitulo = titulo;
      }
      parrafo.push(linea.texto);
    });
    cerrar();
    cerrarLista();
    cerrarTabla();
  }

  await tarea.destroy();
  if (!hayTexto) throw new PdfSinTexto();
  const html = bloques.join("");
  return { html, avisos: ["Del PDF se toma solo el texto. Revisa títulos y listas en el editor."] };
}
