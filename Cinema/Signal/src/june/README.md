# June’s room

These three shots share a single Blender set. The camera moves through the room, cuts to the phone, then pulls back as focus moves from the glass to the rabbit. The film editor supplies sound, subtitles, the final crop and the color grade.

## Rebuild

Run from the repository root with the game’s Node dependencies installed. The original render uses Blender 5.3, Cycles, Metal and Helvetica Neue on macOS. The screen is rendered as an emitting material under reflective glass. All of the illustrations and material maps are generated locally.

```sh
node Cinema/Signal/src/june/art.mjs
blender -b -t 2 --python-exit-code 1 -P Cinema/Signal/src/june/june.py -- --audit
blender -b -t 2 --python-exit-code 1 -P Cinema/Signal/src/june/june.py -- --metal --width 4096 --samples 16 --shots floor call empty
node Cinema/Signal/src/june/check.mjs
```

Omit `--metal` for CPU rendering. The renderer writes complete RGB16 PNGs to `Cinema/work/signal/june-{floor,call,empty}/`. It skips existing masters on a restart. For intentional revisions, pass `--replace` with the affected `--shots` and `--first` and `--last` or individual `--frames`. Keep all source frames in a shot at one resolution.

Use `--preview --width 960 --samples 8` to test the first, middle and last frames of each shot. This writes low-cost studies under `Cinema/work/signal/june-art/tests/`. Use `--proof --prefix study- --width 640 --samples 5` to render all 300 frames for timing. Check and encode that pass with `node Cinema/Signal/src/june/check.mjs --proxy --reel`. Use `--prefix lock-` and `--proxy=lock` for a separate review pass. Use `--reel` alone to make a silent review film from the masters. Both modes need FFmpeg and ffprobe.

## Picture and sound cues

Each shot starts at frame 1 and runs at 24 fps. The open-matte masters are 4096 × 2160. The active picture uses rows 158 through 2001 inclusive.

| Shot | Length | Cue |
| --- | --- | --- |
| june-floor | 96 frames | The phone strikes at 0.493 seconds and bounces at 0.628 seconds. |
| june-call | 120 frames | Signal falls on 45, 55, 66 and 76. No service appears at 76. Call failed appears at 83. The display fades after 110 and goes fully dark at 118. |
| june-empty | 84 frames | The reflection leaves the phone as the camera pulls away. The rabbit comes into focus. |

`fall.py` integrates the phone drop at 96 steps per frame. Re-run the audit after changing its initial conditions. The audit prints impact times, camera travel and call cues. The checker verifies frame numbering, PNG depth, dimensions, decoding, motion and the call failure cue.

