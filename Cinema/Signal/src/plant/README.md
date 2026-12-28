# Signal · Plant

These are three independent 24 fps takes. All camera moves, light changes, shutter motion and spring compression are keyed in Blender. The `grid` set, keypad, harnesses, wear and labels are built in this folder. `export.mjs` reconstructs the station from the game's `tools/level/services/shutdown.ts`. Its mesh export carries through the game's lever and guard pivots. The guard opens through 1.96 radians. The lever and live grid contacts remain in their original positions.

The code panel follows `shared/story/shutdown.ts` in Ada, Atlas, Eve order. Its indicator lenses show three filled circles and have no access to a game session or its secret digits.

| Take | Frames | Local cues at 24 fps, counting from 1 |
| --- | ---: | --- |
| `grid` | 72 | The three yokes begin moving on 9, 27, 45. They hit the stops on 19, 37, 55. |
| `code` | 80 | Ada, Atlas and Eve light on 19, 40, 61. |
| `switch` | 88 | The catch releases at 18. The guard reaches its upper stop at 68, then settles. |

## Working setup

Run these commands from `Cinema/Signal/src/plant`. The production setup used Blender 5.3, Node 26 with native TypeScript support, the game's existing dependencies, and the macOS DIN Alternate Bold font. Blender falls back to its built-in face if DIN is unavailable. Use one process at a time because the station exports share a cache.

To proof all 240 frames and save the packed scenes locally, run

```sh
for shot in grid code switch
do
  OPENBLAS_NUM_THREADS=1 blender -b --factory-startup -t 2 --python-exit-code 1 -P film.py -- "$shot" --width 640 --samples 4 --stage --draft || break
done
blender -b --factory-startup -t 2 --python-exit-code 1 -P check.py
node verify.mjs --draft
```

To inspect one full-size frame before delivery, run

```sh
OPENBLAS_NUM_THREADS=1 blender -b --factory-startup -t 2 --python-exit-code 1 -P film.py -- switch --width 4096 --samples 16 --frame 60
```

To render the full plates on a Metal device, run

```sh
for shot in grid code switch
do
  OPENBLAS_NUM_THREADS=1 blender -b --factory-startup -t 2 --python-exit-code 1 -P film.py -- "$shot" --metal --width 4096 --samples 16 --stage --final || break
done
blender -b --factory-startup -t 2 --python-exit-code 1 -P check.py
node verify.mjs
```

Omit `--metal` for a CPU render. `--only-stage` writes the packed scene without rendering. Select frames with `--frame 1 19 42` or an inclusive range with `--first 20 --last 35`.

## Outputs and checks

- `--final` writes RGB16 PNGs under `Cinema/work/signal/<take>/`, starting at `0001.png`. Completed frames are preserved so an interrupted render can resume. Move the old take aside before rendering a revised take.
- The full 4096 × 2160 frames include overscan. Keep rows 158 through 2001 inclusive for the 2.22 edit. The source shots have no bars, text overlays or audio.
- `--stage` saves `cache/<take>.blend`. The remaining proofs and the station mesh cache also stay in the ignored `cache` directory.
- `check.py` opens each packed scene and checks the camera path, framing, lamp sequence, motion blur, guard timing, spring clearance and unchanged handle. `verify.mjs` decodes the PNGs, checks their size and continuity, and writes a contact print in the edit crop.
