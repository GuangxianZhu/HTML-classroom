@echo off
rem One-click launcher: Vacuum induction melting furnace
rem   1) check main for updates   2) open index.html in the default browser
setlocal
cd /d "%~dp0"
title Vacuum induction melting furnace

where git >nul 2>nul
if errorlevel 1 (
  echo [INFO] git not found, skip update check.
  goto open
)
git rev-parse --is-inside-work-tree >nul 2>nul
if errorlevel 1 (
  echo [INFO] Not a git clone, skip update check.
  goto open
)

echo Checking main for updates...
git pull --ff-only origin main
if errorlevel 1 (
  echo [WARN] Update failed, probably local changes or no network. Opening the local copy.
)

:open
echo Opening the demo...
start "" "%~dp0index.html"
endlocal
