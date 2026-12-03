@echo off
setlocal
cd /d "%~dp0"
where adb >nul 2>nul || if not exist adb.exe ( echo [X] adb.exe paoa jayni. Ei file-ta platform-tools folder-e rakhun. & pause & exit /b 1 )
echo ============================================================
echo   HDMI check - Atithi TV / Rangs Hotel TV
echo   TV-r tottho ar HDMI log ekta file-e save hobe
echo ============================================================
set /p TV=TV-r IP:port likhun (jemon 192.168.1.107:5555): 
if "%TV%"=="" ( echo [X] Address dewa hoyni & pause & exit /b 1 )
adb connect %TV% >nul
adb -s %TV% get-state >nul 2>nul || ( echo [X] TV-te connect hoyni & pause & exit /b 1 )
set OUT=hdmi-check-%TV::=-%.txt
echo [..] TV-r tottho nicchi...
> "%OUT%" echo ==== model
adb -s %TV% shell getprop ro.product.manufacturer >> "%OUT%"
adb -s %TV% shell getprop ro.product.model >> "%OUT%"
adb -s %TV% shell getprop ro.board.platform >> "%OUT%"
adb -s %TV% shell getprop ro.build.version.release >> "%OUT%"
>> "%OUT%" echo ==== tv packages
adb -s %TV% shell pm list packages | findstr /i "tv input source menu cvte toptech mediatek mstar droidlogic realtek atithi rangs" >> "%OUT%"
>> "%OUT%" echo ==== passthrough handlers
adb -s %TV% shell cmd package query-activities -a android.intent.action.VIEW -d content://android.media.tv/passthrough/x >> "%OUT%" 2>&1
>> "%OUT%" echo ==== tv inputs
adb -s %TV% shell dumpsys tv_input >> "%OUT%"
adb -s %TV% logcat -c
echo.
echo  Ekhon TV-te hotel screen theke: Live TV - HDMI (je HDMI-te box ache) chapun.
echo  10 second opekkha korun, tarpor ekhane Enter chapun.
pause >nul
>> "%OUT%" echo ==== log
adb -s %TV% logcat -d -v time -s HotelInput:* TvInputManager:* TvView:* TvInputManagerService:* ActivityTaskManager:I ActivityManager:I >> "%OUT%"
echo.
echo [OK] Save hoyeche: %OUT%  - ei file-ta pathan.
pause
