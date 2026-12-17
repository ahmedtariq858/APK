@echo off
setlocal EnableExtensions
title REL Stock Display - TV Setup
cd /d "%~dp0"

set "PKG=com.rel.stockdisplay"
set "APK=REL-Stock-Display-v1.3.apk"

rem adb.exe: same folder as this file, or platform-tools subfolder, or PATH
set "ADB=adb"
if exist "%~dp0adb.exe" set "ADB=%~dp0adb.exe"
if exist "%~dp0platform-tools\adb.exe" set "ADB=%~dp0platform-tools\adb.exe"
"%ADB%" version >nul 2>&1 || (
  echo [X] adb.exe not found. Put this file next to adb.exe ^(Android platform-tools^).
  pause & exit /b 1
)
if not exist "%APK%" (
  echo [X] %APK% not found. Put the APK in the same folder as this file.
  pause & exit /b 1
)

echo ==================================================
echo   REL Stock Display - Google TV setup
echo ==================================================
echo TV: Settings ^> System ^> Developer options ^> USB / Wireless debugging = ON
echo.
set "TVIP="
set /p TVIP=Enter TV IP address (example 192.168.1.50): 
rem remove any spaces typed around the IP
if defined TVIP set "TVIP=%TVIP: =%"
if "%TVIP%"=="" ( echo [X] No IP given. & pause & exit /b 1 )
echo %TVIP% | find ":" >nul || set "TVIP=%TVIP%:5555"

echo.
echo [1/6] Connecting to %TVIP% ...  (press ALLOW on the TV if asked)
"%ADB%" disconnect >nul 2>&1
"%ADB%" connect %TVIP%
timeout /t 3 >nul
"%ADB%" -s %TVIP% get-state >nul 2>&1 || (
  echo [X] Not connected. Check IP, same Wi-Fi, debugging ON, then press ALLOW on TV and run again.
  pause & exit /b 1
)
set "A="%ADB%" -s %TVIP%"

echo [2/6] Installing app ...
%A% install -r -g "%APK%" || (
  echo     Install failed. Trying again after removing old version...
  %A% uninstall %PKG% >nul 2>&1
  %A% install -g "%APK%" || ( echo [X] Install failed. & pause & exit /b 1 )
)

echo [3/6] Allowing auto-open after standby / boot ...
%A% shell appops set %PKG% SYSTEM_ALERT_WINDOW allow
%A% shell cmd deviceidle whitelist +%PKG% >nul 2>&1

echo [4/6] Making the board the TV home screen ...
%A% shell pm disable-user --user 0 com.google.android.apps.tv.launcherx >nul 2>&1
%A% shell pm disable-user --user 0 com.google.android.tungsten.setupwraith >nul 2>&1
%A% shell pm disable-user --user 0 com.google.android.leanbacklauncher >nul 2>&1
%A% shell cmd package set-home-activity %PKG%/.MainActivity >nul 2>&1

echo [5/6] Google Sheet link
echo     Paste the Google Sheet link (right-click to paste), or press Enter to skip:
set "SHEET="
set /p SHEET=Link: 
if not "%SHEET%"=="" (
  %A% shell am start -n %PKG%/.SettingsActivity --es sheet "'%SHEET%'"
  echo     On the TV press "Test" then "Save".
) else (
  %A% shell am start -n %PKG%/.MainActivity
)

echo [6/6] Done.
echo.
echo  - Turn the TV off and on: the stock board should open by itself.
echo  - Remote: press OK 5 times to open settings.
echo  - To undo everything run restore.bat
echo.
pause
