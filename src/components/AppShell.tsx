"use client";

import { useEffect, useState } from "react";
import { TopBar } from "@/components/layout/TopBar";
import { DocumentSection, type DocumentoActivo } from "@/components/panel/DocumentSection";
import { ExportSection, type Exportando } from "@/components/panel/ExportSection";
import { FormatSection } from "@/components/panel/FormatSection";
import { LetterFieldsSection } from "@/components/panel/LetterFieldsSection";
import { PreviewPane, type Zoom } from "@/components/preview/PreviewPane";
import { Toast, type Aviso } from "@/components/ui/Toast";
import { estaVacia } from "@/lib/carta/documento";
import { sanitizarCuerpo } from "@/lib/carta/sanitizar";
import type { LetterFields, PaperMode } from "@/lib/carta/tipos";
import { leerTokens } from "@/lib/carta/tokens";
import { fechaISO, nombreArchivo } from "@/lib/fecha";
import type { LetterFontSize, PaperSize } from "@/lib/membrete";

const CAMPOS_INICIALES: LetterFields = {
  ciudad: "Cali",
  fecha: fechaISO(),
  destinatario: "",
  asunto: "",
  firma: "",
  cargo: "",
};

export function AppShell() {
  const [size, setSize] = useState<PaperSize>("carta");
  const [paper, setPaper] = useState<PaperMode>("marfil");
  const [fontSize, setFontSize] = useState<LetterFontSize>("m");
  const [zoom, setZoom] = useState<Zoom>("fit");
  const [fields, setFields] = useState<LetterFields>(CAMPOS_INICIALES);
  const [documento, setDocumento] = useState<DocumentoActivo | null>(null);
  // Cuerpo que ve la vista previa. El editor escribe en `borrador` y se pasa
  // aquí 300 ms después de la última tecla: Paged.js repagina todo cada vez.
  const [bodyHtml, setBodyHtml] = useState("");
  const [borrador, setBorrador] = useState<string | null>(null);
  const [exportando, setExportando] = useState<Exportando>(null);
  const [imprimir, setImprimir] = useState(0);
  const [aviso, setAviso] = useState<Aviso | null>(null);

  useEffect(() => {
    if (borrador === null) return;
    const t = window.setTimeout(() => setBodyHtml(borrador), 300);
    return () => window.clearTimeout(t);
  }, [borrador]);

  function cambiarDocumento(doc: DocumentoActivo | null) {
    setDocumento(doc);
    setBorrador(null);
    setBodyHtml(doc?.html ?? "");
  }

  // Solo en desarrollo: ?muestra=corta|larga|tabla carga un documento de prueba.
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const nombre = new URLSearchParams(window.location.search).get("muestra");
    if (!nombre) return;
    import("@/lib/carta/muestras").then(({ MUESTRAS }) => {
      const muestra = MUESTRAS[nombre];
      if (!muestra) return;
      setFields((f) => ({ ...f, ...muestra.fields }));
      cambiarDocumento({ key: Date.now(), html: muestra.html, archivo: null, avisos: [] });
    });
  }, []);

  const hasContent = !estaVacia(bodyHtml, fields);

  /** Texto más reciente del editor, sin esperar el debounce de la vista previa. */
  function cuerpoAlDia(): string {
    const actual = borrador ?? bodyHtml;
    if (actual !== bodyHtml) setBodyHtml(actual);
    return actual;
  }

  async function descargar(tipo: "pdf" | "docx") {
    setExportando(tipo);
    try {
      const { shadow: _sombra, ...tokens } = leerTokens();
      void _sombra;
      const res = await fetch(`/api/${tipo}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bodyHtml: sanitizarCuerpo(cuerpoAlDia()), fields, size, paper, fontSize, tokens }),
      });
      if (!res.ok) {
        const detalle = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(detalle?.error ?? "");
      }
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `${nombreArchivo(fields.asunto)}.${tipo}`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setAviso({ id: Date.now(), tipo: "ok", texto: tipo === "pdf" ? "PDF descargado" : "Word descargado" });
    } catch (e) {
      const texto = e instanceof Error && e.message ? e.message : `No se pudo generar el ${tipo === "pdf" ? "PDF" : "Word"}.`;
      setAviso({ id: Date.now(), tipo: "error", texto: `${texto} Inténtalo de nuevo.` });
    } finally {
      setExportando(null);
    }
  }

  function imprimirCarta() {
    cuerpoAlDia();
    setImprimir((n) => n + 1);
  }

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh">
      <TopBar size={size} />
      <main className="mx-auto grid w-full max-w-app flex-1 grid-cols-[minmax(0,1fr)] lg:min-h-0 lg:grid-cols-[minmax(var(--container-panel-min),var(--container-panel-max))_1fr]">
        <aside aria-label="Documento y opciones" className="lg:overflow-y-auto lg:border-r lg:border-border">
          <DocumentSection
            documento={documento}
            tieneTexto={!!(borrador ?? bodyHtml).trim()}
            onDocumento={cambiarDocumento}
            onCuerpo={setBorrador}
          />
          <LetterFieldsSection fields={fields} onChange={(patch) => setFields((f) => ({ ...f, ...patch }))} />
          <FormatSection
            size={size}
            onSize={setSize}
            paper={paper}
            onPaper={setPaper}
            fontSize={fontSize}
            onFontSize={setFontSize}
          />
          <ExportSection
            hasContent={hasContent}
            asunto={fields.asunto}
            exportando={exportando}
            onPdf={() => descargar("pdf")}
            onDocx={() => descargar("docx")}
            onImprimir={imprimirCarta}
          />
        </aside>
        <PreviewPane
          size={size}
          paper={paper}
          fontSize={fontSize}
          bodyHtml={bodyHtml}
          fields={fields}
          zoom={zoom}
          onZoom={setZoom}
          imprimir={imprimir}
        />
      </main>
      <Toast aviso={aviso} />
    </div>
  );
}
