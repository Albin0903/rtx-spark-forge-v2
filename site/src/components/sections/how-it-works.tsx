import { DataTable } from "@/components/shared/data-table";
import { Panel } from "@/components/shared/panel";
import { Section } from "@/components/shared/section";
import { LINKS, repoFile } from "@/config";
import type { Copy, Titled } from "@/content/types";
import { FlowDiagram } from "./flow-diagram";

export function HowItWorks({ copy }: { copy: Copy }) {
  const { how } = copy;

  return (
    <Section id="how" index={3} caption={how.caption} title={how.title} lead={how.lead}>
      <FlowDiagram diagram={how.diagram} />
      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <Changes title={how.writingTitle} items={how.writing} />
        <Changes title={how.readingTitle} items={how.reading} />
      </div>
      <Panel className="mt-4">
        <h3 className="text-sm font-semibold">{how.fewer.title}</h3>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">{how.fewer.body}</p>
      </Panel>
      <h3 className="mt-12 mb-3 text-lg font-semibold">{how.triedTitle}</h3>
      <DataTable label={how.triedTitle} head={[how.idea, how.result]} rows={how.tried} />
      <p className="mt-4 flex flex-wrap gap-x-4 text-sm">
        <a className="text-brand-text underline underline-offset-4" href={repoFile("docs/HOW-IT-WORKS.md")}>
          HOW-IT-WORKS.md
        </a>
        <a className="text-brand-text underline underline-offset-4" href={LINKS.sparkles}>
          Sparkles
        </a>
        <a className="text-brand-text underline underline-offset-4" href={LINKS.sojufx}>
          sojufx
        </a>
      </p>
    </Section>
  );
}

function Changes({ title, items }: { title: string; items: Titled[] }) {
  return (
    <Panel>
      <h3 className="caption-mono text-brand-text">{title}</h3>
      <dl className="mt-2 divide-y">
        {items.map((item) => (
          <div key={item.title} className="py-4">
            <dt className="text-sm font-semibold">{item.title}</dt>
            <dd className="mt-1 text-sm leading-6 text-muted-foreground">{item.body}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}
