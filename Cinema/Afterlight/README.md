# Afterlight

Three films for *The Last Human*, each 30 seconds at 24 fps. The [edit list](cut.json) specifies each camera, set, first Blender frame and duration. The [shot names](chapters.json) match the viewing room and the Blender markers. See [credits](CREDITS.md) for cast, lighting and surface sources.

## Watching

For the game, follow the [installation guide](../../README.md). A shift opens with **First Call**. At the end, let the last radio transmission play through. Selecting **View Report** early goes directly to the report, where **Watch Ending** replays the earned film. The clock runs only during the shift.

The local screening folder is `Cinema/work/afterlight/Films`. Open **Watch.html** beside **First Call.mp4**, **Daybreak.mp4** and **Blackout.mp4**. Keys 1, 2 and 3 select a reel. Switching between endings preserves the time. Space controls playback, the arrow keys step through frames and CC toggles the English captions. The movie files also carry an optional English track for independent playback.

| Reel | When it plays | Story |
| --- | --- | --- |
| [First Call](first-call.vtt) | Begin Shift | June needs an ambulance. The crew is two blocks away. Ada has closed the line. Now every hospital is at risk. |
| [Daybreak](daybreak.vtt) | Two no votes or the emergency switch | A dispatcher picks up. Five years later people and a new generation of agents share the terrace. A paper crane changes hands. |
| [Blackout](blackout.vtt) | The grid trips | The same caller gets no answer. The district goes dark. Thirty days later people wait for water on that terrace. |

The switch erases all three original agents. The civic agents in the later scene carry no memories of the shift. The player's report records which people and agents made it through that night, including the consequences of individual promises.

## Editing in Blender

Keep the entire `Cinema/work/afterlight/Studio` directory together. In Blender 5.3, open **First Call.blend**, **Daybreak.blend** or **Blackout.blend**. Each file opens a 720-frame Video Sequencer timeline. Markers locate the cuts. The Text Editor has a shot list and the timeline has six channels.

| Channels | Contents |
| --- | --- |
| 6 | English captions, muted by default |
| 5 | Graded ProRes picture, trimmed to the individual cuts |
| 1–4 | Synchronized 48 kHz stereo stems for speech, effects, ambience and score |

For a camera change, open the corresponding file in **Cameras**. Each movie strip records its camera file, set and source range in Custom Properties. Look through the scene camera and use Rendered shading or F12 to see lighting and depth of field. Scene frame numbers are local to the take. Sequences for the two live displays are in **Displays**. Other textures are packed.

The timeline plays a finished print. To change a shot, render its 3D scene, grade the replacement and swap the strip in the edit. Camera renders go to **Exports** so they cannot overwrite the current master. Keep the Standard view transform on the graded timeline. The scene cameras use AgX.

## Rebuilding the films

The game uses finished movies. The following steps are for editing or reproducing the production. Run from the repository root on a Mac with Blender 5.3.1 on PATH, Python 3.13, Node 24 or later, a C++17 compiler, and FFmpeg and ffprobe with libx264 and ProRes support. The instrument faces use DIN Alternate Bold. The time cards use Avenir Next. Allow room for 2,160 16-bit PNGs, 29 sets, ProRes files and an additional 35 GiB of disk reserve. Blender runs one camera at a time.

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
  --python-exit-code 1 -P "$C/expose.py" -- on-pair \
  --proofs --width 1280 --samples 12 --out "$R/study"
```

### Sound and display continuity

[Performances](audio/performances.json) lists the recording sessions. The timed transcripts above contain the final dialogue. The engineer's instructions use the mission pickup. The sound mix preserves the room, the call and the console as separate spaces. It writes four 24-bit stems and a synchronized stereo master per reel. Keep the Sound metadata beside each original WAV file.

The restored monitor already contains June's new recording. If the performance changes, edit [recording.py](recording.py) and [mix.py](mix.py) together. Rebuild the witness bank and its in-game waveform, then regenerate the 70 display frames. Review the line, the pause before the second “please” and the call failure together.

```sh
python "$C/recording.py"
python tools/audio/press.py --witness
python "$C/mix.py"
node "$C/replay.mjs" "$R/Originals"
python "$C/bundle.py" sources --stages "$R/Originals"
```

The source packer takes the new monitor from `replay` when present. Restore the resulting archive in a fresh production tree before exposing the revised roll. The original sets stay intact. For the current signed-off dialogue skip these replacement steps.

### Finishing and verification

```sh
python "$C/conform.py" first-call daybreak blackout
python "$C/qc.py" first-call daybreak blackout
python "$C/screening.py" --archive
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P "$C/studio.py" --
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P "$C/studio.py" -- --verify
```

Conform checks every source frame, applies the shot grade, diffusion, highlight roll-off, grain, lens treatment and two time cards, then renders a 2560 × 1350 ProRes 422 HQ master with 24-bit stereo. The picture area is 2560 × 1152. The local MP4 uses the same canvas. The two BT.709 game copies are 1920 × 1012 and 1280 × 676, with sibling WebVTT files. The per-film JSON holds source and print checksums. The independent check decodes all copies, tests timestamps, cut points, subtitle timing, stem reconstruction and audio sync, and reports the largest frame change within each shot.

The optional `--archive` writes a portable screening folder to `Packages/afterlight-screening.zip`. Unzip it before viewing.

The studio builder reopens all scenes and timelines. It refuses to replace an existing edit. Supply `--out` to make a fresh copy or `--film daybreak` to build one title.

### Game media

```sh
python "$C/bundle.py" sources --stages "$R/Originals"
python "$C/bundle.py" game
```

The second command prepares a new integrity list and HTML with the matching URLs under `$R/Packages`. Review the changes before taking the pair into the game. `runtime-04.tar` contains the six web videos, three caption files and the witness bank. `afterlight-stages.tar` contains the original sets, plates, cast, sky and map textures. The editable projects, masters and source media stay out of the web build.

To upgrade a game-03 installation after updating the checkout, run `node tools/first-call.mjs --upgrade` and then `npm run check`. Set `STUDIO_CACHE` to an existing release cache to verify the upgrade offline. The tool checks the current copies before replacing any files.
