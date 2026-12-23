#!/usr/bin/env bash
# Runs unit tests, and the end-to-end tests when the stack is up.
set -euo pipefail
cd "$(dirname "$0")/.."

go vet ./...
go test ./...

base="${BASE_URL:-http://localhost:3000/api}"
if curl -fsS -o /dev/null "$base/health"; then
  go test -count=1 -tags e2e ./tests
else
  echo "No server at $base, skipping end-to-end tests. Start it with: docker compose up -d" >&2
  exit 1
fi
