import { Section } from "@/components/shared/section";
import { LINKS, repoFile } from "@/config";
import type { Copy } from "@/content/types";

export function Credits({ copy }: { copy: Copy }) {
  const { credits } = copy;
  const links = [
    ["Basalt", LINKS.basalt],
    ["OXIL", LINKS.oxil],
    ["THIRD_PARTY_NOTICES.md", repoFile("THIRD_PARTY_NOTICES.md")],
  ];

  return (
    <Section id="credits" index={8} caption={credits.caption} title={credits.title}>
      <div className="max-w-3xl space-y-3 text-muted-foreground">
        <p>{credits.basalt}</p>
        <p>{credits.oxil}</p>
        <p>{credits.notices}</p>
        <p>{credits.licence}</p>
      </div>
      <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
        {links.map(([name, href]) => (
          <li key={name}>
            <a className="text-brand-text underline underline-offset-4" href={href}>
              {name}
            </a>
          </li>
        ))}
      </ul>
    </Section>
  );
}
