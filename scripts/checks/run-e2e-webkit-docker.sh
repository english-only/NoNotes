#!/usr/bin/env bash
# Run the WebKit Playwright project inside the official Playwright Ubuntu image
# (which ships the system libraries WebKit needs). Useful on hosts where
# installing the WebKit system dependencies would require root.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
IMAGE="${PLAYWRIGHT_IMAGE:-mcr.microsoft.com/playwright:v1.62.1-noble}"

if ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
  docker pull "$IMAGE"
fi

exec docker run --rm --network host \
  --user "$(id -u):$(id -g)" \
  -e HOME=/tmp \
  -e XDG_CACHE_HOME=/tmp/.cache \
  -e CI=1 \
  -v "$ROOT:/workspace" \
  -w /workspace \
  "$IMAGE" npx playwright test --project=webkit "$@"
