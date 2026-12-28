#!/bin/bash
# Native 24 fps shots in 16-bit RGB. Writes complete PNGs atomically.
set -euo pipefail
cd "$(dirname "$0")"
base=${CITY_OUTPUT:-../../../work/signal}
w=${CITY_WIDTH:-4096}
aa=${CITY_SAMPLES_ROOT:-2}
exe=../../../work/signal/city-preview/shoot
./build.sh
revision="$(cat *.h shoot.cpp build.sh | shasum -a 256 | cut -d ' ' -f 1)-$w-$aa"
mkdir -p "$base"
if [ -f "$base/city.revision" ] && [ "$(cat "$base/city.revision")" != "$revision" ]; then
  printf '%s\n' "A different version of the exterior exists here. Select a separate CITY_OUTPUT directory." >&2
  exit 2
fi
printf '%s\n' "$revision" > "$base/city.revision"
shoot() {
  local scene=$1 first=$2 last=$3 j png
  mkdir -p "$base/$scene"
  for (( j=first; j<=last; j++ )); do
    printf -v png '%04d.png' "$j"
    [ ! -s "$base/$scene/$png" ] || continue
    "$exe" "$scene" "$j" "$j" "$base/$scene" "$w" "$aa"
  done
}
# Give the editor anchors before exposing the complete arcs.
if [ "$#" -eq 3 ]; then
  shoot "$@"
else
  shoot tower 1 1
  shoot skyline 1 1
  shoot hospital 1 1
  shoot hospital 36 36
  shoot hospital 72 72
  shoot skyline 46 46
  shoot skyline 92 92
  shoot tower 54 54
  shoot tower 108 108
  shoot tower 2 108
  shoot skyline 2 92
  shoot hospital 2 72
fi
