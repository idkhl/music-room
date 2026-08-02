#!/usr/bin/env bash
# Music Room — ramp-up / load smoke (Apache Bench)
#
# Does NOT start the server. Start it yourself first:
#   cargo run
#
# Usage:
#   ./scripts/bench.sh
#   BASE_URL=http://127.0.0.1:3000 N=2000 C=50 ./scripts/bench.sh
#   TOKEN='<jwt>' ./scripts/bench.sh   # also benches an authenticated polling route
#
# Fill results into docs/RAMPUP.md after the run.

set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:3000}"
N="${N:-1000}"          # total requests
C="${C:-50}"            # concurrency
TOKEN="${TOKEN:-}"      # optional Bearer JWT for protected routes

if ! command -v ab >/dev/null 2>&1; then
  echo "error: Apache Bench (ab) not found. Install apache2-utils / use macOS ab." >&2
  exit 1
fi

echo "== Music Room ramp-up =="
echo "BASE_URL=$BASE_URL  N=$N  C=$C"
echo

echo "-- check server --"
if ! curl -sf -o /dev/null "$BASE_URL/"; then
  echo "error: server not reachable at $BASE_URL/" >&2
  echo "Start it with: cargo run" >&2
  exit 1
fi
echo "OK $BASE_URL/"
echo

echo "-- machine snapshot (fill docs/RAMPUP.md) --"
uname -a || true
if command -v sysctl >/dev/null 2>&1; then
  echo "cpus: $(sysctl -n hw.ncpu 2>/dev/null || echo '?')"
  mem="$(sysctl -n hw.memsize 2>/dev/null || true)"
  if [[ -n "${mem:-}" ]]; then
    echo "ram_bytes: $mem"
  fi
fi
if command -v nproc >/dev/null 2>&1; then
  echo "nproc: $(nproc)"
fi
echo

echo "-- bench 1: GET / (public health) --"
ab -n "$N" -c "$C" -l "$BASE_URL/"
echo

if [[ -n "$TOKEN" ]]; then
  HDR_FILE="$(mktemp)"
  echo "Authorization: Bearer $TOKEN" >"$HDR_FILE"
  trap 'rm -f "$HDR_FILE"' EXIT

  echo "-- bench 2: GET /user/me (authenticated) --"
  ab -n "$N" -c "$C" -l -H @"$HDR_FILE" "$BASE_URL/user/me"
  echo

  if [[ -n "${EVENT_ID:-}" ]]; then
    echo "-- bench 3: GET /events/\$EVENT_ID/playlist (polling-like) --"
    ab -n "$N" -c "$C" -l -H @"$HDR_FILE" "$BASE_URL/events/$EVENT_ID/playlist"
    echo
  else
    echo "(skip playlist bench: set EVENT_ID=<uuid> to include vote-service polling)"
  fi
else
  echo "(skip auth benches: set TOKEN=<jwt> to include /user/me and optional EVENT_ID playlist)"
fi

echo
echo "Done. Copy Requests/sec + latency into docs/RAMPUP.md and note CPU/RAM during the run."
