#!/bin/bash
# Restore signed-in GitHub release assets beside a fresh checkout. Never
# unpack over a working scene or replace a texture changed by an artist.
set -euo pipefail
cd "$(dirname "$0")/.."
mode=${1:---studio}
case "$mode" in --studio|--game) ;; *) echo 'Use --game or --studio' >&2; exit 2 ;; esac
mkdir -p .local
stage=$(mktemp -d "$PWD/.local/restore.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
cache=${STUDIO_CACHE:-"$stage/media"}
mkdir -p "$cache" "$stage/tree"
cache=$(cd "$cache" && pwd)
files=(game.tar.aa game.tar.ab opening.tar)
folders=(public)
if [[ $mode == --studio ]]; then
  files+=(studio.tar displays.tar materials.tar.aa materials.tar.ab materials.tar.ac)
  folders+=(Cinema/work/stages Cinema/work/4k Cinema/work/panels Cinema/work/live Cinema/assets/vendor .local/reels output/imagegen)
fi
for dest in "${folders[@]}"; do
  if [[ -e "$dest" || -L "$dest" ]]; then
    echo "Existing $dest left untouched. Restore in a fresh checkout." >&2
    exit 1
  fi
done
for asset in "${files[@]}"; do
  if [[ ! -f "$cache/$asset" ]]; then
    gh release download studio-01 --repo willweinbach/the-last-human --pattern "$asset" --dir "$cache"
  fi
  awk -v f="$asset" '$2==f{print}' tools/studio-01.sha256 | (cd "$cache" && shasum -a 256 -c -)
done
cat "$cache"/game.tar.a{a,b} | tar -xf - -C "$stage/tree"
# This replaces only the original game print in the staging area.
tar -xf "$cache/opening.tar" -C "$stage/tree"
if [[ $mode == --studio ]]; then
  cat "$cache"/materials.tar.a{a,b,c} | tar -xf - -C "$stage/tree"
  # The latest exterior is already tracked in Git.
  tar -xf "$cache/studio.tar" -C "$stage/tree" Cinema/work/stages Cinema/work/4k Cinema/work/live Cinema/work/panels Cinema/assets/vendor
  tar -xf "$cache/displays.tar" -C "$stage/tree"
fi
for dest in "${folders[@]}"; do test -d "$stage/tree/$dest"; done
for dest in "${folders[@]}"; do
  mkdir -p "$(dirname "$dest")"
  if [[ -e "$dest" || -L "$dest" ]]; then echo "$dest changed during restore. Stopping." >&2; exit 1; fi
  mv -n "$stage/tree/$dest" "$dest"
done
echo "Restored $mode media."
