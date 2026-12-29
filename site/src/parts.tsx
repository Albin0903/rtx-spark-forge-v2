import { ArrowUpRight, Check, Copy as CopyIcon, RotateCcw } from "lucide-react";
import { useState } from "react";
import type { Copy } from "./content/en";

export interface Props { copy: Copy }

export const Out = ({ href, children }: { href: string; children: string }) => (
  <a className="out" href={href}>{children}<ArrowUpRight aria-hidden="true" /></a>
);

/** A headline on two lines, the second one pushed to the right. */
export const Stagger = ({ lines }: { lines: string[] }) => (
  <h2 className="stagger">{lines.map((line) => <span key={line}>{line} </span>)}</h2>
);

export const Replay = ({ copy, onClick }: Props & { onClick: () => void }) => (
  <button className="quiet" onClick={onClick}><RotateCcw aria-hidden="true" />{copy.controls.replay}</button>
);

export function Code({ label, text, copy }: Props & { label: string; text: string }) {
  const [state, setState] = useState<"copy" | "copied" | "failed">("copy");
  const onCopy = async () => {
    setState(await navigator.clipboard.writeText(text).then(() => "copied" as const, () => "failed" as const));
    setTimeout(() => setState("copy"), 2500);
  };
  return (
    <div className="code">
      <div>
        <span>{label}</span>
        <button className="quiet" onClick={onCopy}>
          {state === "copied" ? <Check aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
          <span aria-live="polite">{copy.controls[state]}</span>
        </button>
      </div>
      <pre tabIndex={0} aria-label={label}>{text}</pre>
    </div>
  );
}
