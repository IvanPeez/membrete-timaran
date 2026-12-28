// Compila la versión estática para GitHub Pages en out/.
// Uso: node scripts/build-pages.mjs <nombre-del-repo-de-pages>
// GitHub Pages no ejecuta servidor: las rutas /api y el middleware se apartan
// durante la compilación y se devuelven a su sitio al terminar, pase lo que pase.
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = process.argv[2];
if (!repo) {
  console.error("Falta el nombre del repositorio de Pages: node scripts/build-pages.mjs <repo>");
  process.exit(1);
}

const apartado = join(raiz, ".pages-apartado");
const soloServidor = ["src/app/api", "src/middleware.ts"];
if (existsSync(apartado)) {
  console.error(`Existe ${apartado}: una compilación anterior no terminó. Devuelve esos archivos a src/ antes de seguir.`);
  process.exit(1);
}
mkdirSync(apartado);
const movidos = [];
try {
  for (const ruta of soloServidor) {
    const destino = join(apartado, ruta.replaceAll("/", "__"));
    renameSync(join(raiz, ruta), destino);
    movidos.push([destino, join(raiz, ruta)]);
  }
  rmSync(join(raiz, "out"), { recursive: true, force: true });
  execSync("node scripts/copiar-vendor.mjs", { cwd: raiz, stdio: "inherit" });
  execSync("npx next build", {
    cwd: raiz,
    stdio: "inherit",
    env: { ...process.env, SITIO_ESTATICO: "1", BASE_PATH: `/${repo}`, NEXT_DIST_DIR: "out" },
  });
  // Sin esto GitHub Pages pasa el sitio por Jekyll y oculta la carpeta _next.
  writeFileSync(join(raiz, "out", ".nojekyll"), "");
} finally {
  for (const [desde, hacia] of movidos) renameSync(desde, hacia);
  rmSync(apartado, { recursive: true, force: true });
}
console.log(`Sitio estático listo en out/ (base /${repo}).`);
