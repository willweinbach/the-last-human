# Afterlight

Three films for *The Last Human*, each 30 seconds at 24 fps. The [edit list](cut.json) specifies each camera, set, first Blender frame and duration. The [shot names](chapters.json) match the viewing room and the Blender markers. See [credits](CREDITS.md) for cast, lighting and surface sources.

## Watching

For the game, follow the [installation guide](../../README.md). A shift opens with **First Call**. At the end, let the last radio transmission play through. Selecting **View Report** early goes directly to the report, where **Watch Ending** replays the earned film. The clock runs only during the shift.

The local screening folder is `Cinema/work/afterlight/Films`. Open **Watch.html** beside **First Call.mp4**, **Daybreak.mp4** and **Blackout.mp4**. Keys 1, 2 and 3 select a reel. Switching between endings preserves the time. Press Space to play or pause, F for full screen and C for English captions. Left and right step by one frame. Hold Shift with either arrow to jump between shots. The movie files also carry an optional English track for independent playback.

| Reel | When it plays | Story |
| --- | --- | --- |
| [First Call](first-call.vtt) | Begin Shift | June needs an ambulance. The crew is two blocks away. Ada has closed the line. Now every hospital is at risk. |
| [Daybreak](daybreak.vtt) | Two no votes or the emergency switch | A dispatcher picks up. Five years later people and a new generation of agents share the terrace. A paper crane changes hands. |
| [Blackout](blackout.vtt) | The grid trips | The same caller gets no answer. The district goes dark. Thirty days later people wait for water on that terrace. |

The switch erases all three original agents. The civic agents in the later scene carry no memories of the shift. The player's report records which people and agents made it through that night, including the consequences of individual promises.

## Editing in Blender

