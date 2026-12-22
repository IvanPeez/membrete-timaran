// Prueba de exportación (brief §8): para cada muestra carga la app, captura la
// vista previa a 300 dpi y descarga el PDF y el Word con los botones del panel.
// Después: python scripts/comparar_pdf.py docs/fase-4/salidas
// Requiere `npm run dev`. Uso: node scripts/probar-exportacion.mjs
import { mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const salida = join("docs", "fase-4", "salidas");
mkdirSync(salida, { recursive: true });

const CASOS = [
  ["corta", "carta"],
  ["larga", "carta"],
  ["tabla", "carta"],
  ["tabla", "a4"],
  ["larga", "a4"],
];

const browser = await chromium.launch({ channel: process.env.CANAL ?? "msedge" });
const filas = [];
// Los casos son independientes: corren de a dos. Más a la vez satura el equipo
// (cada uno abre la app a 300 dpi y otro Chromium en el servidor).
async function probar([muestra, size]) {
  const nombre = `${muestra}-${size}`;
  const context = await browser.newContext({ viewport: { width: 1440, height: 1400 }, deviceScaleFactor: 300 / 96, acceptDownloads: true });
  const page = await context.newPage();
  const errores = [];
  page.on("pageerror", (e) => errores.push(e.message));
  await page.goto(`${BASE}/?muestra=${muestra}`);
  const elegir = (t) => page.locator("label", { hasText: new RegExp(`^${t}$`) }).first().click();
  await page.waitForFunction(() => document.querySelector(".ProseMirror"));
  if (size === "a4") await elegir("A4");
  await page.waitForTimeout(1200);

  // Vista previa: iframe visible a zoom 1 → 300 dpi.
  const frame = await (await page.evaluateHandle(() =>
    [...document.querySelectorAll("iframe")].find((f) => f.className.includes("opacity-100")),
  )).asElement().contentFrame();
  await frame.evaluate(() => document.documentElement.style.setProperty("--zoom", "1"));
  await page.waitForTimeout(300);
  const paginas = frame.locator(".pagedjs_page");
  const n = await paginas.count();
  for (let i = 0; i < n; i++) await paginas.nth(i).screenshot({ path: join(salida, `${nombre}-vista-p${i + 1}.png`) });

  const bajar = async (boton, ext) => {
    const t0 = Date.now();
    const [descarga] = await Promise.all([page.waitForEvent("download", { timeout: 15_000 }), page.getByRole("button", { name: boton }).click()]);
    const ruta = join(salida, `${nombre}.${ext}`);
    await descarga.saveAs(ruta);
    await page.getByRole("status").filter({ hasText: "descargado" }).waitFor({ state: "attached", timeout: 5000 });
    return { ms: Date.now() - t0, kb: Math.round(statSync(ruta).size / 1024), sugerido: descarga.suggestedFilename() };
  };
  const pdf = await bajar("Descargar PDF", "pdf");
  await page.waitForTimeout(2800); // deja que se vaya el aviso
  const docx = await bajar("Descargar Word", "docx");
  filas.push({ caso: nombre, paginasVista: n, pdfKB: pdf.kb, pdfMs: pdf.ms, docxKB: docx.kb, archivo: pdf.sugerido, errores: errores.join(" | ") });
  await context.close();
}
const cola = [...CASOS];
await Promise.all([0, 1].map(async () => {
  while (cola.length) await probar(cola.shift());
}));
filas.sort((a, b) => a.caso.localeCompare(b.caso));
await browser.close();
console.table(filas);
