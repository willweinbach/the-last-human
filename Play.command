#!/bin/zsh -f
# Local desktop launcher for a built copy. The server remains in the foreground.
set -eu
cd "${0:A:h}"
path=("$HOME/.local/share/mise/installs/node/24/bin" /opt/homebrew/bin /usr/local/bin $path)
if ! command -v node >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0])>=24?0:1)' ; then
  print -ru2 -- "The Last Human needs Node.js 24 or later."
  exit 1
fi
if [[ ! -r dist/index.html || ! -r node_modules/ws/package.json ]]; then
  print -ru2 -- "The built game is missing. See README.md for setup."
  exit 1
fi
print -r -- "Keep this window open while you play. Press Control-C here to stop the game."
exec node server/start.ts --desktop "$@"
