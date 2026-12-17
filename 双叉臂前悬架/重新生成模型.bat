@echo off
rem Rebuild the Blender model with the local Blender (5.1 or newer), check clearance, then rebuild index.html.
rem Output: blender\out\double_wishbone.blend and index.html
setlocal
cd /d "%~dp0"
title Rebuild Blender model

where git >nul 2>nul
if not errorlevel 1 (
  git rev-parse --is-inside-work-tree >nul 2>nul
  if not errorlevel 1 (
    echo Checking main for updates...
    git pull --ff-only origin main
    if errorlevel 1 echo [WARN] Update failed. Using the local copy.
  )
)

set "BL="
if exist "%~dp0blender_path.txt" set /p BL=<"%~dp0blender_path.txt"
if defined BL if not exist "%BL%" set "BL="
if not defined BL (
  where blender >nul 2>nul && for /f "delims=" %%B in ('where blender') do if not defined BL set "BL=%%B"
)
if not defined BL (
  for /d %%D in ("%ProgramFiles%\Blender Foundation\Blender*") do if exist "%%D\blender.exe" set "BL=%%D\blender.exe"
)
if not defined BL (
  if exist "%ProgramFiles(x86)%\Steam\steamapps\common\Blender\blender.exe" set "BL=%ProgramFiles(x86)%\Steam\steamapps\common\Blender\blender.exe"
)
if not defined BL (
  echo [ERROR] Blender not found.
  echo Put the full path of blender.exe into blender_path.txt next to this bat.
  pause
  exit /b 1
)
echo Using Blender: %BL%

"%BL%" -b --factory-startup --python-exit-code 1 -P "blender\build_suspension.py"
if errorlevel 1 (
  echo [ERROR] Blender build failed. See messages above.
  pause
  exit /b 1
)
"%BL%" -b "blender\out\double_wishbone.blend" --python-exit-code 1 -P "blender\check_clearance.py" -- --strict
if errorlevel 1 (
  echo [ERROR] Parts collide. See the list above. index.html is not rebuilt.
  pause
  exit /b 1
)
"%BL%" -b "blender\out\double_wishbone.blend" --python-exit-code 1 -P "blender\verify_blend.py"
"%BL%" -b "blender\out\double_wishbone.blend" --python-exit-code 1 -P "blender\export_html.py"
if errorlevel 1 (
  echo [ERROR] Export failed. See messages above.
  pause
  exit /b 1
)
echo.
echo Done. index.html is rebuilt.
pause
endlocal
