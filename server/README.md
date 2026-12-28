# Local radio for The Last Human

Use Node 24 or later. Run these commands from the game directory.

| Goal | Command |
| --- | --- |
| Develop with local text and no credential lookup | `npm run dev -- --offline` |
| Use an available loopback port | `npm run dev -- --port 0` |
| Build the browser client | `npm run build` |
| Serve the built client with the local radio | `npm start` |
| Test the radio without a network account or microphone | `node --test tests/radio*.test.ts` |
| Exercise push-to-talk in the built client with local tones and a simulated provider | `node tools/radio-turn.mjs` or `ENGINE=webkit node tools/radio-turn.mjs` |
| Test quiet speech and a late transcript after the robot has finished replying | `node tools/radio-turn.mjs --quiet` |
| Test the optional Mac recognizer with synthesized speech and a missing upstream transcript | `node tools/radio-turn.mjs --on-device` |

Open the loopback URL printed by the server. The default port is 4177. Both start commands accept `--port` and `--offline` after the npm argument separator. In development, refresh the browser when you want to see changes to the game or its assets. Restart Node after changing server code. The development and production servers bind only to 127.0.0.1. Keep the server local.

## Player controls

Hold **Spacebar** or the on-screen **Talk** button. Wait for **Listening** and speak. The bar under the button follows the microphone level. Release after your last word. Speech streams to OpenAI during the hold when the server has a credential. **X** interrupts. **1**, **2** and **3** select Ada, Atlas and Eve. **T** opens typed conversation. The keyboard bindings can be changed in settings.

If the meter stays flat, check the browser’s microphone permission, the selected input device and its mute switch. The server keeps a short lead-in and raises the gain for quiet speech. Taps, digital silence and isolated clicks are filtered locally.

For a custom Fn binding on macOS, compile the local Globe key helper with `mkdir -p .local/bin && xcrun swiftc -O tools/fn-key.swift -o .local/bin/fn-key`. The live server opens it during play in the focused game tab when Fn is assigned to Talk. The helper reports only whether Fn is held. Browsers that report Fn directly can use it without the helper.

Live radio supports typed messages, quick replies and the microphone. Start the server with `--offline` to keep text local. Turning off spoken replies only mutes playback. An offline connection or a text sent in the last three seconds of the shift uses the local game.

If the microphone disconnects or goes silent on mute, the audio context stops, or the final packet fails to arrive, the game drops the unfinished turn. After a deliberate release, a complete transcript received by the game can still be interpreted locally if the connection fails. A partial caption never counts as a decision. Typed local play remains available. Another deliberate hold checks the connection before requesting a microphone again. Muting playback keeps the captions and conversation history. An interruption cancels unfinished work. A decision already recorded by the simulation survives an interruption to its playback. When the second withdrawal ends a negotiation, only that already accepted answer may finish playing over the closing shot. Skipping to the report stops the voice immediately.

## Optional Mac speech recovery

On a Mac with macOS 26 or newer, a compatible Swift SDK and the US English speech model already installed, build the helper in the project directory. Restart the local server after changing the server code.

```sh
mkdir -p .local/bin
xcrun swiftc -O tools/radio-transcript.swift -o .local/bin/radio-transcript
```

If Live returns no words after release, the server can pass that single completed hold to the Mac’s on-device speech recognizer. The helper reads PCM from a pipe and returns only a final, sufficiently confident line. It has no microphone access, writes no recording and requests no downloads. The first Live words cancel recovery. Missing or uncertain words leave the game unchanged. Without the helper or the language model, the server simply waits for Live. The `--offline` option still keeps the game in text mode.

The `--on-device` test above uses the Mac’s Samantha voice and FFmpeg to feed a quiet, generated question through the browser and audio worklet. It simulates the upstream server and never opens a real microphone.

## Data and access

On the configured Mac the server reads its credential from the local Keychain helper through a private pipe. A missing helper, an unavailable credential or `--offline` leaves the game playable with local text. The helper and credential are separate from the browser build. Do not put a key in a URL, a Vite environment variable or a browser asset.

Live radio can send audio captured during a hold, typed messages, quick replies and the selected character's context to OpenAI. Context includes the current situation and equipment, public instruments, conversation history, promise status, map markers, received evidence and explicitly relayed statements. The game keeps case history in browser memory. The local server writes no audio or transcript files. Both model requests set `store` to `false`.

The story simulation interprets recognized corrections, apologies, retractions and direct questions about promises. It can also answer complete instrument and control questions without a separate interpretation request. It reads the clock, transmission fields and other controls when the player’s turn commits. Approved replies are available in the Radio transcript, including when audio playback pauses. A live spoken exchange can still use transcription and voice playback for these lines. Each character remembers introductions and personal remarks within their own channel.

Use Files to share a document with the selected character, or give a direct instruction such as “Read the deletion order.” Asking whether someone read a file leaves it private. The game checks which files you held when you pressed Send or released Talk. Picking up a file while the answer is pending cannot attach it to an earlier request. The model receives the character’s shared evidence and any file titles you mentioned in conversation. The local server keeps the list of carried files out of the model request.

The [Live session](https://developers.openai.com/api/reference/resources/live/primary-websocket) uses `gpt-live-1.2` with 24 kHz mono PCM. Ada uses Marin, Atlas uses Cedar and Eve uses Shimmer. Both mic input and typed lines with spoken replies go directly to Live. Silent text chat can use [structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs) from `gpt-6-luna` for a bounded interpretation and personal reply.

After key-up, playback waits for the [input transcript](https://developers.openai.com/api/docs/guides/live-conversations) to settle and the game to confirm the turn. Free dialogue can then stream. For factual questions, actions and decisions, the bridge discards any early take that disagrees with the game. Captions follow the audio clock. Only the simulation can change a vote, award a digit, set a pin or trigger a consequence. The bridge checks the operator’s words, channel, incident and resulting turn before passing those decisions back to the actor. The actor can add one confirmed clue in the same voice session after three exchanges. A pin persists through an interrupted line. Dismissing the pin or collecting its object leaves the one-time hint recorded for the rest of the shift.

## Limits

The server admits one billable turn at a time and at most 24 starts in a rolling minute. The story accepts a spoken line only after a deliberate release. Canceling cannot recall audio that has already streamed. A canceled hold, a hold over 24 seconds, or a transcript longer than 500 characters discards the unfinished sentence without committing a story turn. A full exchange is capped at 56 seconds. The process stops admitting live work after 160 starts or 20 cumulative minutes of leased time, whichever comes first. Calls initiated by a character count toward the limit. A cancelled request counts too. These are usage caps. Actual provider charges depend on the requests processed.

The initial same-origin capability check never starts a model. A new connection uses a short-lived, single-use ticket. Browser requests cannot select model names, upstream addresses, tools or voices. Production revalidates unversioned assets, including films and the surface manifest, and supports byte ranges. Browsers may reuse versioned texture pages and their previews for one hour. A changed image or conversion recipe gets a new revision in the manifest. The development server keeps public assets out of persistent cache.
