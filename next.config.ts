import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Permite compilar en otra carpeta sin pisar el .next del servidor de desarrollo
  // (NEXT_DIST_DIR=.next-build npm run build).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Chromium y playwright se cargan desde node_modules en tiempo de ejecución.
  serverExternalPackages: ["playwright-core", "@sparticuz/chromium"],
  // Archivos que las rutas leen de disco: deben viajar con la función en Vercel.
  outputFileTracingIncludes: {
    "/api/pdf": ["./public/vendor/paged.polyfill.min.js", "./public/membrete/*.svg", "./public/fonts/jost/*.woff2"],
    "/api/docx": ["./public/membrete/*@300.png", "./src/fonts/jost/*.ttf"],
  },
};

export default nextConfig;
