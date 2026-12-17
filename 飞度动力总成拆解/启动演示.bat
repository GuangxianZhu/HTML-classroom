@echo off
setlocal
cd /d "%~dp0"
where git >nul 2>&1 || goto open
if not exist "..\.git" goto open
for /f "delims=" %%B in ('git branch --show-current 2^>nul') do if "%%B"=="main" git pull --ff-only origin main
:open
start "" "%~dp0index.html"
