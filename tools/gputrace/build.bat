@echo off
rem Build gputrace.dll beside its CUPTI: build.bat (needs the ARM64 C++ tools and CUDA_PATH)
setlocal
if not defined CUDA_PATH set "CUDA_PATH=C:\Program Files\NVIDIA GPU Computing Toolkit\CUDA\v13.5"
for /f "usebackq delims=" %%i in (`"%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe" -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.ARM64 -property installationPath`) do set "VS=%%i"
call "%VS%\VC\Auxiliary\Build\vcvarsall.bat" arm64 >nul || exit /b 1
cd /d %~dp0
cl /nologo /std:c++17 /O2 /EHsc /LD /D_CRT_SECURE_NO_WARNINGS /I"%CUDA_PATH%\include" /I"%CUDA_PATH%\extras\CUPTI\include" gputrace.cpp /link /LIBPATH:"%CUDA_PATH%\extras\CUPTI\lib\arm64" cupti.lib || exit /b 1
copy /y "%CUDA_PATH%\extras\CUPTI\lib\arm64\cupti64_13.dll" . >nul
