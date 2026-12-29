import { ArrowUpRight, Check, Copy as CopyIcon, RotateCcw } from "lucide-preact";
import { useState } from "preact/hooks";
import type { Copy } from "./content/en";

export interface Props { copy: Copy }

/** The arrow is glued to the last word, so it never wraps alone. */
export function Out({ href, children }: { href: string; children: string }) {
  const last = children.lastIndexOf(" ") + 1;
  return <a className="out" href={href}>{children.slice(0, last)}<span>{children.slice(last)}<ArrowUpRight aria-hidden="true" /></span></a>;
}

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
      <pre tabIndex={0} role="group" aria-label={label}>{text}</pre>
    </div>
  );
}
