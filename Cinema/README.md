# The Last Human · Opening film

Kestrel 07, just before the handover. The [cut list](edit.json) has 23 shots and 2,160 pictures at 24 fps. The game starts its ten-minute clock after the film or a skip. The [dialogue track](src/dialogue.vtt) stays switchable.

## Open the cut

The finished sequence is **The Last Human.blend** in this folder. The edit uses a 4096 × 2160 picture and [the original 48 kHz stereo mix](sound/print.flac). Each cut in the Video Sequencer has its source scene and local frame range recorded in its properties. The captions on channel three start muted so the film can also run without them. Keep the movie and sound in place when moving the sequence.

| To change | Source |
| --- | --- |
| Camera position, focal length, timing and active room | [Cut list](edit.json), [interior camera](src/unit.py) and the matching `work/stages/*.blend` |
| Location geometry, surface mapping and illumination | [Interior construction](src/walk.py), [materials](src/materials.py), [finishes](src/finish.py) and the shared [facility](../tools/level) |
| Physical readouts, faults and agent performances on monitors | [Instrument camera](../tools/direct-screens.ts) and [screen playback](../tools/direct-live.mjs) |
| Exterior, vehicles and surroundings | [Kestrel Exterior.blend](Kestrel%20Exterior.blend) and [site construction](src/outside) |
| Ada, Atlas or Eve | [Portrait setup](src/characters.py) and the lit animation in `work/4k`. The three character files at the top of this folder supply the base sculptures. |
| Eve’s final question | The same Eve scene starting at its frame 180 |
| Operator, lens and title | [Operator](src/titlebody), [camera](src/performer.py), [typography](src/printing.mjs) and `work/stages/operator.blend` |
| Image processing and editorial handoff | [Print process](src/post), [conform](src/conform.mjs) and [timeline assembler](src/edit_room.py) |

The 17 interior setups use the same full-detail facility as the game. A floor-level view of North Hall also loads the rooms that can be seen through the doors. The 36 mm camera gate carries a 4096 × 1844 active picture with 158 rows of matte above and below it. Focus is deep throughout. Camera movement comes from the animated rigs. The [master settings](src/roll.py) cap adaptive sampling at 1,024 in the interiors and 768 outdoors. The number of paths actually traced varies by pixel. Exposure and the AgX transform are applied in Blender.

## Inspect on the production Mac

Run from this folder with the project’s Node 24, FFmpeg, ffprobe and Blender Python environment available. The staging directories are local production assets. The game can be played without any of these authoring steps.

```sh
source ../Intro/production/blender/bin/activate
python -B src/roll.py census
node src/negative-check.mjs unanswered
node src/conform.mjs rush unanswered
```

A shot starts at local frame 1 unless the edit specifies another in point. The edit itself counts from zero and its end points are exclusive. Each negative is a native 16-bit PNG. The portrait and operator shots keep transparency so the subject can pass in front of the title. [Print layers](src/printing.mjs) and [the print program](src/post/build.sh) are prerequisites for assembling a fresh cut.

The camera queue reads a particular frozen copy of the set. For this edit it is `../.local/reels/assembly21`. The ledger in `work/slate` records the camera, settings, source hashes and set identifier. Before resuming a shot, match its own ledger including tile size. Changing the camera, material or renderer during a shot requires keeping the previous take separate. A full-width tile changes the partition of the render, with the output dimensions unchanged.

```sh
SITE=../.local/reels/assembly21 ROOM_TILE=4096 python -B src/roll.py take rewind --plan
```

The plan only lists missing frames. Removing `--plan` uses the camera. Each frame lands by atomic rename. The queue checks for a matching ledger before writing. To pause after a frame, create `work/hold-roll` and remove that file before resuming. Each completed shot can be reviewed with its own audio. Adjacent shots can be reviewed together.

```sh
node src/conform.mjs sequence rewind june
node src/conform.mjs ready
```

## Finish and publish locally

```sh
node src/conform.mjs finish
node src/conform.mjs verify
node src/conform.mjs publish
python -B src/edit_room.py
```

The conform caches each cut and joins the compressed pictures before encoding audio once. There are exactly 2,000 samples per channel per frame. The web print uses H.264 High with BT.709 metadata, closed groups of pictures and 256 kb/s AAC. The optional `FORMAT=prores` finish makes a separate 10-bit 4:4:4 file with PCM audio. The publish step accepts only the complete H.264 cut and original mix. It replaces the movie and captions under `../public/film`. Rebuild the game from its root to include them. The edit assembler checks the sources, saves a new Blender timeline and opens it again to verify the cuts, paths, audio and subtitles.
