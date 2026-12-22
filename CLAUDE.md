# Membrete Timarán (app interna)

Web app interna: subir DOCX, DOC, PDF o TXT (o redactar) → vista previa sobre la hoja membrete **final** → imprimir o descargar en PDF o Word.
Lineamientos completos en **PROJECT_BRIEF.md**. Léelo antes de cada fase.

## ⚠️ Reglas de ejecución
- **No crear ni desplegar nada en producción.** Todo se hace en local hasta que el usuario lo ordene explícitamente.
- Ejecuta **una fase a la vez** (ver la sección 9 del brief) y espera la aprobación antes de pasar a la siguiente.
- La fuente de verdad del membrete es `carta editable final.ai` (mesa 1 Carta 612×792 pt, mesa 2 A4 595.28×841.89 pt) y `example.jpg` muestra cómo debe quedar la carta. Reemplaza a la V2. No redibujes el membrete en CSS.

## Stack
Next.js 15 (App Router) · TypeScript · Tailwind v4 · TipTap · mammoth · pdfjs-dist · Paged.js · playwright-core + @sparticuz/chromium · docx · GSAP · zod · DOMPurify

## Comandos
- Dev: `npm run dev` · Build: `npm run build` · Lint: `npm run lint`

## Setup inicial (fase 1, solo con aprobación)
```bash
npx create-next-app@latest membrete-timaran --ts --tailwind --app --eslint --src-dir --import-alias "@/*"
cd membrete-timaran
npm i gsap mammoth pdfjs-dist pagedjs @tiptap/react @tiptap/starter-kit docx playwright-core @sparticuz/chromium zod dompurify
npm i -D @types/dompurify
# Skills de diseño
npx skills add emilkowalski/skills
npx skills add pbakaus/impeccable
npx skills add Leonxlnx/taste-skill --skill "design-taste-frontend"
npx skills add blader/humanizer
npx modern-web-guidance@latest install
npx -y skills add guillaumemeyer/watermarks-remover --skill remove-ai-marks --agent claude-code
```
> remove-ai-marks necesita que el servicio watermarks-remover esté corriendo (`docker compose up -d` o `make serve`).

## Reglas de código y diseño
- Usa siempre los tokens del brief (`--color-*`, `--text-*`, el espaciado de 4 px). No pongas colores ni tamaños hardcodeados. Los colores de la hoja (`--paper*`) se usan solo dentro de la vista previa.
- Tipografía de la interfaz: Clash Grotesk, en local con `next/font/local`. Carta: Jost (9 pt con interlineado de 10.8).
- Diseña mobile-first, aunque el uso principal es en escritorio, con dos columnas desde `lg`.
- Anima solo `transform` y `opacity`, con nivel sutil. Respeta `prefers-reduced-motion`. Sin Lenis.
- Procesa los archivos en el cliente. El servidor solo genera el PDF o el DOCX a partir del HTML sanitizado y no guarda nada.
- La vista previa, la impresión y el PDF deben salir del **mismo HTML y CSS** para que coincidan.
- Antes de cerrar cada sección: revisa el motion con la skill de Emil, la jerarquía y el layout con Impeccable y la dirección visual con Taste.
- Pasa todo el copy visible por Humanizer, en español y con tono sobrio.
- Consulta Modern Web Guidance antes de usar APIs CSS o JS modernas (`@page`, View Transitions, etc.).
- Antes de cualquier deploy, corre remove-ai-marks sobre el copy y las imágenes.
