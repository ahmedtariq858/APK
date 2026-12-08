#!/data/data/com.termux/files/usr/bin/bash
# Atithi TV / Rangs Hotel TV — TV setup from an Android phone (Termux).
# The same steps as setup-tv.bat, setup-showroom.bat and restore-tv.bat on a laptop.
#   atithi            menu
#   atithi pair       pair with a TV (Wireless debugging)
#   atithi setup      hotel room TV
#   atithi showroom   showroom demo TV
#   atithi restore    back to the TV's own home screen
#   atithi find       TVs on this Wi-Fi
#   atithi update     update this script
set -u

SERVER="${ATITHI_SERVER:-https://app.atithitv.com}"
DIR="$HOME/atithi-tv"
CLS=com.atithitv.launcher # activity / service classes keep this name in both apps
mkdir -p "$DIR"

ok()   { printf '\033[32m[OK]\033[0m %s\n' "$*"; }
info() { printf '\033[36m[i]\033[0m %s\n' "$*"; }
step() { printf '\033[33m[..]\033[0m %s\n' "$*"; }
err()  { printf '\033[31m[X]\033[0m %s\n' "$*"; }
ask()  { local v; read -r -p "$1" v; printf '%s' "$v" | tr -d '\r' | sed 's/^ *//; s/ *$//'; }
pause() { read -r -p "Enter chapun..." _; }

need_adb() {
  if ! command -v adb >/dev/null 2>&1; then
    step "adb nei - install korchi (pkg install android-tools)"
    pkg install -y android-tools || { err "adb install hoyni. Termux-e likhun: pkg install android-tools"; exit 1; }
  fi
}

# adb shell output without the \r some TVs add
sh_tv() { adb -s "$TV" shell "$@" 2>/dev/null | tr -d '\r'; }
has_pkg() { sh_tv pm list packages "$1" | grep -q "package:$1\$"; }
home_pkg() { sh_tv cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME | grep -v priority | tail -n 1 | cut -d/ -f1; }

connect_tv() {
  echo "TV-te: Developer options > Wireless debugging chalu rakhun"
  TV=$(ask "TV-r IP:port likhun (jemon 192.168.1.107:41043): ")
  [ -z "$TV" ] && { err "Address dewa hoyni"; exit 1; }
  case "$TV" in *:*) ;; *) TV="$TV:5555" ;; esac
  adb connect "$TV" >/dev/null 2>&1
  if ! adb -s "$TV" get-state >/dev/null 2>&1; then
    err "TV-te connect hoyni. Prothome menu theke \"Pair\" korun (pairing code diye), tarpor abar chalan."
    exit 1
  fi
  ok "Connected: $TV"
}

# Which app goes on this TV, and its APK (a local one in ~/atithi-tv, else the latest from the server)
choose_app() {
  echo
  echo "  1) Atithi TV"
  echo "  2) Rangs Hotel TV"
  local b; b=$(ask "Kon app? (1/2): ")
  if [ "$b" = "2" ]; then PKG=com.rangs.hotelmode; OTHER=com.atithitv.launcher; REMOTE=rangs-hotel-tv.apk; PAT='rangs*.apk'
  else PKG=com.atithitv.launcher; OTHER=com.rangs.hotelmode; REMOTE=hotel-launcher.apk; PAT='atithi*.apk'; fi
  mkdir -p "$DIR/apk"
  APK="$DIR/apk/$REMOTE"
  step "Server theke sorboshesh APK namachhi ($REMOTE)"
  if curl -fsSL --retry 2 -o "$APK.part" "$SERVER/apk/$REMOTE"; then
    mv "$APK.part" "$APK"
  else
    rm -f "$APK.part"
    # no internet / no APK on the server: an APK kept on the phone, or the last one downloaded
    local own; own=$(ls -t "$DIR"/$PAT 2>/dev/null | head -n 1)
    if [ -n "$own" ]; then APK="$own"; info "Namano gelo na - phone-e rakha APK diye cholchi: $(basename "$APK")"
    elif [ -f "$APK" ]; then info "Namano gelo na - age namano APK diye cholchi"
    else info "APK paoa gelo na - install bad dilam (app age thekei thakle cholbe)"; APK=""; fi
  fi
  info "App: $PKG"
}

