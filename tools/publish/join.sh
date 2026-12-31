#!/usr/bin/env bash
# Joins both architectures under one name and prints what needs its provenance signed as "images=[...]".
# It can run again after a failure: it carries on from what is already there.
set -euo pipefail
registry=${REGISTRY:-ghcr.io/${GITHUB_REPOSITORY_OWNER,,}}
commit=${GITHUB_SHA:-$(git rev-parse HEAD)}
export STACKQUEST_REPO=$PWD STACKQUEST_REGISTRY=$registry
launcher=$registry/stackquest-labs:$commit

digest() { docker buildx imagetools inspect --format '{{.Manifest.Digest}}' "$1" 2>/dev/null; }

# GHCR may take a moment to show what it has just received.
fresh_digest() {
  local try
  for try in 1 2 3 4 5 6; do
    digest "$1" && return
    echo "== $1 is not visible yet ($try of 6)" >&2
    sleep "${RETRY_SECONDS:-5}"
  done
  return 1
}

describe() {
  case $1 in
    "$launcher") echo "StackQuest Labs: practise coding interviews with real projects, in a full VS Code in your browser" ;;
    *) echo "Editor and tools for the exercises of StackQuest Labs. StackQuest downloads it when it needs it" ;;
  esac
}

entries=()
while read -r tag; do
  if ! found=$(digest "$tag"); then
    # The page of the package on GitHub shows this description.
    docker buildx imagetools create --annotation "index:org.opencontainers.image.source=https://github.com/eChrls/StackQuest-Labs" \
      --annotation "index:org.opencontainers.image.licenses=MIT" \
      --annotation "index:org.opencontainers.image.description=$(describe "$tag")" --tag "$tag" "$tag-amd64" "$tag-arm64" >&2
    found=$(fresh_digest "$tag")
  fi
  # The signature is stored next to the image, under its digest. The launcher always goes in: "latest" waits for this list.
  if [ "$tag" = "$launcher" ] || ! digest "${tag%:*}:${found/:/-}" >/dev/null; then
    entries+=("{\"name\":\"${tag%:*}\",\"tag\":\"${tag##*:}\",\"digest\":\"$found\"}")
  fi
done < <(node launcher/bin/images.js list | awk '{ print $3 }'; echo "$launcher")
echo "images=[$(IFS=,; echo "${entries[*]}")]"
