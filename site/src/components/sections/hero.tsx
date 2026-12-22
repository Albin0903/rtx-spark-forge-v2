import { CodeBlock } from "@/components/shared/code-block";
import { Panel } from "@/components/shared/panel";
import { INSTALL_COMMANDS } from "@/config";
import type { Copy } from "@/content/types";
import { bestRow, charts } from "@/data/results";
import { formatNumber } from "@/lib/format";

export function Hero({ copy }: { copy: Copy }) {
  const { hero, bench, locale } = copy;

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
      <div className="grid items-start gap-10 lg:grid-cols-2">
        <div>
          <p className="caption-mono text-brand-text">{hero.caption}</p>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight text-balance sm:text-6xl">{hero.title}</h1>
          <p className="mt-6 max-w-xl text-pretty text-muted-foreground">{hero.lead}</p>
          <a href="#bench" className="mt-6 inline-block text-brand-text underline underline-offset-4">
            {hero.seeBench}
          </a>
        </div>
        <div className="min-w-0">
          <CodeBlock label={hero.commands} code={INSTALL_COMMANDS} controls={copy.controls} />
          <p className="mt-3 text-sm text-muted-foreground">{hero.requirements}</p>
        </div>
      </div>
      <ul aria-label={hero.figures} className="mt-14 grid gap-4 md:grid-cols-3">
        {charts.map((chart) => {
          const row = bestRow(chart);
          return (
            <li key={chart.title} className="flex">
              <Panel className="w-full">
                <p className="caption-mono text-muted-foreground">{bench.titles[chart.title] ?? chart.title}</p>
                <p className="mt-4 text-4xl font-semibold lg:text-5xl tracking-tight">
                  {formatNumber(row.after, locale)}
                  <span className="ml-2 font-mono text-sm font-normal text-muted-foreground">{chart.unit}</span>
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {row.model} · {hero.before} {formatNumber(row.before, locale)}
                </p>
              </Panel>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
