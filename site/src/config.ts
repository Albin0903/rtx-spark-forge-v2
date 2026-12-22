/** The repository is private today: this is the only place its address is written. */
export const REPO_URL = "https://github.com/Albin0903/rtx-spark-forge-v2";

export const repoFile = (path: string) => `${REPO_URL}/blob/main/${path}`;

export const SERVER_URL = "http://127.0.0.1:9950";

export const CLAUDE_CODE_ENV = `$env:ANTHROPIC_BASE_URL = '${SERVER_URL}'; $env:ANTHROPIC_AUTH_TOKEN = 'local'`;

export const LINKS = {
  basalt: "https://github.com/jesdga95/basalt",
  oxil: "https://github.com/zach0028/oxil",
  sparkles: "https://github.com/devteapot/Sparkles",
  sojufx: "https://github.com/sojufx/Mistral5-NemoChonk-Nano-NVFP4-DGX-Spark",
  nanoRelease: "https://huggingface.co/mistralai/NemoChonk-Nano-95B-A7B-Preview",
};

const repoFolder = REPO_URL.split("/").pop();

export const INSTALL_COMMANDS = [
  `git clone ${REPO_URL}.git`,
  `cd ${repoFolder}`,
  "pwsh scripts/prepare_engine.ps1 -Destination C:/ai/basalt",
  "pwsh scripts/build_basalt.ps1 -Source C:/ai/basalt",
  "pwsh scripts/serve.ps1 qwen4 -Engine C:/ai/basalt -ModelsRoot C:/ai/models",
].join("\n");

export const MEASURE_COMMANDS = [
  "python tools/measure.py qwen4 --models-root C:/ai/models --engine C:/ai/basalt",
  "python tools/agents.py qwen4 --models-root C:/ai/models --engine C:/ai/basalt --agents 4 8 --context 16384",
  "python tools/check_quality.py mistral5-nano --models-root C:/ai/models --engine C:/ai/basalt",
].join("\n");
