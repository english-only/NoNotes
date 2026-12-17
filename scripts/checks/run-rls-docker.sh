#!/usr/bin/env bash
# Run the Supabase migration + pgTAP RLS suite in a disposable Postgres 16
# container with pgTAP installed. This is a local verification harness; it does
# not touch any hosted project.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
IMAGE="${PGTAP_IMAGE:-manan-pgtap:16}"

if ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
  docker build -q -t "$IMAGE" -f "$ROOT/scripts/checks/pgtap/Dockerfile" "$ROOT/scripts/checks/pgtap"
fi

docker run --rm --network host \
  -v "$ROOT:/workspace:ro" \
  -v "$ROOT/scripts/checks/pgtap:/tmp/stubs:ro" \
  "$IMAGE" bash /tmp/stubs/run.sh
