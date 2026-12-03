@echo off
setlocal EnableDelayedExpansion
chcp 65001 >nul
title Showroom demo TV setup - Atithi TV / Rangs Hotel TV
cd /d "%~dp0"
set PKG=com.atithitv.launcher

where adb >nul 2>nul
if errorlevel 1 (
  if exist "%~dp0adb.exe" ( set "PATH=%~dp0;%PATH%" ) else if exist "%~dp0..\adb.exe" ( set "PATH=%~dp0..;%PATH%" ) else (
    echo [X] adb.exe paoa jayni. Ei file-ta platform-tools folder-e rakhun, ba adb PATH-e din.
    pause & exit /b 1
  )
)

echo ============================================================
echo   SHOWROOM DEMO TV setup ^(TV-r nijer Home thakbe^)
echo   TV-te: Developer options ^> Wireless debugging chalu rakhun
echo ============================================================
echo.
set /p TV=TV-r IP:port likhun (jemon 192.168.1.107:41043): 
if "%TV%"=="" ( echo [X] Address dewa hoyni & pause & exit /b 1 )

adb connect %TV% >nul
adb -s %TV% get-state >nul 2>nul
if errorlevel 1 (
  echo [X] TV-te connect hoyni. Prothome "adb pair IP:port" diye pair korun, tarpor abar chalan.
  pause & exit /b 1
)
echo [OK] Connected: %TV%

rem Which app: rangs*.apk = Rangs Hotel TV, atithi*.apk = Atithi TV (one per folder).
rem Activity/service class names stay com.atithitv.launcher.* in both apps; only the package differs.
set APK=
set OTHER=com.rangs.hotelmode
for %%f in (atithi*.apk hotel*.apk) do set "APK=%%f"
for %%f in (rangs*.apk) do ( set "APK=%%f" & set PKG=com.rangs.hotelmode& set OTHER=com.atithitv.launcher)
if not defined APK (
  adb -s %TV% shell pm list packages com.rangs.hotelmode | findstr hotelmode >nul
  if not errorlevel 1 ( set PKG=com.rangs.hotelmode& set OTHER=com.atithitv.launcher)
)
set CLS=com.atithitv.launcher
echo [i] App: %PKG%
if defined APK (
  echo [..] Install: !APK!
  adb -s %TV% install -r "!APK!"
  if errorlevel 1 (
    echo [i] Puraton test version onno key-e sign kora - ota muche notun-ta install korchi
    adb -s %TV% uninstall %PKG%
    adb -s %TV% install "!APK!" || ( echo [X] Install hoyni & pause & exit /b 1 )
  )
) else (
  echo [i] Kono atithi*.apk / rangs*.apk ei folder-e nei - install bad dilam ^(app age thekei thakle cholbe^)
)

rem Only one hotel app per TV: remove the other brand if it is there
adb -s %TV% shell pm list packages %OTHER% | findstr %OTHER% >nul
if not errorlevel 1 (
  echo [..] Onno hotel app ^(%OTHER%^) muchhi
  adb -s %TV% uninstall %OTHER%
)
rem Older test installs used another package name: remove it (the new app is already installed)
adb -s %TV% shell pm list packages com.rangs.hotellauncher | findstr hotellauncher >nul
if not errorlevel 1 (
  echo [..] Puraton app ^(com.rangs.hotellauncher^) muchhi
  adb -s %TV% uninstall com.rangs.hotellauncher
)

echo [..] Permission dicchi
adb -s %TV% shell appops set %PKG% SYSTEM_ALERT_WINDOW allow
adb -s %TV% shell appops set %PKG% ACCESS_RESTRICTED_SETTINGS allow >nul 2>nul
adb -s %TV% shell pm grant %PKG% android.permission.WRITE_SECURE_SETTINGS
adb -s %TV% shell pm grant %PKG% android.permission.POST_NOTIFICATIONS >nul 2>nul

rem Showroom: the TV's own launcher stays on (customers may explore the TV);
rem the app opens at power-on and comes back to the demo when nobody presses a key for a few minutes.
echo [..] App chalu korchi
adb -s %TV% shell am start -n %PKG%/%CLS%.MainActivity >nul
timeout /t 3 >nul
adb -s %TV% shell settings get secure enabled_accessibility_services | findstr HomeGuardService >nul
if errorlevel 1 (
  adb -s %TV% shell settings put secure enabled_accessibility_services %PKG%/%CLS%.HomeGuardService
  adb -s %TV% shell settings put secure accessibility_enabled 1
)

rem Hotel code and room from the laptop (old TVs: the remote gets stuck in text fields).
rem No ( ) blocks here: a ")" typed in a prompt inside a block ends the block and breaks the script.
echo.
set HCODE=
set /p "HCODE=Ei TV-r 6 digit TV token din (super admin dey), jemon 482913 - faka rakhle TV-te pore deben: "
if "%HCODE%"=="" goto :skipcode
set ROOM=
set /p "ROOM=Room / screen number, jemon 101: "
set "CFG=--es hotel %HCODE%"
if not "%ROOM%"=="" set "CFG=%CFG% --es room %ROOM%"
adb -s %TV% shell am broadcast -n %PKG%/%CLS%.ConfigReceiver %CFG%
echo [OK] Token ar room TV-te pathano holo - upore "result=0, data=ok ..." dekhle thik ache
:skipcode
echo.
echo ---------------- Check ----------------
for /f "tokens=1 delims=/" %%a in ('adb -s %TV% shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME ^| findstr /v "priority"') do echo Home app        : %%a
for /f "delims=" %%a in ('adb -s %TV% shell appops get %PKG% SYSTEM_ALERT_WINDOW') do echo Auto-start      : %%a
for /f "delims=" %%a in ('adb -s %TV% shell settings get secure enabled_accessibility_services') do echo Idle detection  : %%a
echo ---------------------------------------
echo.
echo TV-te app-er TV-admin-e (remote: Up Up Down Down Left Right OK) SHOWROOM account-er code ar screen number din.
echo Kichukkhon keu remote na chaple TV nijei demo-te fire ashbe.
pause
