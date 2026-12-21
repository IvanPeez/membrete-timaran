// Rasteriza los SVG de public/membrete a PNG de 300 dpi con Chromium (Edge o
// Chrome del equipo, vía playwright-core), el mismo motor de la vista previa y
// del PDF. MuPDF ignora el letter-spacing y las clases CSS del logo, por eso no
// se usa para los PNG. Uso: node scripts/rasterizar-membrete.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(raiz, "public", "membrete");
const DPI = 300;

const hojas = [
  { nombre: "v2-carta", w: 612, h: 792 },
  { nombre: "v2-a4", w: 595.276, h: 841.89 },
];

/** Escribe el chunk pHYs (resolución) para que Word y otros lean 300 dpi. */
function conDpi(png, dpi) {
  const ppm = Math.round(dpi / 0.0254);
  const data = Buffer.alloc(9);
  data.writeUInt32BE(ppm, 0);
  data.writeUInt32BE(ppm, 4);
  data.writeUInt8(1, 8); // unidad: metro
  const tipo = Buffer.from("pHYs");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([tipo, data])) >>> 0, 0);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(9, 0);
  const finIHDR = 8 + 8 + 13 + 4; // firma + (longitud, tipo, datos, crc) de IHDR
  return Buffer.concat([png.subarray(0, finIHDR), len, tipo, data, crc, png.subarray(finIHDR)]);
}

const TABLA_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = TABLA_CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return c ^ 0xffffffff;
}

const browser = await chromium.launch({ channel: process.env.CANAL ?? "msedge" });
for (const { nombre, w, h } of hojas) {
  for (const variante of ["", "-blanco"]) {
    const svg = readFileSync(join(dir, `${nombre}${variante}.svg`));
    // Tamaño exacto en píxeles a 300 dpi (A4: 2480 × 3508). Con factor 2 el
    // área en px CSS es entera y Chromium no la redondea.
    const pxW = Math.round((w / 72) * DPI);
    const pxH = Math.round((h / 72) * DPI);
    const page = await browser.newPage({ viewport: { width: pxW / 2, height: pxH / 2 }, deviceScaleFactor: 2 });
    await page.setContent(
      `<html><body style="margin:0;background:transparent">` +
        `<img src="data:image/svg+xml;base64,${svg.toString("base64")}" style="display:block;width:100vw;height:100vh">` +
        `</body></html>`,
    );
    await page.locator("img").evaluate((img) => img.decode());
    const archivo = join(dir, `${nombre}${variante}@300.png`);
    const png = await page.screenshot({ omitBackground: variante === "-blanco" });
    writeFileSync(archivo, conDpi(png, DPI));
    await page.close();
    console.log(archivo);
  }
}
await browser.close();
