import { Panel } from "@/components/shared/panel";
import { Section } from "@/components/shared/section";
import type { Copy } from "@/content/types";

export function Why({ copy }: { copy: Copy }) {
  const { why } = copy;

  return (
    <Section id="why" index={1} caption={why.caption} title={why.title}>
      <ol className="grid gap-4 md:grid-cols-3">
        {why.walls.map((wall, i) => (
          <li key={wall.title} className="flex">
            <Panel className="w-full">
              <p aria-hidden="true" className="font-mono text-3xl text-brand-text">
                {i + 1}
              </p>
              <h3 className="mt-6 font-semibold">{wall.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{wall.body}</p>
            </Panel>
          </li>
        ))}
      </ol>
    </Section>
  );
}
