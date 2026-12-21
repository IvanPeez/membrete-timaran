"use client";

import { useState } from "react";
import { Segmented } from "@/components/ui/Segmented";
import type { LetterFields, PaperMode } from "@/lib/carta/tipos";
import type { LetterFontSize, PaperSize } from "@/lib/membrete";
import { Letterhead, type Zoom } from "./Letterhead";

export type { Zoom };

const ZOOM_OPTIONS = [
  { value: "fit", label: "Ajustar" },
  { value: "100", label: "100 %" },
  { value: "125", label: "125 %" },
] as const;

export function PreviewPane(props: {
  size: PaperSize;
  paper: PaperMode;
  fontSize: LetterFontSize;
  bodyHtml: string;
  fields: LetterFields;
  zoom: Zoom;
  onZoom: (z: Zoom) => void;
  imprimir: number;
}) {
  const [paginas, setPaginas] = useState({ total: 1, current: 1 });

  return (
    <section aria-label="Vista previa" className="flex min-h-0 flex-col bg-surface" data-intro="1">
      <div className="flex min-h-14 shrink-0 flex-wrap items-center gap-x-6 gap-y-3 border-b border-border px-6 py-3 lg:px-8">
        <span className="label text-muted">Vista previa</span>
        {/* El contador cambia con el scroll: solo se anuncia el total de páginas. */}
        <span className="font-mono text-xs text-fg-soft tabular-nums">
          Página {paginas.current} / {paginas.total}
        </span>
        <span className="sr-only" aria-live="polite">
          {paginas.total === 1 ? "La carta tiene 1 página" : `La carta tiene ${paginas.total} páginas`}
        </span>
        <div className="w-full sm:ml-auto sm:w-64">
          <Segmented legend="Zoom" hideLegend options={ZOOM_OPTIONS} value={props.zoom} onChange={props.onZoom} />
        </div>
      </div>

      {/* En móvil la vista previa necesita una altura propia; desde lg llena la columna. */}
      <div className="h-[80svh] min-h-0 lg:h-auto lg:flex-1">
        <Letterhead
          size={props.size}
          paper={props.paper}
          fontSize={props.fontSize}
          bodyHtml={props.bodyHtml}
          fields={props.fields}
          zoom={props.zoom}
          imprimir={props.imprimir}
          onPages={setPaginas}
        />
      </div>
    </section>
  );
}
