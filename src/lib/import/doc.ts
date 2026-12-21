/**
 * DOC (Word 97-2003, formato binario) → HTML semántico, en el navegador.
 *
 * El archivo es un contenedor OLE (lo abre `cfb`). Dentro, según la
 * especificación [MS-DOC]:
 *  - el stream WordDocument empieza con la FIB, que dice dónde está todo;
 *  - la tabla de piezas (Clx) dice qué bytes forman el texto del documento;
 *  - las páginas FKP de PAPX y CHPX dan las propiedades de párrafo (estilo,
 *    tabla, lista) y de carácter (negrita, cursiva);
 *  - PlfLst y PlfLfo dicen si una lista es de viñetas o numerada.
 *
 * Se conserva lo mismo que con un DOCX: párrafos, títulos (estilos 1 a 3),
 * negrita, cursiva, listas y tablas. Imágenes y objetos se descartan.
 */
import * as CFB from "cfb";

export class DocCifrado extends Error {}

type Sprms = Map<number, number>;
type Rango = { desde: number; hasta: number; sprms: Sprms };
type Corrida = { texto: string; b: boolean; i: boolean };
type Parrafo = {
  corridas: Corrida[];
  fin: string; // "\r" fin de párrafo, "\x07" fin de celda o de fila
  istd: number;
  enTabla: boolean;
  finFila: boolean;
  ilfo: number;
};

const u8 = (v: ArrayLike<number>) => (v instanceof Uint8Array ? v : Uint8Array.from(v));

function vista(b: Uint8Array) {
  return new DataView(b.buffer, b.byteOffset, b.byteLength);
}

/** Lee una secuencia de sprms y guarda el operando de los de 1, 2 o 4 bytes. */
function leerSprms(b: Uint8Array, desde: number, hasta: number): Sprms {
  const dv = vista(b);
  const sprms: Sprms = new Map();
  let p = desde;
  while (p + 2 <= hasta) {
    const op = dv.getUint16(p, true);
    p += 2;
    const spra = op >> 13;
    let n: number;
    if (spra === 0 || spra === 1) n = 1;
    else if (spra === 2 || spra === 4 || spra === 5) n = 2;
    else if (spra === 3) n = 4;
    else if (spra === 7) n = 3;
    else if (op === 0xd608 || op === 0xd606) n = p + 2 <= hasta ? dv.getUint16(p, true) + 1 : 0;
    else if (op === 0xc615) {
      const cb = b[p];
      n = cb === 255 ? 0 : cb + 1; // sprmPChgTabs con cb 255 no se usa en documentos reales
    } else n = b[p] + 1;
    if (p + n > hasta) break;
    if (n === 1) sprms.set(op, b[p]);
    else if (n === 2) sprms.set(op, dv.getUint16(p, true));
    else if (n === 4) sprms.set(op, dv.getUint32(p, true));
    p += n;
  }
  return sprms;
}

/** Recorre las páginas FKP (de 512 bytes) que lista una PlcBte. */
function leerFkps(doc: Uint8Array, tabla: Uint8Array, fc: number, lcb: number, papx: boolean): Rango[] {
  if (!lcb) return [];
  const dvT = vista(tabla);
  const n = (lcb - 4) / 8;
  const rangos: Rango[] = [];
  for (let k = 0; k < n; k++) {
    const pn = dvT.getUint32(fc + (n + 1) * 4 + k * 4, true) & 0x3fffff;
    const base = pn * 512;
    if (base + 512 > doc.length) continue;
    const pag = doc.subarray(base, base + 512);
    const dv = vista(pag);
    const crun = pag[511];
    for (let r = 0; r < crun; r++) {
      const desde = dv.getUint32(r * 4, true);
      const hasta = dv.getUint32((r + 1) * 4, true);
      const off = papx ? pag[(crun + 1) * 4 + r * 13] * 2 : pag[(crun + 1) * 4 + r] * 2;
      let sprms: Sprms = new Map();
      if (off) {
        if (papx) {
          let cb = pag[off];
          let p = off + 1;
          let tam: number;
          if (cb === 0) {
            cb = pag[p++];
            tam = cb * 2;
          } else tam = cb * 2 - 1;
          const istd = dv.getUint16(p, true);
          sprms = leerSprms(pag, p + 2, Math.min(p + tam, 511));
          sprms.set(-1, istd);
        } else {
          const cb = pag[off];
          sprms = leerSprms(pag, off + 1, Math.min(off + 1 + cb, 511));
        }
      }
      rangos.push({ desde, hasta, sprms });
    }
  }
  return rangos.sort((a, b) => a.desde - b.desde);
}

function buscar(rangos: Rango[], fc: number): Sprms | undefined {
  let lo = 0;
  let hi = rangos.length - 1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    if (fc < rangos[m].desde) hi = m - 1;
    else if (fc >= rangos[m].hasta) lo = m + 1;
    else return rangos[m].sprms;
  }
  return undefined;
}

