#!/bin/bash
# Only trust a previous successful push to this repository's main branch.
# Reuse identical guest bytes for frontend-only changes while the artifact exists.
set -euo pipefail
if [[ ${GITHUB_EVENT_NAME:-} != push || ${GITHUB_REF:-} != refs/heads/main ]]; then exit 0; fi
if ! git diff --quiet HEAD^ HEAD -- .dockerignore dockerfiles desktop examples scripts/images.sh scripts/blocks.py; then
  exit 0
fi
parent=$(git rev-parse HEAD^)
run=$(gh run list --repo "$GITHUB_REPOSITORY" --workflow deploy.yml --branch main --event push \
  --commit "$parent" --status success --limit 1 --json databaseId --jq '.[0].databaseId // empty') || exit 0
if [[ -z "$run" ]]; then exit 0; fi
previous=$(mktemp -d)
if gh run download "$run" --repo "$GITHUB_REPOSITORY" --dir "$previous" --name github-pages; then
  tar -xf "$previous/artifact.tar" ./disks
  test -s disks/images.json
  echo "Preserving the OS images from main run $run"
fi
