@echo off
rem One-click launcher: microwave oven without turntable (Blender model + 3D EM simulation, offline single page)
rem   1) git pull main   2) open index.html
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Microwave without turntable

rem ---- update from GitHub main (skipped if git missing / offline) ----
where git >nul 2>nul
if errorlevel 1 (
    echo [INFO] git not found, skip update.
    goto open
)
git rev-parse --is-inside-work-tree >nul 2>nul
if errorlevel 1 (
    echo [INFO] Not a git clone, skip update.
    goto open
)
echo Checking for updates on main...
git pull --ff-only origin main
if errorlevel 1 (
    echo [WARN] Update failed ^(offline or local changes^). Using current version.
    pause
)

:open
if not exist "index.html" (
    echo [ERROR] index.html not found next to this bat.
    pause
    exit /b 1
)
echo Opening the demo...
start "" "%~dp0index.html"
endlocal
