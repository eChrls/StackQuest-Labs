#!/bin/sh
# Starts StackQuest and opens the browser.
set -eu
cd "$(dirname "$0")"
docker compose up --build --detach --wait
url="http://localhost:${STACKQUEST_PORT:-17300}"
if command -v xdg-open >/dev/null 2>&1; then xdg-open "$url" >/dev/null 2>&1 || true
elif command -v open >/dev/null 2>&1; then open "$url" || true
fi
echo "StackQuest: $url   (to stop it: docker compose down)"
