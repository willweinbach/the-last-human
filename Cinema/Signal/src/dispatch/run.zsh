#!/bin/zsh
# Run this from the repository root, or any other working directory.
# Full and trial renders use Metal. Review, save and verify use the CPU.
set -euo pipefail
here=${0:A:h}
work="${here}/../../../work/signal"
mode=${1:-review}
shift || true
typeset -A counts
counts=(intercept 70 proof 68 radio 76 room 100)
if [[ $# -gt 0 ]]; then
    shots=("$@")
else
    shots=(intercept proof radio room)
fi
case "$mode" in
    review) common=(--preview --width 640 --samples 4 --scratch review) ;;
    save) common=(--width 4096 --save-blend) ;;
    verify) common=(--preview --width 640 --samples 4 --scratch reopen --reopen) ;;
    trial) common=(--gpu --width 4096 --scratch trial4k) ;;
    master) common=(--gpu --width 4096) ;;
    *) print -u2 'Usage: run.zsh [review|save|verify|trial|master] [intercept proof radio room]'; exit 2 ;;
esac
if [[ "${RESUME:-0}" = 1 && "$mode" != verify ]]; then
    common+=(--resume)
fi
export UV_THREADPOOL_SIZE=1
export OMP_NUM_THREADS=2
export OPENBLAS_NUM_THREADS=2
export RAYON_NUM_THREADS=2
if [[ "$mode" != verify ]]; then
    node "$here/displays.mjs"
fi
for shot in "${shots[@]}"; do
    count=${counts[$shot]}
    dest="$work/$shot"
    mkdir -p "$dest"
    args=(--shot "$shot" "${common[@]}")
    if [[ "$mode" != review && "$mode" != verify ]]; then
        if [[ "$shot" == room ]]; then
            args+=(--samples 30)
        else
            args+=(--samples 24)
        fi
    fi
    if [[ "$mode" == trial || "$mode" == verify ]]; then
        args+=(--frames 1 $((count/2)) "$count")
        if [[ "$mode" == verify && "$shot" == intercept ]]; then
            args+=(24 25)
        fi
    fi
    blender -b --factory-startup -t 2 --python-exit-code 1 -P "$here/plot.py" -- "${args[@]}" 2>&1 | tee "$dest/$mode.log"
    if [[ "$mode" == review ]]; then
        ffmpeg -nostdin -v error -y -threads 2 -filter_threads 1 -framerate 24 -i "$dest/review/%04d.png" \
          -vf crop=640:288:0:25,format=yuv420p -an -c:v libx264 -threads 2 -crf 13 -frames:v "$count" \
          -movflags +faststart "$dest/.dispatch-review-$$.mp4"
        mv "$dest/.dispatch-review-$$.mp4" "$dest/dispatch-review.mp4"
    fi
    if [[ "$mode" == review || "$mode" == master || "$mode" == verify ]]; then
        python3 "$here/check_print.py" "$mode" "$shot"
    fi
done
