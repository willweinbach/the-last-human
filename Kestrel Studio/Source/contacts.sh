#!/bin/zsh
set -eu
dir='Kestrel Studio'
v="$1";tag="$2";shift 2
blender -b -t 2 --disable-autoexec "$dir/02 Stages/$v.blend" --python-exit-code 1 -P "$dir/Source/facility_motion.py" -- "$tag" "$@" > "$dir/Work/$tag-contact.log" 2>&1 || { tail -17 "$dir/Work/$tag-contact.log";exit 1; }
tail -8 "$dir/Work/$tag-contact.log"
