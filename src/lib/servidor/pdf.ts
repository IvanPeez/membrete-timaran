/**
 * HTML de la carta → PDF vectorial. Usa el mismo buildLetterDocument que la
 * vista previa, así que la paginación y el membrete son los mismos.
 *
 * La página se sirve desde un origen ficticio y cerrado: el documento, Paged.js
 * y los SVG del membrete se entregan desde disco; cualquier otra petición se
 * corta. Así el HTML no puede leer la red ni el servidor.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { buildLetterDocument } from "@/lib/carta/documento";
import type { PeticionCarta } from "@/lib/carta/peticion";
import { navegador } from "./navegador";

const ORIGEN = "https://membrete.local";
const PUBLICO = join(process.cwd(), "public");
const PERMITIDOS: Record<string, string> = {
  "/vendor/paged.polyfill.min.js": "text/javascript",
  "/membrete/v2-carta.svg": "image/svg+xml",
  "/membrete/v2-carta-blanco.svg": "image/svg+xml",
  "/membrete/v2-a4.svg": "image/svg+xml",
  "/membrete/v2-a4-blanco.svg": "image/svg+xml",
};

/**
 * Segunda capa además de la CSP y del sanitizado del cliente: el editor no
 * admite imágenes ni scripts, así que si llegan se quitan.
 */
export function limpiarCuerpo(html: string): string {
  return html.replace(/<script[\s\S]*?<\/script\s*>/gi, "").replace(/<(img|script|iframe|object|embed|link|meta|style)\b[^>]*>/gi, "");
}

export async function generarPdf(p: PeticionCarta): Promise<{ pdf: Buffer; paginas: number }> {
  const html = buildLetterDocument({
    bodyHtml: limpiarCuerpo(p.bodyHtml),
    fields: p.fields,
    size: p.size,
    paper: p.paper,
    fontSize: p.fontSize,
    assetBase: ORIGEN,
    tokens: { ...p.tokens, shadow: "none" },
    renderId: 0,
  });

  const contexto = await (await navegador()).newContext({ javaScriptEnabled: true, serviceWorkers: "block" });
  try {
    const page = await contexto.newPage();
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== ORIGEN) return route.abort();
      if (url.pathname === "/carta") {
        return route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: html });
      }
      const tipo = PERMITIDOS[url.pathname];
      if (!tipo) return route.abort();
      return route.fulfill({ status: 200, contentType: tipo, body: await readFile(join(PUBLICO, url.pathname)) });
    });

    await page.goto(`${ORIGEN}/carta`, { waitUntil: "load" });
    const paginas = Number(
      await (await page.waitForFunction(() => (window as { __cartaPaginas?: number }).__cartaPaginas, null, { timeout: 20_000 })).jsonValue(),
    );
    await page.evaluate(() => document.fonts.ready);

    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true, outline: false });
    return { pdf, paginas };
  } finally {
    await contexto.close();
  }
}
