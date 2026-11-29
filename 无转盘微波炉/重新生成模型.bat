@echo off
rem Rebuild the Blender model: writes .blend, .glb and three preview images to blender\out
rem   1) git pull main   2) find Blender   3) run blender\build_microwave.py
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Rebuild Blender model

rem ---- update from GitHub main (skipped if git missing / offline) ----
where git >nul 2>nul
if errorlevel 1 (
    echo [INFO] git not found, skip update.
    goto findbl
)
git rev-parse --is-inside-work-tree >nul 2>nul
if errorlevel 1 (
    echo [INFO] Not a git clone, skip update.
    goto findbl
)
echo Checking for updates on main...
git pull --ff-only origin main
if errorlevel 1 echo [WARN] Update failed ^(offline or local changes^). Using current version.

:findbl
rem ---- find Blender: blender_path.txt > PATH > Program Files ----
set "BL="
if exist "blender_path.txt" set /p BL=<"blender_path.txt"
if defined BL if not exist "%BL%" set "BL="
if not defined BL (
    where blender >nul 2>nul && for /f "delims=" %%B in ('where blender') do if not defined BL set "BL=%%B"
)
if not defined BL (
    for /d %%D in ("%ProgramFiles%\Blender Foundation\Blender*") do if exist "%%D\blender.exe" set "BL=%%D\blender.exe"
)
if not defined BL (
    echo [ERROR] Blender not found.
    echo Install Blender, or put the full path of blender.exe into blender_path.txt next to this bat.
    pause
    exit /b 1
)
echo Using Blender: %BL%

"%BL%" -b -P "blender\build_microwave.py" -- --out "blender\out"
if errorlevel 1 (
    echo [ERROR] Build failed. See messages above.
    pause
    exit /b 1
)
echo Done. microwave.blend is in blender\out and can be opened in Blender.
pause
endlocal
