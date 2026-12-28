#!/bin/zsh
set -eu
d='Kestrel Studio'
log="$d/Work/shells-$1.log"
nice -n 10 blender -b -t 2 --factory-startup --disable-autoexec --python-exit-code 1 -P "$d/Source/manifold.py" -- "$@" > "$log" 2>&1 || { tail -19 "$log";exit 1; }
grep 'tallies' "$log"
