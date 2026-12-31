#!/bin/sh
# For contributors: builds StackQuest from this folder and opens the browser. To play, use stackquest.sh.
set -eu
cd "$(dirname "$0")"
docker info >/dev/null 2>&1 || { echo "Docker is not running. Start it, wait until it is ready and try again." >&2; exit 1; }
docker compose up --build --detach --wait
url="http://localhost:${STACKQUEST_PORT:-17300}"
if command -v xdg-open >/dev/null 2>&1; then xdg-open "$url" >/dev/null 2>&1 || true
elif command -v open >/dev/null 2>&1; then open "$url" || true
fi
echo "StackQuest: $url   (to stop it: docker compose down)"
