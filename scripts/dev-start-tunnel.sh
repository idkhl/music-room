#!/usr/bin/env bash
# No cargo/Rust on the host: backend runs in Docker, Expo runs locally.
# Same idea as before: `expo start -c --tunnel` + API on :3000.
set -uo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ ! -f "$ROOT_DIR/backend/.env" ]]; then
  echo "==> Missing backend/.env — copy backend/.env.example and fill it in."
  exit 1
fi

echo "==> Starting backend container only (no cargo on this machine)…"
if ! docker compose up backend -d; then
  echo "==> docker compose failed. Is Docker running?"
  exit 1
fi

echo "==> Waiting for backend on http://localhost:3000 …"
ready=0
for _ in $(seq 1 120); do
  if curl -fsS http://localhost:3000/ >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 1
done

if [[ "$ready" != "1" ]]; then
  echo "==> Backend did not become ready. Logs:"
  docker compose logs --tail 40 backend 2>/dev/null || true
  exit 1
fi
echo "==> Backend ready (Docker, port 3000)."

LAN_IP="$("$ROOT_DIR/scripts/lan-ip.sh" 2>/dev/null || true)"
if [[ -n "$LAN_IP" ]]; then
  export EXPO_PUBLIC_API_URL="http://${LAN_IP}:3000"
  echo "==> API default for this session: $EXPO_PUBLIC_API_URL"
  echo "    On the phone: same Wi‑Fi → « Adresse du serveur » can stay on this,"
  echo "    or set it manually if login fails."
else
  echo "==> Could not detect LAN IP — API default stays http://localhost:3000"
  echo "    (fine on this Mac; on a phone set « Adresse du serveur » to your LAN IP:3000)."
fi

echo ""
echo "==> Starting Expo locally: npx expo start -c --tunnel"
echo "    Scan Expo's QR (Expo Go) or press w for web. Ctrl+C stops Expo only."
echo "    Backend container keeps running — stop with: make docker-down"
echo ""

exec npx expo start -c --tunnel
