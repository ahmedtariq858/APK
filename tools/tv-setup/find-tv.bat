@echo off
rem Finds the TVs on this network that have ADB on (double-click). Needs adb.exe in this folder or its parent.
title Find TVs - Atithi TV / Rangs Hotel TV
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0find-tv.ps1"
echo.
pause
