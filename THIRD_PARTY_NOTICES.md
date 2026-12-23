# Third-party work

Being listed here does not mean that an author endorses this repository.

## Engine

**[Basalt](https://github.com/jesdga95/basalt)**, copyright (c) 2026 Jesús Gulfo and contributors, MIT licence. `engine/patches` changes its files, and its `LICENSE` and `THIRD_PARTY_LICENSES` apply to a prepared engine. Each patch names its author:

| Patch | Basalt pull request | Author |
|---|---|---|
| 0001 | [#3687](https://github.com/jesdga95/basalt/pull/3687) | @ParachutePeople |
| 0002 | [#3438](https://github.com/jesdga95/basalt/pull/3438) | @rezin77 |
| 0003 | [#2322](https://github.com/jesdga95/basalt/pull/2322) | @aleka07 |
| 0004 | [#3376](https://github.com/jesdga95/basalt/pull/3376) | @Noir-Lime |
| 0005 | [#3749](https://github.com/jesdga95/basalt/pull/3749) | @M4trixm4n |
| 0006 to 0010, 0012 | | this repository |
| 0011 | from [#3135](https://github.com/jesdga95/basalt/pull/3135) | @flakeforever, extended here |
| 0013 | [#3961](https://github.com/jesdga95/basalt/pull/3961) | @ArtyomITA |
| 0014 | [#3095](https://github.com/jesdga95/basalt/pull/3095) | @Keven-Crick |
| 0015 | [#3095](https://github.com/jesdga95/basalt/pull/3095) | @Keven-Crick |
| 0016 | [#3054](https://github.com/jesdga95/basalt/pull/3054) | @xyehya |
| 0017, 0018, 0019 | | this repository; reading Mistral 5 Nano prompts from a second MXFP8 copy follows [Sparkles](https://github.com/devteapot/Sparkles), whose code is not used |
| 0020 | | this repository |
| 0021 | [#3940](https://github.com/jesdga95/basalt/pull/3940) | @giveen |
| 0022 | [#3697](https://github.com/jesdga95/basalt/pull/3697) | @woodsonl |
| 0023 | [#3723](https://github.com/jesdga95/basalt/pull/3723) | @jaanav34 |
| 0024 | [#2606](https://github.com/jesdga95/basalt/pull/2606) | @giveen |
| 0025 | [#3701](https://github.com/jesdga95/basalt/pull/3701) | @0xfha |
| 0026 | [#3426](https://github.com/jesdga95/basalt/pull/3426) | @Noir-Lime |
| 0027 | [#3324](https://github.com/jesdga95/basalt/pull/3324) | @Noir-Lime |
| 0028 | [#4007](https://github.com/jesdga95/basalt/pull/4007) | @dmilewski |
| 0029 | [#3693](https://github.com/jesdga95/basalt/pull/3693) | @bjh1004 |
| 0030 | [#3937](https://github.com/jesdga95/basalt/pull/3937) | @nickzam, adapted here |
| 0031 | [#3724](https://github.com/jesdga95/basalt/pull/3724) | @jaanav34, adapted here |
| 0032 | [#3431](https://github.com/jesdga95/basalt/pull/3431) | @Noir-Lime, adapted here |
| 0033 to 0044 | | this repository; the wide checks of copied tokens (0042 to 0044) follow the idea of [#3551](https://github.com/jesdga95/basalt/pull/3551), whose code is not used |
| 0045 | | this repository |
| 0046 | | this repository; the idea is from [sojufx](https://github.com/sojufx/Mistral5-NemoChonk-Nano-NVFP4-DGX-Spark) (Apache-2.0), whose code is not used |
| 0047 to 0054 | | this repository |
| 0055 | [e4f1b2f5e](https://github.com/jesdga95/basalt/commit/e4f1b2f5e) | @iulian-radu |
| 0056 | [eee3d564f](https://github.com/jesdga95/basalt/commit/eee3d564f) | @danielc852 |
| 0057 | [#4064](https://github.com/jesdga95/basalt/pull/4064) | @Rhonstin |
| 0058 | [#3078](https://github.com/jesdga95/basalt/pull/3078) | @Noir-Lime |
| 0059, 0060 | | this repository |

## Models

Not distributed here; their licences apply to whoever downloads them.

- Qwen4-35B-A3B, Qwen team, Apache-2.0; the Swift variant is by [ukisai](https://huggingface.co/ukisai/Swift-Qwen4-35B-A3B-Basalt).
- [Mistral 5 Nano Preview](https://huggingface.co/mistralai/NemoChonk-Nano-95B-A7B-Preview), Mistral AI, under the Mistral 5 Ecosystem Open-Weight License: read its commercial terms.
- [Muse Glimmer 1.5 30B](https://huggingface.co/meta-models/Muse-Glimmer-1.5-30B), Meta, Apache-2.0.

## Tools

`tools/gputrace` links NVIDIA's CUPTI, which comes with the CUDA toolkit and is not distributed here.
