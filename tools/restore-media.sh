#!/bin/bash
# Restore signed-in GitHub release assets beside a fresh checkout. Never
# unpack over a working scene or replace a texture changed by an artist.
set -euo pipefail
cd "$(dirname "$0")/.."
mode=${1:---studio}
case "$mode" in --studio|--game|--afterlight|--edits) ;; *) echo 'Use --game, --studio, --afterlight or --edits' >&2; exit 2 ;; esac
mkdir -p .local
stage=$(mktemp -d "$PWD/.local/restore.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
cache=${STUDIO_CACHE:-"$stage/media"}
mkdir -p "$cache" "$stage/tree"
cache=$(cd "$cache" && pwd)
files=(game.tar.aa game.tar.ab opening.tar)
folders=(public)
if [[ $mode == --afterlight ]]; then
  folders=()
  files=()
fi
if [[ $mode == --edits ]]; then
  folders=(Cinema/work/afterlight/Studio)
elif [[ $mode != --game ]]; then
  folders+=(Cinema/work/afterlight/Originals Cinema/work/afterlight/assets)
fi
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
fetch_asset() {
  local tag="$1" asset="$2" list="${3:-$1}"
  if [[ ! -f "$cache/$asset" ]]; then
    gh release download "$tag" --repo willweinbach/the-last-human --pattern "$asset" --dir "$cache"
  fi
  awk -v f="$asset" '$2==f{print; n++} END{exit n!=1}' "tools/$list.sha256" | (cd "$cache" && shasum -a 256 -c -)
}
if [[ $mode == --edits ]]; then
  for reel in first-call daybreak terrace blackout; do
    archive="edit-$reel.tar"
    fetch_asset game-04 "$archive" afterlight-edits
    tar -xf "$cache/$archive" -C "$stage/tree" Cinema/work/afterlight/Studio
  done
elif [[ $mode != --game ]]; then
  fetch_asset game-04 afterlight-stages.tar
  tar -xf "$cache/afterlight-stages.tar" -C "$stage/tree"
fi
if [[ $mode == --game || $mode == --studio ]]; then
  for asset in "${files[@]}"; do
    fetch_asset studio-01 "$asset"
  done
  fetch_asset game-02 runtime-02.tar
  fetch_asset game-03 runtime-03.tar
  fetch_asset game-04 runtime-04.tar
  cat "$cache"/game.tar.a{a,b} | tar -xf - -C "$stage/tree"
  # This replaces only the original game print in the staging area.
  tar -xf "$cache/opening.tar" -C "$stage/tree"
  # Overlay the current Dispatch and Briefing films, witness audio and site assets.
  tar -xf "$cache/runtime-02.tar" -C "$stage/tree"
  # Keep the v1 mesh, matching lighting, instrument labels and surface pages together.
  tar -xf "$cache/runtime-03.tar" -C "$stage/tree"
  # Restore all three matched film editions and the new in-game performance.
  tar -xf "$cache/runtime-04.tar" -C "$stage/tree"
  awk '$2 ~ /^public\// {print}' tools/game-04.sha256 | (cd "$stage/tree" && shasum -a 256 -c -)
fi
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
