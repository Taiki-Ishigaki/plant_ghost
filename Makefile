.PHONY: frontend backend server install-frontend install-backend sync-python

frontend:
	cd apps/ipad-web && npm run dev -- --host 0.0.0.0

backend:
	cd server && uv run uvicorn app.main:app --reload

server: backend

install-frontend:
	cd apps/ipad-web && npm install

install-backend:
	cd server && uv sync

sync-python:
	uv sync --all-packages
