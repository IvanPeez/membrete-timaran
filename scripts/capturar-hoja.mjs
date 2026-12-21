// Captura las páginas de la vista previa a 300 dpi con el Edge/Chrome del equipo
// (playwright-core, sin descargar navegadores). Requiere `npm run dev` corriendo.
//
// Uso: node scripts/capturar-hoja.mjs <salida> [carta|a4] [muestra|vacia] [marfil|blanco]
//   vacia = la hoja sin el texto fantasma, para compararla con el SVG original.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

const [salida = "docs/fase-2/capturas", size = "carta", muestra = "vacia", paper = "marfil"] = process.argv.slice(2);
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const DPI = 300;

mkdirSync(salida, { recursive: true });
const browser = await chromium.launch({ channel: process.env.CANAL ?? "msedge" });
const page = await browser.newPage({ viewport: { width: 1440, height: 1400 }, deviceScaleFactor: DPI / 96 });
await page.goto(`${BASE}/${muestra === "vacia" ? "" : `?muestra=${muestra}`}`);

const elegir = async (texto) => page.locator("label", { hasText: new RegExp(`^${texto}$`) }).first().click();
if (size === "a4") await elegir("A4");
if (paper === "blanco") await elegir("Blanco");

// Espera a que el iframe visible tenga páginas y quede quieto.
await page.waitForFunction(() =>
  [...document.querySelectorAll("iframe")].some(
    (f) => f.className.includes("opacity-100") && f.contentDocument?.querySelector(".pagedjs_page"),
  ),
);
await page.waitForTimeout(800);
const handle = await page.evaluateHandle(() =>
  [...document.querySelectorAll("iframe")].find((f) => f.className.includes("opacity-100")),
);
const frame = await handle.asElement().contentFrame();
// Zoom 1: 1 pt = 4/3 px CSS; con deviceScaleFactor 3.125 queda en 300 dpi.
await frame.evaluate((vacia) => {
  document.documentElement.style.setProperty("--zoom", "1");
  if (vacia) document.querySelectorAll(".carta-vacia").forEach((e) => (e.style.visibility = "hidden"));
}, muestra === "vacia");
await page.waitForTimeout(300);

const paginas = frame.locator(".pagedjs_page");
const n = await paginas.count();
for (let i = 0; i < n; i++) {
  const archivo = join(salida, `${size}-${muestra}-${paper}-p${i + 1}.png`);
  await paginas.nth(i).screenshot({ path: archivo, animations: "disabled" });
  console.log(archivo);
}
await browser.close();
