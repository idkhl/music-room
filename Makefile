.PHONY: install install-backend install-frontend backend frontend test-backend test-frontend test-journeys test-all typecheck bench clean

install: install-backend install-frontend

install-backend:
	cd backend && cargo fetch

install-frontend:
	npm install

backend:
	cd backend && cargo run

frontend:
	npx expo start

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
