# Serve one of the three models with its profile: serve.ps1 qwen4 -Engine <basalt dir> -ModelsRoot <weights dir>
[CmdletBinding()]
param(
    [Parameter(Mandatory, Position = 0)][ValidateSet('qwen4', 'mistral5-nano', 'muse-glimmer-1.5')][string]$Model,
    [string]$Engine = $env:BASALT_ROOT,
    [string]$ModelsRoot = $env:BASALT_MODELS_ROOT,
    [string]$Python,
    [switch]$DryRun
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
if (-not $Engine -or -not $ModelsRoot) { throw 'Pass -Engine and -ModelsRoot, or set BASALT_ROOT and BASALT_MODELS_ROOT.' }
$root = Split-Path -Parent $PSScriptRoot
$config = Get-Content -LiteralPath (Join-Path $root "profiles/$Model.json") -Raw | ConvertFrom-Json
$weights = Join-Path $ModelsRoot $config.models[0].model
$config.models[0].model = $weights
$local = Join-Path $root '.local'
$config.models[0].'conversation-cache-dir' = Join-Path $local "cache-$Model"
$written = Join-Path $local "$Model.json"
$command = @('serve', '--config', $written)
if ($Python) { $command += @('--python', $Python) }
if ($DryRun) { $config | ConvertTo-Json -Depth 8; Write-Host "DRY_RUN basalt $($command -join ' ')"; exit 0 }
$exe = Join-Path $Engine 'bin/basalt.exe'
foreach ($file in @($exe, $weights)) { if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw "File not found: $file" } }
New-Item -ItemType Directory -Force $local | Out-Null
$config | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $written -Encoding utf8
& $exe @command
exit $LASTEXITCODE
