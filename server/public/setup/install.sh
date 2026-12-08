#!/data/data/com.termux/files/usr/bin/bash
# Installs the Atithi TV phone setup tool in Termux:
#   curl -fsSL https://app.atithitv.com/setup/install.sh | bash
set -e
SERVER="${ATITHI_SERVER:-https://app.atithitv.com}"
if [ -z "${PREFIX:-}" ] || [ ! -d "$PREFIX/bin" ]; then
  echo "[X] Eta Termux app-er bhetore chalan (Android phone)."; exit 1
fi
echo "[..] adb ar curl install korchi"
pkg install -y android-tools curl
mkdir -p "$HOME/atithi-tv"
curl -fsSL "$SERVER/setup/atithi-tv.sh" -o "$HOME/atithi-tv/atithi-tv.sh"
chmod +x "$HOME/atithi-tv/atithi-tv.sh"
ln -sf "$HOME/atithi-tv/atithi-tv.sh" "$PREFIX/bin/atithi"
echo
echo "[OK] Hoye gechhe. Ekhon theke Termux-e shudhu likhun:  atithi"
