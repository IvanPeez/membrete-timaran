import type { NextConfig } from "next";

// Versión estática para GitHub Pages (npm run build:pages): sin servidor, así
// que sin /api ni middleware. BASE_PATH es el nombre del repo que sirve Pages.
const estatico = process.env.SITIO_ESTATICO === "1";
const basePath = estatico ? (process.env.BASE_PATH ?? "") : "";

const nextConfig: NextConfig = {
  // Permite compilar en otra carpeta sin pisar el .next del servidor de desarrollo
  // (NEXT_DIST_DIR=.next-build npm run build).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  ...(estatico
    ? {
        output: "export" as const,
        basePath,
        trailingSlash: true,
        images: { unoptimized: true },
        env: { NEXT_PUBLIC_BASE_PATH: basePath, NEXT_PUBLIC_SITIO_ESTATICO: "1" },
      }
    : {}),
  // Chromium y playwright se cargan desde node_modules en tiempo de ejecución.
  serverExternalPackages: ["playwright-core", "@sparticuz/chromium"],
  // Archivos que las rutas leen de disco: deben viajar con la función en Vercel.
  outputFileTracingIncludes: {
    "/api/pdf": ["./public/vendor/paged.polyfill.min.js", "./public/membrete/*.svg", "./public/fonts/jost/*.woff2"],
    "/api/docx": ["./public/membrete/*@300.png", "./src/fonts/jost/*.ttf"],
  },
};

export default nextConfig;
