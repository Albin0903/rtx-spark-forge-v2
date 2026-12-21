# RTX Spark Forge

[Français](README.fr.md)

One [Basalt](https://github.com/jesdga95/basalt) build for three local models on an **NVIDIA RTX Spark N1X laptop under Windows 11 ARM64**: Qwen4-35B-A3B, Mistral 5 Nano (95B-A7B) and Muse Glimmer 1.5 30B. The engine is upstream Basalt at a pinned commit plus a short series of patches; the models differ only by their profile.

- [`engine/`](engine): the pinned commit and the patches, each with its author.
- [`profiles/`](profiles): one server configuration a model.
- [`scripts/`](scripts): prepare, build and serve the engine; check this repository.
- [`tools/`](tools): compare two builds, see where the GPU's time goes, check that answers stay right.

## Results

Measured on 22 December 2026 on a Lenovo laptop with an RTX Spark N1X (128 GB of unified memory), Windows 11 ARM64, CUDA 13.5.37, with `tools/measure.py`: the two builds in A B B A order on the same prompts, greedy, 320 tokens an answer. The base is our previous build of each model: Basalt 0.10.0 with an earlier set of patches. Decode is the total of all clients in tokens a second.

| Mistral 5 Nano, MXFP4 experts, IQ4_NL dense | Before | This build | |
|---|---:|---:|---:|
| 16K prompt | 3274 | 3307 | +1 % |
| 1 client | 96.5 | 104.4 | **+8 %** |
| 4 clients | 120.5 | 156.0 | **+29 %** |
| 6 clients | 138.6 | 192.0 | **+39 %** |

| Other models, NVFP4 | 16K prompt | 1 client | 4 clients | 8 clients |
|---|---:|---:|---:|---:|
| Qwen4-35B-A3B (Swift) | 7668 (+0.4 %) | 170 (−0.6 %) | 205 (−1.1 %) | 283 (−1.3 %) |
| Muse Glimmer 1.5 30B | 3213 (**+4.5 %**) | 42.2 (+0.7 %) | 104.9 (−0.3 %) | |

Changes of about 1 % are noise: Qwen4 did not get faster. `tools/check_answers.py` (40 questions with a computed answer) gives 40/40 for Mistral 5 Nano and for Qwen4, and 37/40 for Muse Glimmer 1.5; Muse misses the same three long-context questions with the previous build.

## What made the difference

Decoding is limited by memory bandwidth, about 266 to 275 GB/s measured on this machine, so the gains come from reading fewer bytes a token. The kernel table of `tools/measure.py --trace` showed two places in Mistral 5 Nano that read too many:

- **The experts' down projection.** After ReLU² most of its inputs are zero. Basalt has a kernel that reads only the columns in use, but it needed a layout prepared by a CPU with AVX-512, so it never ran on ARM64. The GPU now prepares that layout itself at load, in 0.6 s: 386 µs a layer become 107 µs with four clients.
- **The IQ4_NL dense products.** The matrix was read again for every group of columns. A tensor-core kernel now reads it once for up to 32: 1.3 times faster at 8 columns, 4.3 times at 32.

What remains at the top of the table runs at about 265 GB/s, the ceiling. Tried without a gain, and left out: a single CUDA stream, and preparing CUDA graphs ahead.

## Use

Needs PowerShell 7, Git, [uv](https://docs.astral.sh/uv/), CUDA 13.5 and the Visual Studio Build Tools with the ARM64 C++ tools.

```powershell
pwsh scripts/prepare_engine.ps1 -Destination C:/ai/basalt
pwsh scripts/build_basalt.ps1 -Source C:/ai/basalt
pwsh scripts/serve.ps1 qwen4 -Engine C:/ai/basalt -ModelsRoot C:/ai/models
```

The server speaks the OpenAI API on `http://127.0.0.1:9950/v1`. Weights are not in this repository; the profiles expect these files:

| Profile | File under the models folder | From |
|---|---|---|
| `qwen4` | `swift-qwen4-basalt/Swift-Qwen4-35B-A3B-NVFP4.basalt` | [ukisai/Swift-Qwen4-35B-A3B-Basalt](https://huggingface.co/ukisai/Swift-Qwen4-35B-A3B-Basalt) |
| `mistral5-nano` | `NemoChonk-Nano-95B-A7B-Preview-MXFP4-iq4nldense.basalt` | converted from [Mistral's release](https://huggingface.co/mistralai/NemoChonk-Nano-95B-A7B-Preview) with the engine's `tools/convert/convert.py --dense-q IQ4_NL` |
| `muse-glimmer-1.5` | `Muse-Glimmer-1.5-30B-NVFP4.basalt` | [jesdga/Muse-Glimmer-1.5-Basalt](https://huggingface.co/jesdga/Muse-Glimmer-1.5-Basalt), or converted with `convert.py` |

Compare two builds, then see the kernels of one (build `tools/gputrace/build.bat` once first):

```powershell
python tools/measure.py mistral5-nano --models-root C:/ai/models --engine C:/ai/basalt-old --engine C:/ai/basalt
python tools/measure.py mistral5-nano --models-root C:/ai/models --engine C:/ai/basalt --trace
```

## Credits

The engine is Basalt, by Jesús Gulfo and its contributors. Eight of the patches are open Basalt pull requests by @eeeaaalo, @ParachutePeople, @rezin77, @aleka07, @Noir-Lime, @M4trixm4n and @bibo242, and the GGML dense support started from @flakeforever's. Details in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

No licence has been chosen yet for this repository's own scripts. The patches change Basalt, which is under the MIT licence.
