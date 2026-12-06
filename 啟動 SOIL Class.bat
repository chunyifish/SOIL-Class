@echo off
cd /d "%~dp0"
set ELECTRON_RUN_AS_NODE=
if not exist "%~dp0node_modules\electron\dist\electron.exe" (
  echo [SOIL Class] electron.exe not found. Please run npm.cmd install first.
  pause
  exit /b 1
)
"%~dp0node_modules\electron\dist\electron.exe" "%~dp0."
if errorlevel 1 pause
