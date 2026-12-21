# Configure and build a prepared Basalt tree for the N1X: build_basalt.ps1 -Source <dir> [-Targets basalt,...] [-DryRun]
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Source,
    [string]$CudaRoot = $env:CUDA_PATH,
    [string]$CudaArch = '121',
    [string]$Models = 'qwen4exp;mistral5;museglimmer',
    [ValidateRange(1, 64)][int]$Jobs = 8,
    [string[]]$Targets = @('basalt'),
    [switch]$Tests,   # configure the parity tests too, then name them in -Targets
    [switch]$DryRun
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$source = (Resolve-Path -LiteralPath $Source).Path
$build = Join-Path $source 'build-n1x'
$configure = "cmake -S `"$source`" -B `"$build`" -G Ninja -DCMAKE_BUILD_TYPE=Release -DCMAKE_CUDA_ARCHITECTURES=$CudaArch" +
    " -DBASALT_MODELS=`"$Models`" -DCMAKE_MSVC_RUNTIME_LIBRARY=MultiThreadedDLL -DBASALT_PYTHON_ENV=OFF -DBUILD_TESTING=$($Tests ? 'ON' : 'OFF')"
$compile = "cmake --build `"$build`" --target $($Targets -split ',' -join ' ') --parallel $Jobs"
if ($DryRun) { Write-Host "DRY_RUN $configure"; Write-Host "DRY_RUN $compile"; exit 0 }

if (-not $CudaRoot) { throw 'Pass -CudaRoot or set CUDA_PATH.' }
$vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
if (-not (Test-Path -LiteralPath $vswhere)) { throw 'Visual Studio Build Tools with the ARM64 C++ tools are needed.' }
$vs = & $vswhere -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.ARM64 -property installationPath
if (-not $vs) { throw 'No Visual Studio installation has the ARM64 C++ tools.' }
$cmake = Join-Path $vs 'Common7\IDE\CommonExtensions\Microsoft\CMake'
$script = Join-Path ([IO.Path]::GetTempPath()) "basalt-build-$PID.cmd"
@"
@echo off
rem ninja reads the headers a file includes from cl.exe's messages: keep their language and code page fixed
chcp 65001 >nul
set VSLANG=1033
call "$vs\VC\Auxiliary\Build\vcvarsall.bat" arm64 >nul || exit /b 1
set "CUDA_PATH=$CudaRoot"
set "CUDACXX=$CudaRoot\bin\nvcc.exe"
set "PATH=$CudaRoot\bin\arm64;$CudaRoot\bin;$cmake\CMake\bin;$cmake\Ninja;%PATH%"
$configure || exit /b 1
$compile || exit /b 1
"@ -replace "`r?`n", "`r`n" | Set-Content -LiteralPath $script -Encoding utf8NoBOM
try { & $env:ComSpec /d /c $script; if ($LASTEXITCODE) { throw "The build failed ($LASTEXITCODE)." } }
finally { Remove-Item -LiteralPath $script -Force -ErrorAction SilentlyContinue }
