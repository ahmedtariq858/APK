@echo off
setlocal EnableExtensions
title REL Stock Display - Restore TV
cd /d "%~dp0"

set "PKG=com.rel.stockdisplay"
set "ADB=adb"
if exist "%~dp0adb.exe" set "ADB=%~dp0adb.exe"
if exist "%~dp0platform-tools\adb.exe" set "ADB=%~dp0platform-tools\adb.exe"
"%ADB%" version >nul 2>&1 || ( echo [X] adb.exe not found. & pause & exit /b 1 )

echo ==================================================
echo   Restore Google TV home screen
echo ==================================================
set "TVIP="
set /p TVIP=Enter TV IP address (example 192.168.1.50): 
rem remove any spaces typed around the IP
if defined TVIP set "TVIP=%TVIP: =%"
if "%TVIP%"=="" ( echo [X] No IP given. & pause & exit /b 1 )
echo %TVIP% | find ":" >nul || set "TVIP=%TVIP%:5555"

"%ADB%" connect %TVIP%
timeout /t 3 >nul
"%ADB%" -s %TVIP% get-state >nul 2>&1 || ( echo [X] Not connected. & pause & exit /b 1 )
set "A="%ADB%" -s %TVIP%"

echo [1/3] Turning Google TV home screen back on ...
%A% shell pm enable com.google.android.apps.tv.launcherx >nul 2>&1
%A% shell pm enable com.google.android.tungsten.setupwraith >nul 2>&1
%A% shell pm enable com.google.android.leanbacklauncher >nul 2>&1

echo [2/3] Removing auto-open permission ...
%A% shell appops set %PKG% SYSTEM_ALERT_WINDOW default >nul 2>&1

set "DEL=N"
set /p DEL=[3/3] Also uninstall the stock board app? (Y/N): 
if /i "%DEL%"=="Y" ( %A% uninstall %PKG% ) else ( echo     App kept installed. )

%A% shell input keyevent KEYCODE_HOME
echo.
echo Done. Press Home on the remote - the normal Google TV screen should show.
pause
