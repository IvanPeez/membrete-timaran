"use client";

import { Segmented } from "@/components/ui/Segmented";
import { MEMBRETE, PAPER_SIZES, type LetterFontSize, type PaperSize } from "@/lib/membrete";
import type { PaperMode } from "@/lib/carta/tipos";
import { PanelSection } from "./PanelSection";

const SIZE_OPTIONS = PAPER_SIZES.map((value) => ({ value, label: MEMBRETE[value].label }));
const PAPER_OPTIONS = [
  { value: "marfil", label: "Marfil" },
  { value: "blanco", label: "Blanco" },
] as const;
const FONT_OPTIONS = [
  { value: "s", label: "S" },
  { value: "m", label: "M" },
  { value: "l", label: "L" },
] as const;

export function FormatSection(props: {
  size: PaperSize;
  onSize: (v: PaperSize) => void;
  paper: PaperMode;
  onPaper: (v: PaperMode) => void;
  fontSize: LetterFontSize;
  onFontSize: (v: LetterFontSize) => void;
}) {
  return (
    <PanelSection number="03" title="Formato">
      <div className="flex flex-col gap-6">
        <Segmented legend="Tamaño" options={SIZE_OPTIONS} value={props.size} onChange={props.onSize} />
        <Segmented
          legend="Papel"
          options={PAPER_OPTIONS}
          value={props.paper}
          onChange={props.onPaper}
          hint="Blanco quita el fondo marfil para imprimir en papel normal."
        />
        <Segmented legend="Tamaño de letra" options={FONT_OPTIONS} value={props.fontSize} onChange={props.onFontSize} />
      </div>
    </PanelSection>
  );
}