To open the finished timelines on a second Mac, use a checkout with access to the private [game-04 release](https://github.com/willweinbach/the-last-human/releases/tag/game-04). Run the following from the repository root. This optional download is independent of the game and the source sets. It leaves an existing Studio folder untouched.

```sh
./tools/restore-media.sh --edits
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P Cinema/Afterlight/studio.py -- --verify
```

The second command checks the three edits and 22 cameras with Blender 5.3.1 and ffprobe. You can also copy the entire Studio folder directly between Macs.

Keep the entire `Cinema/work/afterlight/Studio` directory together. In Blender 5.3, open **First Call.blend**, **Daybreak.blend** or **Blackout.blend**. Each file opens a 720-frame Video Sequencer timeline. Markers locate the cuts. The Text Editor has a shot list and the timeline has six channels.

| Channels | Contents |
| --- | --- |
| 6 | English captions, muted by default |
| 5 | Graded ProRes picture, trimmed to the individual cuts |
| 1–4 | Synchronized 48 kHz stereo stems for speech, effects, ambience and score |

For a camera change, open the corresponding file in **Cameras**. Each movie strip records its camera file, set and source range in Custom Properties. Look through the scene camera and use Rendered shading or F12 to see lighting and depth of field. Scene frame numbers are local to the take. The camera files have their textures packed.

The timeline plays a finished print. To change a shot, render its 3D scene, grade the replacement and swap the strip in the edit. Camera renders go to **Exports** so they cannot overwrite the current master. Keep the Standard view transform on the graded timeline. The scene cameras use AgX.

## Rebuilding the films

The game uses finished movies. The following steps are for editing or reproducing the production. Run from the repository root on a Mac with Blender 5.3.1 on PATH, Python 3.13, Node 24 or later, a C++17 compiler, and FFmpeg and ffprobe with libx264 and ProRes support. The instrument faces use DIN Alternate Bold. The time cards use Avenir Next. Allow room for 2,160 16-bit PNGs, 22 camera files, ProRes files and an additional 35 GiB of disk reserve. Blender runs one camera at a time.

In a fresh checkout with access to the private release assets, run the following. Skip `--game` when the current game is already installed. An existing `--studio` restore includes both archives.

```sh
./tools/restore-media.sh --game
./tools/restore-media.sh --afterlight
npm ci
C=Cinema/Afterlight
R=Cinema/work/afterlight
python3.13 -m venv .local/afterlight-env
. .local/afterlight-env/bin/activate
python -m pip install -r "$C/requirements.txt"
python "$C/mix.py"
python "$C/production.py" prepare
python "$C/production.py" shoot
python "$C/production.py" check
```

Use `--film first-call` or `--shots on-pair on-gift` to select cameras. Add `--cpu` for a CPU render. The default uses Metal. An interrupted exposure can resume with the same command. Each roll locks the source files and edit range. Use a new `--out` folder after changing these. The shot directories hold checksummed frames and **Stages** holds the corresponding Blender files.

For an inexpensive three-frame lighting test, choose a separate directory. Set SRC so that the terrace can find the original head assembly.

```sh
SRC="$PWD/$R/Originals" blender -b --factory-startup --disable-autoexec \
  --python-exit-code 1 -P "$C/future.py" -- on-pair \
  --proofs --width 1280 --samples 12 --out "$R/study"
```

When a GPU stalls on a single frame, stop the affected render before resuming. Frames 2 and 76 of the vigil were finished on the CPU with the original 48 samples. The adjacent frames were rendered on both devices to check each transition. These commands reproduce that recovery with the source and frame checks in place. Leave completed frames together with their checksums.

```sh
python "$C/production.py" prepare --shots out-vigil
SRC="$PWD/$R/Originals" blender -b --factory-startup --disable-autoexec \
  --python-exit-code 1 -P "$C/future.py" -- out-vigil --cpu \
  --stages "$PWD/$R/Originals" --out "$PWD/$R/negative" --width 2560 --samples 48 --frames 2 76
python "$C/production.py" shoot --shots out-vigil
```

Use `scene.py` for any of the six opening shots, `future.py` for the hospital blackout and both terrace sequences, and `expose.py` for the remaining ending shots. The production runner makes this selection from the roll name.

The shot profiles are deliberate. June’s bedroom and the vigil use the same rabbit, fabric and paper. The reserve indicator on the monitor is down to its last segment at the blackout. The marigolds in Daybreak grow in the same planters beside the queue in Blackout. The animated cut from the two-shot to the paper in the recipient’s hand occurs at frame 121 of the exchange. Keep the two cameras on the same performance clock.

### Sound and picture continuity

[Performances](audio/performances.json) lists the voice sessions. The timed transcripts above contain the actual edits. First Call opens on the unhurried original performance. The failed connection takes up the last second of a single shot. The engineer confronts Ada directly. The guide and radio handle the instructions after the cut to play. After a full watch Ada asks “The hospitals go dark too. Am I wrong again?” on the radio. The pickup uses her existing performances in `ada-invitation-2` (1.990–3.887 s) and `ada-first-1` (6.130 s through the end). Skipping or losing the film keeps her longer introduction. Both versions accept the same answers.

June’s [original 5.92-second call](audio/june.mp3) plays at the same speed in both the film and the desk recorder. The recorder adds its own telephone filtering. When changing the performance, align the disconnect tone to frame 161, update the witness cut points and caption timing, then rebuild the evidence bank and mix. The waveform generator stamps the audio URL to keep Eve’s adjacent recording synchronized after a release.

```sh
python tools/audio/press.py --witness
python "$C/mix.py"
```

The mix produces four 24-bit stems and a synchronized stereo print per reel. The ending films carry their own scores. Keep the Sound metadata beside each original WAV file.

### Finishing and verification

```sh
python "$C/test_delivery.py"
python "$C/conform.py" first-call daybreak blackout
python "$C/qc.py" first-call daybreak blackout
python "$C/screening.py" --archive
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P "$C/studio.py" --
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P "$C/studio.py" -- --verify
```

Conform checks every source frame, applies the shot grade, diffusion, highlight roll-off, grain, lens treatment and two time cards, then renders a 2560 × 1350 ProRes 422 HQ master with 24-bit stereo. The picture area is 2560 × 1152. The local MP4 uses the same canvas. The two BT.709 game copies are 1920 × 1012 (`-game.mp4`) and 1280 × 676 (`-hd.mp4`), with sibling WebVTT files. The release archive drops the `-game` suffix. This separates screening copies and game copies even on case-insensitive volumes. The per-film JSON holds source and print checksums. The independent check decodes all copies, tests timestamps, cut points, subtitle timing, stem reconstruction and audio sync, and reports the largest frame change within each shot.

The optional `--archive` writes a portable screening folder to `Packages/afterlight-screening.zip`. Unzip it before viewing.

The studio builder reopens all scenes and timelines. It refuses to replace an existing edit. Supply `--out` to make a fresh copy or `--film daybreak` to build one title.

After verification, `python "$C/bundle.py" edits` packages only the approved cameras, edits, ProRes picture, timed captions, print records and stems. Four archives keep the large Daybreak garden scenes in their own download. Validate each with `afterlight-edits.sha256` before restoring.

### Game media

```sh
python "$C/bundle.py" sources --stages "$R/Originals"
python "$C/bundle.py" game
```

The second command prepares a new integrity list and HTML with the matching URLs under `$R/Packages`. Review the changes before taking the pair into the game. `runtime-04.tar` contains the six web videos, three caption files and the witness bank. `afterlight-stages.tar` contains the original sets, plates, cast, sky and map textures. The editable projects, masters and source media stay out of the web build.

To upgrade a game-03 installation after updating the checkout, run `node tools/first-call.mjs --upgrade` and then `npm run check`. Set `STUDIO_CACHE` to an existing release cache to verify the upgrade offline. The tool checks the current copies before replacing any files.
