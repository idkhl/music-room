.PHONY: install install-backend install-frontend backend frontend start start-tunnel expo-tunnel lan-ip test-backend test-frontend test-journeys test-all typecheck bench clean docker-up docker-up-mailpit docker-down docker-logs docker-ps docker-backend docker-demo

install: install-backend install-frontend

install-backend:
	cd backend && cargo fetch

install-frontend:
	npm install

backend:
	cd backend && cargo run

frontend:
	npx expo start

# One command: production web export + API proxy on :8080 + QR. Ctrl+C
# stops backend and the static server. Do not use Metro for phone browsers
# (Safari times out during the first compile).
start:
	@chmod +x scripts/dev-start.sh scripts/lan-ip.sh scripts/print-qr.js scripts/serve-web.js scripts/network-tips.sh
	@./scripts/dev-start.sh

# Backend in Docker (no cargo on host) + Expo locally with tunnel.
# Requires Docker + npm only. Ctrl+C stops Expo; backend stays up until
# make docker-down.
start-tunnel:
	@chmod +x scripts/dev-start-tunnel.sh scripts/lan-ip.sh
	@./scripts/dev-start-tunnel.sh

# Expo only: `expo start -c --tunnel` + QR of the HTTPS URL for Safari / Google.
# Does not start the backend — run make docker-backend first if needed.
expo-tunnel:
	@chmod +x scripts/expo-tunnel-qr.sh scripts/print-qr.js
	@./scripts/expo-tunnel-qr.sh

# Prints this machine's LAN IPv4 address (best effort).
lan-ip:
	@chmod +x scripts/lan-ip.sh
	@./scripts/lan-ip.sh

test-backend:
	cd backend && cargo test

test-frontend:
	npm test

test-journeys:
	cd backend && cargo test --test journeys

test-all: test-backend test-frontend typecheck

typecheck:
	npx tsc --noEmit

bench:
	cd backend && chmod +x scripts/bench.sh && ./scripts/bench.sh

clean:
	cd backend && cargo clean
	rm -rf node_modules

docker-up:
	docker compose up --build -d

docker-up-mailpit:
	docker compose -f docker-compose.yml -f docker-compose.mailpit.yml --profile mailpit up --build -d

docker-down:
	docker compose down

# Backend container only — no web image, no cargo on the host.
docker-backend:
	@chmod +x scripts/docker-backend.sh scripts/lan-ip.sh
	@./scripts/docker-backend.sh

docker-logs:
	docker compose logs -f

docker-ps:
	docker compose ps

# One command: builds + starts the backend and web containers, waits for
# both, then prints a scannable QR code for the web app (same-origin API
# via nginx — works straight from a phone browser on the same Wi-Fi).
docker-demo:
	@chmod +x scripts/docker-demo.sh scripts/lan-ip.sh scripts/print-qr.js scripts/network-tips.sh
	@./scripts/docker-demo.sh
