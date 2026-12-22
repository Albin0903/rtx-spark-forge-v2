import type { Copy } from "@/content/types";
import { cn } from "@/lib/utils";

/** Agents → server → the two paths → memory, stacked on narrow screens and in a row on wide ones. */
export function FlowDiagram({ diagram }: { diagram: Copy["how"]["diagram"] }) {
  return (
    <figure aria-label={diagram.label}>
      <div className="flex flex-col items-stretch md:flex-row md:items-center">
        <Node title={diagram.agents} />
        <Link label={diagram.api} />
        <Node title={diagram.server} accent />
        <Link />
        <div className="grid grid-cols-2 gap-2 md:grid-cols-1">
          <Node title={diagram.read} detail={diagram.readBy} />
          <Node title={diagram.write} detail={diagram.writeBy} />
        </div>
        <Link />
        <Node title={diagram.memory} detail={diagram.memoryBy} />
      </div>
    </figure>
  );
}

function Node({ title, detail, accent }: { title: string; detail?: string; accent?: boolean }) {
  return (
    <div className={cn("flex-1 border bg-card p-4 text-center", accent && "border-brand")}>
      <p className="text-sm font-semibold">{title}</p>
      {detail && <p className="mt-1 font-mono text-xs text-muted-foreground">{detail}</p>}
    </div>
  );
}

function Link({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 md:min-w-10 md:flex-col md:gap-1 md:px-1">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-8 rotate-90 text-brand md:rotate-0">
        <path d="M2 12h19m-6-6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      {label && <span className="max-w-28 font-mono text-[0.7rem] text-muted-foreground md:text-center">{label}</span>}
    </div>
  );
}
