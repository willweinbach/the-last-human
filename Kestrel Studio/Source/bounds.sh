#!/bin/zsh
set -eu
dir="Kestrel Studio"
v="$1"
shift
blender -b -t 2 --disable-autoexec "$dir/02 Stages/$v.blend" --python-exit-code 1 -P "$dir/Source/bounds.py" -- "$@"
