"use client";

import { useSyncExternalStore } from "react";
import { LogoHorizontal } from "@/components/brand/LogoHorizontal";
import { fechaHoraCorta } from "@/lib/fecha";
import { MEMBRETE, type PaperSize } from "@/lib/membrete";

// Reloj por minuto. En el servidor no hay hora: se muestra un guion.
const subscribe = (cb: () => void) => {
  const id = window.setInterval(cb, 15_000);
  return () => window.clearInterval(id);
};
const minutoActual = () => Math.floor(Date.now() / 60_000);
const sinHora = () => null;

function Meta({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <span className="label text-muted">{label}</span>
      <span className="text-sm text-fg">{children}</span>
    </div>
  );
}

export function TopBar({ size }: { size: PaperSize }) {
  const minuto = useSyncExternalStore(subscribe, minutoActual, sinHora);

  return (
    <header className="border-b border-border" data-intro="0">
      <div className="mx-auto flex min-h-topbar w-full max-w-app flex-wrap items-center gap-x-8 gap-y-2 px-6 py-2 lg:px-8">
        <h1 className="shrink-0">
          <LogoHorizontal className="h-7 w-auto text-primary" role="img" aria-label="Distribuciones Timarán" />
          <span className="sr-only">Membrete: cartas sobre la hoja membrete</span>
        </h1>
        <div className="ml-auto flex flex-wrap items-center gap-x-8 gap-y-2 md:gap-x-12">
          <Meta label="Membrete" className="hidden md:flex">
            Uso interno
          </Meta>
          <Meta label="Plantilla">
            <span className="font-mono text-xs">{MEMBRETE[size].label}</span>
          </Meta>
          <Meta label="Cali" className="hidden sm:flex">
            <time className="font-mono text-xs" suppressHydrationWarning>
              {minuto === null ? "—" : fechaHoraCorta(new Date(minuto * 60_000))}
            </time>
          </Meta>
        </div>
      </div>
    </header>
  );
}
