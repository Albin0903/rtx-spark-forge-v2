# Working in this repository

- The engine is upstream Basalt at the commit of `engine/upstream.json` plus the few patches of `engine/patches`. Prefer moving the pin forward to carrying a patch; drop a patch once upstream has it. One engine serves the three models: what differs between them goes in `profiles/`.
- Measure before and after with `tools/measure.py` (A B B A, same prompts). Look at the kernel table (`--trace`) before writing a kernel, and test a kernel alone before building the engine. Never compile while measuring, and run one engine at a time.
- A change to a kernel comes with its parity test. A change that alters output bits says so in its patch.
- Report what was measured: date, hardware, OS, engine commit, model and quantization, number of clients. A result from another machine, a DGX Spark included, says nothing about the N1X under Windows.
- No weights, logs, tokens, e-mail addresses or personal paths in Git: `python scripts/check_repo.py`, then `python -m unittest discover -s tests`.
- Ask before downloading weights, installing tools or publishing anything.
