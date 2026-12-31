#!/bin/sh
# Test command of the web exercises: starts the application if nothing has, waits for it and runs one Playwright project.
# Usage: sh qa/playwright/web-test.sh <project> <npm script> <port>
cd "$(dirname "$0")/../.." || exit 1
url="http://127.0.0.1:$3/"
app='{"port":'"$3"',"processes":[{"name":"cms","in":"services/cms-api","run":"npm start","ready":"http://127.0.0.1:4000/healthz"},{"name":"web","run":"npm run '"$2"'","ready":"'"$url"'"}]}'
# A second copy leaves at once, so this is safe while "View app" is open.
STACKQUEST_WORKSPACE="$PWD" setsid stackquest-app "$app" >/tmp/stackquest-app.log 2>&1 </dev/null &
tries=0
until curl -s -m 2 http://127.0.0.1:7999/status | grep -q '^{"state":"ready"'; do
  tries=$((tries + 1))
  if [ "$tries" -ge 200 ]; then
    echo 'The application did not start:'
    curl -s -m 2 http://127.0.0.1:7999/status
    exit 1
  fi
  sleep 0.5
done
export EASY_BASE_URL="$url" INTERMEDIATE_BASE_URL="$url" ADVANCED_BASE_URL="$url"
export PLAYWRIGHT_JUNIT_OUTPUT_NAME=/tmp/stackquest/report.xml
mkdir -p /tmp/stackquest
cd qa/playwright && exec npx --no playwright test --project="$1" --reporter=list,junit --output=/tmp/stackquest/results
