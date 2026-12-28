set -eu
d='Kestrel Studio'
blender -b -t 2 --disable-autoexec "$d/02 Stages/$1.blend" --python-exit-code 1 -P "$d/Source/cords.py" -- "$1"
.local/signal-studio/bin/python "$d/Source/cords.py" "$1"
