import { Check, Copy as CopyIcon } from "lucide-react";
import { Fragment, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Copy } from "@/content/types";
import { copyText } from "@/lib/clipboard";
import { Panel } from "./panel";

interface Props {
  label: string;
  code: string;
  controls: Copy["controls"];
}

export function CodeBlock({ label, code, controls }: Props) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2500);
    return () => clearTimeout(timer);
  }, [state]);

  const copy = async () => setState((await copyText(code)) ? "copied" : "failed");

  const text = { idle: controls.copy, copied: controls.copied, failed: controls.copyFailed }[state];

  return (
    <Panel className="p-0 sm:p-0">
      <div className="flex items-center justify-between gap-3 border-b px-4 py-2">
        <span className="caption-mono text-muted-foreground">{label}</span>
        <Button variant="outline" size="sm" onClick={copy}>
          {state === "copied" ? <Check aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
          <span aria-live="polite">{text}</span>
        </Button>
      </div>
      <pre aria-label={label} className="p-4 font-mono text-[0.8rem] leading-6 whitespace-normal wrap-anywhere">
        <code>
          {code.split("\n").map((line) => (
            <span key={line} className="block pl-4 -indent-4">
              {/* A word only breaks when it is wider than the whole line, so "-Engine" stays whole. */}
              {line.split(" ").map((word, i) => (
                <Fragment key={i}>
                  <span className="inline-block max-w-full indent-0">{word}</span>{" "}
                </Fragment>
              ))}
            </span>
          ))}
        </code>
      </pre>
    </Panel>
  );
}
