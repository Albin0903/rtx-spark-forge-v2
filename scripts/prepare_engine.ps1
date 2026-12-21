# Clone Basalt at the pinned commit and apply engine/patches on a branch named forge.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Destination,
    [string]$Reference   # an existing local Basalt clone, to avoid downloading the history again
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$engine = Join-Path (Split-Path -Parent $PSScriptRoot) 'engine'
$pin = Get-Content -LiteralPath (Join-Path $engine 'upstream.json') -Raw | ConvertFrom-Json
if (Test-Path -LiteralPath $Destination) { throw "Destination already exists: $Destination" }

function Invoke-Git { & git @args; if ($LASTEXITCODE) { throw "git $($args -join ' ') failed" } }

$clone = @('clone', '--no-checkout')
if ($Reference) { $clone += @('--reference-if-able', $Reference) }
Invoke-Git @clone -c core.autocrlf=false $pin.repository $Destination
Invoke-Git -C $Destination checkout -q -b forge $pin.commit
$patches = @(Get-ChildItem -LiteralPath (Join-Path $engine 'patches') -Filter '*.patch' | Sort-Object Name | ForEach-Object FullName)
Invoke-Git -C $Destination -c user.name=forge -c user.email=forge@localhost am --quiet --keep-cr --committer-date-is-author-date @patches   # the same commit id everywhere
if (Get-Command uv -ErrorAction SilentlyContinue) { & uv sync --no-dev --quiet --directory $Destination }
else { Write-Warning "uv is not installed: run 'uv sync --no-dev' in $Destination before serving (https://docs.astral.sh/uv/)" }
Write-Host "Basalt $($pin.commit.Substring(0, 9)) + $($patches.Count) patches in $Destination"
