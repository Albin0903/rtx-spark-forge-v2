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
    <img alt="Speed of Forge, Basalt 0.11.0 and Nibbler on the same chip" src="docs/assets/benchmarks-light.svg" width="100%">
  </picture>
</p>

<!-- engines -->

Tokens a second on the **same chip** (RTX Spark N1X, Windows 11 ARM64) with the **same prompts** for every engine. Bold is the best of each column; under 5 %, call it a tie. The Forge and Basalt 0.11.0 rows were measured on our laptop on 23 December 2026. The others were published by their authors or testers, on a Surface Laptop Ultra. Every row with its source, and the DGX Spark figures, is in [`docs/comparison.json`](docs/comparison.json).

### Qwen4-35B-A3B

[Nibbler's benchmark](https://github.com/HelgeMagnusKeck/Nibbler/blob/main/BENCHMARKS.md). With several clients, the figure is all of them together:

| | Code, 15 tasks | Prose, 6 tasks | 4 clients | 8 clients | Read 16K | Read 128K |
|---|---:|---:|---:|---:|---:|---:|
| **Forge** | 283 | 142 | 380 | 490 | 8,620 | 7,181 |
| Basalt 0.11.0 (measured here) | 234 | 136 | 363 | 493 | 7,793 | 7,306 |
| [Nibbler](https://github.com/HelgeMagnusKeck/Nibbler) 0.4.12 | **436** | **184** | **484** | **636** | **9,156** | **8,830** |
| Basalt 0.8.0 | 214 | 103 | 370 | 481 | 7,426 | 7,301 |
| llama.cpp b13358 | 64 | 48 | 138 | 134 | 2,584 | 2,279 |

Nibbler leads on Qwen4, and catching it is our [next work](#where-we-lose). On Basalt's own benchmark, one client:

| | Conversation | JSON | Prose | Read 16K | Read 64K |
|---|---:|---:|---:|---:|---:|
| **Forge** | 144 | 320 | 116 | **8,470** | **8,174** |
| Basalt 0.11.0 (measured here) | **151** | **325** | **116** | 8,298 | 7,658 |
| Basalt of 22 December, by [soka](https://hisoka.blog/basalt-main-vs-nosia-nano-mistral-5-nano-qwen4-muse-glimmer-benchmarks/) | 148 | 319 | 113 | 7,102 | 6,515 |

### Mistral 5 Nano 95B-A7B

| | Code, 15 tasks | Prose, 6 tasks | 4 clients | 8 clients | Read 16K | Read 128K |
|---|---:|---:|---:|---:|---:|---:|
| **Forge** | **150** | **133** | **209** | 276 | **4,961** | **4,588** |
| Basalt 0.11.0 (measured here) | 83 | 68 | 138 | 188 | 4,886 | 4,415 |
| [Nibbler](https://github.com/HelgeMagnusKeck/Nibbler-Mistral-5-Nano) 0.4.11 | 123 |  |  |  |  |  |
| Nibbler, unpublished weights |  |  |  | **332** |  | 4,501 |

| | Conversation | JSON | Prose | Read 16K | Read 64K |
|---|---:|---:|---:|---:|---:|
| **Forge** | **112** | **449** | **111** | **5,080** | **4,880** |
| Basalt 0.11.0 (measured here) | 75 | 360 | 74 | 4,842 | 4,604 |
| Basalt of 22 December, by [soka](https://hisoka.blog/basalt-main-vs-nosia-nano-mistral-5-nano-qwen4-muse-glimmer-benchmarks/) | 68 | 325 | 63 | 3,580 | 3,362 |

Forge writes with Nano's dense matrices in 4 bits; Basalt's official file keeps them in 8. The experts are the same. Part of the lead comes from that, and from the experts [Nano skips](#quality).

### Where we lose

- **Qwen4 against Nibbler**: writing with one client or eight, long prompts, and the first word of a short request (210 ms against 74).
- **Nano with eight clients**, against Nibbler with its unpublished file.
- **Reading on Nano is a tie at best**: on 22 December, on our laptop, Nibbler read another 16K prompt at 5,230 tokens a second.
- The Qwen4 rows use NVIDIA's official weights, the same as Basalt and Nibbler. The `qwen4` profile serves Swift, a fine-tuned version with the same layout.
- Nibbler's rows are the best of two runs, ours are one run. Basalt 0.8.0 and llama.cpp received the same request eight times, which flatters them.

To run the same thing: Nibbler's [`tools/appbench.py`](https://github.com/HelgeMagnusKeck/Nibbler/blob/main/tools/appbench.py) works against any local server.

<!-- /engines -->

<details>
<summary>Against our previous build, 22 December</summary>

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

</details>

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
