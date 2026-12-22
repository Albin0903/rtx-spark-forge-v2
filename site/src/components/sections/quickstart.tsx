import { CodeBlock } from "@/components/shared/code-block";
import { Section } from "@/components/shared/section";
import { INSTALL_COMMANDS, MEASURE_COMMANDS, repoFile, SERVER_URL } from "@/config";
import type { Copy } from "@/content/types";

export function Quickstart({ copy }: { copy: Copy }) {
  const { start, hero, controls } = copy;

  return (
    <Section id="start" index={6} caption={start.caption} title={start.title} lead={start.need}>
      <CodeBlock label={hero.commands} code={INSTALL_COMMANDS} controls={controls} />
      <p className="mt-4 text-sm text-muted-foreground">{start.answers(SERVER_URL)}</p>
      <p className="mt-2 text-sm text-muted-foreground">
        {start.nanoFile}{" "}
        <a className="text-brand-text underline underline-offset-4" href={repoFile("docs/HOW-IT-WORKS.md#the-mistral-5-nano-file")}>
          {start.nanoLink}
        </a>
      </p>
      <h3 className="mt-12 mb-3 text-lg font-semibold">{start.measure}</h3>
      <CodeBlock label={start.measureCommands} code={MEASURE_COMMANDS} controls={controls} />
      <p className="mt-4 text-sm text-muted-foreground">{start.measureNote}</p>
    </Section>
  );
}
