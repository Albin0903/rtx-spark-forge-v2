import { DataTable } from "@/components/shared/data-table";
import { Section } from "@/components/shared/section";
import { CLAUDE_CODE_ENV, SERVER_URL } from "@/config";
import type { Copy } from "@/content/types";

export function Agents({ copy }: { copy: Copy }) {
  const { agents } = copy;
  const code = (text: string) => <code className="mt-1 block font-mono text-xs text-foreground">{text}</code>;

  return (
    <Section id="agents" index={7} caption={agents.caption} title={agents.title} lead={agents.lead}>
      <DataTable
        label={agents.title}
        head={[agents.client, agents.setting]}
        rows={[
          [
            agents.openai,
            <>
              {agents.openaiSetting}
              {code(`${SERVER_URL}/v1`)}
            </>,
          ],
          [
            "Claude Code",
            <>
              {agents.claudeSetting}
              {code(CLAUDE_CODE_ENV)}
            </>,
          ],
        ]}
      />
      <p className="mt-4 text-sm text-muted-foreground">{agents.alias}</p>
    </Section>
  );
}
