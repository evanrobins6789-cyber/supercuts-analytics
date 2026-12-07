#!/bin/bash
# One-time setup for a Raspberry Pi that drives an in-store TV (2026-12-04).
# Run on a fresh "Raspberry Pi OS (64-bit)" WITH DESKTOP, as the normal user:
#
#   curl -sL https://supercuts-analytics-llxh.vercel.app/pi-setup.sh | bash -s -- STORE_CODE SCREEN [ROTATE]
#
#   STORE_CODE  e.g. 80793
#   SCREEN      menu (default) or ads: which of the store's two TVs this Pi drives
#               (1 = menu and 2 = ads also work, the old way of writing it)
#   ROTATE      0 (default), 90 or 270 for a TV mounted sideways
#
# What it does: boots straight to the desktop, turns off screen blanking,
# sets Eastern time, opens Chromium full-screen on this TV's screen page at
# every start (and re-opens it if it ever closes), and reboots every night at
# 4:30 AM. Content is never on the SD card: it's managed in the dashboard
# under Setup → TV Screens. To move this Pi to another store or screen,
# just run this again with the new numbers.
set -e

STORE="$1"
SCREEN="${2:-menu}"
ROTATE="${3:-0}"
SITE="${SITE:-https://supercuts-analytics-llxh.vercel.app}"

if [ -z "$STORE" ]; then
  echo "Usage: curl -sL $SITE/pi-setup.sh | bash -s -- STORE_CODE menu|ads [ROTATE]"
  exit 1
fi
if ! [[ "$STORE" =~ ^[0-9]{3,6}$ ]]; then echo "Store code should be numbers only (e.g. 80793)."; exit 1; fi
case "$SCREEN" in
  menu|Menu|MENU|1) SCREEN=menu ;;
  ads|Ads|ADS|ad|2) SCREEN=ads ;;
  *) echo "The second word should be menu or ads."; exit 1 ;;
esac
if [ "$(id -u)" = "0" ]; then echo "Run this as the normal user, not with sudo."; exit 1; fi

URL="$SITE/screen.html?store=$STORE&screen=$SCREEN"
if [ "$ROTATE" = "90" ] || [ "$ROTATE" = "270" ]; then URL="$URL&rotate=$ROTATE"; fi

echo "== Setting up this Pi as the $SCREEN TV for store $STORE"

# Chromium comes with the desktop version of Raspberry Pi OS.
if ! command -v chromium >/dev/null 2>&1 && ! command -v chromium-browser >/dev/null 2>&1; then
  echo "== Installing Chromium"
  sudo apt-get update
  sudo apt-get install -y chromium || sudo apt-get install -y chromium-browser
fi

mkdir -p "$HOME/signage"
cat > "$HOME/signage/screen.conf" <<EOF
URL="$URL"
EOF

cat > "$HOME/signage/start.sh" <<'EOF'
#!/bin/bash
# Started by the desktop at login (see pi-setup.sh). Keeps Chromium open
# full-screen on this TV's page. Only one copy runs at a time.
exec 9>/tmp/signage.lock
flock -n 9 || exit 0
source "$HOME/signage/screen.conf"
BROWSER="$(command -v chromium || command -v chromium-browser)"
PROFILE="$HOME/.config/signage-chromium"
# After a boot, wait up to 2 minutes for the Wi-Fi so Chromium doesn't open on
# a "no internet" page. With no internet at all it opens anyway: the page has
# a saved copy (screen-sw.js) and plays the content it already downloaded.
for i in $(seq 1 40); do
  curl -s -o /dev/null --max-time 3 "$URL" && break
  sleep 3
done
while true; do
  # After a power cut, don't show "Chromium didn't shut down correctly".
  if [ -f "$PROFILE/Default/Preferences" ]; then
    sed -i 's/"exited_cleanly":false/"exited_cleanly":true/; s/"exit_type":"[^"]*"/"exit_type":"Normal"/' "$PROFILE/Default/Preferences"
  fi
  "$BROWSER" --kiosk "$URL" \
    --user-data-dir="$PROFILE" \
    --noerrdialogs --disable-infobars --no-first-run \
    --disable-session-crashed-bubble --hide-crash-restore-bubble \
    --disable-features=Translate,TranslateUI \
    --autoplay-policy=no-user-gesture-required \
    --check-for-update-interval=31536000 \
    --password-store=basic
  sleep 5
done
EOF
chmod +x "$HOME/signage/start.sh"

echo "== Starting the screen at every login"
# labwc (current Raspberry Pi OS). A user autostart file replaces the
# system one, so start from a copy of it (keeps the taskbar, display settings
# and Ctrl+Alt+T for Terminal working behind the full-screen page).
mkdir -p "$HOME/.config/labwc"
if [ ! -f "$HOME/.config/labwc/autostart" ] && [ -f /etc/xdg/labwc/autostart ]; then
  cp /etc/xdg/labwc/autostart "$HOME/.config/labwc/autostart"
fi
touch "$HOME/.config/labwc/autostart"
grep -q "signage/start.sh" "$HOME/.config/labwc/autostart" || echo "$HOME/signage/start.sh &" >> "$HOME/.config/labwc/autostart"
# wayfire (older Bookworm images)
if [ -f "$HOME/.config/wayfire.ini" ] && ! grep -q "signage/start.sh" "$HOME/.config/wayfire.ini"; then
  if grep -q "^\[autostart\]" "$HOME/.config/wayfire.ini"; then
    sed -i "/^\[autostart\]/a signage = $HOME/signage/start.sh" "$HOME/.config/wayfire.ini"
  else
    printf "\n[autostart]\nsignage = %s/signage/start.sh\n" "$HOME" >> "$HOME/.config/wayfire.ini"
  fi
fi
# X11 / any desktop that reads ~/.config/autostart
mkdir -p "$HOME/.config/autostart"
cat > "$HOME/.config/autostart/signage.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=TV screen
Exec=$HOME/signage/start.sh
EOF

echo "== Desktop login without a password, no screen blanking, Eastern time"
sudo raspi-config nonint do_boot_behaviour B4 || true
sudo raspi-config nonint do_blanking 1 || true
sudo timedatectl set-timezone America/New_York || true
sudo raspi-config nonint do_hostname "sc-$STORE-$SCREEN" || true

echo "== Nightly restart at 4:30 AM"
echo "30 4 * * * root /sbin/shutdown -r now" | sudo tee /etc/cron.d/signage-reboot >/dev/null

echo ""
echo "Done. This Pi is the $SCREEN TV for store $STORE."
echo "Restarting in 10 seconds... (press Ctrl+C to cancel)"
sleep 10
sudo reboot