/** ilfo → true si la lista es numerada (formato de número distinto de viñeta). */
function leerListas(tabla: Uint8Array, fcLst: number, lcbLst: number, fcLfo: number, lcbLfo: number) {
  const numeradas = new Map<number, boolean[]>(); // lsid → por nivel
  const dv = vista(tabla);
  try {
    if (lcbLst) {
      const c = dv.getInt16(fcLst, true);
      const lstf: { lsid: number; simple: boolean }[] = [];
      for (let k = 0; k < c; k++) {
        const o = fcLst + 2 + k * 28;
        lstf.push({ lsid: dv.getInt32(o, true), simple: (tabla[o + 26] & 1) === 1 });
      }
      let p = fcLst + 2 + c * 28;
      for (const l of lstf) {
        const niveles: boolean[] = [];
        for (let n = 0; n < (l.simple ? 1 : 9); n++) {
          const nfc = tabla[p + 4];
          niveles.push(nfc !== 23 && nfc !== 255);
          const cbChpx = tabla[p + 24];
          const cbPapx = tabla[p + 25];
          p += 28 + cbPapx + cbChpx;
          p += 2 + dv.getUint16(p, true) * 2;
        }
        numeradas.set(l.lsid, niveles);
      }
    }
    const lfo: number[] = [];
    if (lcbLfo) {
      const c = dv.getInt32(fcLfo, true);
      for (let k = 0; k < c; k++) lfo.push(dv.getInt32(fcLfo + 4 + k * 16, true));
    }
    return (ilfo: number, ilvl: number) => numeradas.get(lfo[ilfo - 1])?.[ilvl] ?? false;
  } catch {
    return () => false;
  }
}

const escapar = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function corridasAHtml(corridas: Corrida[]): string {
  let html = "";
  for (const c of corridas) {
    let t = escapar(c.texto).replace(/\x0b/g, "<br>");
    if (c.i) t = `<em>${t}</em>`;
    if (c.b) t = `<strong>${t}</strong>`;
    html += t;
  }
  return html.replace(/<\/strong><strong>|<\/em><em>/g, "");
}

