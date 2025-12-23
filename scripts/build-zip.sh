#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="$ROOT_DIR/dist"

mkdir -p "$DIST_DIR"
rm -f "$DIST_DIR/extension.zip"

(
  cd "$ROOT_DIR/extension"
  zip -r "$DIST_DIR/extension.zip" . -x "*.DS_Store"
)

echo "Wrote: $DIST_DIR/extension.zip"

