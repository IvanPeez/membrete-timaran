/**
 * TXT → párrafos. Una línea en blanco separa párrafos; los saltos simples se
 * conservan como <br>. Las líneas que empiezan con "-", "*" o "•" forman listas.
 * Los bloques separados por tabulaciones (como al copiar de Excel) pasan a tabla.
 * Si el archivo no es UTF-8 válido se lee como Windows-1252 (común en Windows).
 */
const escapar = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const VINETA = /^\s*[-*•]\s+/;

function decodificar(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1252").decode(buffer);
  }
}

export function txtAHtml(buffer: ArrayBuffer): { html: string; avisos: string[] } {
  const texto = decodificar(buffer).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const html = texto
    .split(/\n\s*\n/)
    .map((bloque) => bloque.replace(/^\n+|\s+$/g, ""))
    .filter(Boolean)
    .map((bloque) => {
      const lineas = bloque.split("\n");
      const celdas = lineas.map((l) => l.split("\t"));
      // Bloque separado por tabulaciones con columnas constantes → tabla simple.
      if (lineas.length > 1 && celdas[0].length > 1 && celdas.every((c) => c.length === celdas[0].length)) {
        const [cabecera, ...filas] = celdas;
        return (
          `<table><thead><tr>${cabecera.map((c) => `<th>${escapar(c.trim())}</th>`).join("")}</tr></thead><tbody>` +
          filas.map((f) => `<tr>${f.map((c) => `<td>${escapar(c.trim())}</td>`).join("")}</tr>`).join("") +
          `</tbody></table>`
        );
      }
      if (lineas.every((l) => VINETA.test(l))) {
        return `<ul>${lineas.map((l) => `<li>${escapar(l.replace(VINETA, ""))}</li>`).join("")}</ul>`;
      }
      return `<p>${lineas.map(escapar).join("<br>")}</p>`;
    })
    .join("");
  return { html, avisos: [] };
}
