#!/bin/sh
# Arranca StackQuest y abre el navegador.
set -eu
cd "$(dirname "$0")"
docker compose up --build --detach --wait
url="http://localhost:${STACKQUEST_PORT:-17300}"
if command -v xdg-open >/dev/null 2>&1; then xdg-open "$url" >/dev/null 2>&1 || true
elif command -v open >/dev/null 2>&1; then open "$url" || true
fi
echo "StackQuest: $url   (para cerrarlo: docker compose down)"
