@echo off
rem Rebuild the Blender model with the local Blender (5.1 or newer), check clearance, then re-pack the car simulator page.
rem Output: blender\out\double_wishbone.blend and blender\out\suspension.bin.gz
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
  echo [ERROR] Parts collide. See the list above. The page is not rebuilt.
  pause
  exit /b 1
)
"%BL%" -b "blender\out\double_wishbone.blend" --python-exit-code 1 -P "blender\verify_blend.py"
"%BL%" -b "blender\out\double_wishbone.blend" --python-exit-code 1 -P "blender\export_web.py"
if errorlevel 1 (
  echo [ERROR] Export failed. See messages above.
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo [INFO] Node.js not found, the page was not rebuilt. The new model is in blender\out.
  pause
  exit /b 0
)
rem ---- the page is part of the car simulator project (sibling folder) ----
set "SIM="
for /d %%D in ("..\*") do if exist "%%D\blender\powertrain_ehev.py" set "SIM=%%D"
if not defined SIM (
  echo [ERROR] Could not find the car simulator project next to this folder.
  pause
  exit /b 1
)
pushd "%SIM%\web"
call npm install --silent
node pack_susp.mjs
node build.mjs
popd
echo.
echo Done. Open index.html to see the result.
pause
endlocal
