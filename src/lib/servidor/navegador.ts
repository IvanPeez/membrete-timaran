/**
 * Chromium para generar el PDF. En Vercel (Linux, serverless) usa el binario de
 * @sparticuz/chromium; en local, el Chrome o Edge instalado en el equipo.
 * Se reutiliza entre peticiones mientras la función siga viva.
 */
import { chromium, type Browser } from "playwright-core";

let promesa: Promise<Browser> | null = null;

async function lanzar(): Promise<Browser> {
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    const sparticuz = (await import("@sparticuz/chromium")).default;
    return chromium.launch({ args: sparticuz.args, executablePath: await sparticuz.executablePath(), headless: true });
  }
  if (process.env.CHROMIUM_PATH) return chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  return chromium.launch({ channel: process.env.CHROMIUM_CHANNEL ?? (process.platform === "win32" ? "msedge" : "chrome") });
}

export async function navegador(): Promise<Browser> {
  if (!promesa) {
    promesa = lanzar().catch((e) => {
      promesa = null;
      throw e;
    });
  }
  const b = await promesa;
  if (b.isConnected()) return b;
  promesa = null;
  return navegador();
}
