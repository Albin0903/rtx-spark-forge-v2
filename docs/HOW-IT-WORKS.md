# How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/architecture-dark.svg">
  <img alt="Agents call one server, which reads prompts and writes answers from the unified memory" src="assets/architecture-light.svg" width="100%">
</picture>

Reading a prompt goes over the weights once for thousands of tokens, so arithmetic decides. Writing reads them again for every pass, so memory decides. Most of the gains follow from that.

## Writing

- **Copies checked in wide windows.** A pass mostly costs reading the weights once. When an answer repeats the prompt, up to 64 copied tokens are checked together.
- **Clean copies of files read through tools.** Agent tools number the lines of a file or wrap it in JSON, so a literal copy breaks at every line. The server sends the engine a cleaned copy as token ids, which only the prompt-lookup drafter reads: the model does not, and every guessed token is verified. A model that writes its tool calls as JSON also gets the JSON form. The copy is indexed apart from the history (13.8 ms to 0.8 ms when a new file arrives, with 100,000 tokens of history and a 16,000-token file). `--no-copy-sources` turns it off.
- **Wide copies inside tool calls.** A tool call is held to a grammar, which used to limit copies to a few tokens a pass. The grammar already cuts what it refuses before the computation, so the limit is gone.
- **Experts' down projection (Nano).** After ReLU² most of its inputs are zero, and a Basalt kernel reads only the columns in use. It needed a layout prepared by a CPU with AVX-512, so it never ran on ARM64. The GPU now prepares it at load, in 0.6 s: 386 µs a layer became 107 µs with four clients.
- **IQ4_NL dense products (Nano).** The matrix was read again for every group of columns. A tensor-core kernel reads it once for up to 64: 1.3 times faster at 8 columns, 4.3 times at 32. Going from 32 to 64 took 9 % off a pass of 32 to 39 rows (about 13 Nano agents); recorded tasks at 16 agents did not get faster.

## Reading

- **One read for agents that start together.** Each agent used to read the whole shared prompt, because a conversation could only be continued once it had finished. The first agent now saves its state where the prompts part, and the others copy its cells and that state on the GPU (about 1 ms for 10,000 tokens). It needs 1,024 shared tokens and no image; `--prompt-cache-share 0` turns it off. Muse Glimmer cannot do it: its sliding window overwrites its own cells.
- **Two formats of the same weights (Nano).** The smallest one to write (IQ4_NL), MXFP8 on the FP8 tensor cores to read, for 3.1 GiB more. [Sparkles](https://github.com/devteapot/Sparkles) does the same on the DGX Spark.
- **Recurrent state through the cache (Nano).** Its inputs were prepared for the whole prompt, written to memory, then read back. They now pass 128 rows at a time through a buffer that stays in the 24 MB cache: 5 % on a 16K prompt, the same bits.
- **Short additions read together.** Even a small tool result touches most experts; waiting agents share one read of them.
- **Shorter slices beside writing agents.** 8,192 rows instead of 16,384 on Nano, so the others wait less.

## Fewer experts (Nano)

While writing, Nano sends each token to 10 experts in each routed layer. The first ones often carry 90 % of the weight; the others are then skipped, with at least 6 kept, and all 10 in the first two and the last layer. Prompt reads do not change. This one **changes the output**: see [Limits](LIMITS.md). `BASALT_MISTRAL5_ROUTE_MASS=0` turns it off. The idea is from [sojufx](https://github.com/sojufx/Mistral5-NemoChonk-Nano-NVFP4-DGX-Spark).

## Tried and left out

| Idea | Result |
|---|---|
| A single CUDA stream; preparing CUDA graphs ahead; pinning to the fast cores | no gain |
| Reading prompts on half of the card | no gain; kept behind `BASALT_READ_BESIDE` |
| The recurrent state's two kernels side by side on two streams | they compete for the same cores |
| Larger blocks (WY) for Nano's recurrent state | 10.1 ms against 1.6 ms |
| Other tile shapes for Qwen4's experts | 16 combinations: up to 64 rows the current one already reads at 270 to 280 GB/s, the memory's limit |
| Fewer experts on Qwen4 too | 5 % more tokens a second with eight clients, but answers 7 % longer: the same 300 questions take 150 s instead of 145 |
| 2-bit block scales for Nano's experts, an idea of [spark.cu](https://github.com/andginja/spark.cu) | not built: 7 % fewer expert bytes, an estimated 1 to 2 % of speed for two kernels to change |

## The Mistral 5 Nano file

No ready-made file exists for this profile: you convert [Mistral's release](https://huggingface.co/mistralai/NemoChonk-Nano-95B-A7B-Preview) once. Run these in the prepared engine's folder, with its Python:

```sh
# the release's own formats, used as the source of the prompt-reading copies
python tools/convert/convert.py --checkpoint Mistral-5-Nano-Preview --out Mistral-5-Nano-Preview-MXFP4.basalt
# the file to serve: IQ4_NL dense weights, lighter to write with
python tools/convert/convert.py --checkpoint Mistral-5-Nano-Preview --dense-q IQ4_NL \
  --out NemoChonk-Nano-95B-A7B-Preview-MXFP4-iq4nldense.basalt
# add the MXFP8 copies, 3.1 GiB, to read prompts with
python tools/convert/read_copies_attach.py NemoChonk-Nano-95B-A7B-Preview-MXFP4-iq4nldense.basalt \
  --from Mistral-5-Nano-Preview-MXFP4.basalt --undo-dir undo
```

The engine's `docs/model-file/mistral5.md` gives the release's revision and what the converter does. The file also runs without the copies, and reads slower.
