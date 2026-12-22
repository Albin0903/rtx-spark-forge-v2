import type { ReactNode } from "react";

interface Props {
  id: string;
  index: number;
  caption: string;
  title: string;
  lead?: string;
  children: ReactNode;
}

export function Section({ id, index, caption, title, lead, children }: Props) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <p className="caption-mono text-muted-foreground">
          <span className="text-brand-text">{String(index).padStart(2, "0")}</span> / {caption}
        </p>
        <h2 id={`${id}-title`} className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          {title}
        </h2>
        {lead && <p className="mt-4 max-w-2xl text-pretty text-muted-foreground">{lead}</p>}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}
