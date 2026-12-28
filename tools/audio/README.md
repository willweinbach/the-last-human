# The Last Human audio

The game loads four self-contained MP3 banks from `public/audio`. Vite serves them as static game assets. Each file begins with a short calibration tone outside all playable regions. `src/audio/cuts.ts` holds the matching start offsets and lengths. Ship those five files together. No further audio processing is required for a normal browser build.

## Source and reproduction

Call 041 uses [June’s ElevenLabs recording](../../Cinema/Signal/audio/june.mp3) from the [opening film](../../Cinema/Signal/README.md). The office recording shortens the pauses so the three sentences fit the original tape transport. The earlier Eve performance comes from the existing game recording, preserved in [earlier-eve.flac](earlier-eve.flac). To rebuild just the evidence bank and matching waveform, run this from the project root with the film’s Python environment.

```sh
.local/signal-studio/bin/python tools/audio/press.py --witness
node --test tests/audio-engine.test.ts
```

The full offline session also uses the original Intro room and score WAVs, six original Sound recordings and procedural effects. Run `Intro/production/venv/bin/python tools/audio/press.py` to rebuild all four banks and their cut table. This requires the production workstation files, NumPy, SciPy, SoundFile and FFmpeg with libmp3lame. Keep the six dry WAVs in `.local/sound/sources`. If the original `.local/sound/echo.wav` is present, the tool remasters it. If you change speech timing, update [playback.ts](../../src/audio/playback.ts) and run `node tools/waveform.ts`.

## Integration

Create one `Sound` with the current incident and preferences. Call `enable()` on the play gesture and `scene(actors, transforms)` when the level is ready. Call `action()` for inspections and successful or rejected operations, and `hold()` for progress or cancellation. Pass the original walking object and radio state including visible output to `update()` after movement and story updates. This drains walking cues. Continue updates during the ending. Send `sound.tapeTime` into each scene frame to turn both reels at the same tape speed, including during interruptions. Use `settings()` on preference changes, `pause()` on menus and `dispose()` on exit or restart. The module never requests input devices.

The four bank roles are as follows.

| Bank | In-game use |
| --- | --- |
| touch | Shoe and clothing variations, switchgear, doors, paper, tape, motion, short tuned instruments and radio controls |
| plant | Localized equipment and rain loops |
| witness | Call 041 and Trial 06 |
| score | Stereo air bed, strings, excerpts of the original film score and ending material |

The two recording voices use the voice control. Physical controls, speakers and restoration tones use effects. The musical use of the same tuned instruments follows music. Live dialogue takes priority. A separate safety curve bounds the game mix before the browser combines it with the radio.

## Verification

From the project root, run the following with the project's existing Node and Playwright installation.

```sh
node --test tests/audio*.test.ts
TAG=review node tools/audio/render.mjs office cradle retry interrupt carry reel kill archive release
TAG=review node tools/audio/render.mjs rooms turn dialogue trolley collision stress rig steps mute tour
ENGINE=webkit RATE=44100 HZ=15 TAG=review node tools/audio/render.mjs tour turn interrupt carry reel dialogue mute
METRICS_ONLY=1 TAG=review node tools/audio/render.mjs all
```

The headless harness uses an offline audio graph. It reads game files locally through a request interceptor, with no server, account, live radio connection, sound device, microphone or graphics render. The dialogue test plays original Intro speech samples through the radio playback path. The route test reads the current local site index when available. For one department’s collision and actor data, set `WING` to its isolated build name. Measurements and optional stereo WAV files go in `.local/sound/<tag>`. Use a new tag when changing sample rate or frame rate. Metrics-only mode skips writing fresh WAV files.

Review the per-second stereo levels, largest change between samples, peaks and correlation alongside the caption and cue timeline. The tour must visit all 13 stations and reach shutdown with no dropped cues. The full run covers the ten-minute clock and 15 seconds of aftermath. The turn check measures channel arrival offsets after a half-turn. The trolley case checks two physical contacts with the maintenance cart, one at walking speed and the other at a run. The reel case checks both physical reel angles against June’s audio playhead. The carry and interruption cases measure the four rendered pitches after their attack. The retry case plays a wrong answer, tries again 160 ms after rejection, and measures the new note against the rejected tone over its first 190 ms. Listen to the actual route and endings whenever revising the mix. An offline render cannot evaluate a specific player’s speakers, network or live voice delivery.


## Clock, intervention and deadline checks

For the standard gameplay scenarios and matched layer subtraction, use a fresh tag. The priority measurement includes private production dialogue through the local radio playback class. All other scenarios below run without the voice takes. Keep the engine and sample rate consistent for a set of measurements.

```sh
TAG=timing node tools/audio/render.mjs urgent priority slam slamEast slamWest slamNorthwest tie late veto pull miss pattern
TAG=timing-clock OMIT=clock node tools/audio/render.mjs urgent priority
TAG=timing-power OMIT=power node tools/audio/render.mjs priority late
TAG=timing-speech OMIT=speech node tools/audio/render.mjs priority
TAG=timing-door OMIT=door node tools/audio/render.mjs slam slamEast slamWest slamNorthwest
TAG=timing-motor OMIT=motor node tools/audio/render.mjs slam slamEast slamWest slamNorthwest
Intro/production/venv/bin/python -B tools/audio/margins.py timing
```

To test the second engine, set `ENGINE=webkit HZ=15 RATE=44100` in the environment for each render and pass `--engine webkit` to the measurement script. The script reports the strongest 100 ms of the isolated event, the level of everything else in that exact window and a separate voice-to-event comparison across each full overlap. These are relative measurements from matched offline renders. They include gain automation, room effects and the master curve.

The four hatch scenarios use the real agent shortcut grant, a typed threat through the local story interpreter and the actual door motors. The first scenario also forces a reversal and a lock with an occupied threshold. The priority scenario starts two 22-second transfer requests on purpose to land on warning frames. The deadline scenarios compare exact and early power arrivals, veto, switch pull and the last hold callback. The pattern scenario checks that an urgent warning adds no fifth note to the memory sequence.
