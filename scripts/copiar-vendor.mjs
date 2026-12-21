// Copia a public/vendor/ los scripts de navegador que se cargan fuera del bundle
// (Paged.js corre dentro del iframe de la vista previa). Corre antes de dev y build.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const destino = join(raiz, "public", "vendor");
mkdirSync(destino, { recursive: true });

const archivos = [
  ["node_modules/pagedjs/dist/paged.polyfill.min.js", "paged.polyfill.min.js"],
  ["node_modules/pdfjs-dist/build/pdf.worker.min.mjs", "pdf.worker.min.mjs"],
];
for (const [origen, nombre] of archivos) {
  copyFileSync(join(raiz, origen), join(destino, nombre));
  console.log(`vendor: ${nombre}`);
}
