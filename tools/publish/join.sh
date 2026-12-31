#!/usr/bin/env bash
# Joins both architectures under one name and prints what is new as "images=[...]", for the provenance.
set -euo pipefail
registry=${REGISTRY:-ghcr.io/${GITHUB_REPOSITORY_OWNER,,}}
commit=${GITHUB_SHA:-$(git rev-parse HEAD)}
export STACKQUEST_REPO=$PWD STACKQUEST_REGISTRY=$registry

digest() { docker buildx imagetools inspect --format '{{.Manifest.Digest}}' "$1" 2>/dev/null; }

entries=()
while read -r tag; do
  [ -z "$(digest "$tag" || true)" ] || continue
  docker buildx imagetools create --tag "$tag" "$tag-amd64" "$tag-arm64" >&2
  entries+=("{\"name\":\"${tag%:*}\",\"tag\":\"${tag##*:}\",\"digest\":\"$(digest "$tag")\"}")
done < <(node launcher/bin/images.js list | awk '{ print $3 }'; echo "$registry/stackquest-labs:$commit")
echo "images=[$(IFS=,; echo "${entries[*]}")]"