install_app() {
  if [ -n "$APK" ]; then
    step "Install: $(basename "$APK")"
    if ! adb -s "$TV" install -r "$APK"; then
      info "Puraton test version onno key-e sign kora - ota muche notun-ta install korchi"
      adb -s "$TV" uninstall "$PKG" >/dev/null 2>&1
      adb -s "$TV" install "$APK" || { err "Install hoyni"; exit 1; }
    fi
  fi
  # only one hotel app per TV
  if has_pkg "$OTHER"; then step "Onno hotel app ($OTHER) muchhi"; adb -s "$TV" uninstall "$OTHER"; fi
  if has_pkg com.rangs.hotellauncher; then step "Puraton app (com.rangs.hotellauncher) muchhi"; adb -s "$TV" uninstall com.rangs.hotellauncher; fi

  step "Permission dicchi"
  sh_tv appops set "$PKG" SYSTEM_ALERT_WINDOW allow
  sh_tv appops set "$PKG" ACCESS_RESTRICTED_SETTINGS allow >/dev/null
  sh_tv pm grant "$PKG" android.permission.WRITE_SECURE_SETTINGS
  sh_tv pm grant "$PKG" android.permission.POST_NOTIFICATIONS >/dev/null
}

start_app_and_guard() {
  sh_tv am start -n "$PKG/$CLS.MainActivity" >/dev/null
  sleep 3
  if ! sh_tv settings get secure enabled_accessibility_services | grep -q HomeGuardService; then
    sh_tv settings put secure enabled_accessibility_services "$PKG/$CLS.HomeGuardService"
    sh_tv settings put secure accessibility_enabled 1
  fi
}

send_token() {
  echo
  local code room
  code=$(ask "Ei TV-r 6 digit TV token din (super admin dey), jemon 482913 - faka rakhle TV-te pore deben: ")
  [ -z "$code" ] && return
  room=$(ask "Room / screen number, jemon 101: ")
  if [ -n "$room" ]; then adb -s "$TV" shell am broadcast -n "$PKG/$CLS.ConfigReceiver" --es hotel "$code" --es room "$room"
  else adb -s "$TV" shell am broadcast -n "$PKG/$CLS.ConfigReceiver" --es hotel "$code"; fi
  ok "Token ar room TV-te pathano holo - upore \"result=0, data=ok ...\" dekhle thik ache"
}

cmd_setup() {
  need_adb; connect_tv; choose_app; install_app
  local home save
  home=$(home_pkg)
  info "TV-r nijer Home app: $home"
  save="$DIR/disabled-${TV//:/_}.txt"
  rm -f "$save"
  if [ -n "$home" ] && [ "$home" != "$PKG" ] && [ "$home" != "android" ]; then
    step "TV-r nijer launcher bondho: $home"
    sh_tv pm disable-user --user 0 "$home" && echo "$home" >> "$save"
  fi
  # Google TV: the setup/repair app takes over as Home when the launcher is off (black screen)
  if has_pkg com.google.android.tungsten.setupwraith; then
    step "Google TV repair screen bondho: com.google.android.tungsten.setupwraith"
    sh_tv pm disable-user --user 0 com.google.android.tungsten.setupwraith && echo com.google.android.tungsten.setupwraith >> "$save"
  fi
  step "Hotel Launcher-ke Home app banachhi"
  sh_tv cmd package set-home-activity "$PKG/$CLS.HomeAlias"
  start_app_and_guard
  send_token
  echo
  echo "---------------- Check ----------------"
  echo "Home app        : $(home_pkg)"
  echo "Auto-start      : $(sh_tv appops get "$PKG" SYSTEM_ALERT_WINDOW)"
  echo "Home button     : $(sh_tv settings get secure enabled_accessibility_services)"
  [ -f "$save" ] && echo "Bondho kora app : $save (restore egulo abar chalu korbe)"
  echo "---------------------------------------"
  local r; r=$(ask "TV restart korbo? (y/n): ")
  [ "$r" = "y" ] || [ "$r" = "Y" ] && adb -s "$TV" reboot
  ok "Shesh. TV chalu hole sorasori hotel screen ashbe."
}

