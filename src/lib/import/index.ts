/**
 * Punto de entrada de la importación. Todo ocurre en el navegador: el archivo
 * nunca sale del equipo. Los importadores pesados se cargan solo cuando hacen falta.
 */
import { sanitizarCuerpo } from "@/lib/carta/sanitizar";

export const LIMITE_BYTES = 10 * 1024 * 1024;
export const ACCEPT =
  ".docx,.doc,.pdf,.txt,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,application/pdf,text/plain";

export type Formato = "docx" | "doc" | "pdf" | "txt";

export type Importado = {
  html: string;
  avisos: string[];
  archivo: { nombre: string; bytes: number; formato: Formato };
};

export class ErrorImportacion extends Error {}

function formatoDe(archivo: File): Formato | null {
  const ext = archivo.name.toLowerCase().split(".").pop();
  if (ext === "docx" || archivo.type.includes("wordprocessingml")) return "docx";
  if (ext === "doc" || archivo.type === "application/msword") return "doc";
  if (ext === "pdf" || archivo.type === "application/pdf") return "pdf";
  if (ext === "txt" || archivo.type === "text/plain") return "txt";
  return null;
}

export async function importarArchivo(archivo: File): Promise<Importado> {
  const formato = formatoDe(archivo);
  if (!formato) {
    throw new ErrorImportacion("Ese formato no se puede leer. Usa un archivo de Word (DOCX o DOC), PDF o TXT.");
  }
  if (archivo.size > LIMITE_BYTES) {
    throw new ErrorImportacion("El archivo pesa más de 10 MB. Prueba con uno más liviano.");
  }

  const buffer = await archivo.arrayBuffer();
  let resultado: { html: string; avisos: string[] };
  try {
    if (formato === "docx") resultado = await (await import("./docx")).docxAHtml(buffer);
    else if (formato === "doc") resultado = await (await import("./doc")).docAHtml(buffer);
    else if (formato === "pdf") resultado = await (await import("./pdf")).pdfAHtml(buffer);
    else resultado = (await import("./txt")).txtAHtml(buffer);
  } catch (e) {
    if (formato === "doc" && e instanceof (await import("./doc")).DocCifrado) {
      throw new ErrorImportacion("Este documento está protegido con contraseña. Quítasela en Word y vuelve a subirlo.");
    }
    const { PdfSinTexto } = await import("./pdf");
    if (e instanceof PdfSinTexto) {
      throw new ErrorImportacion("Este PDF no tiene texto seleccionable; parece escaneado. Solo se pueden leer PDF con texto.");
    }
    console.error(e);
    throw new ErrorImportacion("No se pudo leer el archivo. Puede estar dañado o protegido con contraseña.");
  }

  const html = sanitizarCuerpo(resultado.html);
  if (!html.replace(/<[^>]+>/g, "").trim()) {
    throw new ErrorImportacion("El archivo no tiene texto para pasar a la carta.");
  }
  return { html, avisos: resultado.avisos, archivo: { nombre: archivo.name, bytes: archivo.size, formato } };
}
