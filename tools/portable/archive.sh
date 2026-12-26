#!/bin/sh
# Build one new ZIP from the prepared game, then extract it into a clean
# directory and play it with filesystem access restricted to that directory.
set -eu
cd "$(dirname "$0")/../.."
mode=
if [ "${1:-}" = --preview ]; then mode=--preview; shift; fi
if [ "$#" -ne 1 ]; then
  echo 'Usage: sh tools/portable/archive.sh [--preview] path/to/a-new.zip' >&2
  exit 2
fi
dest=$1
case "$dest" in
  /*.zip) ;;
  *.zip) dest=$PWD/$dest ;;
  *) echo 'Choose a .zip destination.' >&2; exit 2 ;;
esac
if [ -e "$dest" ] || [ -L "$dest" ]; then echo 'Choose a new ZIP destination.' >&2; exit 1; fi
stage=$(mktemp -d "$(dirname "$dest")/Kestrel.XXXXXXXX")
trap 'rm -rf "$stage"' EXIT
trap 'exit 1' HUP INT TERM
unset ZIPOPT UNZIP UNZIPOPT
node tools/portable/build.mjs ${mode:+"$mode"} "$stage/The Last Human"
(
  cd "$stage"
  zip -Xq0r game.zip 'The Last Human'
  mkdir 'Test copy'
  unzip -q game.zip -d 'Test copy'
  diff -qr 'The Last Human' 'Test copy/The Last Human'
)
node tools/portable/verify.mjs --all ${mode:+"$mode"} "$stage/Test copy/The Last Human"
# Both paths are on the same volume. Refuse a destination that appeared
# during verification and expose only the complete, already tested archive.
node --input-type=module -e 'import {linkSync} from "node:fs";linkSync(process.argv[1],process.argv[2])' "$stage/game.zip" "$dest"
printf 'Verified %s\n' "$dest"
