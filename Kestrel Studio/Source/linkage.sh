set -eu
p='Kestrel Studio'
blender -b -t 3 --disable-autoexec "${2:-$p/02 Stages/$1.blend}" --python-exit-code 1 -P "$p/Source/linkage.py" -- "$1" > "$p/Work/$1-linkage.log" 2>&1 || { tail -18 "$p/Work/$1-linkage.log" ;exit 1; }
tail -22 "$p/Work/$1-linkage.log"
