"use client";

import { useEffect, useState } from "react";

export type Aviso = { id: number; tipo: "ok" | "error"; texto: string };

/**
 * Aviso inferior (brief §7: "Exportación lista", 2.5 s). Entra en 200 ms con
 * opacidad y 8 px de subida y sale en 150 ms; con movimiento reducido, solo
 * opacidad. Los errores se quedan 6 s para que alcancen a leerse.
 *
 * Las dos regiones vivas (status y alert) están siempre montadas: los lectores
 * de pantalla anuncian el texto que cambia dentro, no una región recién creada.
 */
export function Toast({ aviso }: { aviso: Aviso | null }) {
  const [visible, setVisible] = useState<Aviso | null>(null);

  useEffect(() => {
    if (!aviso) return;
    setVisible(aviso);
    const t = window.setTimeout(() => setVisible((v) => (v?.id === aviso.id ? null : v)), aviso.tipo === "ok" ? 2500 : 6000);
    return () => window.clearTimeout(t);
  }, [aviso]);

  const mostrado = visible ?? aviso; // conserva el texto mientras se desvanece
  return (
    <>
      <div className="sr-only" role="status">
        {visible?.tipo === "ok" ? visible.texto : ""}
      </div>
      <div className="sr-only" role="alert">
        {visible?.tipo === "error" ? visible.texto : ""}
      </div>
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4" aria-hidden>
        <div
          className={
            "flex items-center gap-3 rounded-full border border-border bg-surface px-4 py-2 text-sm text-fg shadow-sheet " +
            "transition-[opacity,transform] ease-out motion-reduce:transition-opacity motion-reduce:duration-100 " +
            (visible ? "translate-y-0 opacity-100 duration-200" : "translate-y-2 opacity-0 duration-150 motion-reduce:translate-y-0")
          }
        >
          {mostrado?.tipo === "ok" ? (
            <svg viewBox="0 0 16 16" className="size-4 text-primary" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
              <path d="m3.5 8.5 3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : null}
          <span>{mostrado?.texto}</span>
        </div>
      </div>
    </>
  );
}
