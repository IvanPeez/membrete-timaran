"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { buildLetterDocument } from "@/lib/carta/documento";
import { sanitizarCuerpo } from "@/lib/carta/sanitizar";
import type { HostMessage, LetterFields, LetterMessage, PaperMode } from "@/lib/carta/tipos";
import { leerTokens } from "@/lib/carta/tokens";
import { MEMBRETE, PT_TO_PX, type LetterFontSize, type PaperSize } from "@/lib/membrete";

export type Zoom = "fit" | "100" | "125";

type Slot = { id: number; srcdoc: string; shown: boolean; size: PaperSize };

/** Margen del escritorio alrededor de la hoja: padding de 32 px por lado dentro del iframe. */
const DESK_PADDING_PX = 64;

const noop = () => () => {};
const leerOrigen = () => window.location.origin;
const sinOrigen = () => null;

let siguienteId = 1;

/**
 * Hoja membrete V2 paginada. Renderiza el documento de la carta en un iframe
 * aislado (Paged.js no toca los estilos de la app) y alterna dos iframes para
 * hacer un crossfade de 150 ms al regenerar la paginación.
 */
export function Letterhead({
  size,
  paper,
  fontSize,
  bodyHtml,
  fields,
  zoom,
  imprimir,
  onPages,
}: {
  size: PaperSize;
  paper: PaperMode;
  fontSize: LetterFontSize;
  bodyHtml: string;
  fields: LetterFields;
  zoom: Zoom;
  /** Contador de pedidos de impresión: cada incremento imprime la hoja actual. */
  imprimir: number;
  onPages: (info: { total: number; current: number }) => void;
}) {
  const origen = useSyncExternalStore(noop, leerOrigen, sinOrigen);
  const contenedor = useRef<HTMLDivElement>(null);
  const frames = useRef<(HTMLIFrameElement | null)[]>([null, null]);
  const [slots, setSlots] = useState<(Slot | null)[]>([null, null]);
  const frente = useRef(-1); // slot visible
  const ultimoScroll = useRef(0);
  const total = useRef(1);
  const [area, setArea] = useState({ w: 0, h: 0 });
  const [enfocado, setEnfocado] = useState(false);
  const slotsRef = useRef(slots);
  slotsRef.current = slots;
  const impresionPendiente = useRef(false);
  const ultimoDocumento = useRef(0);


  // Documento: se regenera solo si cambia el contenido o el formato (no el zoom).
  const documento = useMemo(() => {
    if (!origen) return null;
    const id = siguienteId++;
    return {
      id,
      size,
      srcdoc: buildLetterDocument({
        bodyHtml: sanitizarCuerpo(bodyHtml),
        fields,
        size,
        paper,
        fontSize,
        assetBase: origen,
        tokens: leerTokens(),
        renderId: id,
      }),
    };
  }, [origen, bodyHtml, fields, size, paper, fontSize]);

  // El documento nuevo carga en el slot oculto; el visible sigue en pantalla.
  useEffect(() => {
    if (!documento) return;
    ultimoDocumento.current = documento.id;
    setSlots((prev) => {
      const destino = frente.current === 0 ? 1 : 0;
      const next = [...prev];
      next[destino] = { id: documento.id, srcdoc: documento.srcdoc, shown: false, size: documento.size };
      return next;
    });
  }, [documento]);

  // Zoom numérico de cada iframe según su propio tamaño de hoja (al cambiar de
  // Carta a A4 la hoja vieja conserva su escala hasta que termina el fundido).
  // "Ajustar" hace caber la página entera en el escritorio.
  const m = MEMBRETE[size];
  const zoomPara = useCallback(
    (s: PaperSize) => {
      if (zoom !== "fit") return Number(zoom) / 100;
      if (area.w <= 0) return 1;
      const pageW = MEMBRETE[s].widthPt * PT_TO_PX;
      const pageH = MEMBRETE[s].heightPt * PT_TO_PX;
      return Math.max(0.2, Math.min((area.w - DESK_PADDING_PX) / pageW, (area.h - DESK_PADDING_PX) / pageH));
    },
    [zoom, area],
  );

  useEffect(() => {
    const el = contenedor.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setArea({ w: width, h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const enviar = (i: number, msg: HostMessage) => frames.current[i]?.contentWindow?.postMessage(msg, "*");

  useEffect(() => {
    slotsRef.current.forEach((s, i) => {
      if (s) enviar(i, { type: "zoom", value: zoomPara(s.size) });
    });
  }, [zoomPara]);

  // Imprime el iframe visible si ya muestra el último documento; si hay un
  // render en curso (p. ej. el texto recién escrito), espera a que termine.
  useEffect(() => {
    if (!imprimir) return;
    const i = frente.current;
    if (i >= 0 && slotsRef.current[i]?.id === ultimoDocumento.current) enviar(i, { type: "print" });
    else impresionPendiente.current = true;
  }, [imprimir]);

  // Mensajes de los iframes.
  const zoomRef = useRef(zoomPara);
  zoomRef.current = zoomPara;
  const onPagesRef = useRef(onPages);
  onPagesRef.current = onPages;

  useEffect(() => {
    const marcar = (i: number, id: number, shown: boolean) =>
      setSlots((p) => {
        const s = p[i];
        if (!s || s.id !== id || s.shown === shown) return p;
        const n = [...p];
        n[i] = { ...s, shown };
        return n;
      });

    function alRecibir(e: MessageEvent) {
      const d = e.data as LetterMessage;
      if (!d || d.source !== "carta") return;
      const i = frames.current.findIndex((f) => f?.contentWindow === e.source);
      const slot = i >= 0 ? slotsRef.current[i] : null;
      if (!slot || slot.id !== d.id) return; // mensaje de un render viejo

      if (d.type === "ready") {
        enviar(i, { type: "zoom", value: zoomRef.current(slot.size) });
        enviar(i, { type: "scroll", ratio: ultimoScroll.current });
        total.current = d.pages;
        const anterior = frente.current;
        frente.current = i;
        marcar(i, slot.id, true);
        // El slot anterior se oculta cuando termina el fundido del nuevo.
        const viejo = anterior >= 0 && anterior !== i ? slotsRef.current[anterior] : null;
        if (viejo) {
          window.setTimeout(() => {
            if (frente.current !== anterior) marcar(anterior, viejo.id, false);
          }, 160);
        }
        onPagesRef.current({ total: d.pages, current: 1 });
        if (impresionPendiente.current && slot.id === ultimoDocumento.current) {
          impresionPendiente.current = false;
          enviar(i, { type: "print" });
        }
        return;
      }

      if (d.type === "foco") {
        setEnfocado(d.activo);
        return;
      }

      if (d.type === "page" && i === frente.current) {
        ultimoScroll.current = d.scroll;
        onPagesRef.current({ total: total.current, current: d.current });
      }
    }
    window.addEventListener("message", alRecibir);
    return () => window.removeEventListener("message", alRecibir);
  }, []);

  return (
    // El foco vive dentro del documento del iframe (no hay :focus en la app):
    // el iframe avisa y el anillo dorado se dibuja aquí, hacia adentro.
    <div
      ref={contenedor}
      className={"relative h-full w-full " + (enfocado ? "outline outline-1 -outline-offset-1 outline-primary" : "")}
    >
      {slots.map((slot, i) =>
        slot ? (
          <iframe
            key={i}
            ref={(el) => {
              frames.current[i] = el;
            }}
            title={`Vista previa de la carta, tamaño ${m.label}`}
            srcDoc={slot.srcdoc}
            // Mismo origen que la app: un origen opaco ("null") no puede cargar
            // Paged.js desde localhost. El cuerpo llega sanitizado (DOMPurify) y
            // los campos escapados; el iframe se usa para aislar el CSS.
            sandbox="allow-scripts allow-same-origin allow-modals"
            tabIndex={i === frente.current ? 0 : -1}
            aria-hidden={i !== frente.current}
            className={
              "absolute inset-0 size-full border-0 outline-none " +
              (slot.shown
                ? "opacity-100 transition-opacity duration-150 ease-out motion-reduce:duration-100"
                : "pointer-events-none opacity-0")
            }
            style={{ zIndex: slot.id === Math.max(...slots.map((s) => s?.id ?? 0)) ? 2 : 1 }}
          />
        ) : null,
      )}
    </div>
  );
}
