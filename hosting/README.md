# The hosted radio

The game runs at `https://stoptheblackout.com` and its original Vercel production address. The `www` address redirects to the apex. Only the two game origins in `hosting/access.mjs` can issue radio sessions and accept upgrades. Each site has its own host-only cookie and signed tickets. Keep the HTTP and WebSocket routes on the same deployment.

The public game connects Ada (Gleam), Atlas (Meridian) and Eve (Halo) to GPT-Live-1.2. A same-origin request to `/api/radio` starts a signed, host-only, HTTP-only session. An active Talk hold, audible typed turn or scripted line obtains a short-lived ticket. The browser opens `/api/live` on the same site. The server selects the model and voice and keeps the OpenAI credential private. Only the separate development server uses loopback.

Scripted radio calls have a separate voice track. The opening, channel introductions, quiet calls, reminders and timed warnings use ElevenLabs takes from the film’s cast (Maven for Ada, Sam for Atlas and Boo for Eve). The client matches the exact speaker and script, then fetches that single MP3 from the game. No player input, dialogue history or credentials go to ElevenLabs. A missing clip or a case-specific line follows the existing live radio path. The game can still display captions when neither audio path is available.

If a greeting is still connecting to its backup, players can hold Talk, type a reply or select another channel. These actions cancel the pending greeting and keep its text in the original channel’s log. Selecting the same channel keeps the greeting playing.

The first press of Talk requests the browser's microphone permission if necessary. The same press can continue when the control is still physically held. If a permission sheet takes the key release, a disabled track awaits evidence of the continuing hold and stops without recording otherwise. Cancel, lose focus or release before the device opens to drop that hold. Once capture starts, audio streams during the hold and provisional words may appear. Release submits the turn. Canceling stops capture and closes the stream without changing the story. It cannot recall audio already transmitted. Neither the landing page nor the opening call opens the microphone.

The server forwards speech during an active live hold, audible typed messages or quick replies with the active character's recent dialogue and relevant game state to OpenAI. Sessions request `store: false`. The application does not log recordings, messages or transcripts on the server. The game keeps its own shift history. The simulation decides votes, digits, clues and switches. For a spoken decision the server discards speculative audio. Only the approved reading can play. A fresh speaker receives the approved script alone. The bridge checks replies against confirmed consequences and closes each turn on completion, interruption or timeout.

There is no per-player allowance of time, turns or shifts. The 15-minute security cookie renews without replaying a submitted decision. A 15-second ticket binds the session, address, robot, turn type and either a bounded stream or an exact batch byte count. The server bounds individual holds at 24 seconds, rejects automated bursts, and checks for reused grants and simultaneous calls from the same session on each warm worker. These checks are per instance. Players on a shared network get independent sessions. Provider or hosting capacity can still affect availability.

The opening capability check gets one immediate retry on a transport timeout. Live probes and tickets skip the native backup engine. The first admitted fallback loads it when needed.

While Talk is held, the browser requests a streaming voice ticket (`bytes: 0`), opens `/api/live` and streams 40 ms mono 24 kHz PCM frames in real time so connection setup and input transcription overlap with speech. `SpeechStart` on the server still blocks accidental taps, clicks and silence from opening a provider session, and canceling a hold discards the turn without committing any game action. The browser retains the original PCM locally until confirmation so an explicitly unprocessed refusal or an older non-streaming server can fall back cleanly (using lossless `delta16-v1` packing for batch uploads or Moonshine Tiny for backup recognition).

For legacy batch uploads, the signed recording size sets the upload deadline, with four seconds for startup plus transfer at 768 kbit/s, up to 16 seconds total, and a 74-second socket lifetime. Streaming voice turns use a 58-second socket lifetime within the 80-second function deadline. When no speculative speech has started, the bridge reuses the open session for the approved script. If an actor starts guessing before a decision is final, the bridge switches to a fresh speaker for the authorized line. After release, a likely decision can start that connection silently during the correction window. The spare receives no microphone audio, transcript or history. It gets a line only after the browser commits the turn and the server verifies the script. The bridge discards it on cancellation, a return to open conversation or four seconds of inactivity. Once a decision is on record, improvised replies can start on a verified, timed sentence. Audio ahead of that boundary waits for verification. Untimed audio waits for the full take. These are per-turn safeguards. They do not change the game clock or its existing final-turn grace period.

When the entire recording is available before the provider is ready, the server can shorten runs of near-silent 40 ms frames. It never edits an in-flight stream. It preserves both sides of a pause, the last partial frame and every frame above eight PCM units. Transcript timing follows the shortened audio. The original speech span still determines how long a late correction can take, and the backup keeps its original input. Continuous speech plays at its original pace.

Streaming playback reserves a small margin for uneven arrivals. A previously unlocked output gets 1.2 seconds to recover from a device interruption with its playhead intact. A reply that ends without any audio can use the approved recording once. After any audio, a failure leaves the complete reply in the radio log without replaying it.

