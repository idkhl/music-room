#!/usr/bin/env bash
# Prints this machine's LAN IPv4 address (best effort), or exits 1 if none
# could be found. Used by `make start` / `make docker-demo` so a phone on
# the same Wi-Fi can reach this computer.
set -euo pipefail

# macOS
if [[ "$(uname)" == "Darwin" ]]; then
  for iface in en0 en1 en2 en3 en4; do
    ip="$(ipconfig getifaddr "$iface" 2>/dev/null || true)"
    if [[ -n "$ip" ]]; then
      echo "$ip"
      exit 0
    fi
  done
fi

# Linux with `ip route` (most distros)
if command -v ip >/dev/null 2>&1; then
  ip="$(ip route get 1.1.1.1 2>/dev/null | sed -n 's/.*src \([0-9.]*\).*/\1/p' | head -n1 || true)"
  if [[ -n "$ip" ]]; then
    echo "$ip"
    exit 0
  fi
fi

# Linux fallback
if command -v hostname >/dev/null 2>&1; then
  ip="$(hostname -I 2>/dev/null | awk '{print $1}' || true)"
  if [[ -n "$ip" ]]; then
    echo "$ip"
    exit 0
  fi
fi

exit 1
