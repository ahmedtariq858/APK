@echo off
rem Builds dist\VideoDownloader\VideoDownloader.exe on Windows.
rem Needs Python 3.10+ from python.org. Put ffmpeg.exe and deno.exe in a
rem "tools" folder next to this file to bundle them (recommended).
cd /d "%~dp0"
python -m pip install --upgrade pip
python -m pip install --upgrade -r requirements.txt pyinstaller || exit /b 1
python -m PyInstaller --noconfirm --clean --windowed --name VideoDownloader ^
  --collect-all yt_dlp --collect-all yt_dlp_ejs --collect-all curl_cffi app.py || exit /b 1
if exist tools xcopy /y /i tools dist\VideoDownloader\tools >nul
echo.
echo Done: dist\VideoDownloader\VideoDownloader.exe
