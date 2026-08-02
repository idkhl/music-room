.PHONY: install install-backend install-frontend backend frontend test-backend test-frontend test-journeys test-all typecheck bench clean docker-up docker-up-mailpit docker-down docker-logs docker-ps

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

docker-up:
	docker compose up --build -d

docker-up-mailpit:
	docker compose -f docker-compose.yml -f docker-compose.mailpit.yml --profile mailpit up --build -d

docker-down:
	docker compose down

docker-logs:
	docker compose logs -f

docker-ps:
	docker compose ps
