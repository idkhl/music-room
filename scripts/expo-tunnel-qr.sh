#!/usr/bin/env bash
# Start Expo with --tunnel, wait for the public https://*.exp.direct URL, print QR.
# Scan with the phone Camera (Safari — not Expo Go) for Google Sign-In on phone.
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

normalize_exp_direct_web_url() {
  python3 - "$1" <<'PY'
import re, sys

raw = sys.argv[1] if len(sys.argv) > 1 else ""
pattern = re.compile(
    r"^(?:https://|exp://|http://)([a-zA-Z0-9][a-zA-Z0-9._-]*\.exp\.direct)(?::\d+)?(?:/.*)?$"
)
for token in re.findall(
    r"(?:https://|exp://|http://)[^\s\"']+\.exp\.direct[^\s\"']*",
    raw,
):
    m = pattern.match(token)
    if m:
        print(f"https://{m.group(1)}")
        sys.exit(0)
m = pattern.match(raw.strip())
if m:
    print(f"https://{m.group(1)}")
PY
}

pick_exp_direct_url_from_log() {
  normalize_exp_direct_web_url "$(cat "$LOG" 2>/dev/null || true)"
}

pick_exp_direct_url_from_ngrok_api() {
  curl -fsS http://127.0.0.1:4040/api/tunnels 2>/dev/null | python3 -c "
import json, re, sys

pattern = re.compile(
    r'^(?:https://|exp://|http://)([a-zA-Z0-9][a-zA-Z0-9._-]*\.exp\.direct)(?::\d+)?(?:/.*)?$'
)

try:
    data = json.load(sys.stdin)
except json.JSONDecodeError:
    sys.exit(0)

for tunnel in data.get('tunnels', []):
    url = tunnel.get('public_url', '')
    if '.exp.direct' not in url:
        continue
    m = pattern.match(url.strip())
    if m:
        print(f'https://{m.group(1)}')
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
  echo "==> Expo tunnel web URL (Safari / Google Sign-In):"
  echo "    $url"
  echo ""
  echo "==> Scan this QR with your phone Camera (Safari — not Expo Go):"
  node "$ROOT_DIR/scripts/print-qr.js" "$url"
  echo ""
  echo "==> Google Cloud Console — add to origins AND redirect URIs:"
  echo "    $url"
  echo ""
  echo "==> Backend: run 'make docker-backend' if not already up."
  echo "    On the phone, set « Adresse du serveur » to ngrok HTTPS :3000"
  echo "    if API calls fail (this page is HTTPS → API must be HTTPS too)."
  echo ""
  echo "==> Expo is running. Ctrl+C stops Metro."
}

echo "==> Starting: npx expo start -c --tunnel"
echo "    Waiting for https://….exp.direct (not exp://, not ngrok-free.dev)"
echo ""

npx expo start -c --tunnel 2>&1 | tee "$LOG" &
EXPO_PID=$!

TUNNEL_READY=0
HTTPS_URL=""
for _ in $(seq 1 180); do
  if grep -qE 'failed to start tunnel|remote gone away' "$LOG"; then
    echo ""
    echo "==> Expo tunnel failed (bundled ngrok is often broken)."
    echo "    Fallback: make docker-demo && ngrok http 8080"
    echo "    Then: node scripts/print-qr.js https://YOUR-NGROK-URL"
    exit 1
  fi

  if grep -q 'Tunnel ready' "$LOG"; then
    TUNNEL_READY=1
  fi

  HTTPS_URL="$(pick_exp_direct_url_from_log)"
  if [[ -z "$HTTPS_URL" && "$TUNNEL_READY" == "1" ]]; then
    HTTPS_URL="$(pick_exp_direct_url_from_ngrok_api)"
  fi

  if [[ -n "$HTTPS_URL" ]]; then
    print_qr_once "$HTTPS_URL"
    break
  fi

  sleep 1
done

if [[ "$QR_PRINTED" != "1" ]]; then
  echo ""
  echo "==> Timed out waiting for https://….exp.direct (3 min)."
  echo "    Expo may still be starting — watch the logs above."
  echo "    Look for a line containing '.exp.direct' or press w in Expo for the web URL."
  echo "    Fallback: make docker-demo + ngrok http 8080"
fi

wait "$EXPO_PID"
