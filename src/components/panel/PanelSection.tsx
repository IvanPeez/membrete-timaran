import type { ReactNode } from "react";

type Props = {
  number: string;
  title: string;
  intro?: string;
  children: ReactNode;
  /** Se puede plegar (se usa <details> nativo). */
  collapsible?: boolean;
};

function Heading({ number, title }: { number: string; title: string }) {
  return (
    <span className="flex items-baseline gap-3">
      <span className="font-mono text-xs text-primary">{number} —</span>
      <span className="text-lg font-light tracking-title text-fg">{title}</span>
    </span>
  );
}

export function PanelSection({ number, title, intro, children, collapsible = false }: Props) {
  const introNode = intro ? <p className="mt-2 max-w-prose text-sm text-fg-soft">{intro}</p> : null;

  if (collapsible) {
    return (
      <details open className="group border-t border-border px-6 py-8 first:border-t-0 lg:px-8" data-intro={Number(number)}>
        <summary className="-my-2 flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-2 [&::-webkit-details-marker]:hidden">
          <h2>
            <Heading number={number} title={title} />
          </h2>
          <span className="text-xs text-muted group-open:hidden" aria-hidden>Mostrar</span>
          <span className="hidden text-xs text-muted group-open:inline" aria-hidden>Ocultar</span>
        </summary>
        {introNode}
        <div className="mt-6">{children}</div>
      </details>
    );
  }

  return (
    <section className="border-t border-border px-6 py-8 first:border-t-0 lg:px-8" data-intro={Number(number)}>
      <h2>
        <Heading number={number} title={title} />
      </h2>
      {introNode}
      <div className="mt-6">{children}</div>
    </section>
  );
}
