@echo off
rem Double-click to start the Outdaxius test environment. See tools\test-env.ps1.
rem   Start-TestEnv.cmd -Reset   fresh copy of your project database
rem   Start-TestEnv.cmd -Stop    stop the servers
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\test-env.ps1" %*
if "%~1"=="" pause
