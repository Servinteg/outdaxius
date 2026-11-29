@echo off
rem Double-click to prepare Outdaxius on this computer. See tools\setup.ps1 and docs\NUEVO_EQUIPO.md.
rem   Setup.cmd                              install what's missing
rem   Setup.cmd -SecretsFrom "<folder>"      also copy the .env files in from <folder>
rem   Setup.cmd -ExportSecretsTo "<folder>"  copy this computer's .env files out to <folder>
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\setup.ps1" %*
set "rc=%errorlevel%"
if "%~1"=="" pause
exit /b %rc%
