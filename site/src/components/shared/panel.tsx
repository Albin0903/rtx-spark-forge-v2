import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const CORNERS = [
  "-top-px -left-px border-t border-l",
  "-top-px -right-px border-t border-r",
  "-bottom-px -left-px border-b border-l",
  "-bottom-px -right-px border-b border-r",
];

/** A hairline box with small corner marks. */
export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("relative min-w-0 border bg-card p-5 sm:p-6", className)}>
      {CORNERS.map((corner) => (
        <span key={corner} aria-hidden="true" className={cn("absolute size-2 border-brand", corner)} />
      ))}
      {children}
    </div>
  );
}
