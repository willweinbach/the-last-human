#!/bin/zsh
set -e
v="$1"
area="$2"
shift 2
dir="Kestrel Studio"
blender -b -t 4 --disable-autoexec "$dir/00 Original v001/Intro/Kestrel.blend" --python-exit-code 1 -P "$dir/Source/remaster.py" -- "$v" "$area" > "$dir/Work/remaster-$v.log" 2>&1 || { tail -28 "$dir/Work/remaster-$v.log"; exit 1; }
tail -7 "$dir/Work/remaster-$v.log"
if [[ $# -ge 1 ]]; then
 blender -b -t 4 --disable-autoexec "$dir/02 Stages/Incident $v.blend" --python-exit-code 1 -P "$dir/Source/optics.py" -- "Work/$v" "${RES:-960}" "${SPP:-12}" "$@" > "$dir/Work/contact-$v.log" 2>&1 || { tail -22 "$dir/Work/contact-$v.log"; exit 1; }
 tail -5 "$dir/Work/contact-$v.log"
fi
