<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.svg">
    <img alt="RTX Spark Forge: three large models on one Windows laptop" src="docs/assets/banner-light.svg" width="100%">
  </picture>
</p>

<p align="center">
  English · <a href="README.fr.md">Français</a><br>
  <a href="#models">Models</a> ·
  <a href="#benchmarks">Benchmarks</a> ·
  <a href="#quality">Quality</a> ·
  <a href="#quickstart">Quickstart</a> ·
  <a href="#connect-your-agents">Agents</a> ·
  <a href="docs/HOW-IT-WORKS.md">How it works</a> ·
  <a href="docs/LIMITS.md">Limits</a>
</p>

A local LLM server for **NVIDIA RTX Spark laptops (N1X) under Windows 11 ARM64**. One engine build serves Qwen4-35B-A3B, Mistral 5 Nano (95B-A7B) and Muse Glimmer 1.5 30B; only the profile changes. The engine is [Basalt](https://github.com/jesdga95/basalt) at a pinned commit plus the patches in [`engine/`](engine), each with its author.

## Why

Coding agents on this laptop run into three walls:

1. **Memory bandwidth.** Writing a token reads gigabytes of weights at about 270 GB/s. The kernels here read fewer bytes, and check up to 64 copied tokens in one pass when an answer repeats a file.
2. **Several agents at once.** Each new tool result makes an agent wait for a read. Prompts are read in slices between the other agents' tokens, and waiting agents share one read.
3. **Windows on ARM.** Most recipes for this chip are for Linux on a DGX Spark. Everything here is built and measured on Windows ARM64.

## What's new

23 December 2026:

- Agents that start together read their shared prompt once: 16 agents wait 3 s instead of 40 ([figures](#agents-that-start-together)).
- Whole projects written by Mistral 5 Nano, judged by tests it never saw ([results](#real-projects)).
- When your agent reads a file with numbered lines or wrapped in JSON and then rewrites it, the server can now copy from it again, so the rewrite comes out up to three times faster ([figures](#files-read-through-a-tool)).

Earlier, 22 December 2026, against the previous build:

- Editing a file is 1.2 to 1.7 times faster ([table](#benchmarks)).
- Small tool results of waiting agents are read together. The wait for about 270 new tokens with 8 agents on Qwen4 went from 1.25 to 0.50 s; for about 210 with 6 agents on Nano, from 1.00 to 0.46 s.
- Mistral 5 Nano serves 16 clients at once instead of 6. Sixteen recorded agents finish in 76 s instead of 292: none loses its place and has its context read again.
- Mistral 5 Nano reads a 16K prompt 5 % faster: its recurrent state stays in the GPU's cache.
- Mistral 5 Nano skips the experts that weigh little: 5.7 % faster with one client, 4.3 % with six. It [changes some answers](#quality) and can be turned off.

## Models

One laptop: RTX Spark N1X, 128 GB of unified memory (64 for Windows, 64 for the GPU). One server holds one model at a time.

| Profile | Model | Pick it for | File on disk | Clients at once | Longest conversation |
|---|---|---|---:|---:|---:|
| `qwen4` | Qwen4-35B-A3B (Swift), 4-bit | speed, many agents | 32 GiB | 16 | 131,072 tokens |
| `mistral5-nano` | Mistral 5 Nano 95B-A7B, 4-bit | the largest model | 57 GiB | 16 | 131,072 tokens |
| `muse-glimmer-1.5` | Muse Glimmer 1.5 30B, 4-bit | the least memory | 18 GiB | 4 | 65,536 tokens |

The last two columns are the limits set in [profiles/](profiles).

## Benchmarks

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/benchmarks-dark.svg">
    <img alt="Speed of the three models before and after" src="docs/assets/benchmarks-light.svg" width="100%">
  </picture>
</p>

Tokens a second, all clients together, before → this version, temperature 0. "Before" is the previous build of this engine, on the same laptop the same day. Measured on 22 December 2026; CUDA 13.5.37, 100 W charger.

| | Qwen4-35B-A3B (Swift) | Mistral 5 Nano 95B | Muse Glimmer 1.5 30B |
|---|---:|---:|---:|
| Read a 16K prompt | 7,593 → **8,097** | 4,564 → **5,046** | 3,256 → 3,231 |
| Write free text, 1 client | 179 → 182 | 116 → 119 | 71 → 71 |
| Write free text, several | 300 → 293 (8) | 211 → 215 (6) | 102 → 100 (4) |
| Edit code, 1 client | 328 → **526** | 153 → **251** | 162 → **255** |
| Edit code, several | 804 → **1,110** (8) | 334 → **401** (6) | 202 → **342** (4) |
| Recorded agent turns | 34.3 → **30.9 s** (8) | 36.4 → **32.7 s** (6) | 30.7 → 30.8 s (4) |

The number of clients is in brackets. The spread between runs of one build is about 2 % with one client, 5 % with four and 10 % with eight, so a smaller gap means nothing.

- "Edit code" is an answer that copies most of a file it was given, the best case. The figure after the arrow is the higher of two runs; [the lower ones](docs/LIMITS.md#slower-or-unchanged) are up to 6 % below.
- Nano's 5,046 comes from a later session than the rest of the table.
- These figures were measured with Nano using all its experts.

### Files read through a tool

The engine writes fast when it can copy text it has already read. Agent tools break that copy: they number the lines of a file, or put it in JSON. The server now makes a clean copy of the file and the engine uses it **only to guess** what comes next. The model never reads it, and every guessed token is still checked. It is on by default; `--no-copy-sources` turns it off.

For you: asking an agent to change a file it just read takes less time, as long as the answer repeats much of that file. New code is not faster.

Whole files of 100 to 170 lines rewritten with one rename, one agent, tokens a second, 22 December build → with clean copies. Answer in plain text:

| File as the agent read it | Qwen4 (3 files) | Mistral 5 Nano (2 files) | Muse Glimmer (2 files) |
|---|---:|---:|---:|
| Raw | 453 → 429 | 428 → 418 | 365 → 388 |
| Numbered lines | 223 → **438** | | |
| JSON and numbered lines (Hermes format) | 230 → **431** | 198 → **420** | 123 → **368** |

Eight Qwen4 agents at once, Hermes format, from cold: 381 → **547** tokens a second in all.

Answer saved through a `write_file` tool call, two files, reading included. The last step lets the engine copy in wide steps inside a tool call too:

| | 22 December build | Clean copies | + wide copies in tool calls |
|---|---:|---:|---:|
| Qwen4 | 238 | 290 | **398** |
| Mistral 5 Nano | 147 | 158 | **344** |
| Muse Glimmer | | 140 | **253** |
| Qwen4, four agents | | 455 | **616** |

These are single A/B runs on one laptop, not the two alternated runs of the table above ([limits](docs/LIMITS.md#copies-from-files-read-through-tools)).

Agents such as Pi show the model the raw file, then save the answer through a tool. Mistral 5 Nano writes that call in JSON, where the copy did not match until now: 177 → **349** tokens a second (two files, temperature 0; 340 and 353 at temperatures 0 and 1 in a later session).

### Agents that start together

A team of agents usually shares one long system prompt: the rules, the contract, the project's files. Until now each agent read all of it. Now the first one reads it and the others copy its memory. Mistral 5 Nano, every agent started at the same instant, wait before the first word:

| Agents | Shared start | Before | Now |
|---:|---:|---:|---:|
| 8 | 4,900 tokens | 8.6–10.2 s | **1.6–2.7 s** |
| 16 | 11,400 tokens | 40.2 s | **3.3 s** |

To check that the copied memory is the right one, each agent had to find its own reference hidden in the shared text: 72 answers right out of 72, up to 37,600 tokens. Qwen4 could already do part of this.

### Real projects

Tokens a second are not a program that works. So we had Mistral 5 Nano write whole projects on the laptop, with [Pi](https://github.com/earendil-works/pi).

**A shop's API.** A larger model wrote the contract and 12 tasks, Nano wrote all the code. 34 acceptance tests, never shown to the model, judge the result.

| | 1: first try, 12 agents | 2: honest prompt, 12 agents | 3: shared types and new engine, 8 agents |
|---|---:|---:|---:|
| Time | 9 min 00 | 5 min 29 | **4 min 19** |
| Model calls | 323 | 73 | **51** |
| Tokens written | 112,000 | 69,000 | **57,000** |
| Hidden tests passed | **34 of 34** | 32 of 34 | **34 of 34** |

The biggest gain did not come from the engine. Our prompt promised the agents a terminal they did not have, so they read their own files again and again: 203 calls of 323. An honest prompt and a small `check` tool removed that. The two tests lost in the second run are one mistake: a shared type was missing from an agent's context, so the third run gives it to all of them. That run's code, the plan and the hidden tests are in [examples/coffee-api](examples/coffee-api).

**A coffee shop's website, one sentence as input.** Nano planned it, then 8 agents wrote it: catalogue, filters, product page, cart, subscription, checkout. Fourth version, after we turned each defect we saw into an automatic check: 3 min 40, one build error it repaired alone.

**More agents is not faster.** Nano writes 250 to 270 tokens a second in all, with 8 agents or 13. Above 8, each one just waits longer.

### Beside other projects

Their figures come from their own pages, on other machines and prompts: read this table as an order of magnitude, not a ranking.

| Mistral 5 Nano | Machine | Read | Write, 1 user | Write, several |
|---|---|---:|---:|---:|
| **RTX Spark Forge** (measured) | RTX Spark N1X, Windows | 5,046 | 119 | 215 (6) |
| [sojufx](https://github.com/sojufx/Mistral5-NemoChonk-Nano-NVFP4-DGX-Spark) (their figures) | DGX Spark, Linux | 4,540 | 87 | 200 (4) |
| [OXIL](https://github.com/zach0028/oxil) 2.5-bit (their figures) | M1 Max 64 GB, macOS | 206–223 | 54–57 | 84 (8) |
| [Nibbler](https://github.com/HelgeMagnusKeck/Nibbler) (measured here, without its unpublished 4-bit file) | RTX Spark N1X, Windows | 12–15 % faster than us | 26 % slower than us | |

## Quality

A faster kernel that changes the answers is a bug. There is one stated exception, the experts Nano skips. The models run at their publishers' sampling settings; the temperature 0 measurements are there to compare builds. The checks:

| Check | Result | Command |
|---|---|---|
| Same words as the previous build, temperature 0, one client, every expert | identical on the 9 reference answers, 3 a model | |
| Clean copies of read files, temperature 0 | plain-text answers identical; tool calls identical on Qwen4 and Muse, one character apart on one of Nano's four files | |
| 40 computed questions | Qwen4 40, Muse 40, Nano 39 with every expert and 36 to 37 when it skips some (the default) | `tools/check_answers.py` |
| 300 questions: math, knowledge, code run against tests, tool calls | Qwen4 280, Nano 276 | `tools/check_quality.py` |
| The same 300, Nano skipping experts | 278: 5 right answers lost, 7 gained, no loss detected | `tools/check_quality.py` |
| LiveCodeBench v6, Nano at low effort, the 168 problems graded by [an independent run](https://github.com/ErwanLorteau/mistral-5-nano-benchmarks) of Mistral's API | **87.5 %** here, 88.7 % for the API: no difference detected (p = 0.80) | |

Skipping experts is on by default: set `BASALT_MISTRAL5_ROUTE_MASS=0` to use them all. 300 questions cannot see a loss of a few points. What is not proven is in [**Limits**](docs/LIMITS.md).

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/architecture-dark.svg">
  <img alt="Agents call one server, which reads prompts and writes answers from the unified memory" src="docs/assets/architecture-light.svg" width="100%">
</picture>

Reading a prompt goes over the weights once for thousands of tokens, so arithmetic decides. Writing reads them again for every pass, so memory decides. The changes, and the ideas that gave nothing, are in [**How it works**](docs/HOW-IT-WORKS.md).

## Quickstart

You need an RTX Spark N1X, PowerShell 7, Git, [uv](https://docs.astral.sh/uv/), CUDA 13.5 (with `CUDA_PATH` set, or pass `-CudaRoot` to the build) and the Visual Studio Build Tools with the ARM64 C++ tools. The build takes about 5 minutes.

```powershell
git clone https://github.com/Albin0903/rtx-spark-forge-v2.git
cd rtx-spark-forge-v2
pwsh scripts/prepare_engine.ps1 -Destination C:/ai/basalt
pwsh scripts/build_basalt.ps1 -Source C:/ai/basalt
pwsh scripts/serve.ps1 qwen4 -Engine C:/ai/basalt -ModelsRoot C:/ai/models
```

Weights are not in this repository. Put the file of your profile under the models folder before `serve.ps1`:

| Profile | File under the models folder |
|---|---|
| `qwen4` | `swift-qwen4-basalt/Swift-Qwen4-35B-A3B-NVFP4.basalt`, from [ukisai](https://huggingface.co/ukisai/Swift-Qwen4-35B-A3B-Basalt) |
| `mistral5-nano` | `NemoChonk-Nano-95B-A7B-Preview-MXFP4-iq4nldense.basalt`, [converted](docs/HOW-IT-WORKS.md#the-mistral-5-nano-file) from [Mistral's release](https://huggingface.co/mistralai/NemoChonk-Nano-95B-A7B-Preview) |
| `muse-glimmer-1.5` | `Muse-Glimmer-1.5-30B-NVFP4.basalt`, from [jesdga](https://huggingface.co/jesdga/Muse-Glimmer-1.5-Basalt) |

The server then answers on `http://127.0.0.1:9950`, on this machine only.

## Connect your agents

The server speaks the OpenAI and the Anthropic API, without a key.

| Client | Setting |
|---|---|
| OpenAI-compatible (OpenCode, Cline, Aider, Pi…) | base URL `http://127.0.0.1:9950/v1`, any key |
| Claude Code | `$env:ANTHROPIC_BASE_URL = 'http://127.0.0.1:9950'; $env:ANTHROPIC_AUTH_TOKEN = 'local'` |

The model's name is the `alias` in its [profile](profiles). With one model loaded, the server also answers to any other name.

## Measure it yourself

Stop the server first: these tools start their own on the same port. They need Python 3.

```powershell
python tools/measure.py qwen4 --models-root C:/ai/models --engine C:/ai/basalt
python tools/agents.py qwen4 --models-root C:/ai/models --engine C:/ai/basalt --agents 4 8 --context 16384
python tools/check_quality.py mistral5-nano --models-root C:/ai/models --engine C:/ai/basalt
```

Give `--engine` twice to `measure.py` to compare two builds. `--trace` shows where the GPU's time goes; it needs NumPy and `tools\gputrace\build.bat` run once. `check_quality.py` downloads its public question sets once and runs the code the model wrote. Results from other N1X laptops are welcome: open a benchmark issue.

## Credits

The engine is Basalt, by Jesús Gulfo and its contributors. Several patches are open Basalt pull requests; each keeps its author. This page's layout follows [OXIL](https://github.com/zach0028/oxil), which does this work for Macs; no code of theirs is used. Everything borrowed is listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

This repository is under the [MIT licence](LICENSE), like Basalt, which the patches change.
