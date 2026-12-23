# Limits

What this repository claims, how it knows, and what it does not know. If a number elsewhere in the repository says more than this page, this page is right.

## Levels of evidence

| Level | Meaning |
|---|---|
| **Measured** | two alternated runs on the machine below, same prompts, raw output kept |
| **Checked** | run and correct, but not timed or timed once |
| **Their figures** | copied from another project's page, not reproduced here |

One machine: Lenovo laptop, RTX Spark N1X, 128 GB (64 for Windows, 64 for the GPU), Windows 11 ARM64, driver 621.47, CUDA 13.5.37, 100 W charger. Another N1X laptop may differ.

## Not proven

- **Quality.** The answer checks catch a broken kernel, not a slow drift. 300 questions cannot see a loss of a few points. The distance to the original BF16 weights has not been measured here. The closest check is LiveCodeBench: on the 168 problems graded by [an independent run of Mistral's API](https://github.com/ErwanLorteau/mistral-5-nano-benchmarks), Nano gets 87.5 % here and 88.7 % there (9 problems lost, 7 gained, p = 0.80). One run, answers cut at 32,768 tokens here and 65,536 there.
- **Fewer experts (Nano).** It changes some answers. On 300 questions it got 278 right against 276 with every expert (5 right answers lost, 7 gained): a gap chance explains. On the 40 computed questions it does worse: 36 or 37 right against 39, on this build and on the two before it. LiveCodeBench, larger, says the opposite: 84.0 % of 175 problems against 78.9 % with every expert, one run each, a gap chance could still explain (p = 0.08). So it stays on by default; `BASALT_MISTRAL5_ROUTE_MASS=0` turns it off. The speed tables of the README were measured without it.
- **Several clients.** Answers are not the same word for word when several clients share a pass: rounding depends on who is beside whom. This is true before and after the patches.
- **Agent work.** The recorded turns replay real files and lengths, not a whole task to its end. The whole projects of the README ran once per version: temperature 1, so another run gives other code, and the three API runs differ by the engine, the agents' prompt and their number at once.
- **Agents that start together.** One or two runs for each figure. Free answers vary a little between runs, on the old build too, because rounding depends on who shares the pass; the check was 72 questions with one right answer each, all right.
- **Power.** The 100 W charger may hold the chip back; no run with a stronger one.
- **Context.** Muse is served with 65K tokens a client. Nano's limit is now 131K: checked with 16 clients on 42,000 tokens each, not with one conversation that fills it. Sixteen Nano clients with 52K tokens each ran without an error, once: about 3 minutes to read them all, then 2.5 s of wait on the next turn.
- **Sixteen agents on Nano.** The 76 s against 292 come from one run of each setting.

## Copies from files read through tools

- **Only existing text.** The gain comes from repeating a file the agent has read. New code is not faster, and a file read raw gains nothing in a plain-text answer (453 → 429 tokens a second on Qwen4, within the noise).
- **What was timed.** Whole-file rewrites with one rename, 100 to 170 lines, two or three files, temperature 0, one A/B run each on one laptop: checked, not measured in the sense of the table above. Small edits have not been measured.
- **Same answers.** Plain-text answers were identical. Inside tool calls, Qwen4 and Muse matched; Nano matched on three files of four and differed by one character on the fourth. One Muse request reached the 3,500-token limit without a call, on both builds.
- **Bounds.** The clean copy is limited to 32,768 tokens a request, and images are left out.
- **Muse and dates.** Its template writes today's date in the prompt, so compare two builds on the same day.

## Slower or unchanged

- Free text gains nothing from the last version: it is already at the memory's limit.
- "Edit code" is the best case, an answer that copies its input. New code gains far less. The README gives the higher of the two runs after the change; the lower ones were 515 and 1,102 (Qwen4), 243 and 379 (Nano), 252 (Muse, one client).
- Muse Glimmer 1.5 reads prompts no faster than before.

## Known faults

- Nano and Muse can spend their whole answer thinking on an open question; the profiles cap it at 2,048 tokens.
- A Nano prompt read right after another one of the same length may not reuse its beginning, unless the shared part is in the system prompt.
