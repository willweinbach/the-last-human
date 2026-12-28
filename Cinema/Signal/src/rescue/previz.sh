#!/bin/bash
# Render a silent, cropped check of the rescue takes at 24 fps.
set -eu
cd "$(dirname "$0")/../../../.."
script=Cinema/Signal/src/rescue
tag=${1:-Motion}
width=${2:-512}
samples=${3:-3}
range=--cut
review=
if [ "${4:-}" = "--full" ]; then
    range=
    review=--full
fi
export OMP_NUM_THREADS=2 VECLIB_MAXIMUM_THREADS=2 OPENBLAS_NUM_THREADS=2
for shot in run-wide run-close bay; do
    blender -b -t 2 --factory-startup --python-exit-code 1 -P "$script/rush.py" -- \
        "$shot" --test --tag "$tag" --width "$width" --samples "$samples" $range
done
python3 -B "$script/rescue_edit.py" --test-tag "$tag" --width "$width" --preview $review
