@echo off
cd /d "%~dp0"
git pull --ff-only origin main
start "" "index.html"
