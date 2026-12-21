import { Field, FieldArea } from "@/components/ui/Field";
import type { LetterFields } from "@/lib/carta/tipos";
import { PanelSection } from "./PanelSection";

export function LetterFieldsSection({
  fields,
  onChange,
}: {
  fields: LetterFields;
  onChange: (patch: Partial<LetterFields>) => void;
}) {
  const campo = (k: keyof LetterFields) => ({
    value: fields[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ [k]: e.target.value }),
  });

  return (
    <PanelSection
      number="02"
      title="Datos de la carta"
      intro="Todos son opcionales. Los que dejes vacíos no aparecen en la hoja."
      collapsible
    >
      <div className="grid grid-cols-2 gap-x-6 gap-y-6">
        <Field id="ciudad" label="Ciudad" autoComplete="address-level2" {...campo("ciudad")} />
        <Field id="fecha" label="Fecha" type="date" {...campo("fecha")} suppressHydrationWarning />
        <FieldArea
          id="destinatario"
          label="Destinatario"
          className="col-span-2"
          placeholder={"Nombre y empresa\nCiudad"}
          {...campo("destinatario")}
        />
        <Field id="asunto" label="Asunto" className="col-span-2" placeholder="Se usa también en el nombre del archivo" {...campo("asunto")} />
        <Field id="firma" label="Firma" placeholder="Nombre" autoComplete="name" {...campo("firma")} />
        <Field id="cargo" label="Cargo" placeholder="Cargo" autoComplete="organization-title" {...campo("cargo")} />
      </div>
    </PanelSection>
  );
}
