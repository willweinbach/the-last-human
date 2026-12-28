#!/bin/zsh
set -eu
d='Kestrel Studio'
file="$1";dest="$2";shift 2
mkdir -p "$d/$dest"
log="$d/$dest/parts-$5.log"
blender -b -t "${K_T:-4}" --disable-autoexec "$d/02 Stages/$file.blend" --python-exit-code 1 -P "$d/Source/cabinetproof.py" -- "$dest" "$@" > "$log" 2>&1 || { tail -22 "$log";exit 1; }
tail -6 "$log"
