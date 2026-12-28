#!/bin/zsh
set -eu
dir='Kestrel Studio'
proj="$1"; dst="$2"; pixels="$3"; samples="$4"
shift 4
mkdir -p "$dir/$dst"
if [[ -s "$dir/$dst/report.log" ]]; then
 cp -p "$dir/$dst/report.log" "$dir/$dst/session-$(date -u +%Y%m%dT%H%M%S)-$$.log"
fi
blender -b -t "${K_T:-4}" --disable-autoexec "$proj" --python-exit-code 1 -P "$dir/Source/optics.py" -- "$dst" "$pixels" "$samples" "$@" > "$dir/$dst/report.log" 2>&1 || { tail -22 "$dir/$dst/report.log"; exit 1; }
grep -c ^DONE "$dir/$dst/report.log" || true
tail -6 "$dir/$dst/report.log"