The site can recognize English with Moonshine Tiny when Live is unavailable before submission or the first server message explicitly refuses an upload that never completed. A disconnect or ambiguous timeout after submission never authorizes resubmission. If the actor fails before speaking, the full approved caption accompanies a recording or remains as text. The game never starts the operating system’s text-to-speech voice. After partial sound the radio restores the complete reply in the log without replaying the decision. Denied access, timeouts and offline play leave typed dialogue, puzzle solving and the simulation available.

The fallback recognizer handles a released hold as one queued request. It checks the room level before and after each short interval in the speech band. This protects a quieter final correction after a long statement and allows for changes in background noise. It keeps a quarter second of context around speech where available. A long break can separate a loud statement from a quiet correction, so the server sets their levels independently. Moonshine Tiny can return no transcript past about 9.2 seconds. For longer speech the server keeps a short pause between phrases, cuts near quiet points, and decodes up to four non-overlapping pieces in order. It sends back one complete transcript. Silence and incomplete recognition both return 422, so players can retry immediately without committing a partial decision. During a server retry delay, recorded calls can still play once the audio device resumes.

## Game analytics

Use the [project dashboard](https://vercel.com/will-weinbachs-projects/the-last-human/analytics) to compare page views and visitors. Open **Events** and select an event to inspect its properties. Use the same date range and host for each comparison.

| Question | What to check |
| --- | --- |
| Did people get into the game? | Compare `Shift requested` with `Shift started` for `entry=begin`. The start fires when the hall is playable. `Load failed` includes recoverable graphics interruptions. `Landing play` counts the play link on the separate landing page. |
| Is the intro working? | Filter film events to `film=first-call`. Check `Film started`, `Film completed`, `Film skipped` by `at` and `Film failed`. A skip can happen before playback begins. |
| What do players try? | `First conversation` records the first accepted turn's agent and input (voice or text, including quick replies). `First discovery` and `First no vote` count the first pickup and first vote change. Resuming a saved game preserves those milestones. |
| How did shifts end? | Break down `Shift ended` by `outcome` (daybreak or blackout) or `method` (two_votes, switch or timeout). The event includes a game-time bucket and whether the player spoke or typed. An explicit `Shift quit` is counted separately. Closing a tab can leave a resumable shift. |
| Did people watch the ending? | Filter film events to `daybreak` or `blackout` and `replay=false` for the first viewing. `Film bypassed` means the player went straight to the report. Rewatching the film counts as a replay and leaves the outcome count unchanged. |

Counts describe actions. A player can start multiple shifts, and `Shift resumed` is separate from a fresh start. A shift can span two reporting windows. Comparisons between milestones are estimates, especially when a blocker prevents collection. There is no historical backfill.

[Collection](../src/analytics.ts) is limited to the production origins and known pages. Only a canonical page path is used, with no query or fragment. [Game events](../src/play/game-analytics.ts) contain fixed labels and flags. Never attach player identifiers, audio, text, save data or raw errors. Browser privacy signals, a blocked script or a blocked module must leave play available. Web Analytics usage counts toward the team's [Vercel plan](https://vercel.com/docs/analytics/limits-and-pricing).

## Build

Start from the restored game checkout described in the root README. Use Node 26 for the hosting package.

```sh
npm run check
npm ci --prefix hosting --ignore-scripts --no-fund --no-audit
node tools/hosted-speech.mjs
node tools/hosted-library.mjs
node tools/hosted-package.mjs
```

The voice library requires FFmpeg with libopus. Its first build takes time. It stores completed sentences by voice and script in the ignored local cache so subsequent runs only render changes. The last command returns a new private staging directory. It verifies the voice index, audio checksums and restored inventory against the recovered production inventory, overlays the six current movie files, three caption files and matching emergency recording after verifying their game-04 digests and copies the exact browser build, private audio, model files, notices, assembly script and Node function. The model archives have pinned hashes. Keep the ignored directories out of Git. Never deploy the game checkout itself.

The established CLI target is `will-weinbachs-projects/the-last-human`. Main is independent of the public release. Provide `KESTREL_BUILD_MEDIA` only at build time as a map from the five pinned archive names to short-lived GitHub release asset URLs. Set `OPENAI_API_KEY` as a sensitive production environment variable for the server. Supply a random private `KESTREL_RADIO_SIGNING` of at least 40 characters at runtime. Keep the values out of command arguments, logs and public files. The build verifies both archive and file digests before placing media under `site-output`.

Verify the pending release and previous production ID before promotion. After promotion, check the canonical host for the microphone policy, a valid session, a GPT-Live session and audible speech through each actor, a fallback recognition round trip, a multi-sentence reply, a playable film, the map and both fallback modes. Retain the previous deployment for rollback.
