# Dispatch

The 75-second game opening runs at 24 fps. The original [Signal cut](../edit.json), four sound stems and Blender timeline remain available for the trailer and the 90-second edit.

[cut.py](cut.py) defines the shot order and the gaps removed from the dialogue stem. The edit moves from the drive-by into the three introductions, cuts from the failed call to the saved recording, then returns to each robot for ten frames before Eve speaks. [mix.py](mix.py) places the mechanical contacts separately so the dialogue plays at its original speed. The last six frames are silent black.

## Make the local prints

Run from the game root with the original [studio setup](../README.md#setup), the Signal-v002 production Python environment with OpenCV, FFmpeg and Node. The local camera archive lives under `Cinema/work`. The grade step uses about 45 GB of temporary space in `$work/raw`.

```sh
short=Cinema/Signal/short
work=Cinema/work/signal-dispatch
production=Cinema/work/Signal-v002/Production/.venv/bin/python
mkdir -p "$work/mix" Cinema/work/signal-native/negative
clang++ -std=c++20 -O3 -ffast-math -mcpu=native -I/opt/homebrew/include -L/opt/homebrew/lib \
  Cinema/Signal/src/finish.cpp -lpng -o Cinema/work/signal-native/negative/finish
python3 -B "$short/cut.py"
.local/signal-studio/bin/python -B "$short/mix.py" "$work/mix/Dispatch.wav"
"$production" -B "$short/prepare.py" "$work"
"$production" -B "$short/picture.py" "$work"
node "$short/print.mjs" "$work"
```

Review `$work/stage/Dispatch.mp4` with [dispatch.vtt](dispatch.vtt). Add `--install` to the last command to make the checked HD copy, save both prints and the frame list in `Cinema/work/conform`, and switch the local HTML to the matching files in `public/film` and `dist/film`. Run after the game has been built. No server restart is needed. The landing page retains its separate trailer.

## Camera sources

[prepare.py](prepare.py) takes 16-bit, 4096 × 2160 RGB originals. The drive-by uses the first 96 wide and seven close exposures in `signal-native`. Eight developed archive rolls live in `$work/camera`. Other full-resolution rolls come from `signal`. The phone and two locked camera angles use `$work/renders`. [weather.py](weather.py) projects the depot rain through the Blender camera while the practical lights dim.

To recreate just the phone and the light passes from the stages, use these commands before the grade step. The other rolls stay untouched.

```sh
blender -b --factory-startup --disable-autoexec -t 6 --python-exit-code 1 \
  -P Cinema/Signal/src/native/take.py -- --output "$work/renders" --shots june-call --frames {48..97}
for shot in bay/bay-v002 june-empty/june-empty-v003
do
  blender -b "Cinema/work/Signal-v002/Stages/$shot.blend" --disable-autoexec --python-exit-code 1 \
    -P "$short/lighting.py" -- "$work" "${shot%/*}"
done
```

Use `node --test tests/signal-film.test.mjs tests/portable.test.mjs` to check shot bounds, caption timing and the portable release checks for both editions.
