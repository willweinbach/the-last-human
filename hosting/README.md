# The hosted radio

The public site uses the same incident, negotiation rules and consequences as local play. Its only speech route is `/api/radio`. It has no upstream speech account. The optional loopback server and its ticketed WebSocket are separate.

A same-origin capability request starts a signed, host-only, HTTP-only session. A Talk hold requests microphone access. A permission prompt, cancellation, focus loss or input loss cannot submit the hold. After release the browser sends mono PCM at 24 kHz. The function trims silence, resamples to 16 kHz and runs the English Moonshine Tiny recognizer. The application does not store or log recordings or transcripts on the server. The game still keeps the player's shift history in that tab.

The game applies one confirmed turn, including the exact vote, clue or refusal, before requesting speech. Only an actor and sentence IDs can select audio. A private library contains authored lines and warm recordings. KittenTTS Nano voices the rest of that library. Other replies can use a device-local voice or captions. Typing, quick replies and the simulation continue even if the service fails.

The cookie expires after 15 minutes. A session can make 160 speech requests with a total of six minutes of input, at most 24 seconds per hold. Separate warm-instance windows bound requests, session creation, and simultaneous inference. A signed counter carries usage between instances. It is not a distributed replay ledger. On overload or expiry the game backs off or renews without replaying a completed decision. No speech model, microphone stream, local bridge or secret is served as a public asset.

## Build

Start from the restored game checkout described in the root README. Use Node 26 for the hosting package.

```sh
npm run check
npm ci --prefix hosting --ignore-scripts --no-fund --no-audit
node tools/hosted-speech.mjs
node tools/hosted-package.mjs
```

The last command returns a new private staging directory. It verifies the restored inventory against the recovered production inventory, replaces only the opening trio and copies the exact browser build, model files, notices, assembly script and Node function. The model archives have pinned hashes. Keep the ignored directories out of Git. Never deploy the game checkout itself.

The established CLI target is `will-weinbachs-projects/the-last-human`. Main is independent of the public release. Provide `KESTREL_BUILD_MEDIA` only at build time as a map from the five pinned archive names to short-lived GitHub release asset URLs. Supply a random private `KESTREL_RADIO_SIGNING` of at least 40 characters at runtime. Keep the values out of command arguments, logs and public files. The build verifies both archive and file digests before placing media under `site-output`.

Verify the pending release and previous production ID before promotion. After promotion, check the canonical host for the microphone policy, a valid session, a synthesized input round trip, two distinct actors, uncached speech, a playable film, the map and both fallback modes. Retain the previous deployment for rollback.
