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

- **Quality.** The answer checks catch a broken kernel, not a slow drift. 300 questions cannot see a loss of a few points. The distance to the original BF16 weights has not been measured here.
- **Fewer experts (Nano).** It changes some answers. On 300 questions it got 278 right against 276 with every expert (5 right answers lost, 7 gained): a gap chance explains. It is on by default; `BASALT_MISTRAL5_ROUTE_MASS=0` turns it off. The speed tables of the README were measured without it.
- **Several clients.** Answers are not the same word for word when several clients share a pass: rounding depends on who is beside whom. This is true before and after the patches.
- **Agent work.** The recorded turns replay real files and lengths, not a whole task to its end.
- **Power.** The 100 W charger may hold the chip back; no run with a stronger one.
- **Context.** Nano and Muse are served with 65K tokens a client. More is not tested here. Sixteen Nano clients with 52K tokens each ran without an error, once: about 3 minutes to read them all, then 2.5 s of wait on the next turn.
- **Sixteen agents on Nano.** The 76 s against 292 come from one run of each setting.

## Slower or unchanged

- Free text gains nothing from the last version: it is already at the memory's limit.
- "Edit code" is the best case, an answer that copies its input. New code gains far less. The README gives the higher of the two runs after the change; the lower ones were 515 and 1,102 (Qwen4), 243 and 379 (Nano), 252 (Muse, one client).
- Muse Glimmer 1.5 reads prompts no faster than before.

## Known faults

- Nano and Muse can spend their whole answer thinking on an open question; the profiles cap it at 2,048 tokens.
- A Nano prompt read right after another one of the same length may not reuse its beginning, unless the shared part is in the system prompt.
