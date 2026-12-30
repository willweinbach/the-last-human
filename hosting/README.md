# The hosted radio

The game runs at `https://stoptheblackout.com` and its original Vercel production address. The `www` address redirects to the apex. Only the two game origins in `hosting/access.mjs` can issue radio sessions and accept upgrades. Each site has its own host-only cookie and signed tickets. Keep the HTTP and WebSocket routes on the same deployment.

The public game connects Ada (Gleam), Atlas (Meridian) and Eve (Halo) to GPT-Live-1.2. A same-origin request to `/api/radio` starts a signed, host-only, HTTP-only session. A released hold, audible typed turn or scripted line obtains a short-lived ticket. The browser opens `/api/live` on the same site. The server selects the model and voice and keeps the OpenAI credential private. Only the separate development server uses loopback.

Scripted radio calls have a separate voice track. The opening, channel introductions, quiet calls, reminders and timed warnings use ElevenLabs takes from the film’s cast (Maven for Ada, Sam for Atlas and Boo for Eve). The client matches the exact speaker and script, then fetches that single MP3 from the game. No player input, dialogue history or credentials go to ElevenLabs. A missing clip or a case-specific line follows the existing live radio path. The game can still display captions when neither audio path is available.

If a greeting is still connecting to its backup, players can hold Talk, type a reply or select another channel. These actions cancel the pending greeting and keep its text in the original channel’s log. Selecting the same channel keeps the greeting playing.

The first press of Talk requests the browser's microphone permission if necessary. The same press can continue when the control is still physically held. If a permission sheet takes the key release, a disabled track awaits evidence of the continuing hold and stops without recording otherwise. Cancel, lose focus or release before the device opens to drop that hold. A complete, released hold sends mono 24 kHz PCM. Neither the landing page nor the opening call opens the microphone.

The server forwards the released speech, audible typed messages or quick replies with the active character's recent dialogue and relevant game state to OpenAI. Sessions request `store: false`. The application does not log recordings, messages or transcripts on the server. The game keeps its own shift history. The simulation decides votes, digits, clues and switches. For a confirmed spoken decision the server discards any speculative audio, then gives an isolated GPT-Live speaker only the approved reading on the same browser connection. It never sends the recording a second time. The bridge checks replies against confirmed consequences and closes each turn on completion, interruption or timeout.

There is no per-player allowance of time, turns or shifts. The 15-minute security cookie renews without replaying a submitted decision. A 15-second ticket binds the session, address, robot, turn type and exact byte count. The server bounds individual holds at 24 seconds, rejects automated bursts, and checks for reused grants and simultaneous calls from the same session on each warm worker. These checks are per instance. Players on a shared network get independent sessions. Provider or hosting capacity can still affect availability.

The opening capability check gets one immediate retry on a transport timeout. Live probes and tickets skip the native backup engine. The first admitted fallback loads it when needed.

After submission the browser requests a ticket for the original PCM byte count. A ticket advertising `delta16-v1` lets the browser send a smaller lossless frame. Each group of 32 consecutive sample differences uses one signed bit width and any partial group stays verbatim. The server checks every block and the complete decoded byte count before opening a provider session. Older clients, older servers and recordings that do not shrink use raw PCM. An explicitly unprocessed upload can fall back with the original PCM.

The signed recording size sets the upload deadline, with four seconds for startup plus transfer at 768 kbit/s, up to 16 seconds total. The provider receives audio only after the entire recording arrives. The longest turn has a 74-second socket lifetime within an 80-second function deadline. These are per-turn safeguards. They do not change the game clock or its existing final-turn grace period.

Before starting the Live input clock, the server shortens runs of near-silent 40 ms frames in a complete released turn. It preserves both sides of a pause, the last partial frame and every frame above eight PCM units. Transcript timing follows the shortened audio. The original speech span still determines how long a late correction can take, and the backup keeps its original input. Continuous speech plays at its original pace.

Streaming playback reserves a small margin for uneven arrivals. A previously unlocked output gets 1.2 seconds to recover from a device interruption with its playhead intact. A reply that ends without any audio can use the approved recording once. After any audio, a failure leaves the complete reply in the radio log without replaying it.

The site can recognize English with Moonshine Tiny when Live is unavailable before submission or the first server message explicitly refuses an upload that never completed. A disconnect or ambiguous timeout never authorizes resubmission. If the actor fails before speaking, the full approved caption accompanies a recording or remains as text. The game never starts the operating system’s text-to-speech voice. After partial sound the radio restores the complete reply in the log without replaying the decision. Denied access, timeouts and offline play leave typed dialogue, puzzle solving and the simulation available.

The fallback recognizer handles a released hold as one queued request. It estimates the room level in the speech band, keeping a quarter second of context around speech where available. A long break can separate a loud statement from a quiet correction, so the server sets their levels independently. Moonshine Tiny can return no transcript past about 9.2 seconds. For longer speech the server keeps a short pause between phrases, cuts near quiet points, and decodes up to four non-overlapping pieces in order. It sends back one complete transcript. Silence and incomplete recognition both return 422, so players can retry immediately without committing a partial decision. During a server retry delay, recorded calls can still play once the audio device resumes.

## Build

Start from the restored game checkout described in the root README. Use Node 26 for the hosting package.

```sh
npm run check
npm ci --prefix hosting --ignore-scripts --no-fund --no-audit
node tools/hosted-speech.mjs
node tools/hosted-library.mjs
node tools/hosted-package.mjs
```

The voice library requires FFmpeg with libopus. Its first build takes time. It stores completed sentences by voice and script in the ignored local cache so subsequent runs only render changes. The last command returns a new private staging directory. It verifies the voice index, audio checksums and restored inventory against the recovered production inventory, replaces only the opening trio and copies the exact browser build, private audio, model files, notices, assembly script and Node function. The model archives have pinned hashes. Keep the ignored directories out of Git. Never deploy the game checkout itself.

The established CLI target is `will-weinbachs-projects/the-last-human`. Main is independent of the public release. Provide `KESTREL_BUILD_MEDIA` only at build time as a map from the five pinned archive names to short-lived GitHub release asset URLs. Set `OPENAI_API_KEY` as a sensitive production environment variable for the server. Supply a random private `KESTREL_RADIO_SIGNING` of at least 40 characters at runtime. Keep the values out of command arguments, logs and public files. The build verifies both archive and file digests before placing media under `site-output`.

Verify the pending release and previous production ID before promotion. After promotion, check the canonical host for the microphone policy, a valid session, a GPT-Live session and audible speech through each actor, a fallback recognition round trip, a multi-sentence reply, a playable film, the map and both fallback modes. Retain the previous deployment for rollback.
