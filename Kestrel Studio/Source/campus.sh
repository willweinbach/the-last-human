#!/bin/zsh
set -eu
v="$1"; shell="$2"; sequence="$3"; shift 3
dir='Kestrel Studio'
blender -b -t 4 --factory-startup --disable-autoexec --python-exit-code 1 -P "$dir/Source/campus.py" -- "$v" "$shell" "$sequence" > "$dir/Work/campus-$v.log" 2>&1 || { tail -30 "$dir/Work/campus-$v.log"; exit 1; }
tail -11 "$dir/Work/campus-$v.log"
if [[ $# -gt 0 ]]; then
 K_LIMIT=${K_LIMIT:-2048} zsh "$dir/Source/proof.sh" "$dir/02 Stages/Campus $v.blend" "Work/inside-$v" "${RES:-916}" "${SPP:-12}" "$@"
fi
