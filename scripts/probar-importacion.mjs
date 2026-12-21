// Sube cada archivo de fixtures/ a la app (como lo haría el usuario) y reporta
// qué llegó al editor y cuántas páginas salen. Guarda capturas en docs/fase-3/.
// Requiere `npm run dev`. Uso: node scripts/probar-importacion.mjs
import { mkdirSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const fixtures = join(raiz, "fixtures");
const salida = join(raiz, "docs", "fase-3");
mkdirSync(salida, { recursive: true });
const BASE = process.env.BASE_URL ?? "http://localhost:3000";

const browser = await chromium.launch({ channel: process.env.CANAL ?? "msedge" });
const filas = [];
for (const archivo of readdirSync(fixtures).sort()) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errores = [];
  page.on("pageerror", (e) => errores.push(e.message));
  await page.goto(BASE);
  await page.locator("#archivo").setInputFiles(join(fixtures, archivo));

  const alerta = page.locator("aside p[role=alert]");
  const editor = page.locator(".ProseMirror");
  await Promise.race([editor.waitFor({ timeout: 20000 }), alerta.waitFor({ timeout: 20000 })]).catch(() => {});
  if (await alerta.count()) {
    filas.push({ archivo, error: await alerta.textContent() });
    await page.close();
    continue;
  }
  // Espera a que la vista previa muestre el texto importado.
  await page.waitForFunction(() => {
    const f = [...document.querySelectorAll("iframe")].find((x) => x.className.includes("opacity-100"));
    return f?.contentDocument?.querySelector(".carta-cuerpo") && !f.contentDocument.querySelector(".carta-vacia");
  }, null, { timeout: 20000 });
  await page.waitForTimeout(600);

  const r = await editor.evaluate((el) => ({
    p: el.querySelectorAll(":scope > p").length,
    h: el.querySelectorAll("h1,h2,h3").length,
    li: el.querySelectorAll("li").length,
    tablas: el.querySelectorAll("table").length,
    filas: el.querySelectorAll("tr").length,
    negrita: el.querySelectorAll("strong").length,
    cursiva: el.querySelectorAll("em").length,
  }));
  const paginas = await page.getByText(/^Página \d+ \/ \d+$/).textContent();
  const avisos = await page.locator("ul li.text-xs").allTextContents();
  await page.locator("section[aria-label='Vista previa']").screenshot({ path: join(salida, `${archivo.replace(".", "-")}.png`) });
  filas.push({ archivo, ...r, paginas: paginas?.replace("Página ", ""), avisos: avisos.join(" | "), errores: errores.join(" | ") });
  await page.close();
}
await browser.close();
console.table(filas);
