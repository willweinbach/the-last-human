#!/bin/sh
set -eu
cd "$(dirname "$0")"
PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
export PATH
if ! command -v node >/dev/null 2>&1; then
  echo "Install Node.js 24 or later, then open this shortcut again."
  exit 1
fi
exec node play.mjs
