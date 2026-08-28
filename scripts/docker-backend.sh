#!/usr/bin/env bash
# Start only the Axum backend in Docker (no web container, no cargo on host).
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ ! -f "$ROOT_DIR/backend/.env" ]]; then
  echo "==> Missing backend/.env — copy backend/.env.example and fill it in."
  exit 1
fi

echo "==> Starting backend container (port 3000)…"
docker compose up backend -d

echo "==> Waiting for http://localhost:3000 …"
for _ in $(seq 1 120); do
  if curl -fsS http://localhost:3000/ >/dev/null 2>&1; then
    echo "==> Backend ready."
    echo "    API       : http://localhost:3000"
    echo "    Swagger   : http://localhost:3000/docs"
    LAN_IP="$("$ROOT_DIR/scripts/lan-ip.sh" 2>/dev/null || true)"
    if [[ -n "$LAN_IP" ]]; then
      echo "    From phone : http://${LAN_IP}:3000  (same Wi‑Fi, « Adresse du serveur »)"
    fi
    echo "    Stop      : make docker-down"
    exit 0
  fi
  sleep 1
done

echo "==> Backend did not become ready in time. Logs:"
docker compose logs --tail 40 backend
exit 1
