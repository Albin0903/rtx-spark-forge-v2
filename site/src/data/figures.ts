// Every figure comes from docs/*.json, and only rows measured on our own laptop are drawn.
import comparison from "../../../docs/comparison.json";
import results from "../../../docs/results.json";
import code from "./lru-cache.ts.txt?raw";
import lengths from "./token-lengths.json";

export type ModelId = "qwen4" | "nano";

export const models = [
  { id: "qwen4", name: "Qwen4 35B", size: 32, clients: 16, context: 131072, href: "https://huggingface.co/ukisai/Swift-Qwen4-35B-A3B-Basalt" },
  { id: "nano", name: "Mistral 5 Nano 95B", size: 57, clients: 16, context: 131072, href: "https://huggingface.co/mistralai/NemoChonk-Nano-95B-A7B-Preview" },
  { id: "muse", name: "Muse Glimmer 1.5 30B", size: 18, clients: 4, context: 65536, href: "https://huggingface.co/jesdga/Muse-Glimmer-1.5-Basalt" },
] as const;

const TESTS = [
  { id: "code", text: "code, mean of 15 tasks", clients: 1, prompt: null },
  { id: "prose", text: "prose, mean of 6 tasks", clients: 1, prompt: null },
  { id: "four", text: "new code, all clients together", clients: 4, prompt: null },
  { id: "eight", text: "new code, all clients together", clients: 8, prompt: null },
  { id: "read16", text: "source code", clients: 1, prompt: 16384 },
  { id: "read128", text: "source code", clients: 1, prompt: 131072 },
] as const;

const BASELINE = "0.11.0";
export const measuredOn = comparison.updated;

export function duels(model: ModelId) {
  return TESTS.map((test) => {
    const rate = (engine: string, version?: string) => {
      const row = comparison.rows.find((r) =>
        r.model === model && r.engine === engine && (!version || r.version === version) && !("variant" in r && r.variant) &&
        r.source === "measured here" && r.bench === "nibbler-app" && r.text === test.text && r.clients === test.clients && r.prompt_tokens === test.prompt);
      if (row?.tokens_per_second == null) throw new Error(`docs/comparison.json: no ${engine} figure for ${model}, ${test.id}`);
      return row.tokens_per_second;
    };
    const forge = rate("Forge");
    const basalt = rate("Basalt", BASELINE);
    return { id: test.id, forge, basalt, ratio: forge / basalt - 1 };
  });
}
export type Duel = ReturnType<typeof duels>[number];

/** Under 5 % the README calls it a tie: two runs of one engine differ by as much. */
export const isTie = (duel: Duel) => Math.abs(duel.ratio) < 0.05;

export const sharedStart = results.shared_start;

export const rewrites = results.copy_sources.text_reply_one_agent.rows
  .filter((row) => row[1] === "hermes")
  .map(([model, , before, now]) => ({ model: String(model), before: Number(before), now: Number(now) }));

/** A fixed file cut into each model's real tokens, computed once from its tokenizer. */
export const sample = code.replaceAll("\r\n", "\n").trim();
export const tokenEnds = (model: ModelId) => {
  let end = 0;
  return [0, ...lengths[model].map((size) => (end += size))];
};
