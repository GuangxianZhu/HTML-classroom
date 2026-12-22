@echo off
rem Rebuild the model with the local Blender (5.1 or newer), then rebuild index.html (needs Node.js).
rem Output: blender\out and index.html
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

"%BL%" -b --factory-startup --python-exit-code 1 -P "blender\setup_libs.py"
if errorlevel 1 (
  echo [ERROR] Could not install shapely. Check the network and run this again.
  pause
  exit /b 1
)
"%BL%" -b --factory-startup --python-exit-code 1 -P "blender\export_web.py"
if errorlevel 1 (
  echo [ERROR] Blender build failed. See messages above.
  pause
  exit /b 1
)
where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js not found. Install it from https://nodejs.org and run this again.
  pause
  exit /b 1
)
cd /d "%~dp0web"
call npm install --no-fund --no-audit
if errorlevel 1 (
  echo [ERROR] npm install failed. Check the network and run this again.
  pause
  exit /b 1
)
call npm run build
if errorlevel 1 (
  echo [ERROR] Packing failed. See messages above.
  pause
  exit /b 1
)
call npm test
if errorlevel 1 (
  echo [ERROR] Self-check failed. See messages above.
  pause
  exit /b 1
)
echo.
echo Done. index.html is rebuilt.
pause
endlocal
