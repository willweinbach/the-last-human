#!/bin/zsh
set -eu
v="$1"; sequence="$2"; shift 2
dir='Kestrel Studio'
blender -b -t 4 --disable-autoexec "$dir/00 Original v001/Cinema/Kestrel Exterior.blend" --python-exit-code 1 -P "$dir/Source/exterior.py" -- "$v" "$sequence" > "$dir/Work/approach-$v.log" 2>&1 || { tail -32 "$dir/Work/approach-$v.log"; exit 1; }
tail -6 "$dir/Work/approach-$v.log"
if [[ $# -gt 0 ]]; then
 K_LIMIT=${K_LIMIT:-2048} zsh "$dir/Source/proof.sh" "$dir/02 Stages/Approach $v.blend" "Work/south-$v" "${RES:-916}" "${SPP:-12}" "$@"
fi
