#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ ! -x backend/.venv/bin/python ]]; then
  python3 -m venv backend/.venv
  backend/.venv/bin/pip install --no-cache-dir -r backend/requirements.txt
fi

export CODEXRAY_DATABASE_URL="${CODEXRAY_DATABASE_URL:-sqlite:///$PWD/codexray.db}"
export CODEXRAY_ORIGINS='*'
export CODEXRAY_HOSTS='*'
backend/.venv/bin/uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8000 &
backend_pid=$!
cleanup() {
  kill "$backend_pid" 2>/dev/null || true
  wait "$backend_pid" 2>/dev/null || true
}
trap cleanup EXIT INT TERM
cd frontend
npm run dev -- --host 0.0.0.0 --port 3000
