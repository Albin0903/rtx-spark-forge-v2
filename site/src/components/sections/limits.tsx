import { DataTable } from "@/components/shared/data-table";
import { Panel } from "@/components/shared/panel";
import { Section } from "@/components/shared/section";
import { repoFile } from "@/config";
import type { Copy } from "@/content/types";

export function Limits({ copy }: { copy: Copy }) {
  const { limits } = copy;

  return (
    <Section id="limits" index={4} caption={limits.caption} title={limits.title} lead={limits.lead}>
      <DataTable
        label={limits.checksTitle}
        head={[limits.check, limits.outcome]}
        rows={limits.checks.map(([check, outcome, tool]) => [
          <>
            {check}
            {tool && <code className="mt-1 block font-mono text-xs text-muted-foreground">{tool}</code>}
          </>,
          outcome,
        ])}
      />
      <div className="mt-10 grid gap-4 lg:grid-cols-3">
        {limits.groups.map((group) => (
          <Panel key={group.title}>
            <h3 className="font-semibold">{group.title}</h3>
            <ul className="mt-2 divide-y">
              {group.items.map((item) => (
                <li key={item} className="py-3 text-sm leading-6 text-muted-foreground">
                  {item}
                </li>
              ))}
            </ul>
          </Panel>
        ))}
      </div>
      <h3 className="mt-10 text-lg font-semibold">{limits.evidenceTitle}</h3>
      <dl className="mt-3 grid gap-4 md:grid-cols-3">
        {limits.evidence.map((level) => (
          <div key={level.title} className="border-l-2 border-brand pl-3">
            <dt className="caption-mono">{level.title}</dt>
            <dd className="mt-1 text-sm text-muted-foreground">{level.body}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 max-w-3xl text-sm text-muted-foreground">{limits.machine}</p>
      <a className="mt-3 inline-block text-sm text-brand-text underline underline-offset-4" href={repoFile("docs/LIMITS.md")}>
        {limits.full}
      </a>
    </Section>
  );
}
