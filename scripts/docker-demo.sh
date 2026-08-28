#!/usr/bin/env bash
# One-command Docker demo: builds + starts backend and web containers,
# waits for both to answer, then prints a camera-scannable QR for the web
# app (same-origin API, proxied by nginx — see docker/nginx-web.conf).
set -uo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=./network-tips.sh
source "$ROOT_DIR/scripts/network-tips.sh"
cd "$ROOT_DIR"

echo "==> Building and starting containers (backend + web)…"
docker compose up --build -d

wait_for() {
  local url="$1" label="$2"
  echo "==> Waiting for $label ($url)…"
  for _ in $(seq 1 90); do
    if curl -fsS "$url" >/dev/null 2>&1; then
      echo "==> $label ready."
      return 0
    fi
    sleep 1
  done
  echo "==> $label did not become ready in time. Check: make docker-logs"
  return 1
}

wait_for "http://localhost:3000/" "backend" || true
wait_for "http://localhost:8080/" "web" || true

LAN_IP="$("$ROOT_DIR/scripts/lan-ip.sh" 2>/dev/null || true)"
URL="http://${LAN_IP:-localhost}:8080"

echo ""
echo "==> Music Room web demo is up:"
echo "    On this machine           : http://localhost:8080"
if [[ -n "$LAN_IP" ]]; then
  echo "    On a phone (same Wi-Fi)   : $URL"
  echo ""
  echo "==> Scan this QR with your phone Camera (Safari / Chrome)."
  echo "    Do NOT scan it with Expo Go — this is a website, not an Expo bundle."
  echo "    URL if the camera won't read it: $URL"
  echo ""
  node "$ROOT_DIR/scripts/print-qr.js" "$URL"

  if curl -fsS --connect-timeout 2 "$URL" >/dev/null 2>&1; then
    echo ""
    echo "==> $URL is reachable from this machine."
  else
    echo ""
    echo "==> WARNING: $URL is NOT reachable via the LAN IP (localhost:8080 still works)."
    echo "    Docker Desktop / the macOS firewall is likely binding the port to loopback."
    echo "    Allow incoming connections for Docker, or type http://localhost:8080 on this Mac."
  fi
else
  echo "    (Could not detect a LAN IP — open http://localhost:8080 on this machine.)"
fi
echo ""
print_network_tips
echo "==> Containers stay running in the background until you run: make docker-down"
echo "    Logs: make docker-logs"
