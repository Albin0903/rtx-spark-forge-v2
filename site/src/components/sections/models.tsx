import { Panel } from "@/components/shared/panel";
import { Section } from "@/components/shared/section";
import type { Copy } from "@/content/types";
import { formatNumber } from "@/lib/format";

export function Models({ copy }: { copy: Copy }) {
  const { models, locale } = copy;

  return (
    <Section id="models" index={5} caption={models.caption} title={models.title}>
      <ul className="grid gap-4 lg:grid-cols-3">
        {models.items.map((model) => (
          <li key={model.profile} className="flex min-w-0">
            <Panel className="flex w-full flex-col">
              <p className="caption-mono text-brand-text">{model.pick}</p>
              <h3 className="mt-3 text-lg font-semibold">{model.name}</h3>
              <dl className="mt-4 space-y-1 text-sm">
                {[
                  [models.size, model.size],
                  [models.clients, formatNumber(model.clients, locale)],
                  [models.context, formatNumber(model.context, locale)],
                ].map(([term, value]) => (
                  <div key={term} className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">{term}</dt>
                    <dd className="font-mono whitespace-nowrap">{value}</dd>
                  </div>
                ))}
              </dl>
              <dl className="mt-5 space-y-3 border-t pt-4 text-sm">
                <div>
                  <dt className="caption-mono text-muted-foreground">{models.profile}</dt>
                  <dd className="mt-1 font-mono text-xs">{model.profile}</dd>
                </div>
                <div>
                  <dt className="caption-mono text-muted-foreground">{models.file}</dt>
                  <dd className="mt-1 font-mono text-xs wrap-anywhere">{model.file}</dd>
                </div>
                <div>
                  <dt className="caption-mono text-muted-foreground">{models.source}</dt>
                  <dd className="mt-1">
                    <a className="text-brand-text underline underline-offset-4" href={model.href}>
                      {model.from}
                    </a>
                  </dd>
                </div>
              </dl>
            </Panel>
          </li>
        ))}
      </ul>
      <p className="mt-4 max-w-3xl text-sm text-muted-foreground">{models.limitsNote}</p>
    </Section>
  );
}
