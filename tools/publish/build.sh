#!/usr/bin/env bash
# Builds, scans and uploads the images of one architecture. Usage: tools/publish/build.sh amd64|arm64
# It runs on a computer of that architecture. REGISTRY is a local one for tests (docs/PUBLISHING.md).
set -euo pipefail
arch=$1
registry=${REGISTRY:-ghcr.io/${GITHUB_REPOSITORY_OWNER,,}}
commit=${GITHUB_SHA:-$(git rev-parse HEAD)}
trivy=${TRIVY:-aquasec/trivy:0.72.0}
export STACKQUEST_REPO=$PWD STACKQUEST_REGISTRY=$registry

published() { docker buildx imagetools inspect "$1" >/dev/null 2>&1; }

# Stops at what an update of the system fixes. What comes inside the editor and the labs is only reported: the labs contain old code on purpose.
scan() {
  local run=(docker run --rm -v /var/run/docker.sock:/var/run/docker.sock -v stackquest-trivy:/root/.cache "$trivy" image --quiet --timeout 15m)
  "${run[@]}" --scanners vuln --pkg-types library --severity CRITICAL --ignore-unfixed --table-mode detailed --exit-code 0 "$1"
  "${run[@]}" --scanners vuln --pkg-types os --severity HIGH,CRITICAL --ignore-unfixed --table-mode detailed --exit-code 1 "$1"
}

while read -r name _ tag; do
  if published "$tag"; then echo "== $name is already published"; continue; fi
  echo "== $name"
  local_name=$(node launcher/bin/images.js build "$name" | tee /dev/stderr | awk '$1 == "READY" { print $3 }')
  scan "$local_name"
  docker tag "$local_name" "$tag-$arch"
  docker push --quiet "$tag-$arch"
done < <(node launcher/bin/images.js list)

echo "== launcher"
launcher=$registry/stackquest-labs:$commit-$arch
# From the commit and not from the folder: nothing else can get in.
git archive "$commit" -- . ':!docs' ':!.github' ':!.githooks' ':!launcher/test' | docker build --quiet --file launcher/Dockerfile --target published --label "org.opencontainers.image.revision=$commit" --tag "$launcher" -
scan "$launcher"
docker push --quiet "$launcher"
