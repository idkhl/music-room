#!/usr/bin/env bash
# Start Expo with --tunnel, wait for the public HTTPS URL, print a Safari QR.
# Scan with the phone Camera (not Expo Go) — required for Google Sign-In on phone.
set -uo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

LOG="$(mktemp)"
EXPO_PID=""
QR_PRINTED=0

cleanup() {
  if [[ -n "$EXPO_PID" ]] && kill -0 "$EXPO_PID" 2>/dev/null; then
    kill "$EXPO_PID" 2>/dev/null || true
  fi
  rm -f "$LOG"
}
trap cleanup EXIT INT TERM

pick_https_url_from_log() {
  grep -oE 'https://[a-zA-Z0-9_-]+\.exp\.direct' "$LOG" 2>/dev/null | head -1 || true
}

pick_https_url_from_ngrok_api() {
  curl -fsS http://127.0.0.1:4040/api/tunnels 2>/dev/null | python3 -c "
import json, sys
try:
    data = json.load(sys.stdin)
except json.JSONDecodeError:
    sys.exit(0)
for tunnel in data.get('tunnels', []):
    url = tunnel.get('public_url', '')
    if url.startswith('https://'):
        print(url)
        break
" 2>/dev/null || true
}

print_qr_once() {
  local url="$1"
  if [[ "$QR_PRINTED" == "1" ]]; then
    return
  fi
  QR_PRINTED=1

  echo ""
  echo "==> HTTPS URL for Safari / Google Sign-In:"
  echo "    $url"
  echo ""
  echo "==> Scan this QR with your phone Camera (Safari — not Expo Go):"
  node "$ROOT_DIR/scripts/print-qr.js" "$url"
  echo ""
  echo "==> Google Cloud Console — add to origins AND redirect URIs:"
  echo "    $url"
  echo ""
  echo "==> Backend: run 'make docker-backend' (or cargo run) if not already up."
  echo "    On the phone, set « Adresse du serveur » to your ngrok HTTPS URL"
  echo "    for port 3000 if login/API calls fail (HTTPS page → HTTPS API)."
  echo ""
  echo "==> Expo is running. Ctrl+C stops Metro."
}

echo "==> Starting: npx expo start -c --tunnel"
echo ""

npx expo start -c --tunnel 2>&1 | tee "$LOG" &
EXPO_PID=$!

HTTPS_URL=""
for _ in $(seq 1 180); do
  if grep -qE 'failed to start tunnel|remote gone away' "$LOG"; then
    echo ""
    echo "==> Expo tunnel failed (bundled ngrok is often broken)."
    echo "    Fallback: make docker-demo && ngrok http 8080"
    echo "    Then: node scripts/print-qr.js https://YOUR-NGROK-URL"
    exit 1
  fi

  HTTPS_URL="$(pick_https_url_from_log)"
  if [[ -z "$HTTPS_URL" ]]; then
    HTTPS_URL="$(pick_https_url_from_ngrok_api)"
  fi

  if [[ -n "$HTTPS_URL" ]]; then
    print_qr_once "$HTTPS_URL"
    break
  fi

  sleep 1
done

if [[ "$QR_PRINTED" != "1" ]]; then
  echo ""
  echo "==> Timed out waiting for an HTTPS tunnel URL (3 min)."
  echo "    Expo may still be starting — watch the logs above."
  echo "    If tunnel never comes up, use: make docker-demo + ngrok http 8080"
fi

wait "$EXPO_PID"
