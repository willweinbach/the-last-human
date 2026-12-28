#!/bin/zsh
set -eu
dir='Kestrel Studio'; tag="$1"; shift
blender -b -t 3 --factory-startup --disable-autoexec --python-exit-code 1 -P "$dir/Source/audit.py" -- "$tag" "$@" > "$dir/Work/audit-$tag.log" 2>&1 || { tail -20 "$dir/Work/audit-$tag.log"; exit 1; }
.local/signal-studio/bin/python "$dir/Source/ledger.py" "$tag"
tail -6 "$dir/Work/audit-$tag.log"