cmd_showroom() {
  need_adb; connect_tv; choose_app; install_app
  # showroom: the TV's own launcher stays on; the app opens at power-on and comes back when idle
  step "App chalu korchi"
  start_app_and_guard
  send_token
  echo
  echo "---------------- Check ----------------"
  echo "Home app        : $(home_pkg)"
  echo "Auto-start      : $(sh_tv appops get "$PKG" SYSTEM_ALERT_WINDOW)"
  echo "Idle detection  : $(sh_tv settings get secure enabled_accessibility_services)"
  echo "---------------------------------------"
  ok "Shesh. Kichukkhon keu remote na chaple TV nijei demo-te fire ashbe."
}

cmd_restore() {
  need_adb; connect_tv
  local save="$DIR/disabled-${TV//:/_}.txt" p
  if [ -f "$save" ]; then while read -r p; do [ -n "$p" ] && { step "Chalu korchi: $p"; sh_tv pm enable "$p"; }; done < "$save"; fi
  # always bring back the common Google TV / Android TV home apps
  for p in com.google.android.apps.tv.launcherx com.google.android.tungsten.setupwraith com.google.android.tvlauncher com.google.android.leanbacklauncher; do
    sh_tv pm enable "$p" >/dev/null
  done
  local u; u=$(ask "Hotel Launcher app-o muche felbo? (y/n): ")
  if [ "$u" = "y" ] || [ "$u" = "Y" ]; then
    sh_tv settings delete secure enabled_accessibility_services
    for p in com.atithitv.launcher com.rangs.hotelmode com.rangs.hotellauncher; do adb -s "$TV" uninstall "$p" >/dev/null 2>&1; done
  fi
  adb -s "$TV" reboot
  ok "Shesh. TV restart hole shadharon Google TV / Android TV home ashbe."
}

cmd_pair() {
  need_adb
  echo "TV-te: Wireless debugging > \"Pair device with pairing code\" khulun."
  local addr code
  addr=$(ask "Pairing-er IP:port (jemon 192.168.1.107:37215): ")
  code=$(ask "6 digit pairing code: ")
  [ -z "$addr" ] || [ -z "$code" ] && { err "IP:port ar code duto-i lagbe"; exit 1; }
  if adb pair "$addr" "$code"; then ok "Pair holo. Ebar setup chalan - Wireless debugging-er MUL paatar IP:port diben (pairing port noy)."
  else err "Pair hoyni - code ar port abar dekhe din (code kichhukkhon por bodlay)"; fi
}

cmd_find() {
  need_adb
  step "Ei Wi-Fi-te Wireless debugging chalu TV khunjchi (kichu second)"
  adb mdns services 2>/dev/null | tr -d '\r' | grep -E "_adb" || info "Kichu paoa jayni. TV-te Wireless debugging chalu ache kina dekhun."
  echo
  info "Ekhon connect kora: "; adb devices -l | tail -n +2
}

cmd_update() {
  step "Script update korchi"
  curl -fsSL "$SERVER/setup/atithi-tv.sh" -o "$DIR/atithi-tv.sh.new" && mv "$DIR/atithi-tv.sh.new" "$DIR/atithi-tv.sh" && chmod +x "$DIR/atithi-tv.sh" && ok "Update holo" || err "Update hoyni"
}

menu() {
  echo "============================================================"
  echo "  Atithi TV / Rangs Hotel TV - phone theke TV setup"
  echo "============================================================"
  echo "  1) Pair (notun TV, prothombar)"
  echo "  2) Hotel room TV setup"
  echo "  3) Showroom demo TV setup"
  echo "  4) TV-ke age-r moto ferano (restore)"
  echo "  5) Wi-Fi-te TV khunjun"
  echo "  6) Ei script update"
  echo "  0) Ber hon"
  case "$(ask "Kon-ta? ")" in
    1) cmd_pair ;; 2) cmd_setup ;; 3) cmd_showroom ;; 4) cmd_restore ;; 5) cmd_find ;; 6) cmd_update ;; *) exit 0 ;;
  esac
}

case "${1:-}" in
  pair) cmd_pair ;; setup) cmd_setup ;; showroom) cmd_showroom ;; restore) cmd_restore ;; find) cmd_find ;; update) cmd_update ;;
  *) menu ;;
esac
