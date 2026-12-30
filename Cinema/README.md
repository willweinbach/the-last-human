# The Last Human · Films

[Afterlight](Afterlight/README.md) contains the current 30-second opening and two 30-second endings. Start there to edit **First Call**, **Daybreak** or **Blackout**, or to restore their Blender sources.

## Earlier productions

[Signal](Signal/README.md) is the 90-second source film for the negotiation game. Its 27 shots follow the robots from their first rescue to the night they block June’s call. The final scene leaves the player two choices. Change two votes or get three digits and pull the switch. The ten-minute clock starts in North Hall.

## Earlier blackout cut

The [blackout cut](recut.json) preceded Signal. Its final instructions lead the player to Call 041 and Ada. The publishing commands below replace the current game media with an older edition.

Open **The Last Human - Blackout.blend** with the published game media in place. Channel 1 carries the [stereo mix](sound/blackout.flac), channel 2 the 39 shots and channel 3 the optional [English captions](src/blackout.vtt). The first 78 seconds use a new spoken performance. The mix keeps Eve’s original question and the title sound.

### Rebuild the blackout cut

Run from `Cinema` on the production Mac. The render needs the existing Blender stages, panel sequences, textures, game score, sound stems and the original print in `work/cut/source.mp4` or `../public/film/opening-preview.mp4`. The renderer uses Metal and Homebrew FFmpeg. Set `FFMPEG_PREFIX` for a different library path.

```sh
blender -b -t 6 --python-exit-code 1 -P src/principal.py -- outside
blender -b -t 5 --python-exit-code 1 -P src/evidence.py -- june phone switch mic
blender -b -t 6 --python-exit-code 1 -P src/tracking.py
blender -b -t 6 --python-exit-code 1 -P src/operator_moves.py -- hall decision
node src/city.mjs
node src/jobs.mjs
node src/rogue.mjs
node src/blackout-titles.mjs
node src/blackout-mix.mjs
node src/recut.mjs finish
```

In the shot list, `start` is the zero-based timeline frame. `source` selects the first borrowed frame of the original print. `sequence` loads a run of frames, with an optional zero-based `offset`. The tracking shots use 2048 × 1080 Cycles renders scaled to the master. The other sequences use 4096 × 1844 frames. Each `plate` uses a full-size still, paired lighting exposures or separate titles and background. The optional `move` sets the starting and ending crop as two groups of scale, horizontal bias and vertical bias. The print pass applies diffusion and grading, then restores the bars.

Check `work/cut/The Last Human.mp4` before installing both prints and their captions. Save any existing blackout timeline under another name before rebuilding it. The assembler refuses to overwrite a Blender edit.

```sh
node src/recut.mjs publish
(cd .. && node tools/film-compatibility.mjs verify && npm run build)
blender -b -t 4 --python-exit-code 1 -P src/edit_room.py -- --recut
```

## Original 23-shot production

The remaining instructions cover the [first cut](edit.json). Publishing that cut replaces the director’s cut in the game. Its studio collector uses the original camera list.

### Open the first cut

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

The camera queue reads a frozen copy of the set for each shot. This production uses three versions of the rooms. `../.local/reels/assembly21` is the original, `../.local/reels/assembly23` includes the revised desk lamps and `../.local/reels/assembly27` adds the formed microphone heads, recessed controls, fitted spring assembly, perforated floor grilles with dampers, conduit straps, bonding leads, machined driver bit, printer tray, tape, mugs, packets, pens, register rings, optical inserts, cabinet variations and desk leads. All three copies use byte-identical screen and lettering images. Use the matching copy for the shot. The ledger in `work/slate` records the camera, settings, source hashes and set identifier. Before resuming a shot, match its own ledger including tile size. Changing the camera, material or renderer during a shot requires keeping the previous take separate. A full-width tile changes the partition of the render, with the output dimensions unchanged.

```sh
SITE=../.local/reels/assembly23 ROOM_TILE=4096 python -B src/roll.py take june --plan
```

The plan only lists missing frames. Removing `--plan` uses the camera. Each frame lands by atomic rename. The queue checks for a matching ledger before writing. To pause between complete shots, create `work/hold-roll`. For a pause after the current frame, use `work/hold-unit` for an interior, `work/hold-human` for the title or `work/pause-approach` for the exterior. Remove the hold before resuming. Each completed shot can be reviewed with its own audio. Adjacent shots can be reviewed together.

```sh
node src/conform.mjs sequence rewind june
node src/conform.mjs ready
```

## Finish and publish locally

```sh
node src/conform.mjs finish
node src/conform.mjs verify
node src/conform.mjs publish
(cd .. && node tools/film-compatibility.mjs publish && node tools/film-compatibility.mjs verify)
python -B src/edit_room.py
```

The conform caches each cut and joins the compressed pictures before encoding audio once. There are exactly 2,000 samples per channel per frame. The web print uses H.264 High with BT.709 metadata, closed groups of pictures and 256 kb/s AAC. The optional `FORMAT=prores` finish makes a separate 10-bit 4:4:4 file with PCM audio. The publish step accepts only the complete H.264 cut and original mix. It replaces the movie and captions under `../public/film`. The [compatibility export](../tools/film-compatibility.mjs) makes a separate 1920 × 1012 H.264 High Level 4.0 copy for browsers that cannot decode the first second of the DCI master. It preserves the cut points, copies the original AAC packets and checks timing and file hashes before packaging. Both versions share one caption track. Rebuild the game from its root to include them. The edit assembler checks the sources, saves a new Blender timeline and opens it again to verify the cuts, paths, audio and subtitles.

## Move the editable production

After publishing the film and building the timeline, assemble a separate studio folder with the [collector](src/portable.py). Run from this directory using the production Blender environment. Choose a new destination.

```sh
mkdir -p release
python -B src/portable.py --make 'release/The Last Human Studio'
python -B src/portable.py --check 'release/The Last Human Studio'
```

Keep the edit, `Scenes`, `Media` and `Media.json` together. The collector reopens the files in a different directory and verifies the media hashes, frame ranges, monitor sequences and the original picture and sound trims. It includes all 22 camera projects for the 23 cuts. To revise a shot, edit its scene, render the new frames and make a new conform. The timeline plays the finished picture and stereo mix. It does not render the linked camera on playback.

The collector also accepts `--inventory` without writing a release, or `--make path --shots dispatch rewind` for a two-camera study without the final timeline. Keep the studio package separate from the browser distribution.
