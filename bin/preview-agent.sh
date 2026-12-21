#!/bin/sh
# Keeps the localhost preview running on this Mac, and rebuilds it every ten minutes.
#   bin/preview-agent.sh install     start both launchd agents now and at every login
#   bin/preview-agent.sh uninstall   stop them and remove them
#   bin/preview-agent.sh status      are they loaded, and is :8080 answering
#   bin/preview-agent.sh rebuild     what the timer runs (also fine by hand)
# Logs: data/logs/serve.log and data/logs/rebuild.log
set -e
cd "$(dirname "$0")/.."
TLN="$(pwd)"
NODE="${TLN_NODE:-$(command -v node || echo /usr/local/opt/node@22/bin/node)}"
PORT="${PORT:-8080}"
LOGS="$TLN/data/logs"
AGENTS="$HOME/Library/LaunchAgents"
SERVE=org.longestnow.preview.serve
REBUILD=org.longestnow.preview.rebuild
UID_="$(id -u)"
mkdir -p "$LOGS"

plist() { # label, interval-or-empty, program args...
  label=$1; interval=$2; shift 2
  {
    echo '<?xml version="1.0" encoding="UTF-8"?>'
    echo '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">'
    echo '<plist version="1.0"><dict>'
    echo "  <key>Label</key><string>$label</string>"
    echo '  <key>ProgramArguments</key><array>'
    for a in "$@"; do echo "    <string>$a</string>"; done
    echo '  </array>'
    echo "  <key>WorkingDirectory</key><string>$TLN</string>"
    echo "  <key>EnvironmentVariables</key><dict><key>PATH</key><string>$(dirname "$NODE"):/usr/bin:/bin:/usr/sbin:/sbin</string><key>PORT</key><string>$PORT</string></dict>"
    if [ -n "$interval" ]; then
      # No RunAtLoad: the service builds as it starts, and two builds at once trip over each other.
      echo "  <key>StartInterval</key><integer>$interval</integer>"
      echo "  <key>StandardOutPath</key><string>$LOGS/rebuild.log</string>"
      echo "  <key>StandardErrorPath</key><string>$LOGS/rebuild.log</string>"
    else
      echo '  <key>RunAtLoad</key><true/>'
      echo '  <key>KeepAlive</key><true/>'
      echo '  <key>ThrottleInterval</key><integer>30</integer>'
      echo "  <key>StandardOutPath</key><string>$LOGS/serve.log</string>"
      echo "  <key>StandardErrorPath</key><string>$LOGS/serve.log</string>"
    fi
    echo '</dict></plist>'
  } > "$AGENTS/$label.plist"
}

case "${1:-status}" in
  install)
    mkdir -p "$AGENTS"
    plist "$SERVE" "" "$NODE" "$TLN/bin/tln.js" serve --port "$PORT"
    plist "$REBUILD" 600 /bin/sh "$TLN/bin/preview-agent.sh" rebuild
    for l in $SERVE $REBUILD; do
      launchctl bootout "gui/$UID_/$l" 2>/dev/null || true
      # bootout finishes in the background; wait for it before loading the new copy.
      i=0; while launchctl print "gui/$UID_/$l" >/dev/null 2>&1 && [ $i -lt 20 ]; do sleep 0.5; i=$((i+1)); done
      launchctl bootstrap "gui/$UID_" "$AGENTS/$l.plist"
    done
    touch "$LOGS/.code-stamp"
    echo "installed; serving http://localhost:$PORT/ and rebuilding every 10 minutes (logs in data/logs/)"
    ;;
  uninstall)
    for l in $SERVE $REBUILD; do
      launchctl bootout "gui/$UID_/$l" 2>/dev/null || true
      rm -f "$AGENTS/$l.plist"
    done
    echo "uninstalled; nothing is serving or rebuilding now"
    ;;
  status)
    launchctl list | grep org.longestnow.preview || echo "no agents loaded"
    curl -s -o /dev/null -w "localhost:$PORT answers %{http_code}\n" "http://localhost:$PORT/" || echo "localhost:$PORT is not answering"
    ;;
  rebuild)
    # The service reads pages from disk on every request, so a fresh build shows at once.
    # If the engine's own code has changed, restart the service instead (it builds as it starts).
    lock="$LOGS/.rebuild.lock"
    mkdir "$lock" 2>/dev/null || { echo "$(date '+%F %T') skipped: a rebuild is already running"; exit 0; }
    trap 'rmdir "$lock"' EXIT
    stamp="$LOGS/.code-stamp"
    [ -f "$stamp" ] || touch "$stamp"
    if [ -n "$(find lib bin package.json -newer "$stamp" -type f 2>/dev/null | head -1)" ]; then
      touch "$stamp"
      echo "$(date '+%F %T') engine code changed: restarting the service"
      launchctl kickstart -k "gui/$UID_/$SERVE"
    else
      printf '%s ' "$(date '+%F %T')"
      "$NODE" bin/tln.js build
    fi
    # Keep the logs from growing without end.
    for f in "$LOGS/rebuild.log" "$LOGS/serve.log"; do
      [ -f "$f" ] && [ "$(wc -c < "$f")" -gt 5000000 ] && tail -c 1000000 "$f" > "$f.tmp" && cat "$f.tmp" > "$f" && rm "$f.tmp"
    done
    ;;
  *) sed -n 2,7p "$0"; exit 1 ;;
esac
