@echo off
rem Rebuild the car simulator page, which contains these chapters (no Blender needed)
rem   1) git pull main   2) self-test   3) npm install   4) bundle   5) open index.html
chcp 65001 >nul
setlocal
cd /d "%~dp0"

rem ---- update from GitHub main (skipped if git missing / offline) ----
where git >nul 2>nul
if not errorlevel 1 (
    git rev-parse --is-inside-work-tree >nul 2>nul
    if not errorlevel 1 (
        echo Checking for updates on main...
        git pull --ff-only origin main
        if errorlevel 1 echo [WARN] Update failed ^(offline or local changes^). Using current version.
    )
)

where npm >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js not found. Install it from https://nodejs.org and run this again.
    pause
    exit /b 1
)

rem ---- the page is part of the car simulator project (sibling folder). Find it without typing its non-ASCII name ----
set "SIM="
for /d %%D in ("..\*") do if exist "%%D\blender\powertrain_ehev.py" set "SIM=%%D"
if not defined SIM (
    echo [ERROR] Could not find the car simulator project next to this folder.
    pause
    exit /b 1
)
echo Running self-test...
node "web\test_sim.mjs"
if errorlevel 1 echo [WARN] Self-test reported failures. See messages above.
pushd "%SIM%\web"
echo Installing build tools...
call npm install --silent
if errorlevel 1 (
    echo [ERROR] npm install failed.
    popd
    pause
    exit /b 1
)
echo Bundling the page...
node build.mjs
if errorlevel 1 (
    echo [ERROR] Build failed. The page was not updated. See messages above.
    popd
    pause
    exit /b 1
)
popd

echo Done. Opening index.html...
start "" "index.html"
pause
endlocal
