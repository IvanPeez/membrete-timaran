"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ACCEPT, ErrorImportacion, importarArchivo, type Importado } from "@/lib/import";
import { PanelSection } from "./PanelSection";

export type DocumentoActivo = {
  key: number;
  html: string;
  archivo: Importado["archivo"] | null;
  avisos: string[];
};

const FORMATO = { docx: "DOCX", doc: "DOC", pdf: "PDF", txt: "TXT" } as const;

// TipTap pesa ~85 KB: se descarga cuando hay un documento que editar, no al abrir
// la app. El marcador tiene la misma altura que el editor para no mover el panel.
const BodyEditor = dynamic(() => import("@/components/editor/BodyEditor").then((m) => m.BodyEditor), {
  ssr: false,
  loading: () => (
    <div className="h-60 rounded-panel border border-border" aria-busy="true">
      <div className="h-12 border-b border-border" />
    </div>
  ),
});

function tamano(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function DocumentSection({
  documento,
  tieneTexto,
  onDocumento,
  onCuerpo,
}: {
  documento: DocumentoActivo | null;
  /** El cuerpo actual tiene texto (para confirmar antes de reemplazarlo). */
  tieneTexto: boolean;
  onDocumento: (doc: DocumentoActivo | null) => void;
  onCuerpo: (html: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const profundidad = useRef(0); // dragenter/leave se disparan también en los hijos

  // Un archivo soltado fuera de la zona no debe abrirse en la pestaña.
  useEffect(() => {
    const evitar = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
    };
    window.addEventListener("dragover", evitar);
    window.addEventListener("drop", evitar);
    return () => {
      window.removeEventListener("dragover", evitar);
      window.removeEventListener("drop", evitar);
    };
  }, []);

  async function cargar(archivo: File | undefined) {
    if (!archivo || procesando) return;
    if (tieneTexto && !window.confirm("¿Reemplazar el texto actual de la carta por este archivo?")) return;
    setError(null);
    setProcesando(true);
    try {
      const r = await importarArchivo(archivo);
      onDocumento({ key: Date.now(), html: r.html, archivo: r.archivo, avisos: r.avisos });
    } catch (e) {
      setError(e instanceof ErrorImportacion ? e.message : "No se pudo leer el archivo.");
    } finally {
      setProcesando(false);
      if (input.current) input.current.value = "";
    }
  }

  function redactar() {
    setError(null);
    onDocumento({ key: Date.now(), html: "", archivo: null, avisos: [] });
  }

  function quitar() {
    if (tieneTexto && !window.confirm("¿Quitar el documento? Se borra el texto de la carta.")) return;
    setError(null);
    onDocumento(null);
  }

  const zonaEventos = {
    onDragEnter: (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes("Files")) return;
      profundidad.current += 1;
      setArrastrando(true);
    },
    onDragLeave: () => {
      profundidad.current = Math.max(0, profundidad.current - 1);
      if (profundidad.current === 0) setArrastrando(false);
    },
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      profundidad.current = 0;
      setArrastrando(false);
      cargar(e.dataTransfer.files[0]);
    },
  };

  const selector = (
    <input
      ref={input}
      id="archivo"
      type="file"
      accept={ACCEPT}
      className="sr-only"
      onChange={(e) => cargar(e.target.files?.[0])}
    />
  );

  const avisoError = error ? (
    <p role="alert" className="mt-3 text-sm text-fg">
      {error}
    </p>
  ) : null;

  if (!documento) {
    return (
      <PanelSection
        number="01"
        title="Documento"
        intro="Sube un Word, un PDF o un texto plano. El archivo se lee en tu navegador y no se envía a ningún servidor."
      >
        <label
          htmlFor="archivo"
          {...zonaEventos}
          aria-busy={procesando}
          className={
            "relative flex cursor-pointer flex-col items-center gap-2 overflow-hidden rounded-panel border px-6 py-12 text-center " +
            "transition-transform duration-150 ease-out motion-reduce:transition-none " +
            "has-[:focus-visible]:outline has-[:focus-visible]:outline-1 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary " +
            (arrastrando ? "scale-[1.01] border-primary motion-reduce:scale-100" : "border-border hover:border-fg-soft")
          }
        >
          {procesando ? <span className="progreso-indeterminado absolute inset-x-0 top-0" aria-hidden /> : null}
          <span className="text-base text-fg">{procesando ? "Leyendo el archivo…" : "Arrastra el archivo aquí"}</span>
          <span className="text-sm text-fg-soft">o elígelo desde tu equipo</span>
          <span className="mt-2 font-mono text-xs text-muted">DOCX · DOC · PDF · TXT · hasta 10 MB</span>
          {selector}
        </label>
        {avisoError}
        <div className="mt-4 flex items-center gap-4">
          <span className="h-px flex-1 bg-border" aria-hidden />
          <span className="label text-muted">o</span>
          <span className="h-px flex-1 bg-border" aria-hidden />
        </div>
        <Button variant="secondary" className="mt-4 w-full" onClick={redactar} disabled={procesando}>
          Redactar desde cero
        </Button>
      </PanelSection>
    );
  }

  return (
    <PanelSection number="01" title="Documento">
      <div {...zonaEventos} className="relative">
        {procesando ? <span className="progreso-indeterminado absolute inset-x-0 -top-3" aria-hidden /> : null}
        <div className="mb-4 flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-mono text-xs text-fg" title={documento.archivo?.nombre}>
              {documento.archivo ? documento.archivo.nombre : "Carta nueva"}
            </p>
            {documento.archivo ? (
              <p className="font-mono text-xs text-muted">
                {FORMATO[documento.archivo.formato]} · {tamano(documento.archivo.bytes)}
              </p>
            ) : null}
          </div>
          <label
            htmlFor="archivo"
            className="inline-flex h-8 cursor-pointer items-center rounded-full border border-border px-3 text-xs text-fg hover:border-fg-soft has-[:focus-visible]:outline has-[:focus-visible]:outline-1 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary"
          >
            {documento.archivo ? "Reemplazar" : "Subir archivo"}
            {selector}
          </label>
          <button type="button" onClick={quitar} className="h-8 px-2 text-xs text-fg-soft hover:text-fg">
            Quitar
          </button>
        </div>
        {avisoError}
        {documento.avisos.length ? (
          <ul className="mb-4 flex flex-col gap-1">
            {documento.avisos.map((a) => (
              <li key={a} className="text-xs text-muted">
                {a}
              </li>
            ))}
          </ul>
        ) : null}
        <div className={arrastrando ? "rounded-panel outline outline-1 outline-offset-4 outline-primary" : ""}>
          <BodyEditor docKey={documento.key} initialHtml={documento.html} onChange={onCuerpo} />
        </div>
      </div>
    </PanelSection>
  );
}
