@echo off
rem One-click launcher: state-event table practice for the single-wafer spin cleaner (single offline page practice.html).
rem Checks the main branch for updates first (git pull), then opens the page in the default browser.
setlocal
cd /d "%~dp0"
title State-event table practice

where git >nul 2>nul
if errorlevel 1 (
  echo [info] git not installed, skip update check.
  goto open
)
git rev-parse --is-inside-work-tree >nul 2>nul
if errorlevel 1 (
  echo [info] not a git clone, skip update check.
  goto open
)
echo Checking main for updates...
git pull --ff-only origin main
if errorlevel 1 (
  echo [WARN] Update failed ^(offline or local changes^). Opening the local copy, nothing overwritten.
  timeout /t 3 >nul
)

:open
if not exist "practice.html" (
  echo [ERROR] practice.html not found next to this bat.
  pause
  exit /b 1
)
start "" "%~dp0practice.html"
endlocal
