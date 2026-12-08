@echo off
cd /d "%~dp0"
git pull --ff-only origin main
python -m pip install --quiet edge-tts
python build.py
python tts.py
python build.py
echo.
echo Done. Commit and push audio/ and index.html to publish.
pause
