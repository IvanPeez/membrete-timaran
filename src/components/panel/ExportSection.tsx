import { Button } from "@/components/ui/Button";
import { nombreArchivo } from "@/lib/fecha";
import { PanelSection } from "./PanelSection";

export type Exportando = "pdf" | "docx" | null;

export function ExportSection({
  hasContent,
  asunto,
  exportando,
  onPdf,
  onDocx,
  onImprimir,
}: {
  hasContent: boolean;
  asunto: string;
  exportando: Exportando;
  onPdf: () => void;
  onDocx: () => void;
  onImprimir: () => void;
}) {
  const inactivo = !hasContent || exportando !== null;
  return (
    <PanelSection number="04" title="Exportar">
      <div className="relative flex flex-col gap-3" aria-busy={exportando !== null}>
        <Button variant="primary" className="w-full" disabled={inactivo} onClick={onPdf}>
          {exportando === "pdf" ? "Generando PDF…" : "Descargar PDF"}
        </Button>
        <div className="grid grid-cols-2 gap-3">
          <Button disabled={inactivo} onClick={onDocx}>
            {exportando === "docx" ? "Generando…" : "Descargar Word"}
          </Button>
          <Button disabled={inactivo} onClick={onImprimir}>
            Imprimir
          </Button>
        </div>
        {exportando ? <span className="progreso-indeterminado absolute inset-x-0 -bottom-3" aria-hidden /> : null}
      </div>
      <dl className="mt-6 flex items-baseline justify-between gap-4 border-t border-border pt-4">
        <dt className="label text-muted">Archivo</dt>
        <dd className="truncate font-mono text-xs text-fg-soft" suppressHydrationWarning>
          {nombreArchivo(asunto)}
        </dd>
      </dl>
      {hasContent ? null : (
        <p className="mt-3 text-xs text-muted">Se activan cuando la hoja tenga contenido.</p>
      )}
    </PanelSection>
  );
}
