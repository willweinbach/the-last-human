#!/bin/zsh
set -eu
dir='Kestrel Studio'
v="$1"
dst="${2:-$v}"
blender -b -t 3 --disable-autoexec "$dir/02 Stages/$v.blend" --python-exit-code 1 -P "$dir/Source/motion.py" -- "$dst" > "$dir/Work/$dst-motion.log" 2>&1 || { tail -25 "$dir/Work/$dst-motion.log" ;exit 1; }
grep -E '^>|^([a-zA-Z 0-9]+) fixed' "$dir/Work/$dst-motion.log" | head -48
