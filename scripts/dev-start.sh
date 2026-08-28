#!/usr/bin/env bash
# One-command local demo: backend + a PRODUCTION web export (not Metro).
# Metro's first phone compile is so slow Safari aborts the page.
# Ctrl+C stops both.
set -uo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=./network-tips.sh
source "$ROOT_DIR/scripts/network-tips.sh"
LOG_FILE="${TMPDIR:-/tmp}/music-room-backend.log"
WEB_LOG="${TMPDIR:-/tmp}/music-room-web.log"
BACKEND_PID=""
WEB_PID=""

cleanup() {
  echo ""
  if [[ -n "$WEB_PID" ]] && kill -0 "$WEB_PID" 2>/dev/null; then
    echo "==> Stopping web server (pid $WEB_PID)…"
    kill "$WEB_PID" 2>/dev/null || true
    wait "$WEB_PID" 2>/dev/null || true
  fi
  if [[ -n "$BACKEND_PID" ]] && kill -0 "$BACKEND_PID" 2>/dev/null; then
    echo "==> Stopping backend (pid $BACKEND_PID)…"
    kill "$BACKEND_PID" 2>/dev/null || true
    wait "$BACKEND_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

echo "==> Starting backend (cargo run) — logs: $LOG_FILE"
(cd "$ROOT_DIR/backend" && exec cargo run) >"$LOG_FILE" 2>&1 &
BACKEND_PID=$!

echo "==> Waiting for backend on http://localhost:3000 …"
ready=0
for _ in $(seq 1 90); do
  if curl -fsS http://localhost:3000/ >/dev/null 2>&1; then
    ready=1
    break
  fi
  if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
    echo "==> Backend exited early. Last log lines:"
    tail -n 40 "$LOG_FILE" 2>/dev/null || true
    exit 1
  fi
  sleep 1
done

if [[ "$ready" != "1" ]]; then
  echo "==> Backend did not become ready in time. Last log lines:"
  tail -n 40 "$LOG_FILE" 2>/dev/null || true
  exit 1
fi
echo "==> Backend ready."

LAN_IP="$("$ROOT_DIR/scripts/lan-ip.sh" 2>/dev/null || true)"
if [[ -z "$LAN_IP" ]]; then
  echo "==> Could not detect a LAN IP. A physical phone cannot reach localhost."
  echo "    Connect this machine to Wi-Fi, or open http://localhost:8080 on this Mac."
  LAN_IP="127.0.0.1"
fi

WEB_URL="http://${LAN_IP}:8080"

echo "==> Exporting production web build (minified, same-origin API)…"
cd "$ROOT_DIR"
# Empty EXPO_PUBLIC_API_URL = relative fetches (/auth/login), proxied by
# scripts/serve-web.js to the backend. Same trick as Docker/nginx.
if ! EXPO_PUBLIC_API_URL="" npx expo export --platform web; then
  echo "==> Web export failed."
  exit 1
fi

echo "==> Serving dist/ on 0.0.0.0:8080 (gzip + API proxy) — logs: $WEB_LOG"
node "$ROOT_DIR/scripts/serve-web.js" "$ROOT_DIR/dist" >"$WEB_LOG" 2>&1 &
WEB_PID=$!

echo "==> Waiting for web on http://localhost:8080 …"
web_ready=0
for _ in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:8080/ >/dev/null 2>&1; then
    web_ready=1
    break
  fi
  if ! kill -0 "$WEB_PID" 2>/dev/null; then
    echo "==> Web server exited early. Last log lines:"
    tail -n 40 "$WEB_LOG" 2>/dev/null || true
    exit 1
  fi
  sleep 1
done

if [[ "$web_ready" != "1" ]]; then
  echo "==> Web server did not become ready. Last log lines:"
  tail -n 40 "$WEB_LOG" 2>/dev/null || true
  echo "    Is port 8080 already in use (Docker)? Try: make docker-down"
  exit 1
fi

echo ""
echo "==> Music Room is ready (production web, not Metro)."
echo "    On this Mac              : http://localhost:8080"
echo "    On a phone (same Wi-Fi)  : $WEB_URL"
echo "    Backend                  : http://${LAN_IP}:3000"
echo ""
echo "==> Scan this QR with the phone Camera (Safari / Chrome)."
echo "    URL: $WEB_URL"
echo ""
node "$ROOT_DIR/scripts/print-qr.js" "$WEB_URL"
echo ""
print_network_tips
echo "==> Leave this terminal open. Ctrl+C stops everything."
echo ""

wait "$WEB_PID"
