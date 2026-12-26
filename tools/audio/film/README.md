# Opening Foley

The 90-second edit is 2,160 frames at 24 fps. Each frame spans 2,000 stereo samples at 48 kHz. The camera frame within a shot starts at 1. The global timeline starts at 0.

## Reproduce a listening copy

From The Last Human, using the local production Python environment with NumPy, SciPy, SoundFile and Pillow, plus FFmpeg on PATH, run the following in separate processes to reset the seeded session.

```sh
Intro/production/venv/bin/python -B tools/audio/film/render.py --take trial
Intro/production/venv/bin/python -B tools/audio/film/check.py --take trial --web
```

The trial WAVs go to `.local/sound/film/trial/`. The cue sheet, per-second readings and optional AAC monitoring copy sit alongside this directory with a `trial-` prefix. Each take name is reused on subsequent runs. Use a simple take name with letters, digits, hyphens or underscores. `sound` is reserved for the delivery log.

The private production inputs must already exist on the workstation.

- `Intro/production/mix.wav`, `envelope` and `edits` supply the locked program and voice timing.
- `Cinema/edit.json` and `.local/reels/assembly9/site.json` supply shot timing, camera movement and actor positions.
- `output/imagegen/roadPools.png` is the exterior unit's standing-water mask.
- `src/audio/cuts.ts` indexes the local PCM banks `.local/sound/touch.wav` and `.local/sound/plant.wav`. Use matching masters from the game sound session.
- `.local/sound/sources/{rain,coat,rails}.wav` contain the original dry game recordings.

No render farm, game build, microphone, audio device or service access is involved.

## Delivery and checks

`render.py --print` explicitly replaces only the two listening WAVs in `Cinema/work/sound/` and writes the associated private cue sheet. Leave a print under review in place and use `--take` for revisions. Run `check.py --web` without a take to check those two WAVs in place. This updates only private QA files with the `sound-` prefix.

- `foley.wav` contains only the new effects. The actor envelope ducks these effects before they are quantized.
- `proposal.wav` is the complete stereo program. It sums the dry print and existing program in integer sample units with no further gain or processing. Subtracting the stem recovers the original program sample for sample.

The check verifies PCM format, duration, subtraction, silence before the close-up and during the title, saturation and true peaks. It measures dialogue-band changes, per-take level margins, stereo correlation, loudness and contact offsets. Both vote closures and the guard stop are checked against the current picture edit, with a one-frame tolerance. The optional AAC encode is for offline QA at the web conform's 256 kbps. Level proxies supplement listening.

The film uses the approved stereo mix in `Cinema/sound/print.flac`. Its sample data matches `proposal.wav` exactly. The separate 24-bit `foley.flac` stem can be subtracted from the mix in integer sample space to recover the original score, dialogue and atmosphere. The conformer checks the timing of both review and release mixes. Run `Intro/production/venv/bin/python -B tools/audio/film/review.py` from the game root for a read-only sample comparison and sync check against any available individual MP4 rushes in `Cinema/work/conform/review`. This requires FFprobe and FFmpeg. To audition an alternative, pass `MIX=work/sound/<name>.wav` when requesting a review from Cinema.
