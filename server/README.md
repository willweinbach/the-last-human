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

Open the loopback URL printed by the server. The default port is 4177. Both start commands accept `--port` and `--offline` after the npm argument separator. Reload after editing browser code or replacing artwork. Restart Node after changing server code. The development and production servers bind only to 127.0.0.1. Keep the server local.

## Player controls

Typed conversation works immediately. Live radio is optional. After enabling it, hold **V** or **Talk** to speak. Speech streams to OpenAI during the hold. Release to finish the sentence and let the character act on it. **X** interrupts. **1**, **2** and **3** select Ada, Atlas and Eve. **T** opens typed conversation. The keyboard bindings can be changed in settings.

If a pause interrupts a typed submission before the character responds, the editor restores it as a draft in that channel. A newer edit takes priority. Nothing retries automatically. Deliberately cutting a transmission with **X** discards it.

If the microphone disconnects or goes silent on mute, the audio context stops, or the final packet fails to arrive, the game drops the unfinished turn. After a deliberate release, a complete transcript received by the game can still be interpreted locally if the connection fails. A partial caption never counts as a decision. Typed local play remains available. Another deliberate hold checks the connection before requesting a microphone again. Muting playback keeps the captions and conversation history. An interruption cancels unfinished work. A decision already recorded by the simulation survives an interruption to its playback. When the second withdrawal ends a negotiation, only that already accepted answer may finish playing over the closing shot. Skipping to the report stops the voice immediately.

## Data and access

On the configured Mac the server reads its credential from the local Keychain helper through a private pipe. A missing helper, an unavailable credential or `--offline` leaves the game playable with local text. The helper and credential are separate from the browser build. Do not put a key in a URL, a Vite environment variable or a browser asset.

After live opt-in the game can send typed words, audio captured during a hold and the selected character's context to OpenAI. Context includes the current situation and equipment, public instruments, the name the player gave that channel, recent exchanges, selected earlier quotes, promises, received evidence and explicitly relayed statements. Earlier conversation in the same incident may have occurred while live radio was off. The game keeps case history in browser memory. The local server writes no audio or transcript files. Both model requests set `store` to `false`.

The story simulation interprets recognized corrections, apologies, retractions and direct questions about promises. It can also answer complete instrument and control questions without a separate interpretation request. It reads the clock, transmission fields and other controls when the player’s turn commits. A pause in audio playback leaves the approved reply visible in captions. A live spoken exchange can still use transcription and voice playback for these lines. Each character remembers introductions and personal remarks within their own channel.

Use Files to share a document with the selected character, or give a direct instruction such as “Read the deletion order.” Asking whether someone read a file leaves it private. The game checks which files you held when you pressed Send or released Talk. Picking up a file while the answer is pending cannot attach it to an earlier request. The model receives the character’s shared evidence and any file titles you mentioned in conversation. The local server keeps the list of carried files out of the model request.

The [Live session](https://developers.openai.com/api/reference/resources/live/primary-websocket) uses `gpt-live-1.2` with 24 kHz mono PCM. Ada uses Marin, Atlas uses Cedar and Eve uses Shimmer. [Structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs) from `gpt-6-luna` provide a bounded interpretation and an optional personal reply. The simulation decides what changed. The bridge checks the operator's words, channel, incident and resulting turn before asking the actor to read an answer.

[GPT-Live sends transcript fragments](https://developers.openai.com/api/docs/guides/live-conversations) without a completed-turn event. The server allows time for a correction after key-up. For the reply it holds the first sound until the incoming words match the approved line. Whichever arrives second, sound or matching words, starts playback. The browser test exercises both sides of the radio with a simulated reply that sends sound first. Its timings cover the local path only.

## Limits

The server admits one billable turn at a time and at most 24 starts in a rolling minute. The story accepts a spoken line only after a deliberate release. Canceling cannot recall audio that has already streamed. A canceled hold, a hold over 24 seconds, or a transcript longer than 500 characters discards the unfinished sentence without committing a story turn. A full exchange is capped at 56 seconds. The process stops admitting live work after 160 starts or 20 cumulative minutes of leased time, whichever comes first. Calls initiated by a character count toward the limit. If the actor fails within 4.5 seconds of receiving the final script and no audio has been sent, the server can open one fresh output session to read that same answer. The second start counts against the same limits and original 56-second deadline. It sends no microphone recording and cannot cast another vote. A cancelled request counts too. These are usage caps. Actual provider charges depend on the requests processed.

The initial same-origin capability check never starts a model. A new connection uses a short-lived, single-use ticket. Browser requests cannot select model names, upstream addresses, tools or voices. Production revalidates unversioned assets, including films and the surface manifest, and supports byte ranges. Browsers may reuse versioned texture pages and their previews for one hour. A changed image or conversion recipe gets a new revision in the manifest. The development server keeps public assets out of persistent cache.
