@echo off
rem Repack the offline pages that changed (needs Python 3.9+), then open the catalog.
rem Checks main for updates first.
setlocal
cd /d "%~dp0"
title Offline pages repack

where git >nul 2>nul
if not errorlevel 1 (
  echo Checking main for updates...
  git pull --ff-only origin main
  if errorlevel 1 echo [WARN] Pull failed or offline, packing the local copy.
)

set "PY="
where py >nul 2>nul
if not errorlevel 1 set "PY=py -3"
if not defined PY (
  where python >nul 2>nul
  if not errorlevel 1 set "PY=python"
)
if not defined PY (
  echo [ERROR] Python not found. Install it from https://www.python.org and run again.
  pause
  exit /b 1
)

%PY% -c "import numpy" >nul 2>nul
if errorlevel 1 (
  echo Installing numpy...
  %PY% -m pip install numpy
  if errorlevel 1 (
    echo [ERROR] numpy install failed.
    pause
    exit /b 1
  )
)

set PYTHONUTF8=1
%PY% tools\pack.py
if errorlevel 1 (
  echo [ERROR] Packing stopped, see the message above.
  pause
  exit /b 1
)
start "" "index.html"
pause