export async function docAHtml(buffer: ArrayBuffer): Promise<{ html: string; avisos: string[] }> {
  const cfb = CFB.read(new Uint8Array(buffer), { type: "array" });
  const streamDe = (nombre: string) => {
    const e = CFB.find(cfb, nombre);
    return e?.content ? u8(e.content) : null;
  };
  const doc = streamDe("WordDocument");
  if (!doc) throw new Error("Sin stream WordDocument");
  const dv = vista(doc);
  if (dv.getUint16(0, true) !== 0xa5ec) throw new Error("FIB inválida");
  const flags = dv.getUint16(0x0a, true);
  if (flags & 0x0100) throw new DocCifrado();
  const tabla = streamDe(flags & 0x0200 ? "1Table" : "0Table");
  if (!tabla) throw new Error("Sin stream de tabla");

  // FIB: base (32) · csw + rgW · cslw + rgLw · cbRgFcLcb + rgFcLcb
  const csw = dv.getUint16(32, true);
  const lw = 34 + csw * 2 + 2;
  const cslw = dv.getUint16(lw - 2, true);
  const ccpText = dv.getInt32(lw + 3 * 4, true);
  const fcLcb = lw + cslw * 4 + 2;
  const par = (i: number) => [dv.getUint32(fcLcb + i * 8, true), dv.getUint32(fcLcb + i * 8 + 4, true)];
  const [fcChpx, lcbChpx] = par(12);
  const [fcPapx, lcbPapx] = par(13);
  const [fcClx, lcbClx] = par(33);
  const [fcLst, lcbLst] = par(73);
  const [fcLfo, lcbLfo] = par(74);

  // Tabla de piezas: salta los Prc (0x01) hasta el Pcdt (0x02).
  const dvT = vista(tabla);
  let p = fcClx;
  while (p < fcClx + lcbClx && tabla[p] === 0x01) p += 3 + dvT.getInt16(p + 1, true);
  if (tabla[p] !== 0x02) throw new Error("Sin tabla de piezas");
  const lcbPlc = dvT.getUint32(p + 1, true);
  const plc = p + 5;
  const nPiezas = (lcbPlc - 4) / 12;

  // Texto principal (CP 0 … ccpText) con el FC de cada carácter.
  const cp1252 = new TextDecoder("windows-1252");
  const chars: string[] = [];
  const fcs: number[] = [];
  for (let k = 0; k < nPiezas && chars.length < ccpText; k++) {
    const cpIni = dvT.getUint32(plc + k * 4, true);
    const cpFin = dvT.getUint32(plc + (k + 1) * 4, true);
    const fcRaw = dvT.getUint32(plc + (nPiezas + 1) * 4 + k * 8 + 2, true);
    const comprimido = (fcRaw & 0x40000000) !== 0;
    const fc = fcRaw & 0x3fffffff;
    const n = Math.min(cpFin - cpIni, ccpText - chars.length);
    if (comprimido) {
      const ini = fc / 2;
      const txt = cp1252.decode(doc.subarray(ini, ini + n));
      for (let c = 0; c < n; c++) {
        chars.push(txt[c] ?? "");
        fcs.push(ini + c);
      }
    } else {
      for (let c = 0; c < n; c++) {
        chars.push(String.fromCharCode(dv.getUint16(fc + c * 2, true)));
        fcs.push(fc + c * 2);
      }
    }
  }

  const papx = leerFkps(doc, tabla, fcPapx, lcbPapx, true);
  const chpx = leerFkps(doc, tabla, fcChpx, lcbChpx, false);
  const esNumerada = leerListas(tabla, fcLst, lcbLst, fcLfo, lcbLfo);

  // Párrafos y corridas. Los campos (\x13 código \x14 resultado \x15) dejan solo el resultado.
  const parrafos: Parrafo[] = [];
  let corridas: Corrida[] = [];
  const campos: boolean[] = []; // por campo abierto: ¿ya pasó el separador?
  let conObjetos = false;
  for (let k = 0; k < chars.length; k++) {
    let ch = chars[k];
    if (ch === "\x13") { campos.push(false); continue; }
    if (ch === "\x14") { if (campos.length) campos[campos.length - 1] = true; continue; }
    if (ch === "\x15") { campos.pop(); continue; }
    if (campos.some((sep) => !sep)) continue;

    if (ch === "\r" || ch === "\x07" || ch === "\x0c") {
      const ps = buscar(papx, fcs[k]) ?? new Map();
      parrafos.push({
        corridas,
        fin: ch,
        istd: ps.get(-1) ?? 0,
        enTabla: (ps.get(0x2416) ?? 0) !== 0,
        finFila: (ps.get(0x2417) ?? 0) !== 0,
        ilfo: ps.get(0x460b) ?? 0,
        ...(ps.has(0x260a) ? { ilvl: ps.get(0x260a) } : {}),
      } as Parrafo);
      corridas = [];
      continue;
    }
    if (ch === "\x01" || ch === "\x08") { conObjetos = true; continue; }
    if (ch === "\x1f" || ch < "\x09" || (ch > "\x0b" && ch < " " && ch !== "\x1e")) continue;
    if (ch === "\x1e") ch = "-";
    if (ch === "\t") ch = " ";
    const cs = buscar(chpx, fcs[k]);
    const on = (v?: number) => v === 1 || v === 0x81;
    const b = on(cs?.get(0x0835));
    const i = on(cs?.get(0x0836));
    const ult = corridas[corridas.length - 1];
    if (ult && ult.b === b && ult.i === i) ult.texto += ch;
    else corridas.push({ texto: ch, b, i });
  }
  if (corridas.some((c) => c.texto.trim())) {
    parrafos.push({ corridas, fin: "\r", istd: 0, enTabla: false, finFila: false, ilfo: 0 });
  }

  // HTML: agrupa celdas y filas de tabla, y párrafos de lista consecutivos.
  let html = "";
  let lista: "ul" | "ol" | null = null;
  let filas: string[][] = [];
  let fila: string[] = [];
  let celda: string[] = [];
  const cerrarLista = () => {
    if (lista) html += `</${lista}>`;
    lista = null;
  };
  const cerrarTabla = () => {
    if (!filas.length) return;
    html += "<table><tbody>" + filas.map((f) => "<tr>" + f.map((c) => `<td>${c}</td>`).join("") + "</tr>").join("") + "</tbody></table>";
    filas = [];
  };

  for (const par of parrafos) {
    const contenido = corridasAHtml(par.corridas).trim();
    if (par.enTabla) {
      cerrarLista();
      if (par.finFila) {
        if (fila.length) filas.push(fila);
        fila = [];
        continue;
      }
      if (contenido) celda.push(`<p>${contenido}</p>`);
      if (par.fin === "\x07") {
        fila.push(celda.join(""));
        celda = [];
      }
      continue;
    }
    cerrarTabla();
    if (!contenido) { cerrarLista(); continue; }
    if (par.ilfo > 0 && par.ilfo < 0x7ff) {
      const tipo = esNumerada(par.ilfo, (par as Parrafo & { ilvl?: number }).ilvl ?? 0) ? "ol" : "ul";
      if (lista !== tipo) { cerrarLista(); html += `<${tipo}>`; lista = tipo; }
      html += `<li>${contenido}</li>`;
      continue;
    }
    cerrarLista();
    const h = par.istd >= 1 && par.istd <= 3 ? `h${par.istd}` : "p";
    html += `<${h}>${contenido}</${h}>`;
  }
  cerrarLista();
  cerrarTabla();

  return { html, avisos: conObjetos ? ["Las imágenes del documento no se pasan a la carta."] : [] };
}
