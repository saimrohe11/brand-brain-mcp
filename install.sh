#!/usr/bin/env sh
# Safe POSIX installer for Brand Brain MCP (macOS / Linux)
# Zero external runtime dependencies; requires Node.js v18+.
set -eu

TARGET="all"
SCOPE="project"

while [ "$#" -gt 0 ]; do
  case "$1" in
    --target)
      TARGET="${2:-all}"
      shift 2
      ;;
    --scope)
      SCOPE="${2:-project}"
      shift 2
      ;;
    -h|--help)
      echo "Usage: ./install.sh [--target claude|antigravity|cursor|codex|all] [--scope project|global]"
      exit 0
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 1
      ;;
  esac
done

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js v18+ is required but was not found in PATH." >&2
  exit 1
fi

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
node "$SCRIPT_DIR/bin/cli.mjs" install --target "$TARGET" --scope "$SCOPE"
