export const REPO_URL = "https://github.com/Albin0903/rtx-spark-forge-v2";
export const repoFile = (path: string) => `${REPO_URL}/blob/main/${path}`;
export const SERVER_URL = "http://127.0.0.1:9950";
export const CLAUDE_CODE_ENV = `$env:ANTHROPIC_BASE_URL = '${SERVER_URL}'\n$env:ANTHROPIC_AUTH_TOKEN = 'local'`;
export const INSTALL_COMMANDS = `git clone ${REPO_URL}.git
cd rtx-spark-forge-v2
pwsh scripts/prepare_engine.ps1 -Destination C:/ai/basalt
pwsh scripts/build_basalt.ps1 -Source C:/ai/basalt
pwsh scripts/serve.ps1 qwen4 -Engine C:/ai/basalt -ModelsRoot C:/ai/models`;
