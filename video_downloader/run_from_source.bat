@echo off
rem Runs the app with Python installed on this PC (no build needed).
cd /d "%~dp0"
python -m pip install --upgrade -r requirements.txt
start "" pythonw app.py
