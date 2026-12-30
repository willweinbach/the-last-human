# Signal

The current opening and two endings are in [Afterlight](../Afterlight/README.md). They use the stages and isolated tracks created for Signal. [Dispatch](short/README.md) is the previous short cut. The [menu cameras](src/dispatch/README.md#main-menu) share the film’s Operations set. This directory contains the 90-second source film for **The Last Human**. The [cut list](edit.json) has 27 continuous shots at 24 fps. Frame 0 in the cut corresponds to frame 1 in Blender. Each shot’s `first` is the first numbered camera file in use.

Open **The Last Human - Signal.blend** in the parent directory to edit. Keep the game’s `public/film/briefing.mp4` and the four [sound tracks](sound) in place. Blender uses relative paths. The first four channels are dialogue, effects, ambience and score. Channel 5 holds the cuts, with each camera source and frame range under Custom Properties. Channel 6 holds the optional English captions and starts muted. The full film uses [briefing.vtt](briefing.vtt). Dispatch uses [its own timed captions](short/dispatch.vtt).

## Files to change

| Time | Scene | Source |
| --- | --- | --- |
| 0–6.5 s, 48–52 s | Rescue in motion and the ambulance that stayed behind | [Rescue](src/rescue/README.md) |
| 6.5–32 s, 79–84 s | Ada, Atlas and Eve in the workshop, the conspiracy and Eve’s last question | [Actors](src/actors/take.py) and [performances](src/actors/performance.py) |
| 9–22 s | Ada’s coil, Atlas’s routes and Eve’s memory | [Workshop](src/mechanics/shoot.py) |
| 32–36 s, 58–63 s | The towers shut down. The hospital still has power. | [Hospital district](src/city/README.md) |
| 36–45 s, 52–55 s | June’s phone and the empty room | [June](src/june/README.md) |
| 45–48 s, 63–72 s | The blocked call, desk, pocket recorder and radio | [Dispatch](src/dispatch/README.md) |
| 55–58 s, 72–79 s | Three votes, the code and the guard over the switch | [Plant](src/plant/README.md) |
| 84–90 s | The dimensional title | [Blender scene](Title.blend) and [lettering](src/title/slate.py) |

The film never supplies the code. Each shift creates new digits. Only the switch guard opens in the film.

## Setup

Run the commands below from the repository root on the production Mac. These sources use the game’s npm dependencies, Blender 5.3.1, Node 24 or newer, FFmpeg with libx264, ffprobe, Apple Clang, Homebrew libpng and Python 3.13. See each camera’s notes for fonts and render settings.

```sh
uv venv .local/signal-studio --python 3.13
uv pip install --python .local/signal-studio/bin/python -r Cinema/Signal/requirements.txt
```

## Dialogue and sound

Edit the source trims, playback speed, level and subtitle splits in [dialogue.json](dialogue.json). The [take sheet](audio/takes.json) lists the ElevenLabs voices, directions, word timings and effects. The [score](audio/score.json) is an original Sound generation. [Foley](src/foley.py) ties the mechanical cues and phone impacts to the shot times. All mix inputs are local. Rebuilding does not call a voice service.

```sh
OPENBLAS_NUM_THREADS=1 .local/signal-studio/bin/python Cinema/Signal/src/dub.py
node --test tests/signal-film.test.mjs tests/story-blackout.test.ts
```

The mix pass writes 48 kHz stereo, 24-bit FLAC stems and a full PCM mix in `Cinema/work/signal/dub/Signal.wav`. The four stems include the same final gain adjustments as the mix. Play them at unity. After replacing June’s performance, update both the workshop and dispatch waveforms before rendering those scenes again.

```sh
python3 Cinema/Signal/src/mechanics/envelope.py
node Cinema/Signal/src/dispatch/sync.mjs
.local/signal-studio/bin/python tools/audio/press.py --witness
```

## Native camera pass

Use this path for the full 90-second cut. It keeps the cut, mix and captions together. The camera list in [cameras.json](src/native/cameras.json) maps every shot to a saved Blender stage in `Cinema/work/Signal-v002/Stages`. Each camera has its own aperture and shutter settings to retain subject detail in motion.

```sh
blender -b --factory-startup --disable-autoexec -t 6 --python-exit-code 1 -P Cinema/Signal/src/native/take.py --
node Cinema/Signal/src/conform.mjs --native ready
node Cinema/Signal/src/conform.mjs --native finish
node Cinema/Signal/src/native/review.mjs "Cinema/work/signal-native/negative/The Last Human.mp4" .local/signal-review
```

To render specific cameras, use `--shots` followed by one or more names. To check a single exposure, append `--shots run-wide --frames 46 --output .local/signal-proof` after Blender's `--`. Use `--cpu` without a Metal device. The renderer leaves the saved scene untouched. It resumes verified frames in the same output directory. Use a new output directory after changing the camera. The source and per-frame SHA-256 records live beside the 16-bit PNGs.

The native conform checks every source before reusing an encoded shot. It cannot fill a gap with a preview or a duplicate. The review command decodes every frame and writes `frames.csv` and `shots.json`. Inspect the subject at native size near both cuts, at the midpoint and during fast motion. Pay particular attention to lettering, optics and the frame numbers listed for review. Edge spread varies with the composition. Check fades and intended focus changes by eye.

After reviewing the print, use these commands for the full-length assets. The short cut has its own install step. Keep copies of earlier prints outside the destinations if needed.

```sh
node Cinema/Signal/src/conform.mjs --native publish
node tools/film-compatibility.mjs verify
```

The three in-world screens use the separate, transparent 4K sculptures in `Cinema/work/4k`. Each monitor loop is a 2560 × 1440 extraction of the camera image. The same physical frames supply both directions of the loop.

```sh
blender -b --factory-startup --disable-autoexec -t 6 --python-exit-code 1 -P Cinema/Signal/src/native/take.py -- --shots ada atlas eve
node tools/portraits.mjs Cinema/work/signal-native .local/signal-instruments
```

Review the staged files before replacing the matching assets in `public/instruments`. See [Landing](../../docs/Landing.md) to cut the trailer and rebuild the gameplay clips.

## Earlier camera commands

The seven performances use the packed sculptures in `Cinema/work/4k/{Ada,Atlas,Eve}.blend`. Those are local production assets. To prepare missing sculptures from the base files, use [characters.py](../src/characters.py) with the local 4K material library in `output/imagegen`. The shots have their own articulated optics, lighting, camera moves and sets.

```sh
blender -b --factory-startup -t 3 --python-exit-code 1 -P Cinema/Signal/src/actors/take.py -- --gpu ada-birth atlas-birth eve-birth ada-plan atlas-plan eve-plan eve-final
for shot in voice-coil route memory
do
  blender -b -t 2 --factory-startup --python-exit-code 1 -P Cinema/Signal/src/mechanics/shoot.py -- "$shot" --gpu --samples 36 --resume || break
done
.local/signal-studio/bin/python Cinema/Signal/src/title/fonts.py
blender -b -t 4 --factory-startup --python-exit-code 1 -P Cinema/Signal/src/title/slate.py -- --master --threads 4 --samples 20 --resume
```

The title uses the game’s own fonts. The moving slices are separate pieces of geometry. Add `--save --setup` to regenerate `Title.blend` without rendering frames. Keep a copy of any manual changes to that file first. Use `--resume` only with unchanged scene settings.

## Earlier finishing workflow

These commands are for the earlier `work/signal` cameras. Use the [native camera pass](#native-camera-pass) above for the current game.

Each camera delivers 4096 × 2160 RGB16 PNG files under `Cinema/work/signal/<shot>/`, numbered from `0001.png`. [The finishing pass](src/finish.cpp) grades the original camera frames, masks 158 rows at each edge and encodes a 4096 × 1844 active picture inside a DCI 4K frame.

```sh
node Cinema/Signal/src/conform.mjs ready
node Cinema/Signal/src/conform.mjs finish
```

`ready` processes only complete shots. Add a shot name such as `june-call` to check one camera. `finish` requires all 2,160 edited frames. Review `Cinema/work/signal/negative/The Last Human.mp4` before publishing. Make a copy of any game prints you want to keep.

```sh
node Cinema/Signal/src/conform.mjs publish
node tools/film-compatibility.mjs verify
npm run check
```

Publishing updates the 4K and HD movies, the shared caption file and the verification record. Both video sizes use the same encoded audio. The game starts in North Hall once the film ends or the player skips it.

The timeline builder checks the published film, all four stems and every cut. It protects the existing edit. Move any earlier edit to a safe location before rebuilding. To check one already saved, run just the second command.

```sh
blender -b --factory-startup --python-exit-code 1 -P Cinema/Signal/src/timeline.py
blender -b --factory-startup --python-exit-code 1 -P Cinema/Signal/src/timeline.py -- --verify
```
