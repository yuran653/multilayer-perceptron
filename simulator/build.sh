#!/bin/sh
# Builds the frontend, then the one simulator binary that embeds it (design.md "Build").
set -eu
cd "$(dirname "$0")"
(cd web && npm ci && npm run build)
touch web/dist/.gitkeep # vite empties dist/; the placeholder keeps go:embed compiling on a fresh clone
go build -o bin/simulator ./server/cmd/simulator
