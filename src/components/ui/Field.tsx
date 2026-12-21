import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

const control =
  "w-full border-b border-border bg-transparent text-sm text-fg placeholder:text-muted " +
  "focus:border-primary focus:shadow-[0_1px_0_var(--color-primary)] focus-visible:outline-none";

function Etiqueta({ id, label }: { id: string; label: string }) {
  return (
    <label htmlFor={id} className="label text-muted">
      {label}
    </label>
  );
}

/** Campo de línea: etiqueta en mayúsculas y filete inferior de 1 px. */
export function Field({
  label,
  id,
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; id: string }) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <Etiqueta id={id} label={label} />
      <input id={id} className={`h-10 ${control}`} {...props} />
    </div>
  );
}

/** Variante de varias líneas (destinatario: nombre, empresa, ciudad). Crece con el texto. */
export function FieldArea({
  label,
  id,
  className = "",
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; id: string }) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <Etiqueta id={id} label={label} />
      <textarea id={id} rows={1} className={`min-h-10 max-h-[6lh] resize-none py-2 [field-sizing:content] ${control}`} {...props} />
    </div>
  );
}
