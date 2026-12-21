"use client";

import { useId } from "react";

type Option<T extends string> = { value: T; label: string };

/** Grupo de radios nativos con aspecto de control segmentado (teclado gratis). */
export function Segmented<T extends string>({
  legend,
  options,
  value,
  onChange,
  hint,
  hideLegend = false,
}: {
  legend: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  hint?: string;
  hideLegend?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className={hideLegend ? "sr-only" : "label mb-2 text-muted"}>{legend}</legend>
      {/* Con texto agrandado (200 %) las opciones bajan de línea en vez de desbordar. */}
      <div className="flex w-full flex-wrap rounded-full border border-border p-1">
        {options.map((opt) => (
          <label key={opt.value} className="relative flex-1 whitespace-nowrap">
            <input
              type="radio"
              name={name}
              value={opt.value}
              checked={value === opt.value}
              onChange={() => onChange(opt.value)}
              className="peer sr-only"
            />
            <span
              className={
                "flex min-h-8 cursor-pointer items-center justify-center rounded-full px-3 text-sm text-fg-soft " +
                "peer-not-checked:hover:text-fg peer-checked:bg-fg peer-checked:text-bg " +
                "peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary"
              }
            >
              {opt.label}
            </span>
          </label>
        ))}
      </div>
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </fieldset>
  );
}
